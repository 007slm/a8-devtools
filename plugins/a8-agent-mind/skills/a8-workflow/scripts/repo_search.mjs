#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const SCRIPT_FILE = fileURLToPath(import.meta.url)
const PLUGIN_ROOT = resolve(dirname(SCRIPT_FILE), '..', '..', '..')
const ZG_VERSION = '0.3.1'
const DEFAULT_MODEL = 'local/multilingual-e5-small'
const SOURCE_GLOBS = ['repos.md', 'repos/**']
const LOCK_MAX_AGE_MS = 30 * 60 * 1000

export function homePaths(env = process.env) {
  const home = env.A8_REPO_SEARCH_HOME || join(homedir(), '.a8-agent-mind', 'repo-search')
  return {
    home,
    zgDir: join(home, 'zg'),
    modelCache: join(home, 'models'),
    locksDir: join(home, 'locks'),
    stateDir: join(home, 'state'),
  }
}

export function zgBinary(env = process.env) {
  if (env.A8_ZG_BIN && existsSync(env.A8_ZG_BIN)) return env.A8_ZG_BIN
  const binDir = join(homePaths(env).zgDir, 'node_modules', '@zvec', 'zvec-grep', 'bin')
  for (const name of ['zg.exe', 'zg']) {
    const candidate = join(binDir, name)
    if (existsSync(candidate)) return candidate
  }
  return null
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function lockIsStale(lockDir) {
  let age
  try {
    age = Date.now() - statSync(lockDir).mtimeMs
  } catch {
    return false
  }
  let owner = null
  try {
    owner = JSON.parse(readFileSync(join(lockDir, 'owner.json'), 'utf8'))
  } catch (error) {
    if (error.code === 'ENOENT') return age > LOCK_MAX_AGE_MS
  }
  if (owner && Number.isSafeInteger(owner.startedAt)) {
    age = Date.now() - owner.startedAt
  }
  if (age > LOCK_MAX_AGE_MS) return true
  if (owner && Number.isSafeInteger(owner.pid) && owner.pid > 0) {
    try {
      process.kill(owner.pid, 0)
      return false
    } catch (error) {
      if (error.code === 'ESRCH') return true
    }
  }
  return false
}

export function acquireLock(locksDir, name, timeoutMs) {
  mkdirSync(locksDir, { recursive: true })
  const lockDir = join(locksDir, `${name}.lock`)
  const recoveryDir = `${lockDir}.recovery`
  const token = randomBytes(12).toString('hex')
  const deadline = Date.now() + timeoutMs
  const waitNext = () => {
    const remaining = deadline - Date.now()
    if (remaining <= 0) return false
    sleep(Math.min(250, remaining))
    return true
  }
  for (;;) {
    let acquired = false
    try {
      mkdirSync(lockDir)
      acquired = true
    } catch (error) {
      if (error.code !== 'EEXIST') throw error
    }
    if (acquired) {
      try {
        writeFileSync(join(lockDir, 'owner.json'), JSON.stringify({ pid: process.pid, startedAt: Date.now(), token }))
      } catch (error) {
        rmSync(lockDir, { recursive: true, force: true })
        throw error
      }
      return () => {
        let owner
        try {
          owner = JSON.parse(readFileSync(join(lockDir, 'owner.json'), 'utf8'))
        } catch (error) {
          if (error.code === 'ENOENT') return
          throw error
        }
        if (owner.token === token) rmSync(lockDir, { recursive: true, force: true })
      }
    }
    if (lockIsStale(lockDir)) {
      let guard = false
      try {
        mkdirSync(recoveryDir)
        guard = true
      } catch (error) {
        if (error.code !== 'EEXIST') throw error
        let guardAge = 0
        try {
          guardAge = Date.now() - statSync(recoveryDir).mtimeMs
        } catch (statError) {
          if (statError.code !== 'ENOENT') throw statError
        }
        if (guardAge > LOCK_MAX_AGE_MS) {
          const tomb = `${recoveryDir}.reclaim-${randomBytes(6).toString('hex')}`
          try {
            renameSync(recoveryDir, tomb)
            rmSync(tomb, { recursive: true, force: true })
          } catch (renameError) {
            if (!['ENOENT', 'EPERM', 'EBUSY', 'EACCES'].includes(renameError.code)) throw renameError
          }
        }
      }
      if (guard) {
        try {
          if (lockIsStale(lockDir)) {
            let beforeToken = null
            try {
              beforeToken = JSON.parse(readFileSync(join(lockDir, 'owner.json'), 'utf8')).token ?? null
            } catch (error) {
              if (error.code !== 'ENOENT') beforeToken = null
            }
            const tomb = `${lockDir}.reclaim-${randomBytes(6).toString('hex')}`
            let moved = false
            try {
              renameSync(lockDir, tomb)
              moved = true
            } catch (renameError) {
              if (!['ENOENT', 'EPERM', 'EBUSY', 'EACCES'].includes(renameError.code)) throw renameError
            }
            if (moved) {
              let movedToken = null
              try {
                movedToken = JSON.parse(readFileSync(join(tomb, 'owner.json'), 'utf8')).token ?? null
              } catch (error) {
                if (error.code !== 'ENOENT') movedToken = null
              }
              if (movedToken === beforeToken) {
                rmSync(tomb, { recursive: true, force: true })
              } else {
                try {
                  renameSync(tomb, lockDir)
                } catch (restoreError) {
                  if (!['EEXIST', 'ENOTEMPTY'].includes(restoreError.code)) throw restoreError
                }
              }
            }
          }
        } finally {
          rmSync(recoveryDir, { recursive: true, force: true })
        }
      }
    }
    if (!waitNext()) return null
  }
}

function ensureZg(env) {
  const existing = zgBinary(env)
  if (existing) return existing
  const paths = homePaths(env)
  mkdirSync(paths.zgDir, { recursive: true })
  const release = acquireLock(paths.locksDir, 'install', 15 * 60 * 1000)
  if (!release) throw new Error('等待 zg 安装超时（另一个进程可能正在安装）')
  try {
    const again = zgBinary(env)
    if (again) return again
    const packageFile = join(paths.zgDir, 'package.json')
    if (!existsSync(packageFile)) {
      writeFileSync(packageFile, `${JSON.stringify({ name: 'a8-repo-search-zg', private: true }, null, 2)}\n`)
    }
    process.stderr.write(`[a8-repo-search] 首次使用，正在安装 zg（@zvec/zvec-grep@${ZG_VERSION}）...\n`)
    const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
    const useNpmCli = existsSync(npmCli)
    const installArgs = ['install', `@zvec/zvec-grep@${ZG_VERSION}`, '--no-fund', '--no-audit', '--loglevel=error']
    const result = spawnSync(
      useNpmCli ? process.execPath : 'npm',
      useNpmCli ? [npmCli, ...installArgs] : installArgs,
      {
        cwd: paths.zgDir,
        stdio: ['ignore', 'pipe', 'pipe'],
        encoding: 'utf8',
        shell: !useNpmCli && process.platform === 'win32',
        windowsHide: true,
        timeout: 20 * 60 * 1000,
      },
    )
    if (result.stdout) process.stderr.write(result.stdout)
    if (result.stderr) process.stderr.write(result.stderr)
    if (result.error) throw new Error(`无法运行 npm 安装 zg：${result.error.message}`)
    if (result.status !== 0) throw new Error(`npm 安装 zg 失败（退出码 ${result.status}）`)
    const installed = zgBinary(env)
    if (!installed) throw new Error(`zg 安装后仍找不到可执行文件，期望位于 ${paths.zgDir}`)
    process.stderr.write('[a8-repo-search] zg 安装完成。\n')
    return installed
  } finally {
    release()
  }
}

export function collectSourceFiles(pluginRoot) {
  const files = []
  if (existsSync(join(pluginRoot, 'repos.md'))) files.push('repos.md')
  const walk = (dir, prefix) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const rel = `${prefix}/${entry.name}`
      if (entry.isDirectory()) walk(join(dir, entry.name), rel)
      else if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) files.push(rel)
    }
  }
  const reposDir = join(pluginRoot, 'repos')
  if (existsSync(reposDir)) walk(reposDir, 'repos')
  return files.sort()
}

