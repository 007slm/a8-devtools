import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

import {
  acquireLock,
  collectSourceFiles,
  fingerprintSources,
  parseArgs,
  planIndex,
  readIndexModel,
} from './repo_search.mjs'

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'a8-repo-search-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  writeFileSync(join(root, 'repos.md'), '# 地图\n')
  mkdirSync(join(root, 'repos', 'sub'), { recursive: true })
  writeFileSync(join(root, 'repos', 'a.md'), '# A 仓库\n')
  writeFileSync(join(root, 'repos', 'sub', 'b.md'), '# B 仓库\n')
  writeFileSync(join(root, 'readme.md'), '不是地图数据\n')
  return root
}

test('只收集 repos.md 与 repos/**/*.md', (t) => {
  const root = fixture(t)
  assert.deepEqual(collectSourceFiles(root), ['repos.md', 'repos/a.md', 'repos/sub/b.md'])
})

test('指纹对内容变化与新增文件敏感', (t) => {
  const root = fixture(t)
  const first = fingerprintSources(root)
  assert.equal(first.files.length, 3)
  assert.equal(fingerprintSources(root).fingerprint, first.fingerprint)
  writeFileSync(join(root, 'repos', 'a.md'), '# A 仓库 修改\n')
  const edited = fingerprintSources(root)
  assert.notEqual(edited.fingerprint, first.fingerprint)
  writeFileSync(join(root, 'repos', 'c.md'), '# C 仓库\n')
  assert.notEqual(fingerprintSources(root).fingerprint, edited.fingerprint)
})

test('首次建索引带模型与范围，指纹不变跳过，变化时增量', (t) => {
  const root = fixture(t)
  const model = 'local/multilingual-e5-small'
  const source = fingerprintSources(root)
  const build = planIndex({ pluginRoot: root, model, hasIndex: false, indexModel: null, state: null, source })
  assert.equal(build.reason, 'build index')
  assert.ok(build.args.includes('--index'))
  assert.equal(build.args[1], root)
  assert.ok(build.args.includes('--embedding'))
  assert.ok(build.args.includes('repos.md'))
  assert.ok(build.args.includes('repos/**'))
  assert.ok(build.args.includes('markdown'))
  const state = { fingerprint: source.fingerprint, model }
  assert.equal(planIndex({ pluginRoot: root, model, hasIndex: true, indexModel: model, state, source }), null)
  const stateLost = planIndex({ pluginRoot: root, model, hasIndex: true, indexModel: model, state: null, source })
  assert.equal(stateLost.reason, 'sources changed')
  assert.ok(!stateLost.args.includes('--rebuild'))
  writeFileSync(join(root, 'repos.md'), '# 地图 修改\n')
  const changed = fingerprintSources(root)
  const incremental = planIndex({ pluginRoot: root, model, hasIndex: true, indexModel: model, state, source: changed })
  assert.equal(incremental.reason, 'sources changed')
  assert.ok(!incremental.args.includes('--embedding'))
  assert.ok(!incremental.args.includes('--rebuild'))
  const rebuilt = planIndex({
    pluginRoot: root,
    model: 'local/potion-multilingual-128m',
    hasIndex: true,
    indexModel: model,
    state,
    source,
  })
  assert.equal(rebuilt.reason, 'model changed')
  assert.ok(rebuilt.args.includes('--rebuild'))
  assert.ok(rebuilt.args.includes('--reset-paths'))
  const unverified = planIndex({ pluginRoot: root, model, hasIndex: true, indexModel: null, state, source })
  assert.equal(unverified.reason, 'model changed')
  assert.ok(unverified.args.includes('--rebuild'))
})

test('索引实际模型以 manifest 为准', (t) => {
  const root = fixture(t)
  assert.equal(readIndexModel(root), null)
  mkdirSync(join(root, '.zvec-grep'), { recursive: true })
  writeFileSync(
    join(root, '.zvec-grep', 'manifest.json'),
    JSON.stringify({
      index: { descriptor: { defaultEmbeddingModel: { model: { provider: 'local', name: 'multilingual-e5-small' } } } },
    }),
  )
  assert.equal(readIndexModel(root), 'local/multilingual-e5-small')
})

test('锁：死亡进程与超龄锁可回收，释放只删除自己持有的锁', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'a8-repo-search-lock-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const locks = join(dir, 'locks')
  const lockDir = join(locks, 'refresh.lock')
  const writeOwner = (owner) => {
    mkdirSync(lockDir, { recursive: true })
    writeFileSync(join(lockDir, 'owner.json'), JSON.stringify(owner))
  }
  writeOwner({ pid: 999999, startedAt: Date.now(), token: 'dead' })
  const releaseDead = acquireLock(locks, 'refresh', 3000)
  assert.ok(releaseDead)
  releaseDead()
  writeOwner({ pid: process.pid, startedAt: Date.now() - 31 * 60 * 1000, token: 'aged' })
  const releaseAged = acquireLock(locks, 'refresh', 3000)
  assert.ok(releaseAged)
  releaseAged()
  const releaseHeld = acquireLock(locks, 'refresh', 3000)
  assert.ok(releaseHeld)
  rmSync(lockDir, { recursive: true, force: true })
  writeOwner({ pid: process.pid, startedAt: Date.now(), token: 'other' })
  releaseHeld()
  assert.ok(existsSync(join(lockDir, 'owner.json')))
})

test('锁：回收哨兵存在时不抢占并受超时约束，清除后可回收', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'a8-repo-search-guard-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const locks = join(dir, 'locks')
  const lockDir = join(locks, 'refresh.lock')
  const recoveryDir = `${lockDir}.recovery`
  mkdirSync(lockDir, { recursive: true })
  writeFileSync(join(lockDir, 'owner.json'), JSON.stringify({ pid: 999999, startedAt: Date.now(), token: 'dead' }))
  mkdirSync(recoveryDir, { recursive: true })
  const started = Date.now()
  assert.equal(acquireLock(locks, 'refresh', 350), null)
  const waited = Date.now() - started
  assert.ok(waited >= 300 && waited < 3000, `waited=${waited}ms`)
  rmSync(recoveryDir, { recursive: true, force: true })
  const release = acquireLock(locks, 'refresh', 3000)
  assert.ok(release)
  release()
})

test('参数解析：问题合并为一个查询，limit 校验', () => {
  assert.deepEqual(parseArgs(['问数', '插件', '在哪', '--limit', '3']), {
    query: '问数 插件 在哪',
    limit: 3,
    help: false,
  })
  assert.throws(() => parseArgs(['x', '--limit', '0']), /1\.\.20/)
  assert.throws(() => parseArgs(['x', '--unknown']), /未知参数/)
})
