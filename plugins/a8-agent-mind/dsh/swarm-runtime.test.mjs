import assert from 'node:assert/strict'
import test from 'node:test'
import { SwarmScheduler, SwarmWatchdog, apply, normalizeRuntimeConfig } from './swarm-runtime.js'

const flush = () => new Promise(resolve => setImmediate(resolve))

class FakeEvents {
  constructor() {
    this.handlers = new Map()
  }

  on(name, listener) {
    const list = this.handlers.get(name) ?? []
    list.push(listener)
    this.handlers.set(name, list)
    return () => {
      const index = list.indexOf(listener)
      if (index >= 0) list.splice(index, 1)
    }
  }

  async emit(name, ...args) {
    for (const listener of this.handlers.get(name) ?? []) await listener(...args)
  }
}

function createAgent(id, preset, root = undefined) {
  const parentSession = root?.id
  const session = {
    id,
    header: {
      origin: root === undefined ? 'main' : 'subagent',
      agentPreset: preset,
      ...(parentSession === undefined ? {} : { parentSession }),
    },
    preset,
  }
  return { id, session, root }
}

function createHarness({ stallMs = 100_000, tickMs = 60_000, maxTeamMembers = 15 } = {}) {
  const events = new FakeEvents()
  const agents = new Map()
  const enabled = new Set()
  const teamCalls = []
  const interrupts = []
  const effects = []
  const errors = []
  const goals = new Map()
  const capacities = new Map()
  const descendants = []
  let teamHook
  const ctx = {
    logger: {
      warn() {},
      error(...args) {
        errors.push(args.map(String).join(' '))
      },
    },
    agents: {
      list: () => [...agents.values()],
      get: id => agents.get(id),
    },
    agentPresets: {
      presetForSession: session => session.preset ?? null,
    },
    agentTeams: {
      isEnabled: agent => enabled.has(agent.id),
      async setEnabled(agent, value) {
        teamCalls.push([agent.id, value])
        if (teamHook !== undefined) await teamHook(agent, value)
        if (value) enabled.add(agent.id)
        else enabled.delete(agent.id)
      },
    },
    goals: {
      get: agent => goals.get(agent.id),
    },
    subagents: {
      rootOf: agent => agent.root ?? agent,
      capacityOf: agent => capacities.get(agent.id) ?? { running: 0, limit: 18 },
      listDescendants: async () => descendants,
      interrupt(childId, authority) {
        interrupts.push({ childId, authority })
      },
    },
    on: (event, listener) => events.on(event, listener),
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
  }
  apply(ctx, {
    presetId: 'a8-swarm',
    stallMs,
    maxWorkerMs: 1_000_000,
    tickMs,
    maxTeamMembers,
  })
  return {
    ctx,
    events,
    agents,
    enabled,
    teamCalls,
    interrupts,
    effects,
    errors,
    goals,
    capacities,
    descendants,
    setTeamHook(hook) {
      teamHook = hook
    },
    dispose: () => {
      for (const effect of effects) effect()
    },
  }
}

test('normalizes the runtime config', () => {
  const config = normalizeRuntimeConfig({})
  assert.equal(config.presetId, 'a8-swarm')
  assert.equal(config.stallMs, 600_000)
  assert.equal(config.minActiveWorkers, 4)
  assert.equal(config.underuseMs, 120_000)
  assert.equal(config.nudgeCooldownMs, 180_000)
  assert.equal(config.maxTeamMembers, 15)
  const custom = normalizeRuntimeConfig({ minActiveWorkers: 2, underuseMs: 30_000, nudgeCooldownMs: 45_000 })
  assert.equal(custom.minActiveWorkers, 2)
  assert.equal(custom.underuseMs, 30_000)
  assert.equal(custom.nudgeCooldownMs, 45_000)
  assert.throws(() => normalizeRuntimeConfig({ tickMs: 0 }), /tickMs/u)
  assert.throws(() => normalizeRuntimeConfig({ presetId: '' }), /presetId/u)
  assert.throws(() => normalizeRuntimeConfig({ minActiveWorkers: 0 }), /minActiveWorkers/u)
  assert.throws(() => normalizeRuntimeConfig({ maxTeamMembers: 0 }), /maxTeamMembers/u)
})

