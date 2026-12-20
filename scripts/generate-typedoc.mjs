#!/usr/bin/env node

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  attachPackageVersions,
  formatPackageSpec,
  resolveInside,
  resolvePackageDir,
  TypedocConfigError,
  validateTypedocConfig,
} from './lib/typedoc-config.mjs'
import { rewriteReadmeIfNeeded } from './lib/typedoc-readme.mjs'

const scriptPath = fileURLToPath(import.meta.url)
const defaultRepoRoot = path.resolve(path.dirname(scriptPath), '..')
const DEFAULT_TIMEOUT_MS = 180_000
const TYPEDOC_OPTIONS = {
  excludeExternals: false,
  treatWarningsAsErrors: false,
  skipErrorChecking: true,
  commentStyle: 'jsdoc',
  highlightLanguages: ['typescript', 'bash', 'json', 'vue', 'javascript'],
  visibilityFilters: {
    protected: false,
    inherited: false,
    external: true,
  },
}

export function parseCliArgs(argv) {
  const parsed = { configPath: '', outDir: '', help: false }
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index]
    if (argument === '--help' || argument === '-h') {
      parsed.help = true
    } else if (argument === '--config' || argument === '--out') {
      const value = argv[index + 1]
      if (!value) {
        throw new Error(`${argument} 需要一个路径参数`)
      }
      index += 1
      if (argument === '--config') parsed.configPath = value
      else parsed.outDir = value
    } else {
      throw new Error(`未知参数: ${argument}`)
    }
  }
  return parsed
}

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
  throw new Error(
    '找不到 npm CLI；请通过 `npm run build:typedoc` 执行，或检查 Node/npm 安装。',
  )
}

function runNodeCli(script, args, options) {
  execFileSync(process.execPath, [script, ...args], {
    stdio: 'inherit',
    timeout: options.timeoutMs,
    cwd: options.cwd,
  })
}

function assertFile(filePath, label) {
  let stat
  try {
    stat = fs.statSync(filePath)
  } catch {
    throw new Error(`${label} 不存在: ${filePath}`)
  }
  if (!stat.isFile()) {
    throw new Error(`${label} 不是文件: ${filePath}`)
  }
}

/**
 * Install the locked typedoc/ manifest, generate every TypeDoc site, then
 * copy only the completed outputs into `outDir`.
 */