export function fingerprintSources(pluginRoot) {
  const files = collectSourceFiles(pluginRoot).map((rel) => {
    const content = readFileSync(join(pluginRoot, ...rel.split('/')))
    return { path: rel, size: content.length, sha256: createHash('sha256').update(content).digest('hex') }
  })
  return {
    fingerprint: createHash('sha256').update(JSON.stringify(files)).digest('hex'),
    files,
  }
}

function stateFile(env, pluginRoot) {
  const rootId = createHash('sha256').update(resolve(pluginRoot)).digest('hex')
  return join(homePaths(env).stateDir, `${rootId}.json`)
}

function readState(env, pluginRoot) {
  try {
    return JSON.parse(readFileSync(stateFile(env, pluginRoot), 'utf8'))
  } catch (error) {
    if (error.code !== 'ENOENT') {
      process.stderr.write(`[a8-repo-search] 读取索引状态失败，将按指纹重新核对：${error.message}\n`)
    }
    return null
  }
}

function writeState(env, pluginRoot, state) {
  const file = stateFile(env, pluginRoot)
  mkdirSync(dirname(file), { recursive: true })
  const temporary = `${file}.${process.pid}.tmp`
  try {
    writeFileSync(temporary, `${JSON.stringify(state, null, 2)}\n`)
    renameSync(temporary, file)
  } catch (error) {
    rmSync(temporary, { force: true })
    throw error
  }
}

