import fs from 'node:fs'
import path from 'node:path'

/**
 * TypeDoc's Markdown renderer keeps emoji in heading ids while its generated
 * navigation strips them. Normalize prose to emoji-free text so heading ids,
 * hand-written TOC links, and generated navigation all agree.
 */
export function sanitizeReadmeForTypedoc(markdown) {
  const output = []
  let fence = null
  for (const line of markdown.replaceAll('\r\n', '\n').split('\n')) {
    const opening = line.trimStart().match(/^(`{3,}|~{3,})/)
    if (opening) {
      const marker = opening[1][0]
      const length = opening[1].length
      if (!fence) fence = { marker, length }
      else if (marker === fence.marker && length >= fence.length) fence = null
      output.push(line)
      continue
    }
    if (fence) {
      output.push(line)
      continue
    }

    let prose = line.replace(
      /(?:[\u{1F300}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D])+[ \t]?/gu,
      '',
    )
    // After emoji removal, fragments that previously began with an emoji now
    // begin with the separator hyphen. Heading slugs no longer contain it.
    prose = prose
      .replace(/\]\(#-([^)\n]+)\)/g, '](#$1)')
      .replace(/(href=["'])#-([^"'\n]+)(["'])/gi, '$1#$2$3')
    output.push(prose)
  }
  return output.join('\n')
}

export function normalizeGithubRepository(repository) {
  const raw =
    typeof repository === 'string' ? repository : repository?.url
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error('package.json 缺少 repository.url，无法修复 README 相对链接')
  }

  const normalized = raw
    .trim()
    .replace(/^git\+/, '')
    .replace(/^git:\/\//, 'https://')
    .replace(/^ssh:\/\/git@github\.com\//, 'https://github.com/')
    .replace(/^git@github\.com:/, 'https://github.com/')
    .replace(/\.git$/, '')
    .replace(/\/$/, '')

  const url = new URL(normalized)
  if (url.protocol !== 'https:' || !['github.com', 'www.github.com'].includes(url.hostname)) {
    throw new Error(`只支持托管在 GitHub 的包仓库: ${raw}`)
  }
  const pathname = url.pathname.replace(/\/$/, '')
  if (!/^\/[^/]+\/[^/]+$/.test(pathname)) {
    throw new Error(`repository.url 不是 GitHub owner/repo: ${raw}`)
  }
  return `${url.origin}${pathname}`
}

/**
 * npm packages often omit repository-relative README targets. Point only
 * missing, non-image local links at the repository commit recorded by npm.
 */
export function rewriteMissingReadmeLinks(
  markdown,
  { packageDir, repositoryUrl, ref = 'HEAD', exists = fs.existsSync },
) {
  const baseUrl = normalizeGithubRepository(repositoryUrl)
  const safeRef = /^[0-9a-f]{7,40}$/i.test(ref) ? ref : 'HEAD'
  const rewrites = []

  const rewriteTarget = (rawTarget) => {
    if (
      rawTarget === '' ||
      rawTarget.startsWith('#') ||
      rawTarget.startsWith('//') ||
      /^[A-Za-z][A-Za-z0-9+.-]*:/.test(rawTarget)
    ) {
      return null
    }

    const hashIndex = rawTarget.indexOf('#')
    const hash = hashIndex >= 0 ? rawTarget.slice(hashIndex) : ''
    const withoutHash =
      hashIndex >= 0 ? rawTarget.slice(0, hashIndex) : rawTarget
    const queryIndex = withoutHash.indexOf('?')
    const query = queryIndex >= 0 ? withoutHash.slice(queryIndex) : ''
    const localPath =
      queryIndex >= 0 ? withoutHash.slice(0, queryIndex) : withoutHash
    if (localPath === '') return null

    let decodedPath = localPath
    try {
      decodedPath = decodeURIComponent(localPath)
    } catch {
      // Keep the original spelling for the filesystem check.
    }
    if (exists(path.resolve(packageDir, decodedPath))) {
      return null
    }

    let repoPath = decodedPath.replaceAll('\\', '/').replace(/^\.\//, '')
    while (repoPath.startsWith('../')) repoPath = repoPath.slice(3)
    if (
      repoPath === '' ||
      repoPath.startsWith('/') ||
      /^[A-Za-z]:/.test(repoPath)
    ) {
      return null
    }

    const encodedPath = repoPath
      .split('/')
      .map((segment) => encodeURIComponent(segment))
      .join('/')
    const url = `${baseUrl}/blob/${safeRef}/${encodedPath}${query}${hash}`
    rewrites.push({ from: rawTarget, to: url })
    return url
  }

  const withMarkdownLinks = markdown.replace(
    /(?<prefix>\]\()(?<target><[^>\n]+>|[^)\s]+)(?<suffix>(?:\s+(?:"[^"\n]*"|'[^'\n]*'))?\))/g,
    (match, prefix, target, suffix) => {
      const rawTarget = target.startsWith('<')
        ? target.slice(1, -1)
        : target
      const url = rewriteTarget(rawTarget)
      return url ? `${prefix}${url}${suffix}` : match
    },
  )

  // Upstream READMEs also contain raw HTML anchors alongside Markdown links.
  const withHtmlLinks = withMarkdownLinks.replace(
    /(\bhref=["'])([^"']+)(["'])/gi,
    (match, prefix, target, suffix) => {
      const url = rewriteTarget(target.trim())
      return url ? `${prefix}${url}${suffix}` : match
    },
  )

  return { markdown: withHtmlLinks, rewrites }
}

export function rewriteReadmeIfNeeded(packageDir) {
  const readmePath = path.join(packageDir, 'README.md')
  if (!fs.existsSync(readmePath)) return { readmePath, rewrites: [] }

  const manifest = JSON.parse(
    fs.readFileSync(path.join(packageDir, 'package.json'), 'utf8'),
  )
  const original = fs.readFileSync(readmePath, 'utf8')
  const sanitized = sanitizeReadmeForTypedoc(original)
  const { markdown, rewrites } = rewriteMissingReadmeLinks(sanitized, {
    packageDir,
    repositoryUrl: manifest.repository,
    ref: manifest.gitHead,
  })
  if (markdown !== original) {
    fs.writeFileSync(readmePath, markdown)
  }
  return { readmePath, rewrites }
}
