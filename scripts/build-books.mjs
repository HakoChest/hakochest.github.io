#!/usr/bin/env node

import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { removeUnloadWorkaround } from './lib/generated-assets.mjs'
import { BOOKS, MD_BOOK_TOOLS } from './lib/site-model.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const defaultRepoRoot = path.resolve(scriptDir, '..')

function toolEnvironment() {
  const cargoHome = process.env.CARGO_HOME ?? path.join(os.homedir(), '.cargo')
  const cargoBin = path.join(cargoHome, 'bin')
  return {
    ...process.env,
    PATH: `${cargoBin}${path.delimiter}${process.env.PATH ?? ''}`,
  }
}

function readVersion(tool, env) {
  try {
    return execFileSync(tool, ['--version'], {
      encoding: 'utf8',
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch (error) {
    throw new Error(
      `无法运行 ${tool}；请先安装 README 中固定版本：${error instanceof Error ? error.message : error}`,
    )
  }
}

export function buildBooks({ repoRoot = defaultRepoRoot, log = console.log } = {}) {
  const env = toolEnvironment()
  const mdbookVersion = readVersion('mdbook', env)
  const mermaidVersion = readVersion('mdbook-mermaid', env)

  if (!mdbookVersion.includes(`v${MD_BOOK_TOOLS.mdbook}`)) {
    throw new Error(
      `需要 mdbook v${MD_BOOK_TOOLS.mdbook}，实际为 "${mdbookVersion}"。` +
        `请运行：cargo install --locked mdbook@${MD_BOOK_TOOLS.mdbook}`,
    )
  }
  if (!mermaidVersion.includes(MD_BOOK_TOOLS.mermaid)) {
    throw new Error(
      `需要 mdbook-mermaid ${MD_BOOK_TOOLS.mermaid}，实际为 "${mermaidVersion}"。` +
        `请运行：cargo install --locked mdbook-mermaid@${MD_BOOK_TOOLS.mermaid}`,
    )
  }
  log(`使用 ${mdbookVersion} + mdbook-mermaid ${MD_BOOK_TOOLS.mermaid}`)

  for (const book of BOOKS) {
    log(`\n=== 构建 ${book.sourceDir} → ${book.outputDir} ===`)
    execFileSync('mdbook', ['build', book.sourceDir], {
      cwd: repoRoot,
      env,
      stdio: 'inherit',
      timeout: 180_000,
    })
    const bookJsPath = path.join(repoRoot, book.sourceDir, 'book', 'book.js')
    if (fs.existsSync(bookJsPath)) {
      const original = fs.readFileSync(bookJsPath, 'utf8')
      const cleaned = removeUnloadWorkaround(original)
      if (cleaned !== original) {
        fs.writeFileSync(bookJsPath, cleaned)
        log('已移除 mdBook 生成的空 onunload 兼容块（触发 Chromium console error）')
      }
    }
  }

  return BOOKS.map((book) => ({
    ...book,
    builtDir: path.join(repoRoot, book.sourceDir, 'book'),
  }))
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    buildBooks()
  } catch (error) {
    console.error(
      `mdBook 构建失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  }
}
