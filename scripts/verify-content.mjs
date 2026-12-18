#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { parseAllDocuments } from 'yaml'
import {
  analyzeBookContent,
  checkLocalLinks,
  checkProseRules,
} from './lib/content.mjs'
import {
  BOOKS,
  ROOT_DOC_FILES,
  TYPEDOC_CONFIG,
} from './lib/site-model.mjs'
import { validateTypedocConfig } from './lib/typedoc-config.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')

function posixRelative(root, file) {
  return path.relative(root, file).split(path.sep).join('/')
}

function listFiles(directory, predicate = () => true) {
  if (!fs.existsSync(directory)) return []
  const files = []
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const absolute = path.join(current, entry.name)
      if (entry.isDirectory()) walk(absolute)
      else if (predicate(absolute)) files.push(absolute)
    }
  }
  walk(directory)
  return files
}

function validateIssueForm(data, relative) {
  const errors = []
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return [`${relative}: YAML 顶层必须是对象`]
  }

  const filename = path.basename(relative)
  if (filename === 'config.yml') {
    if (typeof data.blank_issues_enabled !== 'boolean') {
      errors.push(`${relative}: blank_issues_enabled 必须是布尔值`)
    }
    if (!Array.isArray(data.contact_links) || data.contact_links.length === 0) {
      errors.push(`${relative}: contact_links 必须是非空数组`)
    } else {
      for (const [index, link] of data.contact_links.entries()) {
        if (
          typeof link?.name !== 'string' ||
          typeof link?.about !== 'string' ||
          typeof link?.url !== 'string' ||
          !link.url.startsWith('https://')
        ) {
          errors.push(`${relative}: contact_links[${index}] 必须包含 name/about 与 https URL`)
        }
      }
    }
    return errors
  }

  if (typeof data.name !== 'string' || !data.name.trim()) {
    errors.push(`${relative}: 缺少 name`)
  }
  if (typeof data.description !== 'string' || !data.description.trim()) {
    errors.push(`${relative}: 缺少 description`)
  }
  if (!Array.isArray(data.body) || data.body.length === 0) {
    errors.push(`${relative}: body 必须是非空数组`)
    return errors
  }

  const ids = new Set()
  const supportedTypes = new Set(['markdown', 'input', 'textarea', 'dropdown', 'checkboxes'])
  for (const [index, field] of data.body.entries()) {
    const label = `${relative}: body[${index}]`
    if (!field || typeof field !== 'object') {
      errors.push(`${label} 必须是对象`)
      continue
    }
    if (!supportedTypes.has(field.type)) {
      errors.push(`${label} 不支持的 type: ${field.type}`)
    }
    if (!field.attributes || typeof field.attributes !== 'object') {
      errors.push(`${label} 缺少 attributes`)
      continue
    }
    if (field.type === 'markdown') {
      if (typeof field.attributes.value !== 'string' || !field.attributes.value.trim()) {
        errors.push(`${label} markdown 缺少 value`)
      }
      continue
    }
    if (typeof field.id !== 'string' || !/^[a-z][a-z0-9_-]*$/.test(field.id)) {
      errors.push(`${label} id 不合法: ${field.id}`)
    } else if (ids.has(field.id)) {
      errors.push(`${label} id 重复: ${field.id}`)
    } else {
      ids.add(field.id)
    }
    if (typeof field.attributes.label !== 'string' || !field.attributes.label.trim()) {
      errors.push(`${label} 缺少 label`)
    }
    if (field.validations !== undefined) {
      if (
        !field.validations ||
        typeof field.validations !== 'object' ||
        (field.validations.required !== undefined &&
          typeof field.validations.required !== 'boolean')
      ) {
        errors.push(`${label} validations.required 必须是布尔值`)
      }
    }
    if (field.type === 'dropdown' || field.type === 'checkboxes') {
      const options = field.attributes.options
      if (!Array.isArray(options) || options.length === 0) {
        errors.push(`${label} options 必须是非空字符串数组`)
      } else if (field.type === 'dropdown') {
        if (options.some((option) => typeof option !== 'string' || !option.trim())) {
          errors.push(`${label} dropdown options 必须是非空字符串数组`)
        }
      } else {
        const validCheckboxOption = (option) =>
          (typeof option === 'string' && option.trim() !== '') ||
          (option &&
            typeof option === 'object' &&
            typeof option.label === 'string' &&
            option.label.trim() !== '' &&
            (option.required === undefined ||
              typeof option.required === 'boolean'))
        if (options.some((option) => !validCheckboxOption(option))) {
          errors.push(
            `${label} checkboxes options 必须是字符串或带 label 的选项对象`,
          )
        }
      }
    }
  }
  return errors
}