test('team guard rejects new workers at maxTeamMembers, allows roles below the cap, and lets existing roles resume', async () => {
  const harness = createHarness({ maxTeamMembers: 2 })
  const root = createAgent('root', 'a8-swarm')
  harness.agents.set(root.id, root)
  await harness.events.emit('agent/created', { agent: root, source: 'startup' })

  harness.descendants.push(
    { kind: 'child', depth: 1, id: 'explorer-code', parentId: root.id, path: 'explorer-code' },
    { kind: 'child', depth: 1, id: 'builder-core', parentId: root.id, path: 'builder-core' },
  )
  const blocked = createAgent('worker-new', 'a8-swarm-worker', root)
  harness.agents.set(blocked.id, blocked)
  await assert.rejects(
    harness.events.emit('agent/created', { agent: blocked, source: 'startup' }),
    error => error.message.includes('maxTeamMembers=2') && error.message.includes('拒绝新建第 3 个 worker') && error.message.includes('explorer-code、builder-core'),
  )

  const resumed = createAgent('explorer-code', 'a8-swarm-worker', root)
  harness.agents.set(resumed.id, resumed)
  await harness.events.emit('agent/created', { agent: resumed, source: 'resume' })

  harness.descendants.pop()
  const allowed = createAgent('verifier-tests', 'a8-swarm-worker', root)
  harness.agents.set(allowed.id, allowed)
  await harness.events.emit('agent/created', { agent: allowed, source: 'startup' })
})

test('enables Team mode only for root sessions using the swarm preset', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  const standard = createAgent('standard', 'standard')
  const child = createAgent('child', 'a8-swarm', root)
  harness.agents.set(root.id, root)
  harness.agents.set(standard.id, standard)
  harness.agents.set(child.id, child)

  await harness.events.emit('agent/created', { agent: root, source: 'startup' })
  await harness.events.emit('agent/created', { agent: standard, source: 'startup' })
  await harness.events.emit('agent/created', { agent: child, source: 'startup' })

  assert.equal(harness.enabled.has(root.id), true)
  assert.equal(harness.enabled.has(standard.id), false)
  assert.equal(harness.enabled.has(child.id), false)
  assert.deepEqual(harness.teamCalls, [[root.id, true]])
  harness.dispose()
})

test('enables Team mode when a blank session switches to the swarm preset', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'standard')
  harness.agents.set(root.id, root)
  await harness.events.emit('agent/created', { agent: root, source: 'startup' })
  assert.equal(harness.enabled.has(root.id), false)

  root.session.preset = 'a8-swarm'
  await harness.events.emit('session/event', root.session, {
    type: 'agent-preset/selected',
    data: { agentPreset: 'a8-swarm' },
  })
  await Promise.resolve()
  assert.equal(harness.enabled.has(root.id), true)
  harness.dispose()
})

test('enables Team mode when a resumed session still uses the swarm preset', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  harness.agents.set(root.id, root)
  await harness.events.emit('agent/created', { agent: root, source: 'resume' })
  assert.equal(harness.enabled.has(root.id), true)
  harness.dispose()
})

test('disables Team mode when a blank session switches back to Standard', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  harness.agents.set(root.id, root)
  await harness.events.emit('agent/created', { agent: root, source: 'startup' })
  assert.equal(harness.enabled.has(root.id), true)

  root.session.preset = 'standard'
  await harness.events.emit('session/event', root.session, {
    type: 'agent-preset/selected',
    data: { agentPreset: 'standard' },
  })
  await flush()
  assert.equal(harness.enabled.has(root.id), false)
  assert.deepEqual(harness.teamCalls, [[root.id, true], [root.id, false]])
  harness.dispose()
})

