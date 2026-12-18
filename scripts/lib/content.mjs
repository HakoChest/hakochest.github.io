import path from 'node:path'

const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u
const SCHEME_RE = /^[A-Za-z][A-Za-z0-9+.-]*:/
const LINK_RE =
  /\]\(\s*(<[^>\n]+>|[^)\s]+)(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\s*\)/g

export const SLOP_PATTERNS = Object.freeze([
  { label: 'TODO/FIXME 占位', pattern: /\b(?:TODO|FIXME)\b/ },
  { label: '占位承诺', pattern: /敬请期待|暂无更多安排/ },
  { label: '无证据的“最大速度”保证', pattern: /最大速度/ },
  { label: '无证据的“无畏中断”保证', pattern: /无畏中断/ },
  { label: '无基线的百分比业绩', pattern: /构建时间减少\s*\d+|代码减少\s*\d+\s*%|减少\s*\d+\s*[-–~]\s*\d+\s*%/ },
  { label: '无基线的配额业绩', pattern: /每月节省\s*\d+\+?\s*小时/ },
  { label: '错误拼写 Troubleshoting', pattern: /Troubleshoting/ },
])

/**
 * Remove fenced code blocks while preserving surrounding line structure.
 * Inline code is intentionally kept so docs links in code spans are still data.
 */
export function stripFencedCode(markdown) {
  const output = []
  let fence = null
  for (const line of markdown.replaceAll('\r\n', '\n').split('\n')) {
    const opening = line.trimStart().match(/^(`{3,}|~{3,})/)
    if (opening) {
      const marker = opening[1][0]
      const length = opening[1].length
      if (!fence) {
        fence = { marker, length }
      } else if (marker === fence.marker && length >= fence.length) {
        fence = null
      }
      continue
    }
    if (!fence) output.push(line)
  }
  return output.join('\n')
}

export function isNonLocalTarget(target) {
  const trimmed = target.trim()
  return (
    trimmed === '' ||
    trimmed.startsWith('#') ||
    trimmed.startsWith('//') ||
    SCHEME_RE.test(trimmed)
  )
}

export function extractLinkTargets(markdown) {
  const prose = stripFencedCode(markdown)
  const targets = []
  for (const match of prose.matchAll(LINK_RE)) {
    let target = match[1]
    if (target.startsWith('<') && target.endsWith('>')) {
      target = target.slice(1, -1)
    }
    targets.push(target)
  }
  return targets
}

/**
 * Resolve a Markdown link target relative to a repo-relative POSIX file.
 * Returns null when the target is not a local document or escapes its root.
 */
export function normalizeDocTarget(fromRelativeFile, target) {
  if (isNonLocalTarget(target)) return { skipped: true }
  const from = fromRelativeFile.replaceAll('\\', '/')
  let local = target.trim()
  const hashIndex = local.indexOf('#')
  if (hashIndex >= 0) local = local.slice(0, hashIndex)
  const queryIndex = local.indexOf('?')
  if (queryIndex >= 0) local = local.slice(0, queryIndex)
  if (local === '') return { skipped: true }
  try {
    local = decodeURIComponent(local)
  } catch {
    return { error: `链接包含无效的百分号编码: ${target}` }
  }
  if (local.startsWith('/') || /^[A-Za-z]:/.test(local)) {
    return { error: `本地文档链接必须是相对路径: ${target}` }
  }

  const fromDir = path.posix.dirname(from)
  const normalized = path.posix.normalize(
    from === fromDir ? local : path.posix.join(fromDir, local),
  )
  if (
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized.startsWith('/')
  ) {
    return { error: `链接逃出了文档根目录: ${target}` }
  }
  return { path: normalized }
}

export function checkLocalLinks({ relativeFile, markdown, exists }) {
  const errors = []
  for (const target of extractLinkTargets(markdown)) {
    const resolved = normalizeDocTarget(relativeFile, target)
    if (resolved.skipped) continue
    if (resolved.error) {
      errors.push(`${relativeFile}: ${resolved.error}`)
      continue
    }
    if (!exists(resolved.path)) {
      errors.push(`${relativeFile}: 本地链接目标不存在: ${target}`)
    }
  }
  return errors
}

export function checkProseRules(markdown, label) {
  const errors = []
  const prose = stripFencedCode(markdown)
  if (EMOJI_RE.test(prose)) {
    errors.push(`${label}: 正文包含装饰性 emoji`)
  }
  for (const { label: rule, pattern } of SLOP_PATTERNS) {
    if (pattern.test(prose)) {
      errors.push(`${label}: 命中内容卫生规则「${rule}」`)
    }
  }
  return errors
}

/**
 * Analyze one book from a map of src-relative POSIX paths to contents.
 * `exists` may include non-Markdown assets copied under mdBook's src directory.
 */
export function analyzeBookContent({ files, exists = (relative) => files.has(relative) }) {
  const errors = []
  const summary = files.get('SUMMARY.md')
  if (typeof summary !== 'string') {
    return { errors: ['缺少 SUMMARY.md'], pages: [] }
  }

  const summaryPaths = []
  const seenSummaryPaths = new Set()
  for (const target of extractLinkTargets(summary)) {
    const resolved = normalizeDocTarget('SUMMARY.md', target)
    if (resolved.skipped) continue
    if (resolved.error) {
      errors.push(`SUMMARY.md: ${resolved.error}`)
      continue
    }
    if (!resolved.path.endsWith('.md')) continue
    if (seenSummaryPaths.has(resolved.path)) {
      errors.push(`SUMMARY.md: 页面重复出现: ${resolved.path}`)
      continue
    }
    seenSummaryPaths.add(resolved.path)
    summaryPaths.push(resolved.path)
    if (!files.has(resolved.path)) {
      errors.push(`SUMMARY.md: 指向不存在的页面: ${resolved.path}`)
    }
  }

  errors.push(
    ...checkLocalLinks({
      relativeFile: 'SUMMARY.md',
      markdown: summary,
      exists,
    }),
  )

  for (const [relativeFile, markdown] of files) {
    if (relativeFile === 'SUMMARY.md') continue
    if (!seenSummaryPaths.has(relativeFile)) {
      errors.push(`${relativeFile}: 页面未被 SUMMARY.md 引用`)
    }
    const nonHeadingLines = markdown
      .replaceAll('\r\n', '\n')
      .split('\n')
      .map((line) => line.trim())
      .filter(
        (line) =>
          line !== '' &&
          !/^#{1,6}\s/.test(line) &&
          !/^(`{3,}|~{3,})/.test(line),
      )
    if (nonHeadingLines.length === 0) {
      errors.push(`${relativeFile}: 只有标题或空内容（占位页）`)
    }
    errors.push(...checkProseRules(markdown, relativeFile))
    errors.push(
      ...checkLocalLinks({ relativeFile, markdown, exists }),
    )
  }

  for (const relativeFile of summaryPaths) {
    if (!files.has(relativeFile)) continue
    const markdown = files.get(relativeFile)
    // Pages missing from SUMMARY are already reported above. Pages that are
    // linked from SUMMARY have had their links checked in the loop.
    if (typeof markdown !== 'string') {
      errors.push(`${relativeFile}: 页面内容不是文本`)
    }
  }

  return { errors: [...new Set(errors)], pages: summaryPaths }
}