function indexArgs(pluginRoot, model, rebuild) {
  const args = ['--index', pluginRoot]
  if (rebuild) args.push('--rebuild', '--reset-paths')
  args.push('--embedding', model, '--mode', 'direct', '--color', 'never')
  for (const glob of SOURCE_GLOBS) args.push('-g', glob)
  args.push('-t', 'markdown')
  return args
}

export function readIndexModel(pluginRoot) {
  try {
    const manifest = JSON.parse(readFileSync(join(pluginRoot, '.zvec-grep', 'manifest.json'), 'utf8'))
    const model = manifest?.index?.descriptor?.defaultEmbeddingModel?.model
    if (!model || typeof model.provider !== 'string' || typeof model.name !== 'string') return null
    return `${model.provider}/${model.name}`
  } catch (error) {
    if (error.code !== 'ENOENT') {
      process.stderr.write(`[a8-repo-search] 读取索引模型失败，将按请求模型重建：${error.message}\n`)
    }
    return null
  }
}

export function planIndex({ pluginRoot, model, hasIndex, indexModel, state, source }) {
  if (!hasIndex) return { args: indexArgs(pluginRoot, model, false), reason: 'build index' }
  if (indexModel !== model) return { args: indexArgs(pluginRoot, model, true), reason: 'model changed' }
  if (!state || state.fingerprint !== source.fingerprint) {
    return {
      args: ['--index', pluginRoot, '--mode', 'direct', '--color', 'never', '-t', 'markdown'],
      reason: 'sources changed',
    }
  }
  return null
}

function callZg(bin, args, { cwd, env, timeout }) {
  const modelCache = homePaths(env).modelCache
  mkdirSync(modelCache, { recursive: true })
  return spawnSync(bin, args, {
    cwd,
    env: { ...process.env, ...env, ZVEC_GREP_MODEL_CACHE: modelCache, ZVEC_GREP_MODE: 'direct' },
    encoding: 'utf8',
    timeout,
    windowsHide: true,
    maxBuffer: 16 * 1024 * 1024,
  })
}

