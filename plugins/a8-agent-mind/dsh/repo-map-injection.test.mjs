import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { DEFAULTS, apply } from './index.js'

const RULES_FILES = ['rules/mind-rules.md', 'rules/TOKENS.md']
const MAP_TITLE = '# 全局仓库索引（跨仓仓库地图）'
const rulesFile = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url))
const PATCH_FILE = fileURLToPath(new URL('./cordis.patch.yml', import.meta.url))
const REAL_REPOS_MAP = rulesFile('repos.md')

const LEGACY_PREAMBLE = [
  '# 宿主机全局仓库地图 (Global Repository Map)',
  '',
  '> **仓库定义**：本表为当前机器全量仓库（Repository）的全局轻量索引。每个仓库不一定是完整项目，也可能是独立模块、文档库、Demo 或测试靶场。',
  '> **两级检索导航原则**：找任何功能、代码、配置或文档时，**先从当前仓库根目录的“仓库大地图 (`AGENTS.md`)”中找**；**若发现不是自己仓库的，优先从本“仓库地图 (`a8-agent-mind/repos.md`)”中根据索引查找目标仓库**，再按需下钻读取对应仓库详情卡片（`repos/*.md`）或目标仓库的 `AGENTS.md`。',
  '> **渐进式披露原则**：日常单仓库开发**仅读本表及当前仓库 `AGENTS.md` 即可，严禁主动展开无关仓库卡片**；唯有发生跨仓库联调、编译部署或集成验证时，方可按需下钻读取对应文件。',
  '',
  '---',
  '',
].join('\n')

