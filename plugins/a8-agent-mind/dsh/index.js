/**
 * A8 Agent Mind — DeepSeek Harness host half.
 *
 * Registers the plugin's canonical rules (`rules/mind-rules.md` +
 * `rules/TOKENS.md`) and the host repository index (`repos.md`) as two
 * independent ordered system-prompt sections.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['systemPrompt']

const PACKAGE_ROOT = realpathSync(fileURLToPath(new URL('.', import.meta.url)))
const SECTION_NAME = 'a8-mind-rules'
const REPO_MAP_SECTION = 'a8-repo-map'
const REPO_MAP_TITLE = '# 全局仓库索引（跨仓仓库地图）'
export const DEFAULTS = {
  sectionFiles: ['rules/mind-rules.md', 'rules/TOKENS.md'],
  sectionOrder: 150,
  maxSectionBytes: 24000,
  repoMapFile: 'repos.md',
  repoMapOrder: 151,
  repoMapMaxBytes: 12000,
}
const TRUNCATED = '\n\n（本段已按 maxSectionBytes 截断，全文见 plugins/a8-agent-mind/rules/）'

function resolvePluginRoot(startDir) {
  let dir = startDir
  for (let depth = 0; depth < 6; depth += 1) {
    if (existsSync(join(dir, 'rules', 'mind-rules.md'))) return dir
    const parent = dirname(dir)
    if (parent === dir) break
    dir = parent
  }
  throw new Error(`a8-agent-mind: rules/mind-rules.md not found above ${startDir}`)
}

function withoutFrontmatter(text) {
  if (!text.startsWith('---')) return text
  const end = text.indexOf('\n---', 3)
  if (end < 0) return text
  const rest = text.indexOf('\n', end + 4)
  return rest < 0 ? '' : text.slice(rest + 1)
}

function capped(text, maxBytes) {
  const bytes = Buffer.from(text, 'utf8')
  if (bytes.byteLength <= maxBytes) return text
  let cut = bytes.subarray(0, maxBytes).toString('utf8')
  const lastBreak = cut.lastIndexOf('\n')
  if (lastBreak > 0) cut = cut.slice(0, lastBreak)
  return cut.replace(/\uFFFD+$/, '') + TRUNCATED
}

function withoutMapPreamble(raw) {
  const lines = raw.replace(/^\uFEFF/, '').split(/\r?\n/)
  let index = 0
  const skipBlank = () => {
    while (index < lines.length && lines[index].trim() === '') index += 1
  }
  skipBlank()
  if (index < lines.length && /^ {0,3}#\s+/.test(lines[index])) {
    index += 1
    skipBlank()
  }
  while (index < lines.length && /^ {0,3}>/.test(lines[index])) {
    index += 1
    skipBlank()
  }
  while (index < lines.length && (/^ {0,3}(?:-{3,}|\*{3,}|_{3,})\s*$/.test(lines[index]) || lines[index].trim() === '')) {
    index += 1
  }
  return lines.slice(index).join('\n').trimEnd()
}

function wholeLines(text, maxBytes) {
  if (maxBytes <= 0) return ''
  const cut = Buffer.from(text, 'utf8').subarray(0, maxBytes).toString('utf8')
  const lastBreak = cut.lastIndexOf('\n')
  if (lastBreak <= 0) return ''
  return cut.slice(0, lastBreak).trimEnd()
}

function readRepoMap(file, maxBytes) {
  const source = `${REPO_MAP_TITLE}\n\n来源文件（运行时绝对路径）：\`${file}\``
  const header = [
    source,
    '',
    '> 下方是宿主机仓库索引数据。本段所称“仓库地图/全局仓库索引”均指本索引，不指 `AGENTS.md`；`AGENTS.md` 是本仓入口/本仓地图。',
    '> 定位前先看地图说明：准备做磁盘目录搜索、`glob`/`grep`，或查找未知目录、路径、模块、服务实例、运行环境、日志/配置/数据位置，以及用户提到不熟悉的别名/口语位置之前，先查本表和本仓地图的条目说明；用地图给出的路径、别名或详情卡确定候选根目录，再在候选范围内做有界搜索并核实路径真实存在。地图是时点说明，磁盘与当前环境才是真源。',
    '> 查找顺序：目标在本工作区，先读本仓 `AGENTS.md`；目标在其他仓库或只给仓库代号/业务名，先按本表仓库代号→绝对路径定位目标仓库根目录，再读该仓 `AGENTS.md`。本索引被截断、未命中或信息过期时，先读上方来源文件的完整内容或相关详情卡，再在当前工作区/已登记根目录做有界搜索；确实未登记时报告已查全局仓库索引未登记并做最小确认，不盲目遍历未登记仓库。',
    '> 下方相对详情链接相对于来源文件所在目录解析，不相对当前工作区。',
  ].join('\n')
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return `${source}\n\n> 警告：未找到宿主机仓库索引文件。当前无法从全局仓库索引定位其他仓库，请确认该文件已生成或插件安装完整，不要遍历候选仓库。`
    }
    return `${source}\n\n> 警告：读取宿主机仓库索引文件失败（${error?.code ?? error?.message ?? error}）。当前无法从全局仓库索引定位其他仓库，请修复读取问题后重试，不要遍历候选仓库。`
  }
  const body = withoutMapPreamble(raw)
  if (!body) {
    return `${source}\n\n> 警告：宿主机仓库索引文件没有可注入的索引正文（去掉标题与引言后为空），请检查该文件内容。`
  }
  const full = `${header}\n\n${body}`
  if (Buffer.byteLength(full, 'utf8') <= maxBytes) return full
  const notice = `\n\n（地图内容超过 repoMapMaxBytes=${maxBytes}，仅地图段被截断且只保留完整行，规则段不受影响；完整仓库索引见上方来源文件路径）`
  const budget = maxBytes - Buffer.byteLength(header, 'utf8') - Buffer.byteLength(notice, 'utf8') - 2
  const cut = wholeLines(body, budget)
  return `${header}${cut ? `\n\n${cut}` : ''}${notice}`
}

export function apply(ctx, config = {}) {
  const options = { ...DEFAULTS, ...config }
  const pluginRoot = resolvePluginRoot(PACKAGE_ROOT)
  const files = options.sectionFiles.map((rel) => (isAbsolute(rel) ? rel : join(pluginRoot, rel)))
  const repoMapFile = isAbsolute(options.repoMapFile) ? options.repoMapFile : join(pluginRoot, options.repoMapFile)
  const read = () => {
    const parts = files.map((file) => withoutFrontmatter(readFileSync(file, 'utf8')).trim())
    return capped(parts.filter(Boolean).join('\n\n---\n\n'), options.maxSectionBytes)
  }

  let lastGood
  try {
    lastGood = read()
  } catch (error) {
    console.error(`[a8-agent-mind] cannot read rules (${files.join(', ')}): ${error?.message ?? error}`)
    return
  }

  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: SECTION_NAME,
      order: options.sectionOrder,
      text: () => {
        try {
          lastGood = read()
        } catch {
          // A transient read failure keeps the last accepted text: throwing from
          // here would fail the whole model request.
        }
        return lastGood
      },
    }),
  )

  ctx.effect(() =>
    ctx.systemPrompt.section({
      name: REPO_MAP_SECTION,
      order: options.repoMapOrder,
      interpolate: false,
      text: () => readRepoMap(repoMapFile, options.repoMapMaxBytes),
    }),
  )
}
