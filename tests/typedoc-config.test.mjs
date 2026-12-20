import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import {
  attachPackageVersions,
  formatPackageSpec,
  isExactVersion,
  resolveInside,
  validateTypedocConfig,
  TypedocConfigError,
} from '../scripts/lib/typedoc-config.mjs'
import {
  normalizeGithubRepository,
  rewriteMissingReadmeLinks,
  sanitizeReadmeForTypedoc,
} from '../scripts/lib/typedoc-readme.mjs'

const validEntry = {
  package: '@example/docs',
  deployPath: 'example-docs',
  entryPoints: ['./index.d.ts'],
}

test('project config is valid and versions come from the dedicated manifest', () => {
  const config = JSON.parse(
    fs.readFileSync(path.resolve('typedoc-config.json'), 'utf8'),
  )
  const manifest = JSON.parse(
    fs.readFileSync(path.resolve('typedoc/package.json'), 'utf8'),
  )
  const items = validateTypedocConfig(config)
  assert.equal(items.length, 2)
  assert.deepEqual(
    items.map((item) => item.package),
    [
      '@osynicite/osynic-osuapi',
      '@osynicite/osynic-osudb',
    ],
  )
  const withVersions = attachPackageVersions(items, manifest.dependencies)
  assert.ok(withVersions.every((item) => isExactVersion(item.version)))
  assert.match(formatPackageSpec(withVersions[0]), /^@osynicite\/osynic-osuapi@/)
  assert.equal(
    formatPackageSpec(withVersions[1]),
    `@osynicite/osynic-osudb@${manifest.dependencies['@osynicite/osynic-osudb']}`,
  )
  assert.deepEqual(items[0].entryPoints, ['osynic_osuapi.d.ts'])
})

test('package versions are attached from exact manifest dependencies without mutation', () => {
  const dependencies = {
    '@example/docs': '1.2.3',
    '@example/db': '0.4.0',
  }
  const items = [
    { ...validEntry },
    { ...validEntry, package: '@example/db', deployPath: 'example-db' },
  ]
  const withVersions = attachPackageVersions(items, dependencies)
  assert.deepEqual(
    withVersions.map(formatPackageSpec),
    ['@example/docs@1.2.3', '@example/db@0.4.0'],
  )
  assert.equal('version' in items[0], false)
  assert.throws(
    () =>
      attachPackageVersions(items, {
        '@example/docs': '^1.2.3',
        '@example/db': '0.4.0',
      }),
    /必须精确固定 semver/,
  )
  assert.throws(() => attachPackageVersions(items, {}), /必须精确固定 semver/)
})

test('validation normalizes safe relative entry points and deploy paths', () => {
  const [item] = validateTypedocConfig([
    {
      ...validEntry,
      deployPath: 'api/example-docs',
      entryPoints: ['./types\\index.d.ts'],
    },
  ])
  assert.equal(item.deployPath, 'api/example-docs')
  assert.deepEqual(item.entryPoints, ['types/index.d.ts'])
  assert.equal(item.description, '')
})

test('validation rejects empty and non-array configs', () => {
  for (const value of [{}, [], null]) {
    assert.throws(() => validateTypedocConfig(value), TypedocConfigError)
  }
})

test('validation rejects missing fields and a moved version field', () => {
  assert.throws(
    () => validateTypedocConfig([{ ...validEntry, version: '1.2.3' }]),
    /未知字段 "version"/,
  )
  assert.throws(
    () => validateTypedocConfig([{ ...validEntry, entryPoints: [] }]),
    /entryPoints 必须是非空数组/,
  )
})

test('validation rejects unsafe packages, deploy paths, and entry points', () => {
  assert.throws(
    () => validateTypedocConfig([{ ...validEntry, package: '@bad; rm -rf /' }]),
    /不是有效的 npm 包名/,
  )
  assert.throws(
    () => validateTypedocConfig([{ ...validEntry, deployPath: '../escape' }]),
    /安全的相对路径片段/,
  )
  assert.throws(
    () =>
      validateTypedocConfig([
        { ...validEntry, entryPoints: ['../../outside.d.ts'] },
      ]),
    /必须位于包目录内/,
  )
  assert.throws(
    () =>
      validateTypedocConfig([
        { ...validEntry, entryPoints: ['C:\\secret\\index.d.ts'] },
      ]),
    /必须位于包目录内/,
  )
})

