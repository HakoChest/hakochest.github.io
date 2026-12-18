import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { checkSite, inspectHtml } from '../scripts/lib/site-checks.mjs'

const rootPage = { language: 'zh-CN', title: 'Test Site' }

function createFixture() {
  const siteDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hakochest-site-check-'))
  fs.mkdirSync(path.join(siteDir, 'gxci-cn'), { recursive: true })
  fs.writeFileSync(path.join(siteDir, 'favicon.svg'), '<svg/>')
  fs.writeFileSync(
    path.join(siteDir, 'index.html'),
    [
      '<!doctype html><html lang="zh-CN"><head>',
      '<title>Test Site</title>',
      '<meta name="description" content="Test description">',
      '<link rel="icon" href="/favicon.svg">',
      '</head><body><div id="app"></div></body></html>',
    ].join(''),
  )
  fs.writeFileSync(path.join(siteDir, 'next.html'), '<p id="target">Next</p>')
  fs.writeFileSync(
    path.join(siteDir, 'gxci-cn', 'index.html'),
    [
      '<!doctype html><html lang="zh-CN"><head><title>Book</title></head>',
      '<body><h1 id="top">Book</h1>',
      '<a href="/next.html#target">Next</a>',
      '<a href="/">Root</a>',
      '<a href="https://example.test/">External</a>',
      '<a href="#top">Self</a>',
      '</body></html>',
    ].join(''),
  )
  return siteDir
}

function runCheck(siteDir) {
  return checkSite({
    siteDir,
    books: [{ outputDir: 'gxci-cn', language: 'zh-CN' }],
    typedocOutputs: [],
    rootPage,
  })
}

test('valid fixture passes with links and anchors counted', () => {
  const siteDir = createFixture()
  try {
    const report = runCheck(siteDir)
    assert.deepEqual(report.errors, [])
    assert.equal(report.stats.htmlPages, 3)
    assert.equal(report.stats.duplicateIdPages, 0)
    assert.ok(report.stats.linksChecked >= 4)
    assert.ok(report.stats.anchorsChecked >= 1)
  } finally {
    fs.rmSync(siteDir, { recursive: true, force: true })
  }
})

test('missing files, missing fragments, traversal, and duplicate ids fail', () => {
  const siteDir = createFixture()
  try {
    fs.writeFileSync(
      path.join(siteDir, 'gxci-cn', 'index.html'),
      [
        '<!doctype html><html lang="zh-CN"><head><title>Book</title></head>',
        '<body><h1 id="dup">One</h1><h2 id="dup">Two</h2>',
        '<a href="missing.html">Missing</a>',
        '<a href="/next.html#missing-target">Bad anchor</a>',
        '<a href="../../outside.html">Escape</a>',
        '<a href="https://example.test/">External</a>',
        '</body></html>',
      ].join(''),
    )
    const report = runCheck(siteDir)
    assert.equal(report.stats.duplicateIdPages, 1)
    assert.ok(report.errors.some((error) => error.includes('重复的 id: dup')))
    assert.ok(report.errors.some((error) => error.includes('本地目标不存在') && error.includes('missing.html')))
    assert.ok(report.errors.some((error) => error.includes('页内锚点不存在')))
    assert.ok(report.errors.some((error) => error.includes('逃出站点目录')))
  } finally {
    fs.rmSync(siteDir, { recursive: true, force: true })
  }
})

test('required output pages, book language, and root metadata are enforced', () => {
  const siteDir = createFixture()
  try {
    const report = checkSite({
      siteDir,
      books: [
        { outputDir: 'gxci-cn', language: 'en' },
        { outputDir: 'missing-book', language: 'en' },
      ],
      typedocOutputs: ['missing-typedoc'],
      rootPage: { language: 'en', title: 'Other title' },
    })
    assert.ok(report.errors.some((error) => error.includes('缺少必需页面: missing-book/index.html')))
    assert.ok(report.errors.some((error) => error.includes('缺少必需页面: missing-typedoc/index.html')))
    assert.ok(report.errors.some((error) => error.includes('gxci-cn/index.html: lang 应为 en')))
    assert.ok(report.errors.some((error) => error.includes('index.html: lang 应为 en')))
    assert.ok(report.errors.some((error) => error.includes('index.html: title 应为 Other title')))
  } finally {
    fs.rmSync(siteDir, { recursive: true, force: true })
  }
})

test('HTML scanning ignores href-like strings in scripts and styles', () => {
  const inspection = inspectHtml(
    '<html><head><style>a[href="missing.css"]{}</style></head>' +
      '<body><script>const x = `<a href="missing.html">`</script>' +
      '<a id="ok" href="/real.html">real</a></body></html>',
  )
  assert.deepEqual([...inspection.ids], ['ok'])
  assert.deepEqual(
    inspection.links.map((link) => link.value),
    ['/real.html'],
  )
})