function refreshIndex({ pluginRoot, env, bin, source }) {
  const paths = homePaths(env)
  const model = env.A8_REPO_SEARCH_MODEL || DEFAULT_MODEL
  const indexExists = () => existsSync(join(pluginRoot, '.zvec-grep', 'manifest.json'))

  if (indexExists()) {
    const plan = planIndex({
      pluginRoot,
      model,
      hasIndex: true,
      indexModel: readIndexModel(pluginRoot),
      state: readState(env, pluginRoot),
      source,
    })
    if (!plan) return
  }

  const release = acquireLock(paths.locksDir, 'refresh', 30000)
  if (!release) {
    if (indexExists()) {
      process.stderr.write('[a8-repo-search] 另一个进程正在刷新索引，直接查询现有索引。\n')
      return
    }
    throw new Error('另一个进程正在建立索引，请稍后重试')
  }
  try {
    const hasIndex = indexExists()
    const plan = planIndex({
      pluginRoot,
      model,
      hasIndex,
      indexModel: hasIndex ? readIndexModel(pluginRoot) : null,
      state: readState(env, pluginRoot),
      source,
    })
    if (!plan) return
    process.stderr.write(`[a8-repo-search] 更新仓库说明索引（${plan.reason}）...\n`)
    const result = callZg(bin, plan.args, { cwd: pluginRoot, env, timeout: 20 * 60 * 1000 })
    if (result.error) throw new Error(`zg 索引失败：${result.error.message}`)
    if (result.status !== 0) {
      const detail = `${result.stderr || ''}${result.stdout || ''}`.trim()
      throw new Error(`zg 索引失败（退出码 ${result.status}）：\n${detail}`)
    }
    const actualModel = readIndexModel(pluginRoot)
    if (actualModel !== model) {
      throw new Error(`索引模型与请求不一致：请求 ${model}，实际 ${actualModel ?? '未知'}`)
    }
    writeState(env, pluginRoot, {
      fingerprint: source.fingerprint,
      model: actualModel,
      fileCount: source.files.length,
      updatedAt: new Date().toISOString(),
    })
  } finally {
    release()
  }
}

export function parseArgs(argv) {
  const result = { query: '', limit: 5, help: false }
  const words = []
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index]
    if (arg === '--help' || arg === '-h') result.help = true
    else if (arg === '--limit') {
      const value = Number(argv[index + 1])
      index += 1
      if (!Number.isInteger(value) || value < 1 || value > 20) throw new Error('--limit 需要 1..20 的整数')
      result.limit = value
    } else if (arg.startsWith('--')) throw new Error(`未知参数：${arg}`)
    else words.push(arg)
  }
  result.query = words.join(' ').trim()
  return result
}

const USAGE = [
  '用法：node repo_search.mjs "<自然语言问题或关键词>" [--limit 5]',
  '',
  '检索插件内的全局仓库地图（repos.md 与 repos/**/*.md）的说明文档。',
  '首次调用自动安装 zg 并建立索引；之后仅当源 Markdown 内容或所选模型变化时才增量刷新。',
  '可用环境变量：A8_REPO_SEARCH_MODEL（默认 local/multilingual-e5-small）、A8_REPO_SEARCH_HOME、A8_ZG_BIN。',
  '',
].join('\n')

export function main(argv = process.argv.slice(2), env = process.env) {
  let options
  try {
    options = parseArgs(argv)
  } catch (error) {
    process.stderr.write(`${error.message}\n`)
    return 2
  }
  if (options.help || !options.query) {
    process.stdout.write(USAGE)
    return options.help ? 0 : 2
  }
  try {
    const source = fingerprintSources(PLUGIN_ROOT)
    if (source.files.length === 0) {
      throw new Error(`插件目录里没有仓库地图数据（repos.md 与 repos/**/*.md 均不存在）：${PLUGIN_ROOT}`)
    }
    const bin = ensureZg(env)
    refreshIndex({ pluginRoot: PLUGIN_ROOT, env, bin, source })
    const args = [
      '--hybrid', options.query,
      '--limit', String(options.limit),
      '--preview', 'short',
      '--color', 'never',
      '--mode', 'direct',
      '--refresh', 'off',
    ]
    const result = callZg(bin, args, { cwd: PLUGIN_ROOT, env, timeout: 3 * 60 * 1000 })
    if (result.error) throw new Error(`zg 查询失败：${result.error.message}`)
    if (result.status !== 0) {
      const detail = `${result.stderr || ''}${result.stdout || ''}`.trim()
      process.stderr.write(`${detail}\n`)
      return result.status ?? 1
    }
    process.stdout.write(result.stdout || '')
    if (!result.stdout || !result.stdout.trim()) {
      process.stderr.write('[a8-repo-search] 索引未命中，请回到仓库地图或向用户确认路径。\n')
    }
    return 0
  } catch (error) {
    process.stderr.write(`[a8-repo-search] ${error.message}\n`)
    return 1
  }
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(SCRIPT_FILE)) {
  process.exitCode = main()
}