test('a preset switch during setEnabled converges back to Standard', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  harness.agents.set(root.id, root)
  let release
  const gate = new Promise(resolve => {
    release = resolve
  })
  let blocked = false
  harness.setTeamHook(async (agent, value) => {
    if (!blocked && value === true) {
      blocked = true
      await gate
    }
  })
  const created = harness.events.emit('agent/created', { agent: root, source: 'startup' })
  await flush()
  assert.deepEqual(harness.teamCalls, [[root.id, true]])

  root.session.preset = 'standard'
  await harness.events.emit('session/event', root.session, {
    type: 'agent-preset/selected',
    data: { agentPreset: 'standard' },
  })
  release()
  await created
  await flush()
  assert.equal(harness.enabled.has(root.id), false)
  assert.deepEqual(harness.teamCalls, [[root.id, true], [root.id, false]])
  harness.dispose()
})

test('agent creation rejects when Team mode cannot be enabled', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  harness.agents.set(root.id, root)
  harness.setTeamHook(async () => {
    throw new Error('team-mode-failed')
  })
  await assert.rejects(
    harness.events.emit('agent/created', { agent: root, source: 'startup' }),
    /team-mode-failed/u,
  )
  assert.equal(harness.enabled.has(root.id), false)
  assert.match(harness.errors.join('\n'), /could not update Team mode/u)
  harness.dispose()
})

test('falls back to the session header when the preset projection is not ready', async () => {
  const harness = createHarness()
  const root = createAgent('root', 'a8-swarm')
  root.session.preset = null
  harness.agents.set(root.id, root)
  await harness.events.emit('agent/created', { agent: root, source: 'startup' })
  assert.equal(harness.enabled.has(root.id), true)
  harness.dispose()
})

test('watches subagents under a swarm root and interrupts a stalled child', async () => {
  const harness = createHarness({ stallMs: 30, tickMs: 10 })
  const root = createAgent('root', 'a8-swarm')
  const child = createAgent('child', 'a8-swarm', root)
  harness.agents.set(root.id, root)
  harness.agents.set(child.id, child)
  await harness.events.emit('agent/created', { agent: root, source: 'startup' })
  await harness.events.emit('subagent/start', { id: child.id })

  await new Promise(resolve => setTimeout(resolve, 120))
  assert.equal(harness.interrupts.length, 1)
  assert.equal(harness.interrupts[0].childId, child.id)
  assert.equal(harness.interrupts[0].authority.kind, 'ancestor')
  assert.equal(harness.interrupts[0].authority.agent, root)
  harness.dispose()
})

test('watchdog ignores heartbeats within the stall window', () => {
  let now = 1_000
  let interrupts = 0
  const ctx = {
    subagents: {
      interrupt() {
        interrupts += 1
      },
    },
  }
  const watchdog = new SwarmWatchdog({
    ctx,
    config: { stallMs: 100, maxWorkerMs: 10_000, tickMs: 10_000 },
    now: () => now,
  })
  const root = { id: 'root' }
  watchdog.register('child-1', root)
  now += 50
  watchdog.touch('child-1')
  watchdog.check()
  assert.equal(interrupts, 0)
  now += 110
  watchdog.check()
  assert.equal(interrupts, 1)
  now += 200
  watchdog.check()
  assert.equal(interrupts, 1)
  assert.equal(watchdog.settle('child-1').interruptReason, 'stalled')
})

test('watchdog enforces the absolute worker deadline with ongoing activity', () => {
  let now = 1_000
  let interrupts = 0
  const ctx = {
    subagents: {
      interrupt() {
        interrupts += 1
      },
    },
  }
  const watchdog = new SwarmWatchdog({
    ctx,
    config: { stallMs: 100, maxWorkerMs: 150, tickMs: 10_000 },
    now: () => now,
  })
  watchdog.register('child-1', { id: 'root' })
  for (let index = 0; index < 3; index += 1) {
    now += 60
    watchdog.touch('child-1')
    watchdog.check()
  }
  assert.equal(interrupts, 1)
  assert.equal(watchdog.settle('child-1').interruptReason, 'timeout')
})