function validateYamlFiles(errors, root = repoRoot) {
  const githubDir = path.join(root, '.github')
  const yamlFiles = listFiles(
    githubDir,
    (file) => /\.(?:ya?ml)$/i.test(file),
  )
  let checked = 0
  for (const file of yamlFiles) {
    const relative = posixRelative(root, file)
    const documents = parseAllDocuments(fs.readFileSync(file, 'utf8'))
    checked += 1
    if (documents.length === 0) {
      errors.push(`${relative}: YAML 为空`)
      continue
    }
    for (const document of documents) {
      if (document.errors.length > 0) {
        for (const yamlError of document.errors) {
          errors.push(`${relative}: YAML 解析失败: ${yamlError.message}`)
        }
        continue
      }
      if (relative.startsWith('.github/ISSUE_TEMPLATE/') && relative.endsWith('.yml')) {
        errors.push(...validateIssueForm(document.toJS(), relative))
      }
    }
  }
  return checked
}

export function verifyContent({ root = repoRoot } = {}) {
  const errors = []
  const results = []

  for (const book of BOOKS) {
    const srcDir = path.join(root, book.sourceDir, 'src')
    if (!fs.existsSync(srcDir)) {
      errors.push(`${book.sourceDir}: 缺少 src 目录`)
      continue
    }
    const entries = listFiles(srcDir)
    const allFiles = new Set(
      entries.map((file) => posixRelative(srcDir, file)),
    )
    const files = new Map()
    for (const file of entries) {
      if (path.extname(file).toLowerCase() === '.md') {
        files.set(posixRelative(srcDir, file), fs.readFileSync(file, 'utf8'))
      }
    }
    const result = analyzeBookContent({
      files,
      exists: (relative) => allFiles.has(relative),
    })
    errors.push(...result.errors.map((error) => `${book.sourceDir}: ${error}`))
    results.push({
      sourceDir: book.sourceDir,
      pages: result.pages.length,
      markdownFiles: files.size,
    })
  }

  const rootDocs = new Set(ROOT_DOC_FILES)
  for (const file of listFiles(
    path.join(root, '.github'),
    (candidate) => candidate.toLowerCase().endsWith('.md'),
  )) {
    rootDocs.add(posixRelative(root, file))
  }
  let rootDocCount = 0
  for (const relative of [...rootDocs].sort()) {
    const absolute = path.join(root, ...relative.split('/'))
    if (!fs.existsSync(absolute)) continue
    rootDocCount += 1
    const markdown = fs.readFileSync(absolute, 'utf8')
    errors.push(...checkProseRules(markdown, relative))
    errors.push(
      ...checkLocalLinks({
        relativeFile: relative,
        markdown,
        exists: (target) =>
          fs.existsSync(path.join(root, ...target.split('/'))),
      }),
    )
  }

  const typedocPath = path.join(root, TYPEDOC_CONFIG)
  try {
    validateTypedocConfig(
      JSON.parse(fs.readFileSync(typedocPath, 'utf8')),
    )
  } catch (error) {
    errors.push(
      `${TYPEDOC_CONFIG}: ${error instanceof Error ? error.message : String(error)}`,
    )
  }

  // YAML validation is rooted at the repository containing this checkout.
  const yamlErrors = []
  const yamlCount = validateYamlFiles(yamlErrors, root)
  errors.push(...yamlErrors)

  return {
    errors: [...new Set(errors)],
    results,
    rootDocCount,
    yamlCount,
  }
}

function main() {
  const report = verifyContent()
  if (report.errors.length > 0) {
    console.error(`内容校验失败（${report.errors.length} 项）：`)
    for (const error of report.errors) console.error(`  - ${error}`)
    process.exitCode = 1
    return
  }
  console.log(
    `内容校验通过：${report.results
      .map((result) => `${result.sourceDir}=${result.pages}页`)
      .join('，')}；根级/模板文档 ${report.rootDocCount} 份；YAML ${report.yamlCount} 个。`,
  )
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
