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
  const session = {
    id,
    header: { origin: root === undefined ? 'main' : 'subagent', agentPreset: preset },
    preset,
  }
  return { id, session, root }
}

function createHarness({ stallMs = 100_000, tickMs = 60_000 } = {}) {
  const events = new FakeEvents()
  const agents = new Map()
  const enabled = new Set()
  const teamCalls = []
  const interrupts = []
  const effects = []
  const errors = []
  const goals = new Map()
  const capacities = new Map()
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
  assert.equal(config.nudgeCooldownMs, 600_000)
  assert.throws(() => normalizeRuntimeConfig({ tickMs: 0 }), /tickMs/u)
  assert.throws(() => normalizeRuntimeConfig({ presetId: '' }), /presetId/u)
  assert.throws(() => normalizeRuntimeConfig({ minActiveWorkers: 0 }), /minActiveWorkers/u)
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

test('watchdog retries failed interrupts with backoff and stops in failed state', () => {
  let now = 1_000
  let interrupts = 0
  const errors = []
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
  watchdog.register('child-1', { id: 'root' })
  now += 100
  watchdog.check(now)
  const entry = watchdog.active.get('child-1')
  assert.equal(interrupts, 1)
  assert.equal(entry.interruptState, 'active')
  assert.equal(entry.interruptError, 'UNAUTHORIZED')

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
  now += 1_000
  watchdog.check(now)
  assert.equal(interrupts, 3)
  assert.match(errors.join('\n'), /failed to interrupt child-1 after 3 attempts/u)
})

function createSchedulerHarness({ running = 0, limit = 18, goal = undefined, tasks = [] } = {}) {
  let now = 1_000
  const injected = []
  const root = {
    id: 'root',
    status: 'running',
    inject(message) {
      injected.push(message)
    },
  }
  const state = { running, goal, tasks }
  const ctx = {
    agents: { get: id => (id === root.id ? root : undefined) },
    goals: { get: () => state.goal },
    subagents: { capacityOf: () => ({ running: state.running, limit }) },
    agentTeams: { listTasks: () => state.tasks },
    logger: { warn() {}, error() {} },
  }
  const config = {
    minActiveWorkers: 4,
    underuseMs: 1_000,
    nudgeCooldownMs: 5_000,
    tickMs: 1_000,
  }
  const scheduler = new SwarmScheduler({
    ctx,
    config,
    roots: new Map([[root.id, root]]),
    now: () => now,
    logger: ctx.logger,
  })
  return {
    scheduler,
    root,
    state,
    injected,
    get now() {
      return now
    },
    set now(value) {
      now = value
    },
  }
}

test('scheduler nudges after sustained underuse and respects cooldown', () => {
  const harness = createSchedulerHarness({
    running: 3,
    goal: { phase: 'active', activation: 'armed', objective: '复杂场景驱动加速能力提升' },
    tasks: [
      { status: 'in_progress', ready: false },
      { status: 'pending', ready: true },
      { status: 'completed', ready: false },
    ],
  })
  harness.scheduler.check(harness.now)
  harness.now += 999
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 0)

  harness.now += 1
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 1)
  const message = harness.injected[0]
  assert.equal(message.role, 'user')
  assert.equal(message.source.kind, 'a8-swarm-scheduler')
  assert.match(message.content[0].text, /运行中 worker 3\/18/u)
  assert.match(message.content[0].text, /ready pending 1/u)
  assert.match(message.content[0].text, /in_progress 1/u)
  assert.match(message.content[0].text, /completed 1/u)
  assert.match(message.content[0].text, /看门狗或纯监督成员不算交付并行度/u)
  assert.match(message.content[0].text, /第 1 次提醒/u)
  assert.doesNotMatch(message.content[0].text, /连续多次欠饱和提醒/u)

  harness.now += 1_000
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 1)
  harness.now += 4_000
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 2)
  assert.match(harness.injected[1].content[0].text, /第 2 次提醒/u)
  assert.match(harness.injected[1].content[0].text, /不要再只用/u)
})

test('scheduler stays silent when goal is not active-armed, root is idle, or utilization recovers', () => {
  const harness = createSchedulerHarness({
    running: 0,
    goal: { phase: 'complete', activation: 'disarmed', objective: '已完成目标' },
  })
  harness.scheduler.check(harness.now)
  harness.now += 2_000
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 0)

  harness.state.goal = { phase: 'active', activation: 'armed', objective: '活跃目标' }
  harness.root.status = 'idle'
  harness.scheduler.check(harness.now)
  harness.now += 2_000
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 0)

  harness.root.status = 'running'
  harness.state.running = 4
  harness.scheduler.check(harness.now)
  harness.now += 2_000
  harness.scheduler.check(harness.now)
  assert.equal(harness.injected.length, 0)
})
