/**
 * A8 Agent Mind — DeepSeek Harness host half.
 *
 * Registers one ordered system-prompt section holding the compact red lines in
 * `governance.md`. The full rules stay in `../rules/mind-rules.md` and are read
 * on demand by whoever needs them, so the per-request cost stays bounded.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const inject = ['systemPrompt']

const PACKAGE_ROOT = fileURLToPath(new URL('.', import.meta.url))
const SECTION_NAME = 'a8-mind-rules'
const DEFAULTS = {
  sectionFile: 'governance.md',
  sectionOrder: 150,
  maxSectionBytes: 6000,
}
const TRUNCATED = '\n\n（本段已按 maxSectionBytes 截断，全文见 rules/mind-rules.md）'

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
  const file = join(PACKAGE_ROOT, options.sectionFile)
  const read = () => capped(withoutFrontmatter(readFileSync(file, 'utf8')), options.maxSectionBytes)

  let lastGood
  try {
    lastGood = read()
  } catch (error) {
    console.error(`[a8-agent-mind] cannot read ${file}: ${error?.message ?? error}`)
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
