import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const patchFile = fileURLToPath(new URL('./cordis.patch.yml', import.meta.url))
const patch = readFileSync(patchFile, 'utf8').replace(/\r\n/gu, '\n')

test('swarm preset wiring keeps separate Lead and Worker presets, no fork tool, and gated worktree isolation', () => {
  const workerStart = patch.indexOf('    - id: preset-a8-swarm-worker\n')
  const leadStart = patch.indexOf('    - id: preset-a8-swarm\n')
  assert.ok(workerStart > 0, 'worker preset row should exist')
  assert.ok(leadStart > workerStart, 'lead preset row should follow worker preset')
  const worker = patch.slice(workerStart, leadStart)
  const lead = patch.slice(leadStart)

  assert.match(worker, /id: a8-swarm-worker/u)
  assert.match(worker, /name: 蜂群执行者/u)
  assert.match(worker, /你是 A8 蜂群模式的执行者（Worker）/u)
  assert.match(worker, /长期角色而不是一次性任务容器/u)
  assert.doesNotMatch(worker, /常驻协调者（Coordinator）/u)
  assert.doesNotMatch(worker, /name: '@deepseek-ai\/dsh-tool-subagent'/u)
  assert.match(worker, /interrupt: false/u)
  assert.doesNotMatch(worker, /name: '@deepseek-ai\/dsh-tool-goal'/u)
  assert.doesNotMatch(worker, /name: '@deepseek-ai\/dsh-tool-workflow'/u)
  assert.doesNotMatch(worker, /tool-cordis/u)

  assert.match(lead, /agentPreset: a8-swarm-worker/u)
  assert.match(lead, /toolName: subagent/u)
  assert.match(lead, /maxDepth: 1/u)
  assert.doesNotMatch(lead, /subagent_fork/u)
  assert.match(lead, /常驻协调者（Coordinator）/u)
  assert.match(lead, /不调用 wait_agent/u)
  assert.match(lead, /长期团队与角色复用/u)
  assert.match(lead, /禁止因为用户提出了新问题或新任务就 subagent 新建一个 worker/u)
  assert.match(lead, /maxTeamMembers/u)
  assert.match(lead, /enter_worktree\/exit_worktree/u)
  assert.match(lead, /A8_SWARM_WORKTREE !== '1'/u)

  assert.match(patch, /id: a8-swarm-worktree/u)
  assert.match(patch, /A8_SWARM_GIT \|\| 'git'/u)
  assert.match(patch, /A8_SWARM_NODE \|\| 'node'/u)
  assert.match(patch, /maxTeamMembers: 15/u)
  assert.equal((patch.match(/A8_SWARM_WORKTREE !== '1'/gu) ?? []).length, 2)
})
