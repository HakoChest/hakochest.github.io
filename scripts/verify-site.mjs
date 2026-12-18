#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { checkSite } from './lib/site-checks.mjs'
import {
  BOOKS,
  ROOT_PAGE,
  SITE_ROOT,
  TYPEDOC_CONFIG,
} from './lib/site-model.mjs'
import { validateTypedocConfig } from './lib/typedoc-config.mjs'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..')

function main() {
  try {
    const rawConfig = JSON.parse(
      fs.readFileSync(path.join(repoRoot, TYPEDOC_CONFIG), 'utf8'),
    )
    const typedoc = validateTypedocConfig(rawConfig)
    const report = checkSite({
      siteDir: path.join(repoRoot, SITE_ROOT),
      books: BOOKS,
      typedocOutputs: typedoc.map((item) => item.deployPath),
      rootPage: ROOT_PAGE,
    })
    if (report.errors.length > 0) {
      console.error(`站点产物校验失败（${report.errors.length} 项）：`)
      for (const error of report.errors) console.error(`  - ${error}`)
      process.exitCode = 1
      return
    }
    console.log(
      `站点产物校验通过：HTML ${report.stats.htmlPages} 页，` +
        `本地链接 ${report.stats.linksChecked} 条，页内锚点 ${report.stats.anchorsChecked} 条，` +
        `重复 id 页面 ${report.stats.duplicateIdPages} 个。`,
    )
  } catch (error) {
    console.error(
      `站点产物校验失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main()
}