test('watchdog does not duplicate the native stopped notice after a successful interrupt', () => {
  let now = 1_000
  const interrupts = []
  const followups = []
  const injects = []
  const root = {
    id: 'root',
    status: 'idle',
    inject(message) {
      injects.push(message)
    },
    followup(message) {
      followups.push(message)
    },
  }
  const ctx = {
    subagents: {
      interrupt(target, authority) {
        interrupts.push({ target, authority })
      },
    },
  }
  const watchdog = new SwarmWatchdog({
    ctx,
    config: { stallMs: 100, maxWorkerMs: 10_000, tickMs: 10 },
    now: () => now,
  })
  watchdog.register('child-1', root)
  now += 100
  watchdog.check(now)
  assert.equal(interrupts.length, 1)
  assert.equal(injects.length, 0)
  assert.equal(followups.length, 0)

  root.status = 'running'
  watchdog.register('child-2', root)
  now += 100
  watchdog.check(now)
  assert.equal(interrupts.length, 2)
  assert.equal(followups.length, 0)
  assert.equal(injects.length, 0)
})

test('watchdog retries failed interrupts with backoff and stops in failed state', () => {
  let now = 1_000
  let interrupts = 0
  const errors = []
  const followups = []
  const root = {
    id: 'root',
    status: 'idle',
    followup(message) {
      followups.push(message)
    },
  }
  const ctx = {
    subagents: {
      interrupt() {
        interrupts += 1
        throw new Error('UNAUTHORIZED')
      },
    },
  }
  const watchdog = new SwarmWatchdog({
    ctx,
    config: { stallMs: 100, maxWorkerMs: 10_000, tickMs: 10 },
    now: () => now,
    logger: {
      warn() {},
      error(message) {
        errors.push(message)
      },
    },
  })
  watchdog.register('child-1', root)
  now += 100
  watchdog.check(now)
  const entry = watchdog.active.get('child-1')
  assert.equal(interrupts, 1)
  assert.equal(entry.interruptState, 'active')
  assert.equal(entry.interruptError, 'UNAUTHORIZED')
  assert.equal(followups.length, 0)

  now += 5
  watchdog.check(now)
  assert.equal(interrupts, 1)
  now += 5
  watchdog.check(now)
  assert.equal(interrupts, 2)
  assert.equal(entry.interruptAttempts, 2)
  now += 20
  watchdog.check(now)
  assert.equal(interrupts, 3)
  assert.equal(entry.interruptState, 'failed')
  assert.equal(entry.interruptReason, 'interrupt_failed')
  assert.equal(entry.interruptAttempts, 3)
  assert.equal(followups.length, 1)
  assert.equal(followups[0].source.kind, 'a8-swarm-watchdog')
  assert.match(followups[0].content[0].text, /worker child-1 因停滞需要停止，但连续 3 次中断失败/u)
  now += 1_000
  watchdog.check(now)
  assert.equal(interrupts, 3)
  assert.match(errors.join('\n'), /failed to interrupt child-1 after 3 attempts/u)
})