export function generateTypedoc(options = {}) {
  const repoRoot = path.resolve(options.repoRoot ?? defaultRepoRoot)
  const configPath = path.resolve(
    options.configPath ?? path.join(repoRoot, 'typedoc-config.json'),
  )
  const outDir = path.resolve(options.outDir ?? path.join(repoRoot, 'site'))
  const typedocBin = path.resolve(
    options.typedocBin ?? path.join(repoRoot, 'node_modules', 'typedoc', 'bin', 'typedoc'),
  )
  const packagesDir = path.join(repoRoot, 'typedoc')
  const packagesManifestPath = path.join(packagesDir, 'package.json')
  const npmCli = options.npmCli ?? findNpmCli()
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS
  const log = options.log ?? ((message) => console.log(message))

  const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const baseConfig = validateTypedocConfig(rawConfig)
  const packagesManifest = JSON.parse(fs.readFileSync(packagesManifestPath, 'utf8'))
  const config = attachPackageVersions(baseConfig, packagesManifest.dependencies)
  assertFile(npmCli, 'npm CLI')
  assertFile(typedocBin, '本地 TypeDoc 可执行文件')

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'hakochest-typedoc-'))
  const stagingRoot = path.join(tempRoot, 'site')
  const installedNodeModulesDir = path.join(packagesDir, 'node_modules')
  const workingNodeModulesDir = path.join(tempRoot, 'node_modules')
  fs.mkdirSync(stagingRoot, { recursive: true })

  try {
    const packageSpecs = config.map(formatPackageSpec)
    log(`正在使用 typedoc/package-lock.json 安装固定版本：${packageSpecs.join(', ')}`)
    runNodeCli(
      npmCli,
      [
        'ci',
        '--prefix',
        packagesDir,
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
      ],
      { cwd: repoRoot, timeoutMs },
    )

    for (const [index, item] of config.entries()) {
      log(`\n=== [${index + 1}/${config.length}] ${formatPackageSpec(item)} ===`)
      const packageDir = resolvePackageDir(workingNodeModulesDir, item.package)
      const installedPackageDir = resolvePackageDir(
        installedNodeModulesDir,
        item.package,
      )
      if (!fs.existsSync(installedPackageDir)) {
        throw new Error(
          `npm 未安装预期的包目录: ${item.package} (${installedPackageDir})`,
        )
      }
      // Run TypeDoc outside the repository so it cannot pick up the root
      // tsconfig.json, and sanitize only this isolated copy of the README.
      fs.mkdirSync(path.dirname(packageDir), { recursive: true })
      fs.cpSync(installedPackageDir, packageDir, { recursive: true })

      const entryPoints = item.entryPoints.map((entryPoint) => {
        const absoluteEntry = resolveInside(packageDir, entryPoint)
        assertFile(absoluteEntry, `${item.package} 入口`)
        // TypeDoc treats entry points as globs and rejects Windows separators
        // even when the path is absolute.
        return absoluteEntry.split(path.sep).join('/')
      })

      const generatedOut = path.join(stagingRoot, item.deployPath)
      const typedocOptions = {
        ...TYPEDOC_OPTIONS,
        out: generatedOut,
        entryPoints,
      }
      const { readmePath, rewrites } = rewriteReadmeIfNeeded(packageDir)
      if (rewrites.length > 0) {
        log(`已将 ${rewrites.length} 个包内缺失的 README 相对链接指向仓库源码`)
      }
      if (fs.existsSync(readmePath)) {
        assertFile(readmePath, `${item.package} README`)
        typedocOptions.readme = readmePath
      }

      const optionsPath = path.join(tempRoot, `typedoc-${index}.json`)
      fs.writeFileSync(optionsPath, JSON.stringify(typedocOptions, null, 2))
      log('生成 TypeDoc...')
      runNodeCli(typedocBin, ['--options', optionsPath], {
        cwd: packageDir,
        timeoutMs,
      })

      const generatedIndex = path.join(generatedOut, 'index.html')
      assertFile(generatedIndex, `${item.package} TypeDoc 入口页`)
    }

    for (const item of config) {
      const source = path.join(stagingRoot, item.deployPath)
      const target = resolveInside(outDir, item.deployPath)
      fs.rmSync(target, { recursive: true, force: true })
      fs.mkdirSync(path.dirname(target), { recursive: true })
      fs.cpSync(source, target, { recursive: true })
      log(`已写入 ${target}`)
    }

    return config.map((item) => ({
      ...item,
      outputDir: path.join(outDir, item.deployPath),
    }))
  } finally {
    fs.rmSync(tempRoot, { recursive: true, force: true })
  }
}

function main() {
  try {
    const args = parseCliArgs(process.argv.slice(2))
    if (args.help) {
      console.log(
        '用法: node scripts/generate-typedoc.mjs [--config <file>] [--out <directory>]',
      )
      return
    }
    const repoRoot = defaultRepoRoot
    generateTypedoc({
      repoRoot,
      configPath: args.configPath
        ? path.resolve(repoRoot, args.configPath)
        : undefined,
      outDir: args.outDir ? path.resolve(repoRoot, args.outDir) : undefined,
    })
    console.log('\nTypeDoc 生成完成。')
  } catch (error) {
    if (error instanceof TypedocConfigError) {
      console.error(error.message)
    } else {
      console.error(
        `TypeDoc 生成失败: ${error instanceof Error ? error.message : String(error)}`,
      )
    }
    process.exitCode = 1
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === scriptPath) {
  main()
}