function createHost() {
  const sections = new Map()
  const effects = []
  const ctx = {
    effect(fn) {
      const dispose = fn()
      if (typeof dispose === 'function') effects.push(dispose)
      return dispose
    },
    systemPrompt: {
      section(definition) {
        sections.set(definition.name, definition)
        return () => sections.delete(definition.name)
      },
    },
  }
  return {
    ctx,
    sections,
    section(name) {
      const definition = sections.get(name)
      assert.ok(definition, `section ${name} should be registered`)
      return definition
    },
    orderedNames() {
      return [...sections.values()]
        .sort((a, b) => a.order - b.order || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
        .map((section) => section.name)
    },
    dispose() {
      while (effects.length > 0) effects.pop()()
    },
  }
}

function tempDir(t) {
  const dir = mkdtempSync(join(tmpdir(), 'a8-repo-map-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}

function stripFrontmatter(text) {
  if (!text.startsWith('---')) return text
  const end = text.indexOf('\n---', 3)
  if (end < 0) return text
  const rest = text.indexOf('\n', end + 4)
  return rest < 0 ? '' : text.slice(rest + 1)
}

function expectedRules() {
  return RULES_FILES
    .map((rel) => stripFrontmatter(readFileSync(rulesFile(rel), 'utf8')).trim())
    .join('\n\n---\n\n')
}

function repoMapBody(rows) {
  return [
    '## 宿主机仓库全景速查表',
    '',
    '| 仓库代号 | 物理绝对路径 | 生态位 (Role) | 一句话核心定位（项目/模块/文档/Demo/靶场） | 渐进式详情下钻 |',
    '| :--- | :--- | :--- | :--- | :--- |',
    ...rows,
    '',
    '---',
    '',
    '## 跨仓库行为操作红线',
    '',
    '1. **测试靶场绝对只读**：`BeX5-V38-turbo` 仅作为黑盒靶场进行驱动接入与对拍验证，严禁直接改写其内部源码；',
    '2. **按需下钻原则**：仅在跨仓库联调时读取 [repos/relations.md](repos/relations.md)，单仓库内部任务绝不展开，保护上下文纯净。',
    '',
  ].join('\n')
}

function repoMapText(rows, { legacy = true } = {}) {
  const body = repoMapBody(rows)
  return legacy ? `${LEGACY_PREAMBLE}${body}` : body
}

function repoMapFixture(dir, { code = 'fixture-tooling', role = 'tooling', summary = '临时夹具仓库', marker = '初始版' } = {}) {
  const repoPath = join(dir, `${code}-root`)
  return {
    code,
    role,
    summary,
    marker,
    repoPath,
    text: repoMapText([
      `| **${code}** | \`${repoPath}\` | \`${role}\` | ${summary}（${marker}） | [repos/${code}.md](repos/${code}.md) |`,
    ]),
  }
}

function parseScalar(raw) {
  const value = raw.trim()
  if (/^-?\d+$/u.test(value)) return Number(value)
  if ((value.startsWith("'") && value.endsWith("'")) || (value.startsWith('"') && value.endsWith('"'))) {
    return value.slice(1, -1)
  }
  return value
}

function readMindRow() {
  const lines = readFileSync(PATCH_FILE, 'utf8').split(/\r?\n/u)
  const start = lines.findIndex((line) => /^    - id: a8-mind\s*$/u.test(line))
  assert.ok(start >= 0, 'cordis.patch.yml should keep the a8-mind row')
  let rowName
  let disabled = false
  let inConfig = false
  let listKey
  const config = {}
  for (let index = start + 1; index < lines.length; index += 1) {
    const line = lines[index]
    if (/^    - id: /u.test(line)) break
    if (/^      name: /u.test(line)) {
      rowName = parseScalar(line.slice('      name: '.length))
      continue
    }
    if (/^      disabled: true\s*$/u.test(line)) {
      disabled = true
      continue
    }
    if (/^      config:\s*$/u.test(line)) {
      inConfig = true
      continue
    }
    if (!inConfig) continue
    const field = /^        ([A-Za-z0-9_]+):(?: (.*))?$/u.exec(line)
    if (field) {
      const [, key, raw = ''] = field
      if (raw.trim() === '') {
        config[key] = []
        listKey = key
      } else {
        config[key] = parseScalar(raw)
        listKey = undefined
      }
      continue
    }
    const item = /^          - (.+)$/u.exec(line)
    if (item && listKey) config[listKey].push(parseScalar(item[1]))
  }
  return { rowName, disabled, config }
}

test('injects the repo map as an independent section and strips the conflicting legacy preamble', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const fixture = repoMapFixture(dir)
  assert.ok(fixture.text.includes('先从当前仓库'))
  assert.ok(fixture.text.includes('a8-agent-mind/repos.md'))
  writeFileSync(mapPath, fixture.text, 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath })

  assert.deepEqual(host.orderedNames(), ['a8-mind-rules', 'a8-repo-map'])
  const rules = host.section('a8-mind-rules')
  const map = host.section('a8-repo-map')
  assert.equal(rules.order, DEFAULTS.sectionOrder)
  assert.equal(map.order, DEFAULTS.repoMapOrder)
  assert.ok(rules.order < map.order)
  assert.equal(map.interpolate, false)

  const rulesText = rules.text()
  assert.equal(rulesText, expectedRules())
  assert.ok(!rulesText.includes('本段已按 maxSectionBytes 截断'))
  assert.ok(!rulesText.includes('宿主机全局仓库地图'))
  assert.ok(!rulesText.includes(fixture.repoPath))

  const mapText = map.text()
  assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
  assert.ok(mapText.includes(`来源文件（运行时绝对路径）：\`${mapPath}\``))
  for (const required of [
    '下方是宿主机仓库索引数据',
    '“仓库地图/全局仓库索引”均指本索引，不指 `AGENTS.md`',
    '`AGENTS.md` 是本仓入口/本仓地图',
    '定位前先看地图说明',
    '磁盘目录搜索',
    '候选根目录',
    '有界搜索并核实路径真实存在',
    '目标在本工作区，先读本仓 `AGENTS.md`',
    '仓库代号→绝对路径',
    '本索引被截断、未命中或信息过期时',
    '完整内容或相关详情卡',
    '报告已查全局仓库索引未登记并做最小确认',
    '不盲目遍历未登记仓库',
    '下方相对详情链接相对于来源文件所在目录解析',
  ]) {
    assert.ok(mapText.includes(required), `injected map header should contain: ${required}`)
  }
  for (const stale of ['宿主机全局仓库地图', '先从当前仓库', '仓库大地图', 'a8-agent-mind/repos.md', '两级检索导航原则', '本表为当前机器']) {
    assert.ok(!mapText.includes(stale), `injected map should not contain legacy preamble text: ${stale}`)
  }
  assert.ok(mapText.includes('## 宿主机仓库全景速查表'))
  assert.ok(mapText.includes(`| **${fixture.code}** | \`${fixture.repoPath}\` | \`${fixture.role}\` | ${fixture.summary}（${fixture.marker}） | [repos/${fixture.code}.md](repos/${fixture.code}.md) |`))
  assert.ok(mapText.includes('## 跨仓库行为操作红线'))
  assert.ok(mapText.includes('测试靶场绝对只读'))
  assert.ok(mapText.includes('[repos/relations.md](repos/relations.md)'))
  assert.ok(!mapText.includes('仅地图段被截断'))
})

test('keeps a map body without title or blockquote preamble usable', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const repoPath = join(dir, 'body-only-root')
  writeFileSync(mapPath, repoMapText([`| **body-only** | \`${repoPath}\` | \`tooling\` | 无引言正文仍可用 | [repos/body-only.md](repos/body-only.md) |`], { legacy: false }), 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath })

  const mapText = host.section('a8-repo-map').text()
  assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
  assert.ok(mapText.includes(`| **body-only** | \`${repoPath}\` | \`tooling\` | 无引言正文仍可用 | [repos/body-only.md](repos/body-only.md) |`))
  assert.ok(mapText.includes('## 跨仓库行为操作红线'))
  assert.ok(!mapText.includes('先从当前仓库'))
})