test('validation rejects duplicate packages and deployment paths', () => {
  assert.throws(
    () => validateTypedocConfig([validEntry, { ...validEntry }]),
    /deployPath.*重复/,
  )
  assert.throws(
    () =>
      validateTypedocConfig([
        validEntry,
        { ...validEntry, package: '@example/other', deployPath: 'EXAMPLE-DOCS' },
      ]),
    /deployPath.*重复/,
  )
  assert.throws(
    () =>
      validateTypedocConfig([
        validEntry,
        { ...validEntry, deployPath: 'other' },
      ]),
    /package.*重复/,
  )
})

test('resolveInside refuses traversal', () => {
  const root = path.resolve('fixture-root')
  assert.throws(() => resolveInside(root, path.join('..', 'outside')), /escapes/)
  assert.throws(() => resolveInside(root, path.resolve('..', 'outside')), /escapes/)
  assert.equal(
    resolveInside(root, path.join('api', 'docs')),
    path.join(root, 'api', 'docs'),
  )
})

test('README rewrite only changes missing local non-image links', () => {
  const exists = (candidate) => candidate.endsWith('present.png')
  const input = [
    '[present](./present.png)',
    '[missing English](./README_EN.md)',
    '<a href="./README_EN.md">English</a>',
    '[![License badge](https://img.shields.io/badge/license-MIT-green)](../LICENSE)',
    '[license](../LICENSE#terms)',
    '![remote](https://example.invalid/image.png)',
  ].join('\n')
  const result = rewriteMissingReadmeLinks(input, {
    packageDir: '/tmp/package',
    repositoryUrl: 'git+https://github.com/example/package.git',
    ref: '0123456789abcdef0123456789abcdef01234567',
    exists,
  })
  assert.match(result.markdown, /\[present\]\(\.\/present\.png\)/)
  assert.match(
    result.markdown,
    /\[missing English\]\(https:\/\/github\.com\/example\/package\/blob\/0123456789abcdef0123456789abcdef01234567\/README_EN\.md\)/,
  )
  assert.match(
    result.markdown,
    /\[license\]\(https:\/\/github\.com\/example\/package\/blob\/0123456789abcdef0123456789abcdef01234567\/LICENSE#terms\)/,
  )
  assert.match(result.markdown, /!\[remote\]\(https:\/\/example\.invalid\/image\.png\)/)
  assert.equal(result.rewrites.length, 4)
  assert.ok(result.rewrites.every(({ to }) => to.startsWith('https://github.com/')))
})

test('repository URLs normalize from common npm forms', () => {
  assert.equal(
    normalizeGithubRepository({ url: 'git+https://github.com/Example/Repo.git' }),
    'https://github.com/Example/Repo',
  )
  assert.equal(
    normalizeGithubRepository('git@github.com:Example/Repo.git'),
    'https://github.com/Example/Repo',
  )
  assert.throws(
    () => normalizeGithubRepository('https://gitlab.com/example/repo'),
    /只支持托管在 GitHub/,
  )
})

test('TypeDoc README sanitizer removes decorative emoji and repairs TOC fragments', () => {
  const input = [
    '# 📚 目录',
    '- [✨ 特性](#-特性)',
    '- [⚠️ 注意](#️-注意)',
    '<a href="#-api-支持">API 支持</a>',
    '# ✨ 特性',
    '```md',
    '# 🚀 code block stays unchanged',
    '```',
  ].join('\n')
  const output = sanitizeReadmeForTypedoc(input)
  assert.match(output, /^# 目录$/m)
  assert.match(output, /\[特性\]\(#特性\)/)
  assert.match(output, /\[注意\]\(#注意\)/)
  assert.match(output, /<a href="#api-支持">API 支持<\/a>/)
  assert.match(output, /^# 特性$/m)
  assert.match(output, /^# 🚀 code block stays unchanged$/m)
})