function createSchedulerHarness({
  running = 0,
  occupied = undefined,
  limit = 18,
  rootStatus = 'running',
  tasks = [],
  goal = undefined,
  config = {},
} = {}) {
  let now = 1_000
  let failInject = false
  const injected = []
  const injectedWhileRunning = []
  const followedUp = []
  const errors = []
  const goalReads = []
  const root = {
    id: 'root',
    status: rootStatus,
    inject(message) {
      if (failInject) {
        failInject = false
        throw new Error('inbox unavailable')
      }
      injectedWhileRunning.push(message)
      injected.push(message)
    },
    followup(message) {
      if (failInject) {
        failInject = false
        throw new Error('inbox unavailable')
      }
      followedUp.push(message)
      injected.push(message)
    },
  }
  const state = { running, tasks, goal }
  if (occupied !== undefined) state.occupied = occupied
  const rootAgent = { id: root.id, status: root.status, session: { header: { origin: 'main' } } }
  const children = () => [
    ...Array.from({ length: state.running }, (_, index) => ({
      id: `running-${index}`,
      status: 'running',
      session: { header: { origin: 'subagent' } },
    })),
    ...Array.from({ length: Math.max(0, (state.occupied ?? state.running) - state.running) }, (_, index) => ({
      id: `idle-resident-${index}`,
      status: 'idle',
      session: { header: { origin: 'subagent' } },
    })),
  ]
  const ctx = {
    agents: {
      get: id => (id === root.id ? root : undefined),
      list: () => [rootAgent, ...children()],
    },
    goals: {
      get(agent) {
        goalReads.push(agent)
        return state.goal
      },
    },
    subagents: {
      capacityOf: () => ({ running: state.occupied ?? state.running, limit }),
      rootOf: agent => (agent === rootAgent ? rootAgent : root),
    },
    agentTeams: { listTasks: () => state.tasks },
    logger: {
      warn() {},
      error(...args) {
        errors.push(args.map(String).join(' '))
      },
    },
  }
  const scheduler = new SwarmScheduler({
    ctx,
    config: {
      minActiveWorkers: 4,
      underuseMs: 120_000,
      nudgeCooldownMs: 180_000,
      tickMs: 15_000,
      ...config,
    },
    roots: new Map([[root.id, root]]),
    now: () => now,
    logger: ctx.logger,
  })
  return {
    scheduler,
    root,
    state,
    injected,
    injectedWhileRunning,
    followedUp,
    errors,
    goalReads,
    failNextInject() {
      failInject = true
    },
    get now() {
      return now
    },
    set now(value) {
      now = value
    },
  }
}

function checkAfter(harness, deltaMs) {
  harness.now += deltaMs
  harness.scheduler.check(harness.now)
}

test('scheduler nudges without a goal after sustained underuse and repeats every three minutes with tiered wording', () => {
  const harness = createSchedulerHarness({
    running: 3,
    tasks: [
      { status: 'in_progress', ready: false },
      { status: 'pending', ready: true },
      { status: 'completed', ready: false },
    ],
  })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 119_999)
  assert.equal(harness.injected.length, 0)

  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 1)
  const first = harness.injected[0]
  assert.equal(first.role, 'user')
  assert.equal(first.source.kind, 'a8-swarm-scheduler')
  const firstText = first.content[0].text
  assert.match(firstText, /当前运行中 worker 3\/18/u)
  assert.match(firstText, /并行目标 4 约 120 秒/u)
  assert.match(firstText, /in_progress 1.*ready pending 1.*completed 1/u)
  assert.match(firstText, /第 1 次提醒/u)
  assert.match(firstText, /当前工作是否真的不能拆分/u)
  assert.match(firstText, /现场诊断、数据修复、独立验证、文档/u)
  assert.match(firstText, /能拆就立刻派工或补位/u)
  assert.match(firstText, /具体 blocked_by、独占写资源或真实串行依赖/u)
  assert.match(firstText, /事件驱动的常驻协调者/u)
  assert.match(firstText, /结束本轮/u)
  assert.match(firstText, /不用 wait_agent 空等或轮询/u)
  assert.doesNotMatch(firstText, /并行度未恢复/u)
  assert.doesNotMatch(firstText, /下一条回复必须先给出并行决策/u)

  checkAfter(harness, 179_999)
  assert.equal(harness.injected.length, 1)
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 2)
  const secondText = harness.injected[1].content[0].text
  assert.match(secondText, /第 2 次提醒/u)
  assert.match(secondText, /并行目标 4 约 300 秒/u)
  assert.match(secondText, /并行度未恢复/u)
  assert.match(secondText, /禁止把现场诊断、数据修复、独立验证、文档等工作全压在单个 worker 上/u)
  assert.match(secondText, /禁止 Lead 接管 worker 的实现工作/u)
  assert.doesNotMatch(secondText, /下一条回复必须先给出并行决策/u)

  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 3)
  const thirdText = harness.injected[2].content[0].text
  assert.match(thirdText, /第 3 次提醒/u)
  assert.match(thirdText, /并行度持续欠饱和/u)
  assert.match(thirdText, /下一条回复必须先给出并行决策，再继续其他工作/u)
  assert.match(thirdText, /禁止 Lead 接管 worker 的实现工作/u)

  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 4)
  const fourthText = harness.injected[3].content[0].text
  assert.match(fourthText, /第 4 次提醒/u)
  assert.match(fourthText, /下一条回复必须先给出并行决策，再继续其他工作/u)
  assert.equal(harness.goalReads.length, 0)
})

