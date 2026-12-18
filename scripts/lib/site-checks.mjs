import fs from 'node:fs'
import path from 'node:path'
import { parse } from 'parse5'

const SCHEME_RE = /^[A-Za-z][A-Za-z0-9+.-]*:/
const HTML_EXTENSIONS = new Set(['.html', '.htm'])

function getAttribute(node, name) {
  const attribute = node.attrs?.find((item) => item.name === name)
  return attribute?.value
}

function textContent(node) {
  if (node.nodeName === '#text') return node.value ?? ''
  return (node.childNodes ?? []).map(textContent).join('')
}

export function inspectHtml(html) {
  const document = parse(html)
  const ids = []
  const links = []
  let language = ''
  let title = ''
  let description = ''
  const iconHrefs = []

  const visit = (node) => {
    if (node.tagName) {
      if (node.tagName === 'html') {
        language = getAttribute(node, 'lang') ?? ''
      }
      if (node.tagName === 'title') {
        title = textContent(node).trim()
      }
      if (node.tagName === 'meta' && getAttribute(node, 'name')?.toLowerCase() === 'description') {
        description = getAttribute(node, 'content') ?? ''
      }
      if (
        node.tagName === 'link' &&
        (getAttribute(node, 'rel') ?? '').toLowerCase().split(/\s+/).includes('icon')
      ) {
        const href = getAttribute(node, 'href')
        if (href) iconHrefs.push(href)
      }
      const id = getAttribute(node, 'id')
      if (id) ids.push(id)
      for (const attribute of node.attrs ?? []) {
        if (attribute.name === 'href' || attribute.name === 'src') {
          links.push({
            tag: node.tagName,
            attribute: attribute.name,
            value: attribute.value,
          })
        }
      }
    }
    for (const child of node.childNodes ?? []) visit(child)
    if (node.content?.childNodes) {
      for (const child of node.content.childNodes) visit(child)
    }
  }
  visit(document)

  const counts = new Map()
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1)
  const duplicateIds = [...counts.entries()]
    .filter(([, count]) => count > 1)
    .map(([id]) => id)

  return {
    language,
    title,
    description,
    iconHrefs,
    ids: new Set(ids),
    duplicateIds,
    links,
  }
}

function isInside(root, candidate) {
  const relative = path.relative(root, candidate)
  return (
    relative !== '' &&
    relative !== '..' &&
    !relative.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relative)
  )
}

function listHtmlFiles(directory) {
  const files = []
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name)
      if (entry.isDirectory()) walk(absolute)
      else if (HTML_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        files.push(absolute)
      }
    }
  }
  walk(directory)
  return files
}

function safeDecode(value) {
  try {
    return decodeURIComponent(value)
  } catch {
    return null
  }
}

/**
 * Validate a built static site: required entry pages, page language/title
 * metadata, unique ids, every local href/src, and fragments targeting HTML ids.
 */