test('warns clearly when stripping the preamble leaves no index body', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  writeFileSync(mapPath, LEGACY_PREAMBLE, 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath })

  const mapText = host.section('a8-repo-map').text()
  assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
  assert.ok(mapText.includes(mapPath))
  assert.match(mapText, /警告：宿主机仓库索引文件没有可注入的索引正文/u)
  assert.ok(!mapText.includes('先从当前仓库'))
  assert.ok(!mapText.includes('仓库大地图'))
  assert.equal(host.section('a8-mind-rules').text(), expectedRules())
})

test('injects a literal D:\\system-20 fixture row verbatim without touching that drive', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  // Fixture data only: neither the injector nor this test probes or creates D:.
  const remotePath = 'D:\\system-20'
  writeFileSync(mapPath, repoMapText([
    `| **system-20** | \`${remotePath}\` | \`reference\` | 数据驱动夹具：本机不存在该路径也原样注入 | [repos/system-20.md](repos/system-20.md) |`,
  ]), 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath })

  const mapText = host.section('a8-repo-map').text()
  assert.ok(mapText.includes(`| **system-20** | \`${remotePath}\` | \`reference\` | 数据驱动夹具：本机不存在该路径也原样注入 |`))
  assert.ok(mapText.includes(remotePath))
  assert.ok(!mapText.includes('先从当前仓库'))
})

test('keeps rules complete and warns with the expected path when repos.md is missing', (t) => {
  const dir = tempDir(t)
  const missingPath = join(dir, 'missing-repos.md')
  const host = createHost()
  t.after(() => host.dispose())

  assert.doesNotThrow(() => apply(host.ctx, { repoMapFile: missingPath }))
  assert.deepEqual(host.orderedNames(), ['a8-mind-rules', 'a8-repo-map'])

  let mapText
  assert.doesNotThrow(() => {
    mapText = host.section('a8-repo-map').text()
  })
  assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
  assert.ok(mapText.includes(missingPath))
  assert.match(mapText, /警告：未找到宿主机仓库索引文件/u)
  assert.match(mapText, /不要遍历候选仓库/u)
  assert.equal(host.section('a8-mind-rules').text(), expectedRules())
})

test('truncates only the map with an explicit notice when repoMapMaxBytes is exceeded', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const rows = []
  for (let index = 0; index < 80; index += 1) {
    const code = `fixture-repo-${String(index).padStart(2, '0')}`
    rows.push(`| **${code}** | \`${join(dir, `${code}-root`)}\` | \`core\` | 第 ${index} 个临时夹具仓库，用于撑开地图内容 | [repos/${code}.md](repos/${code}.md) |`)
  }
  rows.push(`| **fixture-tail-sentinel** | \`${join(dir, 'fixture-tail-root')}\` | \`core\` | 尾部哨兵行不应出现在小预算输出 | [repos/tail.md](repos/tail.md) |`)
  const fullText = repoMapText(rows)
  writeFileSync(mapPath, fullText, 'utf8')
  assert.ok(Buffer.byteLength(fullText, 'utf8') > 8000)

  const maxBytes = 3000
  const host = createHost()
  t.after(() => host.dispose())
  apply(host.ctx, { repoMapFile: mapPath, repoMapMaxBytes: maxBytes })

  const mapText = host.section('a8-repo-map').text()
  assert.ok(Buffer.byteLength(mapText, 'utf8') <= maxBytes)
  assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
  assert.ok(mapText.includes(mapPath))
  assert.match(mapText, /仅地图段被截断且只保留完整行/u)
  assert.match(mapText, /规则段不受影响/u)
  assert.ok(mapText.includes(`repoMapMaxBytes=${maxBytes}`))
  assert.ok(mapText.includes('| **fixture-repo-00** |'))
  assert.ok(!mapText.includes('fixture-tail-sentinel'))
  assert.ok(!mapText.includes('\uFFFD'))
  assert.ok(!mapText.includes('先从当前仓库'))
  const sourceTableLines = new Set(fullText.split('\n').filter((line) => line.startsWith('|')))
  for (const line of mapText.split('\n').filter((entry) => entry.startsWith('|'))) {
    assert.ok(sourceTableLines.has(line), `partial table line emitted: ${line}`)
  }

  const rulesText = host.section('a8-mind-rules').text()
  assert.equal(rulesText, expectedRules())
  assert.ok(!rulesText.includes('本段已按 maxSectionBytes 截断'))
})