test('scheduler nudges running swarm roots with zero or one worker and without any goal', () => {
  for (const running of [0, 1]) {
    const harness = createSchedulerHarness({ running })
    harness.scheduler.check(harness.now)
    checkAfter(harness, 120_000)
    assert.equal(harness.injected.length, 1)
    assert.match(
      harness.injected[0].content[0].text,
      running === 0 ? /当前运行中 worker 0\/18/u : /当前运行中 worker 1\/18/u,
    )
    assert.equal(harness.goalReads.length, 0)
  }
})

test('scheduler ignores goal state without blocking or resetting reminders', () => {
  const harness = createSchedulerHarness({
    running: 1,
    goal: { phase: 'active', activation: 'armed', objective: '长期目标' },
  })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  assert.equal(harness.injected.length, 1)
  assert.match(harness.injected[0].content[0].text, /第 1 次提醒/u)

  harness.state.goal = { phase: 'complete', activation: 'disarmed', objective: '长期目标' }
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 1)
  checkAfter(harness, 179_999)
  assert.equal(harness.injected.length, 2)
  assert.match(harness.injected[1].content[0].text, /第 2 次提醒/u)

  harness.state.goal = { phase: 'blocked', activation: 'disarmed', objective: '长期目标' }
  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 3)
  assert.match(harness.injected[2].content[0].text, /第 3 次提醒/u)

  harness.state.goal = undefined
  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 4)
  assert.match(harness.injected[3].content[0].text, /下一条回复必须先给出并行决策/u)
  assert.equal(harness.goalReads.length, 0)
})

test('scheduler scales the target down to the capacity limit and honors configured thresholds', () => {
  const capped = createSchedulerHarness({ running: 2, limit: 3 })
  capped.scheduler.check(capped.now)
  checkAfter(capped, 120_000)
  assert.equal(capped.injected.length, 1)
  assert.match(capped.injected[0].content[0].text, /当前运行中 worker 2\/3/u)
  assert.match(capped.injected[0].content[0].text, /并行目标 3 约 120 秒/u)

  const satisfied = createSchedulerHarness({ running: 3, limit: 3 })
  satisfied.scheduler.check(satisfied.now)
  checkAfter(satisfied, 500_000)
  assert.equal(satisfied.injected.length, 0)

  const configured = createSchedulerHarness({
    running: 1,
    config: { minActiveWorkers: 2, underuseMs: 30_000, nudgeCooldownMs: 45_000 },
  })
  configured.scheduler.check(configured.now)
  checkAfter(configured, 29_999)
  assert.equal(configured.injected.length, 0)
  checkAfter(configured, 1)
  assert.equal(configured.injected.length, 1)
  assert.match(configured.injected[0].content[0].text, /当前运行中 worker 1\/18/u)
  assert.match(configured.injected[0].content[0].text, /并行目标 2 约 30 秒/u)
  checkAfter(configured, 44_999)
  assert.equal(configured.injected.length, 1)
  checkAfter(configured, 1)
  assert.equal(configured.injected.length, 2)
  assert.match(configured.injected[1].content[0].text, /并行目标 2 约 75 秒/u)
  assert.match(configured.injected[1].content[0].text, /第 2 次提醒/u)
})

test('scheduler resets reminder count after reaching the target and starts a fresh episode', () => {
  const harness = createSchedulerHarness({ running: 1 })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 2)
  assert.match(harness.injected[1].content[0].text, /第 2 次提醒/u)

  harness.state.running = 4
  harness.scheduler.check(harness.now)
  harness.state.running = 1
  harness.scheduler.check(harness.now)
  checkAfter(harness, 119_999)
  assert.equal(harness.injected.length, 2)
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 3)
  const text = harness.injected[2].content[0].text
  assert.match(text, /第 1 次提醒/u)
  assert.match(text, /约 120 秒/u)
  assert.doesNotMatch(text, /并行度未恢复|并行度持续欠饱和/u)
})