export function checkSite({
  siteDir,
  books,
  typedocOutputs,
  rootPage,
}) {
  const root = path.resolve(siteDir)
  const errors = []
  const stats = {
    htmlPages: 0,
    linksChecked: 0,
    anchorsChecked: 0,
    duplicateIdPages: 0,
  }

  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    return {
      errors: [`站点输出目录不存在: ${root}`],
      stats,
    }
  }

  const requiredPages = [
    'index.html',
    ...books.map((book) => `${book.outputDir}/index.html`),
    ...typedocOutputs.map((output) => `${output}/index.html`),
  ]
  for (const relative of requiredPages) {
    const absolute = path.join(root, ...relative.split('/'))
    if (!fs.existsSync(absolute)) {
      errors.push(`缺少必需页面: ${relative}`)
    }
  }

  const htmlFiles = listHtmlFiles(root)
  const inspections = new Map()
  for (const file of htmlFiles) {
    const relative = path.relative(root, file).split(path.sep).join('/')
    let inspection
    try {
      inspection = inspectHtml(fs.readFileSync(file, 'utf8'))
    } catch (error) {
      errors.push(`${relative}: 无法解析 HTML: ${error instanceof Error ? error.message : error}`)
      continue
    }
    stats.htmlPages += 1
    inspections.set(file, inspection)
    if (inspection.duplicateIds.length > 0) {
      stats.duplicateIdPages += 1
      errors.push(
        `${relative}: 重复的 id: ${inspection.duplicateIds.slice(0, 8).join(', ')}`,
      )
    }
  }

  for (const file of htmlFiles) {
    const inspection = inspections.get(file)
    if (!inspection) continue
    const relative = path.relative(root, file).split(path.sep).join('/')

    for (const link of inspection.links) {
      const raw = link.value.trim()
      if (
        raw === '' ||
        raw.startsWith('//') ||
        SCHEME_RE.test(raw)
      ) {
        continue
      }

      const hashIndex = raw.indexOf('#')
      const fragment = hashIndex >= 0 ? raw.slice(hashIndex + 1) : ''
      let targetPart = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw
      const queryIndex = targetPart.indexOf('?')
      if (queryIndex >= 0) targetPart = targetPart.slice(0, queryIndex)

      let target = file
      if (targetPart !== '') {
        const decoded = safeDecode(targetPart)
        if (decoded === null) {
          errors.push(`${relative}: ${link.tag}[${link.attribute}] 含无效百分号编码: ${raw}`)
          continue
        }
        target = decoded.startsWith('/')
          ? path.resolve(root, `.${decoded}`)
          : path.resolve(path.dirname(file), decoded)
        if (target !== root && !isInside(root, target)) {
          errors.push(`${relative}: 本地链接逃出站点目录: ${raw}`)
          continue
        }

        let statsInfo
        try {
          statsInfo = fs.statSync(target)
        } catch {
          errors.push(`${relative}: 本地目标不存在 (${link.tag} ${link.attribute}): ${raw}`)
          continue
        }
        if (statsInfo.isDirectory()) {
          target = path.join(target, 'index.html')
          if (!fs.existsSync(target)) {
            errors.push(`${relative}: 目录缺少 index.html: ${raw}`)
            continue
          }
        }
      }
      stats.linksChecked += 1

      if (!fragment) continue
      const targetExtension = path.extname(target).toLowerCase()
      if (!HTML_EXTENSIONS.has(targetExtension)) continue
      const decodedFragment = safeDecode(fragment)
      if (decodedFragment === null) {
        errors.push(`${relative}: 锚点编码无效: ${raw}`)
        continue
      }
      const targetInspection = inspections.get(target)
      if (!targetInspection) {
        errors.push(`${relative}: 锚点目标不是已解析的 HTML: ${raw}`)
        continue
      }
      stats.anchorsChecked += 1
      if (!targetInspection.ids.has(decodedFragment)) {
        errors.push(`${relative}: 页内锚点不存在: ${raw}`)
      }
    }
  }

  if (rootPage) {
    const rootIndex = path.join(root, 'index.html')
    const inspection = inspections.get(rootIndex)
    if (inspection) {
      if (inspection.language !== rootPage.language) {
        errors.push(
          `index.html: lang 应为 ${rootPage.language}，实际为 ${inspection.language || '(缺失)'}`,
        )
      }
      if (inspection.title !== rootPage.title) {
        errors.push(
          `index.html: title 应为 ${rootPage.title}，实际为 ${inspection.title || '(缺失)'}`,
        )
      }
      if (!inspection.description.trim()) {
        errors.push('index.html: 缺少 meta description')
      }
      if (inspection.iconHrefs.length === 0) {
        errors.push('index.html: 缺少 favicon link')
      }
    }
  }

  for (const book of books) {
    const index = path.join(root, book.outputDir, 'index.html')
    const inspection = inspections.get(index)
    if (!inspection) continue
    if (inspection.language !== book.language) {
      errors.push(
        `${book.outputDir}/index.html: lang 应为 ${book.language}，实际为 ${inspection.language || '(缺失)'}`,
      )
    }
  }

  return { errors: [...new Set(errors)], stats }
}