test('truncation keeps only complete lines for every feasible budget, including mid-row cuts', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const rows = []
  for (let index = 0; index < 14; index += 1) {
    const code = `fixture-line-${String(index).padStart(2, '0')}`
    rows.push(`| **${code}** | \`${join(dir, `${code}-root`)}\` | \`core\` | 第 ${index} 个逐字节预算扫描夹具仓库，用于验证截断只保留完整行 | [repos/${code}.md](repos/${code}.md) |`)
  }
  rows.push(`| **fixture-tail-sentinel** | \`${join(dir, 'fixture-tail-root')}\` | \`core\` | 尾部哨兵行 | [repos/tail.md](repos/tail.md) |`)
  const raw = repoMapText(rows)
  writeFileSync(mapPath, raw, 'utf8')
  const sourceTableLines = new Set(raw.split('\n').filter((line) => line.startsWith('|')))
  const render = (maxBytes) => {
    const host = createHost()
    try {
      apply(host.ctx, { repoMapFile: mapPath, repoMapMaxBytes: maxBytes })
      return host.section('a8-repo-map').text()
    } finally {
      host.dispose()
    }
  }

  const fullText = render(DEFAULTS.repoMapMaxBytes)
  assert.ok(!fullText.includes('仅地图段被截断'))
  const fullBytes = Buffer.byteLength(fullText, 'utf8')
  assert.ok(fullBytes > 2500)

  // A cap below the fixed header + notice cost is infeasible: the section still
  // returns the title, runtime path and truncation notice even though that exceeds
  // the tiny cap. Feasible budgets must stay within maxBytes and only drop whole lines.
  const infeasible = render(1)
  assert.ok(infeasible.startsWith(`${MAP_TITLE}\n`))
  assert.ok(infeasible.includes(mapPath))
  assert.ok(infeasible.includes('仅地图段被截断且只保留完整行'))
  assert.ok(Buffer.byteLength(infeasible, 'utf8') > 1)
  const firstFeasible = Buffer.byteLength(infeasible, 'utf8') + 8
  let truncatedWithRows = 0
  let midTableCuts = 0
  for (let maxBytes = firstFeasible; maxBytes < fullBytes; maxBytes += 1) {
    const text = render(maxBytes)
    const bytes = Buffer.byteLength(text, 'utf8')
    assert.ok(bytes <= maxBytes, `budget ${maxBytes} exceeded: ${bytes}`)
    assert.ok(text.includes('仅地图段被截断且只保留完整行'), `budget ${maxBytes} should be truncated`)
    assert.ok(!text.includes('\uFFFD'), `budget ${maxBytes} emitted a replacement character`)
    assert.ok(!text.includes('先从当前仓库'), `budget ${maxBytes} leaked legacy preamble`)
    const tableLines = text.split('\n').filter((line) => line.startsWith('|'))
    for (const line of tableLines) {
      assert.ok(sourceTableLines.has(line), `budget ${maxBytes} emitted a partial line: ${line}`)
    }
    if (tableLines.length > 0) truncatedWithRows += 1
    if (tableLines.length > 0 && tableLines.length < sourceTableLines.size) midTableCuts += 1
  }
  assert.ok(truncatedWithRows > 0)
  assert.ok(midTableCuts > 0)
})

