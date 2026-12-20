#!/usr/bin/env node

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { TypedocConfigError } from './lib/typedoc-config.mjs'
import {
  checkTypedocUpdates,
  formatUpdateSummary,
} from './lib/typedoc-updates.mjs'

const scriptPath = fileURLToPath(import.meta.url)
const repoRoot = path.resolve(path.dirname(scriptPath), '..')

export function parseCliArgs(argv) {
  const options = { write: false, githubOutput: false, help: false }
  for (const argument of argv) {
    if (argument === '--write') options.write = true
    else if (argument === '--github-output') options.githubOutput = true
    else if (argument === '--help' || argument === '-h') options.help = true
    else throw new Error(`未知参数: ${argument}`)
  }
  return options
}

export function writeGithubOutput(result, outputPath = process.env.GITHUB_OUTPUT) {
  if (!outputPath) {
    throw new Error('--github-output 需要 GITHUB_OUTPUT 环境变量')
  }
  const delimiter = 'TYPEDOC_UPDATE_SUMMARY_EOF'
  fs.appendFileSync(
    outputPath,
    `changed=${result.changed}\nsummary<<${delimiter}\n${result.summary}\n${delimiter}\n`,
  )
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2))
  if (options.help) {
    console.log(
      '用法: node scripts/check-typedoc-updates.mjs [--write] [--github-output]',
    )
    return
  }
  const configPath = path.join(repoRoot, 'typedoc-config.json')
  const result = await checkTypedocUpdates({
    configPath,
    write: options.write,
  })
  console.log(
    `当前固定版本：${result.rawConfig
      .map((item) => `${item.package}@${item.version}`)
      .join('，')}`,
  )
  console.log(
    `npm latest：${Object.entries(result.latestVersions)
      .map(([name, version]) => `${name}@${version}`)
      .join('，')}`,
  )
  console.log(result.summary)
  if (result.changed) {
    console.log(
      options.write
        ? `已更新 ${configPath}`
        : '存在可用更新；传入 --write 才会修改 typedoc-config.json。',
    )
  }
  if (options.githubOutput) {
    writeGithubOutput(result)
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  main().catch((error) => {
    console.error(
      error instanceof TypedocConfigError
        ? error.message
        : `TypeDoc 版本检测失败: ${error instanceof Error ? error.message : String(error)}`,
    )
    process.exitCode = 1
  })
}
