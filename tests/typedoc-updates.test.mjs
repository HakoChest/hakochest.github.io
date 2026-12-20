import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import {
  applyTypedocUpdates,
  checkTypedocUpdates,
  compareSemver,
  fetchLatestVersion,
  findTypedocUpdates,
  formatUpdateSummary,
} from '../scripts/lib/typedoc-updates.mjs'
import { writeGithubOutput } from '../scripts/check-typedoc-updates.mjs'

const config = [
  {
    package: '@example/docs',
    version: '1.2.3',
    deployPath: 'example-docs',
    entryPoints: ['index.d.ts'],
  },
  {
    package: '@example/db',
    version: '0.4.0',
    deployPath: 'example-db',
    entryPoints: ['db.d.ts'],
  },
]

test('semver comparison handles releases and prereleases', () => {
  assert.ok(compareSemver('0.1.13', '0.1.11') > 0)
  assert.equal(compareSemver('1.2.3+build.1', '1.2.3+build.2'), 0)
  assert.ok(compareSemver('1.0.0', '1.0.0-rc.1') > 0)
  assert.ok(compareSemver('1.0.0-beta.2', '1.0.0-beta.1') > 0)
  assert.ok(compareSemver('1.0.0-beta.10', '1.0.0-beta.2') > 0)
  assert.ok(compareSemver('1.0.0-rc.1', '1.0.0-beta.9') > 0)
})

test('only strictly newer exact versions become updates', () => {
  const updates = findTypedocUpdates(config, {
    '@example/docs': '1.2.4',
    '@example/db': '0.4.0',
  })
  assert.deepEqual(updates, [
    { package: '@example/docs', from: '1.2.3', to: '1.2.4' },
  ])
  assert.deepEqual(
    findTypedocUpdates(config, {
      '@example/docs': '1.2.3',
      '@example/db': '0.3.9',
    }),
    [],
  )
  assert.throws(
    () => findTypedocUpdates(config, { '@example/docs': 'latest' }),
    /不是精确 semver/,
  )
})

test('applying updates is pure and preserves unrelated fields', () => {
  const updates = [
    { package: '@example/docs', from: '1.2.3', to: '1.2.4' },
    { package: '@example/db', from: '0.4.0', to: '1.0.0' },
  ]
  const next = applyTypedocUpdates(config, updates)
  assert.equal(next[0].version, '1.2.4')
  assert.equal(next[1].version, '1.0.0')
  assert.equal(next[0].deployPath, 'example-docs')
  assert.equal(config[0].version, '1.2.3')
  assert.match(formatUpdateSummary(updates), /@example\/docs.*1\.2\.3.*1\.2\.4/)
  assert.match(formatUpdateSummary([]), /已经是 npm latest/)
})

test('fetchLatestVersion requests the scoped latest and validates response', async () => {
  const calls = []
  const fetchImpl = async (url, options) => {
    calls.push({ url, options })
    return {
      ok: true,
      status: 200,
      json: async () => ({ name: '@example/docs', version: '2.3.4' }),
    }
  }
  const version = await fetchLatestVersion('@example/docs', { fetchImpl })
  assert.equal(version, '2.3.4')
  assert.equal(
    calls[0].url,
    'https://registry.npmjs.org/%40example%2Fdocs/latest',
  )
  await assert.rejects(
    () =>
      fetchLatestVersion('@example/docs', {
        fetchImpl: async () => ({ ok: false, status: 503 }),
      }),
    /HTTP 503/,
  )
  await assert.rejects(
    () =>
      fetchLatestVersion('@example/docs', {
        fetchImpl: async () => ({
          ok: true,
          status: 200,
          json: async () => ({ name: '@wrong/docs', version: '1.0.0' }),
        }),
      }),
    /错误的包名/,
  )
})

test('checkTypedocUpdates dry-runs by default and writes only with write=true', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hakochest-typedoc-update-'))
  const configPath = path.join(dir, 'typedoc-config.json')
  fs.writeFileSync(configPath, `${JSON.stringify(config, null, 2)}\n`)
  const fetchImpl = async (url) => {
    const isDocs = url.includes('docs')
    return {
      ok: true,
      status: 200,
      json: async () => ({
        name: isDocs ? '@example/docs' : '@example/db',
        version: isDocs ? '1.2.4' : '0.4.1',
      }),
    }
  }
  try {
    const dryRun = await checkTypedocUpdates({ configPath, fetchImpl })
    assert.equal(dryRun.changed, true)
    assert.equal(dryRun.written, false)
    assert.equal(JSON.parse(fs.readFileSync(configPath, 'utf8'))[0].version, '1.2.3')

    const applied = await checkTypedocUpdates({
      configPath,
      fetchImpl,
      write: true,
    })
    assert.equal(applied.written, true)
    const written = JSON.parse(fs.readFileSync(configPath, 'utf8'))
    assert.equal(written[0].version, '1.2.4')
    assert.equal(written[1].version, '0.4.1')

    const unchanged = await checkTypedocUpdates({
      configPath,
      fetchImpl,
      write: true,
    })
    assert.equal(unchanged.changed, false)
    assert.equal(unchanged.written, false)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('GitHub output writes a multiline summary safely', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hakochest-gh-output-'))
  const outputPath = path.join(dir, 'output')
  try {
    writeGithubOutput(
      {
        changed: true,
        summary: '- `@example/docs`: `1.0.0` → `1.0.1`\n- `@example/db`: `2.0.0` → `2.1.0`',
      },
      outputPath,
    )
    const output = fs.readFileSync(outputPath, 'utf8')
    assert.match(output, /^changed=true$/m)
    assert.match(output, /summary<<TYPEDOC_UPDATE_SUMMARY_EOF/)
    assert.match(output, /@example\/db/)
    assert.match(output, /TYPEDOC_UPDATE_SUMMARY_EOF\n$/)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
