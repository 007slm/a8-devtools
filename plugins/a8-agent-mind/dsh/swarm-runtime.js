import { randomUUID } from 'node:crypto'

export const name = 'a8-swarm-runtime'
export const inject = ['agents', 'agentPresets', 'agentTeams', 'subagents']

const DEFAULTS = Object.freeze({
  presetId: 'a8-swarm',
  stallMs: 600_000,
  maxWorkerMs: 1_800_000,
  tickMs: 15_000,
  minActiveWorkers: 4,
  underuseMs: 120_000,
  nudgeCooldownMs: 180_000,
  maxTeamMembers: 15,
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
  positiveInteger(value.maxTeamMembers, 'maxTeamMembers')
  return value
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error)
}

function logError(logger, message, error = undefined) {
  if (typeof logger?.error === 'function') {
    if (error === undefined) logger.error(message)
    else logger.error(message, error)
  } else {
    logger?.warn?.(message)
  }
}

function startPolling(owner) {
  owner.timer = setInterval(() => owner.check(), owner.config.tickMs)
  owner.timer.unref?.()
}

function stopPolling(owner) {
  if (owner.timer !== undefined) {
    clearInterval(owner.timer)
    owner.timer = undefined
  }
}

function deliverToRoot(root, text, kind) {
  const message = {
    id: randomUUID(),
    role: 'user',
    content: [{ type: 'text', text }],
    source: { kind },
  }
  if (root.status === 'running') root.inject(message)
  else root.followup(message)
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

  notifyInterruptFailed(entry, reason) {
    const reasonText = reason === 'stalled' ? '停滞' : '超时'
    const text = `【A8 蜂群看门狗】worker ${entry.childId} 因${reasonText}需要停止，但连续 ${entry.interruptAttempts} 次中断失败，可能仍在运行。请检查 team_task_list 和 list_agents，决定重派、缩小范围、换新 worker 或在记录原因后接管。`
    try {
      deliverToRoot(entry.root, text, 'a8-swarm-watchdog')
    } catch (error) {
      this.logger?.warn?.(`[a8-swarm] watchdog could not notify ${entry.root.id} about interrupted ${entry.childId}: ${errorMessage(error)}`)
    }
  }

  start() {
    startPolling(this)
  }

  stop() {
    stopPolling(this)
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
          logError(this.logger, `[a8-swarm] watchdog failed to interrupt ${entry.childId} after ${entry.interruptAttempts} attempts: ${entry.interruptError}`)
          this.notifyInterruptFailed(entry, reason)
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
    startPolling(this)
  }

  stop() {
    stopPolling(this)
  }

  report(root, error) {
    logError(this.logger, `[a8-swarm] scheduler check failed for ${root.id}: ${errorMessage(error)}`, error)
  }

  runningWorkers(root) {
    let running = 0
    for (const agent of this.ctx.agents.list()) {
      if (agent === root || agent.session.header.origin !== 'subagent' || agent.status !== 'running') continue
      try {
        if (this.ctx.subagents.rootOf(agent) !== root) continue
      } catch {
        continue
      }
      running += 1
    }
    return running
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
    const capacity = this.ctx.subagents.capacityOf(root)
    const running = this.runningWorkers(root)
    if (root.status !== 'running' && running === 0) {
      this.forget(root.id)
      return
    }
    const target = Math.min(this.config.minActiveWorkers, capacity.limit)
    if (running >= target) {
      this.forget(root.id)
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
    const seconds = Math.max(1, Math.round((now - since) / 1000))
    const count = (this.reminders.get(root.id) ?? 0) + 1
    let guidance
    if (count === 1) {
      guidance = '请先判断：当前工作是否真的不能拆分？逐项找出还能并行的独立工作流（如现场诊断、数据修复、独立验证、文档等）；能拆就立刻派工或补位，用 team_task_create 建任务并用 send_message 唤醒对应职责的原角色（禁止为补并行度新建一次性角色；确无对应角色才按花名册规则新增）；确不可拆时，在下一步写明具体 blocked_by、独占写资源或真实串行依赖，不为凑人数硬拆。'
    } else if (count === 2) {
      guidance = '并行度未恢复：禁止把现场诊断、数据修复、独立验证、文档等工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作。仍有可拆的独立工作流就立刻用 send_message 交给对应职责的原角色补位（无对应角色才按花名册规则新增）；确不可拆时，写明具体 blocked_by、独占写资源或真实串行依赖，不为凑人数硬拆。'
    } else {
      guidance = '并行度持续欠饱和：下一条回复必须先给出并行决策，再继续其他工作。明确哪些独立工作流能立刻派工或补位，或逐项写明不可拆的具体 blocked_by、独占写资源或真实串行依赖；禁止把现场诊断、数据修复、独立验证、文档等工作全压在单个 worker 上，也禁止 Lead 接管 worker 的实现工作，不为凑人数硬拆。'
    }
    const text = [
      '【A8 蜂群调度巡检】',
      `当前运行中 worker ${running}/${capacity.limit}，已持续低于并行目标 ${target} 约 ${seconds} 秒。`,
      `任务板：in_progress ${inProgress}，ready pending ${pendingReady}，completed ${completed}；这是本轮欠饱和的第 ${count} 次提醒。`,
      '运行中计数包含所有活跃 subagent；看门狗或纯监督成员不算交付并行度，请按实际交付工作流判断还缺哪些实现、独立验证、文档或风险审查。',
      '你是事件驱动的常驻协调者：派完工就结束本轮，不用 wait_agent 空等或轮询；用户新消息、worker 完成通知和本巡检会唤醒你。',
      guidance,
    ].join('')
    deliverToRoot(root, text, 'a8-swarm-scheduler')
    this.reminders.set(root.id, count)
    this.nextNudgeAt.set(root.id, now + this.config.nudgeCooldownMs)
    this.logger?.warn?.(`[a8-swarm] scheduler reminder sent to ${root.id}: running ${running}/${capacity.limit}, target ${target}`)
  }
}

export class SwarmTeamGuard {
  constructor({ ctx, config, isSwarmRoot, logger = undefined }) {
    this.ctx = ctx
    this.config = config
    this.isSwarmRoot = isSwarmRoot
    this.logger = logger
  }

  async check(child, signal) {
    let root = child
    for (let depth = 0; depth < 32; depth += 1) {
      const parentId = root.session?.header?.parentSession
      if (parentId === undefined) break
      const parent = this.ctx.agents.get(parentId)
      if (parent === undefined) break
      root = parent
    }
    if (root === child || !this.isSwarmRoot(root)) return
    let rows
    try {
      rows = await this.ctx.subagents.listDescendants(root.id, signal)
    } catch (error) {
      throw new Error(`[a8-swarm] 无法读取团队花名册，暂不允许新建 worker：${errorMessage(error)}`, { cause: error })
    }
    const members = rows.filter(row => row.kind === 'child' && row.depth === 1 && row.id !== child.id)
    if (members.length < this.config.maxTeamMembers) return
    const names = members.map(row => row.path ?? row.id).slice(0, 20).join('、')
    const message = `【A8 蜂群团队守护】蜂群已有 ${members.length} 个成员，达到 maxTeamMembers=${this.config.maxTeamMembers} 上限，拒绝新建第 ${members.length + 1} 个 worker。不要按用户问题或任务新建一次性 worker：先 list_agents 查看现有角色，用 send_message 把任务交给对应职责的原角色（inactive 角色会被唤醒并保留此前上下文与经验）；确需扩充团队时由用户批准调整 maxTeamMembers。现有成员：${names || '无'}`
    this.logger?.warn?.(`[a8-swarm] team guard rejected new worker under ${root.id}: ${members.length}/${this.config.maxTeamMembers}`)
    throw new Error(message)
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

  const teamGuard = new SwarmTeamGuard({
    ctx,
    config: cfg,
    logger: ctx.logger,
    isSwarmRoot: (root) => {
      if (swarmRoots.has(root.id)) return true
      if (!isSwarmPreset(root)) return false
      addRoot(root)
      return true
    },
  })

  const dropRoot = (agent) => {
    swarmRoots.delete(agent.id)
    scheduler.forget(agent.id)
    for (const [childId, entry] of watchdog.active) {
      if (entry.root === agent) watchdog.active.delete(childId)
    }
  }

  const reportTeamError = (agent, error) => {
    logError(ctx.logger, `[a8-swarm] could not update Team mode for ${agent.id}: ${errorMessage(error)}`, error)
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

  ctx.on('agent/created', async ({ agent, signal, source }) => {
    if (agent.session.header.origin === 'subagent') {
      if (source === 'startup') await teamGuard.check(agent, signal)
      return
    }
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
