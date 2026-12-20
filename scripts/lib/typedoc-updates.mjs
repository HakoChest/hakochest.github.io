import fs from 'node:fs'
import { isExactVersion, validateTypedocConfig } from './typedoc-config.mjs'

export const DEFAULT_REGISTRY = 'https://registry.npmjs.org'
const SEMVER_RE =
  /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/

function parseSemver(version) {
  const match = SEMVER_RE.exec(version)
  if (!match) throw new Error(`无效的 semver 版本: ${version}`)
  return {
    core: [Number(match[1]), Number(match[2]), Number(match[3])],
    prerelease: match[4] ? match[4].split('.') : [],
  }
}

function comparePrerelease(left, right) {
  if (left.length === 0 && right.length === 0) return 0
  if (left.length === 0) return 1
  if (right.length === 0) return -1
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    if (left[index] === undefined) return -1
    if (right[index] === undefined) return 1
    if (left[index] === right[index]) continue
    const leftNumeric = /^\d+$/.test(left[index])
    const rightNumeric = /^\d+$/.test(right[index])
    if (leftNumeric && rightNumeric) {
      return Number(left[index]) - Number(right[index])
    }
    if (leftNumeric !== rightNumeric) return leftNumeric ? -1 : 1
    return left[index] < right[index] ? -1 : 1
  }
  return 0
}

/**
 * Compare two exact semver versions. Build metadata does not affect precedence.
 * Returns a positive number when left is newer than right.
 */
export function compareSemver(left, right) {
  const a = parseSemver(left)
  const b = parseSemver(right)
  for (let index = 0; index < 3; index += 1) {
    if (a.core[index] !== b.core[index]) {
      return a.core[index] - b.core[index]
    }
  }
  return comparePrerelease(a.prerelease, b.prerelease)
}

export function findTypedocUpdates(config, latestVersions) {
  const lookup = (packageName) =>
    latestVersions instanceof Map
      ? latestVersions.get(packageName)
      : latestVersions[packageName]

  return config.flatMap((item) => {
    const latest = lookup(item.package)
    if (latest === undefined) {
      throw new Error(`缺少 ${item.package} 的 npm latest 版本`)
    }
    if (!isExactVersion(latest)) {
      throw new Error(`${item.package} 的 npm latest 不是精确 semver: ${latest}`)
    }
    return compareSemver(latest, item.version) > 0
      ? [{ package: item.package, from: item.version, to: latest }]
      : []
  })
}

export function applyTypedocUpdates(config, updates) {
  const byPackage = new Map(updates.map((update) => [update.package, update]))
  return config.map((item) => {
    const update = byPackage.get(item.package)
    return update ? { ...item, version: update.to } : { ...item }
  })
}

export function formatUpdateSummary(updates) {
  if (updates.length === 0) return '所有 TypeDoc 外部包已经是 npm latest。'
  return updates
    .map(
      (update) =>
        `- \`${update.package}\`: \`${update.from}\` → \`${update.to}\``,
    )
    .join('\n')
}

export async function fetchLatestVersion(
  packageName,
  {
    fetchImpl = globalThis.fetch,
    registry = DEFAULT_REGISTRY,
    timeoutMs = 15_000,
  } = {},
) {
  if (typeof fetchImpl !== 'function') {
    throw new Error('当前运行环境没有 fetch，无法查询 npm registry')
  }
  const url = `${registry.replace(/\/$/, '')}/${encodeURIComponent(packageName)}/latest`
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(timeoutMs),
  })
  if (!response.ok) {
    throw new Error(
      `查询 ${packageName} 的 npm latest 失败: HTTP ${response.status}`,
    )
  }
  const data = await response.json()
  if (
    typeof data?.name !== 'string' ||
    data.name.toLowerCase() !== packageName.toLowerCase()
  ) {
    throw new Error(
      `npm registry 返回了错误的包名: ${data?.name ?? '(缺失)'}（期望 ${packageName}）`,
    )
  }
  if (!isExactVersion(data.version)) {
    throw new Error(
      `${packageName} 的 npm latest 不是精确 semver: ${data.version}`,
    )
  }
  return data.version
}

export async function checkTypedocUpdates({
  configPath,
  write = false,
  fetchImpl = globalThis.fetch,
  registry = DEFAULT_REGISTRY,
  timeoutMs = 15_000,
}) {
  const rawConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const config = validateTypedocConfig(rawConfig)
  const latestEntries = await Promise.all(
    config.map(async (item) => [
      item.package,
      await fetchLatestVersion(item.package, {
        fetchImpl,
        registry,
        timeoutMs,
      }),
    ]),
  )
  const latestVersions = Object.fromEntries(latestEntries)
  const updates = findTypedocUpdates(config, latestVersions)
  const nextConfig = applyTypedocUpdates(rawConfig, updates)

  if (write && updates.length > 0) {
    fs.writeFileSync(
      configPath,
      `${JSON.stringify(nextConfig, null, 2)}\n`,
    )
  }

  return {
    changed: updates.length > 0,
    written: write && updates.length > 0,
    updates,
    latestVersions,
    rawConfig,
    nextConfig,
    summary: formatUpdateSummary(updates),
  }
}
