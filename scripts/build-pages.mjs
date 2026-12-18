#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { buildBooks } from './build-books.mjs'
import { generateTypedoc } from './generate-typedoc.mjs'
import { BOOKS, SITE_ROOT } from './lib/site-model.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')

function findNpmCli() {
  const candidates = [
    process.env.npm_execpath,
    path.join(
      path.dirname(process.execPath),
      'node_modules',
      'npm',
      'bin',
      'npm-cli.js',
    ),
  ].filter(Boolean)
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate
  }
  throw new Error('找不到 npm CLI；请通过 `npm run build:pages` 执行。')
}

export function buildPages({ log = console.log } = {}) {
  const siteDir = path.join(repoRoot, SITE_ROOT)
  const distDir = path.join(repoRoot, 'dist')

  log('清理旧站点输出...')
  fs.rmSync(siteDir, { recursive: true, force: true })

  log('构建 Vue 首页...')
  execFileSync(process.execPath, [findNpmCli(), 'run', 'build'], {
    cwd: repoRoot,
    stdio: 'inherit',
    timeout: 180_000,
  })

  fs.mkdirSync(siteDir, { recursive: true })
  fs.cpSync(distDir, siteDir, { recursive: true })

  const builtBooks = buildBooks({ repoRoot, log })
  for (const book of BOOKS) {
    const source = builtBooks.find((item) => item.sourceDir === book.sourceDir).builtDir
    fs.cpSync(source, path.join(siteDir, book.outputDir), { recursive: true })
    log(`已复制 mdBook: ${book.sourceDir} → ${book.outputDir}`)
  }

  log('\n生成 TypeDoc...')
  generateTypedoc({ repoRoot, outDir: siteDir, log })
  log(`\n站点已汇总到 ${siteDir}。`)
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    buildPages()
  } catch (error) {
    console.error(
      `站点构建失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  }
}
