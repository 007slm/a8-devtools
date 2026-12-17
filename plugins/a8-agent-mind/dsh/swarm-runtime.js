import { randomUUID } from 'node:crypto'

export const name = 'a8-swarm-runtime'
export const inject = ['agents', 'agentPresets', 'agentTeams', 'goals', 'subagents']

const DEFAULTS = Object.freeze({
  presetId: 'a8-swarm',
  stallMs: 600_000,
  maxWorkerMs: 1_800_000,
  tickMs: 15_000,
  minActiveWorkers: 4,
  underuseMs: 120_000,
  nudgeCooldownMs: 600_000,
})

const MAX_INTERRUPT_ATTEMPTS = 3

function positiveInteger(value, field) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw new Error(`a8-swarm-runtime: ${field} must be a positive safe integer`)
  }
  return value
}

export function normalizeRuntimeConfig(config = {}) {
  if (config === null || typeof config !== 'object' || Array.isArray(config)) {
    throw new Error('a8-swarm-runtime: config must be an object')
  }
  const value = { ...DEFAULTS, ...config }
  if (typeof value.presetId !== 'string' || value.presetId.length === 0) {
    throw new Error('a8-swarm-runtime: presetId must be a non-empty string')
  }
  positiveInteger(value.stallMs, 'stallMs')
  positiveInteger(value.maxWorkerMs, 'maxWorkerMs')
  positiveInteger(value.tickMs, 'tickMs')
  positiveInteger(value.minActiveWorkers, 'minActiveWorkers')
  positiveInteger(value.underuseMs, 'underuseMs')
  positiveInteger(value.nudgeCooldownMs, 'nudgeCooldownMs')
  return value
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

export class SwarmWatchdog {
  constructor({ ctx, config, now = Date.now, logger = undefined }) {
    this.ctx = ctx
    this.config = config
    this.now = now
    this.logger = logger
    this.active = new Map()
    this.timer = undefined
  }

  register(childId, root) {
    const now = this.now()
    this.active.set(childId, {
      childId,
      root,
      startedAt: now,
      lastActivity: now,
      interruptState: 'active',
      interruptAttempts: 0,
      nextInterruptAt: 0,
      interruptReason: undefined,
      interruptError: undefined,
    })
  }

  touch(childId) {
    if (typeof childId !== 'string') return
    const entry = this.active.get(childId)
    if (entry !== undefined) entry.lastActivity = this.now()
  }

  settle(childId) {
    const entry = this.active.get(childId)
    if (entry !== undefined) this.active.delete(childId)
    return entry
  }

  start() {
    this.timer = setInterval(() => this.check(), this.config.tickMs)
    this.timer.unref?.()
  }

  stop() {
    if (this.timer !== undefined) {
      clearInterval(this.timer)
      this.timer = undefined
    }
  }

  check(now = this.now()) {
    for (const entry of this.active.values()) {
      if (entry.interruptState !== 'active') continue
      if (now < entry.nextInterruptAt) continue
      const stalled = now - entry.lastActivity >= this.config.stallMs
      const overlong = now - entry.startedAt >= this.config.maxWorkerMs
      if (!stalled && !overlong) continue
      const reason = stalled ? 'stalled' : 'timeout'
      try {
        this.ctx.subagents.interrupt(entry.childId, { kind: 'ancestor', agent: entry.root })
      } catch (error) {
        entry.interruptError = errorMessage(error)
        entry.interruptAttempts += 1
        if (entry.interruptAttempts >= MAX_INTERRUPT_ATTEMPTS) {
          entry.interruptState = 'failed'
          entry.interruptReason = 'interrupt_failed'
          if (typeof this.logger?.error === 'function') {
            this.logger.error(`[a8-swarm] watchdog failed to interrupt ${entry.childId} after ${entry.interruptAttempts} attempts: ${entry.interruptError}`)
          } else {
            this.logger?.warn?.(`[a8-swarm] watchdog failed to interrupt ${entry.childId} after ${entry.interruptAttempts} attempts: ${entry.interruptError}`)
          }
        } else {
          entry.nextInterruptAt = now + this.config.tickMs * 2 ** (entry.interruptAttempts - 1)
          this.logger?.warn?.(`[a8-swarm] watchdog could not interrupt ${entry.childId} (attempt ${entry.interruptAttempts}): ${entry.interruptError}`)
        }
        continue
      }
      entry.interruptState = 'interrupted'
      entry.interruptReason = reason
      entry.interruptError = undefined
      this.logger?.warn?.(`[a8-swarm] watchdog interrupted ${entry.childId} (${entry.interruptReason})`)
    }
  }
}

export class SwarmScheduler {
  constructor({ ctx, config, roots, now = Date.now, logger = undefined }) {
    this.ctx = ctx
    this.config = config
    this.roots = roots
    this.now = now
    this.logger = logger
    this.lowSince = new Map()
    this.nextNudgeAt = new Map()
    this.reminders = new Map()
    this.timer = undefined
  }

  forget(rootId) {
    this.lowSince.delete(rootId)
    this.nextNudgeAt.delete(rootId)
    this.reminders.delete(rootId)
  }

  start() {
    this.timer = setInterval(() => this.check(), this.config.tickMs)
    this.timer.unref?.()
  }

  stop() {
    if (this.timer !== undefined) {
      clearInterval(this.timer)
      this.timer = undefined
    }
  }

  report(root, error) {
    const message = `[a8-swarm] scheduler check failed for ${root.id}: ${errorMessage(error)}`
    if (typeof this.logger?.error === 'function') this.logger.error(message, error)
    else this.logger?.warn?.(message)
  }

  check(now = this.now()) {
    for (const root of this.roots.values()) {
      if (this.ctx.agents.get(root.id) !== root) continue
      try {
        this.checkRoot(root, now)
      } catch (error) {
        this.report(root, error)
      }
    }
  }

  checkRoot(root, now) {
    if (root.status !== 'running') {
      this.lowSince.delete(root.id)
      return
    }
    const goal = this.ctx.goals.get(root)
    if (goal === undefined || goal.phase !== 'active' || goal.activation !== 'armed') {
      this.lowSince.delete(root.id)
      this.reminders.delete(root.id)
      return
    }
    const capacity = this.ctx.subagents.capacityOf(root)
    const target = Math.min(this.config.minActiveWorkers, capacity.limit)
    if (capacity.running >= target) {
      this.lowSince.delete(root.id)
      this.reminders.delete(root.id)
      return
    }
    const since = this.lowSince.get(root.id)
    if (since === undefined) {
      this.lowSince.set(root.id, now)
      return
    }
    if (now - since < this.config.underuseMs) return
    if (now < (this.nextNudgeAt.get(root.id) ?? 0)) return

    const tasks = this.ctx.agentTeams.listTasks(root)
    const pendingReady = tasks.filter(task => task.status === 'pending' && task.ready).length
    const inProgress = tasks.filter(task => task.status === 'in_progress').length
    const completed = tasks.filter(task => task.status === 'completed').length
    const objective = goal.objective.length > 80 ? `${goal.objective.slice(0, 80)}…` : goal.objective
    const seconds = Math.max(1, Math.round((now - since) / 1000))
    const count = (this.reminders.get(root.id) ?? 0) + 1
    this.reminders.set(root.id, count)
    const exception = count > 1
      ? '这已是同一目标下连续多次欠饱和提醒。不要再只用“剩下的是串行工作”一句跳过：如果仍不补位，必须在下一步列出具体任务 ID、blocked_by 依赖或独占写资源，并说明为什么独立验证/文档/风险审查不能并行；给不出证据就立即创建并分派至少一个独立验证、文档或风险审查任务。'
      : '若确实只剩串行依赖或独占共享环境必须等待，在下一步列出具体任务 ID、blocked_by/独占资源理由，不能只笼统说“串行”。'
    const text = [
      '【A8 蜂群调度巡检】',
      `目标「${objective}」处于 active；当前运行中 worker ${capacity.running}/${capacity.limit}，已持续低于并行目标 ${target} 约 ${seconds} 秒。`,
      `任务板：in_progress ${inProgress}，ready pending ${pendingReady}，completed ${completed}；这是本轮欠饱和的第 ${count} 次提醒。`,
      '请立即用 team_task_list 复核：若还有独立且写作用域不冲突的工作流，马上创建或分派任务，并用 send_message 激活已有 inactive 专家补位；实现任务必须配独立验证任务，worker 完成后立即补下一批，不要只做汇总、转述或在主线包办。',
      '运行中计数包含所有活跃 subagent；看门狗或纯监督成员不算交付并行度，请按实际交付工作流判断是否还缺实现、独立验证、文档或风险审查。',
      exception,
    ].join('')
    this.nextNudgeAt.set(root.id, now + this.config.nudgeCooldownMs)
    this.lowSince.set(root.id, now)
    root.inject({
      id: randomUUID(),
      role: 'user',
      content: [{ type: 'text', text }],
      source: { kind: 'a8-swarm-scheduler' },
    })
    this.logger?.warn?.(`[a8-swarm] scheduler reminder sent to ${root.id}: running ${capacity.running}/${capacity.limit}, target ${target}`)
  }
}

export function apply(ctx, config = {}) {
  const cfg = normalizeRuntimeConfig(config)
  const watchdog = new SwarmWatchdog({ ctx, config: cfg, logger: ctx.logger })
  const swarmRoots = new Map()
  const scheduler = new SwarmScheduler({ ctx, config: cfg, roots: swarmRoots, logger: ctx.logger })
  const teamDesired = new Map()
  const teamQueues = new Map()

  const isSwarmPreset = (agent) => {
    try {
      const preset = ctx.agentPresets.presetForSession(agent.session)
      return (preset ?? agent.session.header.agentPreset) === cfg.presetId
    } catch {
      return agent.session.header.agentPreset === cfg.presetId
    }
  }

  const addRoot = (agent) => {
    if (!swarmRoots.has(agent.id)) swarmRoots.set(agent.id, agent)
  }

  const dropRoot = (agent) => {
    swarmRoots.delete(agent.id)
    scheduler.forget(agent.id)
    for (const [childId, entry] of watchdog.active) {
      if (entry.root === agent) watchdog.active.delete(childId)
    }
  }

  const reportTeamError = (agent, error) => {
    const message = `[a8-swarm] could not update Team mode for ${agent.id}: ${errorMessage(error)}`
    if (typeof ctx.logger?.error === 'function') ctx.logger.error(message, error)
    else ctx.logger?.warn?.(message)
  }

  const requestTeam = (agent, desired, signal) => {
    teamDesired.set(agent.id, desired)
    const active = teamQueues.get(agent.id)
    if (active !== undefined) return active
    const task = (async () => {
      for (;;) {
        const want = teamDesired.get(agent.id)
        if (want === undefined) return
        if (ctx.agentTeams.isEnabled(agent) === want) return
        await ctx.agentTeams.setEnabled(agent, want, signal)
      }
    })()
    teamQueues.set(agent.id, task)
    const clear = () => {
      if (teamQueues.get(agent.id) === task) teamQueues.delete(agent.id)
    }
    void task.then(clear, clear)
    return task
  }

  ctx.on('agent/created', async ({ agent, signal }) => {
    if (agent.session.header.origin === 'subagent') return
    if (!isSwarmPreset(agent)) return
    addRoot(agent)
    try {
      await requestTeam(agent, true, signal)
    } catch (error) {
      reportTeamError(agent, error)
      throw error
    }
  })

  ctx.on('session/event', (session, event) => {
    watchdog.touch(session.id)
    if (event.type !== 'agent-preset/selected') return
    const agent = ctx.agents.get(session.id)
    if (agent === undefined || agent.session.header.origin === 'subagent') return
    if (event.data.agentPreset === cfg.presetId) {
      addRoot(agent)
      void requestTeam(agent, true).catch(error => reportTeamError(agent, error))
    } else if (swarmRoots.has(agent.id)) {
      dropRoot(agent)
      void requestTeam(agent, false).catch(error => reportTeamError(agent, error))
    }
  }, { global: true })

  ctx.on('agent/assistant-stream', ({ agent }) => watchdog.touch(agent.id), { global: true })
  ctx.on('agent/status', ({ agent }) => watchdog.touch(agent.id), { global: true })
  ctx.on('agent/inbox/claimed', ({ agent }) => watchdog.touch(agent.id), { global: true })

  ctx.on('subagent/start', ({ id }) => {
    const child = ctx.agents.get(id)
    if (child === undefined) return
    let root
    try {
      root = ctx.subagents.rootOf(child)
    } catch {
      return
    }
    if (!swarmRoots.has(root.id)) {
      if (!isSwarmPreset(root)) return
      addRoot(root)
    }
    watchdog.register(id, root)
  }, { global: true })

  ctx.on('subagent/end', ({ id }) => {
    watchdog.settle(id)
  }, { global: true })

  ctx.on('agent/disposed', ({ agent }) => {
    teamDesired.delete(agent.id)
    scheduler.forget(agent.id)
    watchdog.settle(agent.id)
    if (swarmRoots.get(agent.id) === agent) dropRoot(agent)
  })

  for (const agent of ctx.agents.list()) {
    if (agent.session.header.origin === 'subagent') continue
    if (!isSwarmPreset(agent)) continue
    addRoot(agent)
    void requestTeam(agent, true).catch(error => reportTeamError(agent, error))
  }
  for (const agent of ctx.agents.list()) {
    if (agent.session.header.origin !== 'subagent') continue
    let root
    try {
      root = ctx.subagents.rootOf(agent)
    } catch {
      continue
    }
    if (swarmRoots.has(root.id)) watchdog.register(agent.id, root)
  }

  ctx.effect(() => {
    watchdog.start()
    scheduler.start()
    return () => {
      watchdog.stop()
      scheduler.stop()
    }
  })
}
