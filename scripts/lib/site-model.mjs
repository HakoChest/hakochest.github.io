export const SITE_ROOT = 'site'
export const TYPEDOC_CONFIG = 'typedoc-config.json'

export const BOOKS = Object.freeze([
  {
    sourceDir: 'gxci-book-cn',
    outputDir: 'gxci-cn',
    language: 'zh-CN',
    siteUrl: '/gxci-cn/',
  },
  {
    sourceDir: 'gxci-book-en',
    outputDir: 'gxci-en',
    language: 'en',
    siteUrl: '/gxci-en/',
  },
  {
    sourceDir: 'vielpork-book-cn',
    outputDir: 'vielpork-cn',
    language: 'zh-CN',
    siteUrl: '/vielpork-cn/',
  },
  {
    sourceDir: 'vielpork-book-en',
    outputDir: 'vielpork-en',
    language: 'en',
    siteUrl: '/vielpork-en/',
  },
])

export const ROOT_PAGE = Object.freeze({
  language: 'zh-CN',
  title: "HakoChest's Books",
})

export const ROOT_DOC_FILES = Object.freeze([
  'README.md',
  'AGENTS.md',
  'CONTRIBUTING.md',
  'CHANGELOG.md',
  '.github/PULL_REQUEST_TEMPLATE.md',
])

export const MD_BOOK_TOOLS = Object.freeze({
  mdbook: '0.4.52',
  mermaid: '0.16.2',
  pagetoc: '0.2.2',
})
