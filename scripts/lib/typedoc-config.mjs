import path from 'node:path'

const ALLOWED_KEYS = new Set([
  'package',
  'deployPath',
  'entryPoints',
  'description',
])
const PACKAGE_NAME =
  /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const EXACT_VERSION =
  /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/
const DEPLOY_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/

export class TypedocConfigError extends Error {
  constructor(errors) {
    super(
      `Invalid TypeDoc configuration:\n${errors
        .map((error) => `  - ${error}`)
        .join('\n')}`,
    )
    this.name = 'TypedocConfigError'
    this.errors = errors
  }
}

export function isExactVersion(value) {
  return typeof value === 'string' && EXACT_VERSION.test(value)
}

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
  )
}

function normalizeEntryPoint(value, label, errors) {
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${label}: entryPoints 必须是非空字符串`)
    return ''
  }

  const normalized = value.trim().replaceAll('\\', '/').replace(/^\.\//, '')
  if (
    normalized === '.' ||
    normalized === '..' ||
    normalized.startsWith('../') ||
    normalized.startsWith('/') ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.includes('\0')
  ) {
    errors.push(`${label}: entryPoints 必须位于包目录内，收到 "${value}"`)
    return ''
  }

  return normalized
}

/**
 * Validate the external TypeDoc catalog and return a normalized copy.
 * This function is intentionally pure so it can be tested without npm or disk access.
 */
export function validateTypedocConfig(value) {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypedocConfigError(['顶层必须是非空数组'])
  }

  const errors = []
  const deployPaths = new Map()
  const packageNames = new Map()

  const items = value.map((raw, index) => {
    const label = `[${index}]`
    if (!isPlainObject(raw)) {
      errors.push(`${label}: 条目必须是对象`)
      return null
    }

    for (const key of Object.keys(raw)) {
      if (!ALLOWED_KEYS.has(key)) {
        errors.push(`${label}: 未知字段 "${key}"`)
      }
    }

    const { package: packageName, deployPath, entryPoints, description } = raw

    if (typeof packageName !== 'string' || !PACKAGE_NAME.test(packageName)) {
      errors.push(`${label}: package 不是有效的 npm 包名`)
    }

    let normalizedDeployPath = ''
    if (typeof deployPath !== 'string' || deployPath === '') {
      errors.push(`${label}: deployPath 必须是非空字符串`)
    } else {
      const segments = deployPath.split('/')
      if (
        deployPath.includes('\\') ||
        segments.some(
          (segment) =>
            !DEPLOY_SEGMENT.test(segment) ||
            segment === '.' ||
            segment === '..',
        )
      ) {
        errors.push(
          `${label}: deployPath 必须是安全的相对路径片段，收到 "${deployPath}"`,
        )
      } else {
        normalizedDeployPath = segments.join('/')
      }
    }

    const normalizedEntryPoints = []
    if (!Array.isArray(entryPoints) || entryPoints.length === 0) {
      errors.push(`${label}: entryPoints 必须是非空数组`)
    } else {
      for (const [entryIndex, entryPoint] of entryPoints.entries()) {
        const normalized = normalizeEntryPoint(
          entryPoint,
          `${label}.entryPoints[${entryIndex}]`,
          errors,
        )
        if (normalized) {
          normalizedEntryPoints.push(normalized)
        }
      }
    }

    if (description !== undefined && typeof description !== 'string') {
      errors.push(`${label}: description 必须是字符串`)
    }

    if (typeof packageName === 'string') {
      const key = packageName.toLowerCase()
      if (packageNames.has(key)) {
        errors.push(
          `${label}: package "${packageName}" 与 [${packageNames.get(key)}] 重复`,
        )
      } else {
        packageNames.set(key, index)
      }
    }

    if (normalizedDeployPath) {
      const key = normalizedDeployPath.toLowerCase()
      if (deployPaths.has(key)) {
        errors.push(
          `${label}: deployPath "${normalizedDeployPath}" 与 [${deployPaths.get(key)}] 重复`,
        )
      } else {
        deployPaths.set(key, index)
      }
    }

    return {
      package: packageName,
      deployPath: normalizedDeployPath,
      entryPoints: normalizedEntryPoints,
      description: description ?? '',
    }
  })

  if (errors.length > 0) {
    throw new TypedocConfigError(errors)
  }

  return items
}

/**
 * Attach the exact versions from typedoc/package.json to validated entries.
 * Keeping versions in the npm manifest lets Dependabot update the manifest and
 * lockfile together while typedoc-config.json stays focused on paths.
 */
export function attachPackageVersions(config, dependencies) {
  const errors = []
  const withVersions = config.map((item, index) => {
    const version = dependencies?.[item.package]
    if (!isExactVersion(version)) {
      errors.push(
        `[${index}] ${item.package}: typedoc/package.json 的 dependencies 必须精确固定 semver，实际为 ${JSON.stringify(version)}`,
      )
    }
    return { ...item, version }
  })
  if (errors.length > 0) throw new TypedocConfigError(errors)
  return withVersions
}

export function formatPackageSpec(item) {
  return `${item.package}@${item.version}`
}

export function resolvePackageDir(nodeModulesDir, packageName) {
  const root = path.resolve(nodeModulesDir)
  const dir = path.resolve(root, ...packageName.split('/'))
  const relative = path.relative(root, dir)
  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`Package directory escapes node_modules: ${packageName}`)
  }
  return dir
}

export function resolveInside(root, target) {
  const base = path.resolve(root)
  const resolved = path.resolve(base, target)
  const relative = path.relative(base, resolved)
  if (
    relative === '' ||
    relative === '..' ||
    relative.startsWith(`..${path.sep}`) ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`Path escapes its allowed directory: ${target}`)
  }
  return resolved
}