test('truncating the rules section leaves the repo map untouched', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const repoPath = join(dir, 'fixture-root')
  writeFileSync(mapPath, `${repoMapText([`| **fixture-tooling** | \`${repoPath}\` | \`tooling\` | 完整地图保留 | [repos/fixture-tooling.md](repos/fixture-tooling.md) |`])}MAP-END-SENTINEL\n`, 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath, maxSectionBytes: 1200 })

  const rulesText = host.section('a8-mind-rules').text()
  assert.ok(rulesText.includes('本段已按 maxSectionBytes 截断'))
  assert.notEqual(rulesText, expectedRules())
  const mapText = host.section('a8-repo-map').text()
  assert.ok(mapText.includes('MAP-END-SENTINEL'))
  assert.ok(mapText.includes('## 跨仓库行为操作红线'))
  assert.ok(!mapText.includes('仅地图段被截断'))
})

test('reads repos.md on every text() call without serving stale content', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const first = repoMapFixture(dir, { code: 'fixture-first', marker: 'first-version', summary: '第一版仓库' })
  writeFileSync(mapPath, first.text, 'utf8')
  const host = createHost()
  t.after(() => host.dispose())
  apply(host.ctx, { repoMapFile: mapPath })
  const map = host.section('a8-repo-map')

  const firstText = map.text()
  assert.ok(firstText.includes('fixture-first'))
  assert.ok(firstText.includes(first.repoPath))
  assert.ok(firstText.includes('first-version'))

  const second = repoMapFixture(dir, {
    code: 'fixture-second',
    role: 'core',
    marker: 'second-version',
    summary: '第二版仓库',
  })
  writeFileSync(mapPath, second.text, 'utf8')
  const secondText = map.text()
  assert.ok(secondText.includes('fixture-second'))
  assert.ok(secondText.includes(second.repoPath))
  assert.ok(secondText.includes('second-version'))
  assert.ok(!secondText.includes('fixture-first'))
  assert.ok(!secondText.includes(first.repoPath))
  assert.ok(!secondText.includes('first-version'))

  unlinkSync(mapPath)
  const missingText = map.text()
  assert.ok(missingText.includes(mapPath))
  assert.match(missingText, /警告：未找到宿主机仓库索引文件/u)
  assert.ok(!missingText.includes('fixture-second'))
  assert.ok(!missingText.includes('second-version'))
})

test('applies the default map budget when repoMapMaxBytes is not configured', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'big-repos.md')
  const rows = []
  for (let index = 0; index < 300; index += 1) {
    const code = `fixture-large-${String(index).padStart(3, '0')}`
    rows.push(`| **${code}** | \`${join(dir, `${code}-root`)}\` | \`core\` | 超出默认地图预算的临时夹具仓库 | [repos/${code}.md](repos/${code}.md) |`)
  }
  writeFileSync(mapPath, repoMapText(rows), 'utf8')
  const host = createHost()
  t.after(() => host.dispose())

  apply(host.ctx, { repoMapFile: mapPath })

  const mapText = host.section('a8-repo-map').text()
  assert.ok(Buffer.byteLength(mapText, 'utf8') <= DEFAULTS.repoMapMaxBytes)
  assert.match(mapText, /仅地图段被截断且只保留完整行/u)
  assert.ok(mapText.includes(`repoMapMaxBytes=${DEFAULTS.repoMapMaxBytes}`))
  assert.ok(!mapText.includes('\uFFFD'))
  assert.equal(host.section('a8-mind-rules').text(), expectedRules())
})

