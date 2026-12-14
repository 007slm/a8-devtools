/**
 * A8 Agent Mind — DeepSeek Harness host half.
 *
 * Registers one ordered system-prompt section directly from the plugin's
 * canonical rules (`rules/mind-rules.md` + `rules/TOKENS.md`), so Antigravity
 * and DeepSeek Harness share a single source of truth with zero duplicate copy.
 */
import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['systemPrompt']

const PACKAGE_ROOT = realpathSync(fileURLToPath(new URL('.', import.meta.url)))
const SECTION_NAME = 'a8-mind-rules'
const DEFAULTS = {
  sectionFiles: ['rules/mind-rules.md', 'rules/TOKENS.md'],
  sectionOrder: 150,
  maxSectionBytes: 24000,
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

export function apply(ctx, config = {}) {
  const options = { ...DEFAULTS, ...config }
  const pluginRoot = resolvePluginRoot(PACKAGE_ROOT)
  const files = options.sectionFiles.map((rel) => (isAbsolute(rel) ? rel : join(pluginRoot, rel)))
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
}