test('scheduler keeps patrolling a root that is idle between events while workers are still running', () => {
  const harness = createSchedulerHarness({ running: 1 })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  assert.equal(harness.injected.length, 1)
  assert.match(harness.injected[0].content[0].text, /第 1 次提醒/u)

  harness.root.status = 'idle'
  harness.now += 180_000
  harness.failNextInject()
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 1)
  assert.equal(harness.followedUp.length, 0)
  assert.equal(harness.errors.length, 1)
  checkAfter(harness, 15_000)
  assert.equal(harness.injected.length, 2)
  assert.equal(harness.injectedWhileRunning.length, 1)
  assert.equal(harness.followedUp.length, 1)
  assert.equal(harness.followedUp[0].role, 'user')
  assert.equal(harness.followedUp[0].source.kind, 'a8-swarm-scheduler')
  assert.match(harness.followedUp[0].content[0].text, /第 2 次提醒/u)
  assert.match(harness.followedUp[0].content[0].text, /约 315 秒/u)
})

test('scheduler counts actually running workers instead of idle resident slots', () => {
  const harness = createSchedulerHarness({ running: 1, occupied: 4, rootStatus: 'idle' })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 119_999)
  assert.equal(harness.injected.length, 0)
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 1)
  assert.equal(harness.followedUp.length, 1)
  assert.match(harness.followedUp[0].content[0].text, /当前运行中 worker 1\/18/u)
  assert.match(harness.followedUp[0].content[0].text, /并行目标 4 约 120 秒/u)
})

test('scheduler clears patrol state when an idle root has no running workers and starts fresh after resume', () => {
  const harness = createSchedulerHarness({ running: 1 })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  checkAfter(harness, 180_000)
  assert.equal(harness.injected.length, 2)

  harness.root.status = 'idle'
  harness.state.running = 0
  harness.scheduler.check(harness.now)
  checkAfter(harness, 500_000)
  checkAfter(harness, 500_000)
  assert.equal(harness.injected.length, 2)

  harness.root.status = 'running'
  harness.state.running = 1
  harness.scheduler.check(harness.now)
  checkAfter(harness, 119_999)
  assert.equal(harness.injected.length, 2)
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 3)
  const text = harness.injected[2].content[0].text
  assert.match(text, /第 1 次提醒/u)
  assert.match(text, /约 120 秒/u)
  assert.doesNotMatch(text, /并行度未恢复|并行度持续欠饱和/u)
})

test('scheduler forget clears reminder history and cooldown for a removed root', () => {
  const harness = createSchedulerHarness({ running: 1 })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  assert.equal(harness.injected.length, 1)

  harness.scheduler.forget(harness.root.id)
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 1)
  checkAfter(harness, 120_000)
  assert.equal(harness.injected.length, 2)
  assert.match(harness.injected[1].content[0].text, /第 1 次提醒/u)
})

test('scheduler keeps reminder state when inject throws and retries without consuming a count', () => {
  const harness = createSchedulerHarness({ running: 1 })
  harness.scheduler.check(harness.now)
  checkAfter(harness, 120_000)
  assert.equal(harness.injected.length, 1)

  harness.now += 180_000
  harness.failNextInject()
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 1)
  assert.equal(harness.errors.length, 1)
  assert.match(harness.errors[0], /scheduler check failed for root: inbox unavailable/u)

  checkAfter(harness, 15_000)
  assert.equal(harness.injected.length, 2)
  assert.match(harness.injected[1].content[0].text, /第 2 次提醒/u)
  assert.match(harness.injected[1].content[0].text, /约 315 秒/u)
  checkAfter(harness, 179_999)
  assert.equal(harness.injected.length, 2)
  checkAfter(harness, 1)
  assert.equal(harness.injected.length, 3)
  assert.match(harness.injected[2].content[0].text, /第 3 次提醒/u)
})