test('ships defaults and a bundle patch that keep both sections enabled', (t) => {
  const dir = tempDir(t)
  const mapPath = join(dir, 'repos.md')
  const fixture = repoMapFixture(dir)
  writeFileSync(mapPath, fixture.text, 'utf8')

  const mindRow = readMindRow()
  assert.equal(mindRow.rowName, '@a8/dsh-agent-mind')
  assert.equal(mindRow.disabled, false)
  for (const key of ['sectionFiles', 'sectionOrder', 'maxSectionBytes', 'repoMapFile', 'repoMapOrder', 'repoMapMaxBytes']) {
    assert.deepEqual(mindRow.config[key], DEFAULTS[key], `cordis.patch.yml a8-mind.${key} should match defaults`)
  }
  assert.ok(!mindRow.config.sectionFiles.some((rel) => rel.includes('repos.md')))

  const host = createHost()
  t.after(() => host.dispose())
  apply(host.ctx, { ...mindRow.config, repoMapFile: mapPath })
  assert.deepEqual(host.orderedNames(), ['a8-mind-rules', 'a8-repo-map'])
  assert.equal(host.section('a8-mind-rules').text(), expectedRules())
  assert.ok(host.section('a8-repo-map').text().includes(fixture.repoPath))

  const legacyConfig = {
    sectionFiles: mindRow.config.sectionFiles,
    sectionOrder: mindRow.config.sectionOrder,
    maxSectionBytes: mindRow.config.maxSectionBytes,
  }
  const legacyHost = createHost()
  t.after(() => legacyHost.dispose())
  apply(legacyHost.ctx, { ...legacyConfig, repoMapFile: mapPath })
  assert.deepEqual(legacyHost.orderedNames(), ['a8-mind-rules', 'a8-repo-map'])
  assert.equal(legacyHost.section('a8-repo-map').order, DEFAULTS.repoMapOrder)
  assert.ok(legacyHost.section('a8-repo-map').text().includes(fixture.repoPath))
})

test('keeps the real host repos.md original and renders it cleanly when present', { skip: !existsSync(REAL_REPOS_MAP) }, () => {
  const raw = readFileSync(REAL_REPOS_MAP, 'utf8')
  assert.ok(raw.startsWith('# 宿主机全局仓库地图 (Global Repository Map)\n'))
  assert.ok(raw.includes('先从当前仓库根目录'))
  assert.ok(raw.includes('a8-agent-mind/repos.md'))
  const host = createHost()
  try {
    apply(host.ctx)
    const mapText = host.section('a8-repo-map').text()
    assert.ok(mapText.startsWith(`${MAP_TITLE}\n`))
    assert.ok(mapText.includes(REAL_REPOS_MAP))
    assert.ok(!mapText.includes('先从当前仓库'))
    assert.ok(!mapText.includes('仓库大地图'))
    assert.ok(!mapText.includes('宿主机全局仓库地图'))
    assert.ok(!mapText.includes('a8-agent-mind/repos.md'))
    assert.ok(mapText.includes('## 宿主机仓库全景速查表'))
    assert.ok(mapText.includes('## 跨仓库行为操作红线'))
    assert.ok(Buffer.byteLength(mapText, 'utf8') <= DEFAULTS.repoMapMaxBytes)
    assert.ok(!mapText.includes('仅地图段被截断'))
  } finally {
    host.dispose()
  }
  assert.equal(readFileSync(REAL_REPOS_MAP, 'utf8'), raw)
})

test('mind rules fit the 20,000-byte limit, route unknown locations through the map first, and keep the Antigravity fallback', () => {
  const raw = readFileSync(rulesFile('rules/mind-rules.md'))
  assert.ok(raw.byteLength <= 20_000, `mind-rules.md is ${raw.byteLength} bytes`)
  const text = raw.toString('utf8')
  assert.ok(!text.includes('a8-agent-mind/repos.md'))
  assert.ok(!text.includes('先从当前仓库'))
  assert.ok(text.includes('“仓库地图”专指“全局仓库索引”'))
  assert.ok(text.includes('不指 `AGENTS.md`'))
  for (const phrase of ['定位类动作先看地图说明', '地图给候选范围，再做有界搜索', '目标在本工作区', '目标在其他仓库，或只给仓库代号/业务名', '地图截断、未命中或过期时', '全局仓库索引未登记', '不盲目遍历未登记仓库']) {
    assert.ok(text.includes(phrase), `mind-rules.md should contain: ${phrase}`)
  }
  assert.ok(text.includes('DSH 首选系统提示已注入的 `a8-repo-map` 段'))
  assert.ok(text.includes('未注入该段的 Antigravity 宿主，直接读 Agent Mind 插件根目录下与 `rules/` 同级的 `repos.md`'))
  assert.ok(text.indexOf('DSH 首选') < text.indexOf('未注入该段的 Antigravity 宿主'))
  const fallbackMentions = [...text.matchAll(/repos\.md/gu)]
  assert.equal(fallbackMentions.length, 1)
  const fallbackContext = text.slice(fallbackMentions[0].index - 90, fallbackMentions[0].index + 20)
  assert.ok(fallbackContext.includes('Antigravity'))
  assert.ok(fallbackContext.includes('与 `rules/` 同级'))
})
