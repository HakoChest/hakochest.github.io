import { expect, test } from '@playwright/test'

const documentLinks = [
  { label: '中文文档', href: '/gxci-cn/' },
  { label: 'English documentation', href: '/gxci-en/' },
  { label: '中文文档', href: '/vielpork-cn/' },
  { label: 'English documentation', href: '/vielpork-en/' },
  { label: 'TypeDoc reference', href: '/osynic-osuapi/' },
  { label: 'TypeDoc reference', href: '/osynic-osudb/' },
]

const bookPages = [
  { href: '/gxci-cn/', language: 'zh-CN' },
  { href: '/gxci-en/', language: 'en' },
  { href: '/vielpork-cn/', language: 'zh-CN' },
  { href: '/vielpork-en/', language: 'en' },
  { href: '/osynic-osuapi/', language: 'en' },
  { href: '/osynic-osudb/', language: 'en' },
]

function captureBrowserErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`)
  })
  return errors
}

test.beforeEach(async ({ page }) => {
  // Keep browser checks deterministic and offline: external images are replaced
  // with a tiny transparent SVG while all localhost assets load normally.
  await page.route(/^https?:\/\/(?!127\.0\.0\.1(?::\d+)?\/)/, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
    }),
  )
})

test('homepage renders the typed catalog and safe metadata', async ({ page }) => {
  const browserErrors = captureBrowserErrors(page)
  const response = await page.goto('/')
  expect(response?.ok()).toBeTruthy()

  await expect(page).toHaveTitle("HakoChest's Books")
  await expect(page.locator('html')).toHaveAttribute('lang', 'zh-CN')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    "HakoChest's Books",
  )
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    'content',
    /GXCI/,
  )

  const groups = page.locator('[data-doc-group]')
  await expect(groups).toHaveCount(4)
  const actualLinks = await groups.locator('a').evaluateAll((anchors) =>
    anchors.map((anchor) => ({
      label: anchor.textContent.trim(),
      href: anchor.getAttribute('href'),
      rel: anchor.getAttribute('rel'),
    })),
  )
  expect(actualLinks).toEqual(
    documentLinks.map((link) => ({
      ...link,
      rel: 'noopener noreferrer',
    })),
  )

  const blankTargets = page.locator('a[target="_blank"]')
  for (const anchor of await blankTargets.all()) {
    await expect(anchor).toHaveAttribute('rel', /noopener/)
    await expect(anchor).toHaveAttribute('rel', /noreferrer/)
  }

  const favicon = await page.request.get('/favicon.svg')
  expect(favicon.status()).toBe(200)
  expect(favicon.headers()['content-type']).toContain('image/svg+xml')

  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  )
  expect(hasHorizontalOverflow).toBe(false)
  expect(browserErrors).toEqual([])
})

test('skip link is the first keyboard stop and focuses main content', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'keyboard skip-link path is verified in the desktop project')
  const browserErrors = captureBrowserErrors(page)
  await page.goto('/')

  await page.keyboard.press('Tab')
  const skipLink = page.getByRole('link', { name: '跳到主要内容' })
  await expect(skipLink).toBeFocused()
  await expect(skipLink).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/#main-content$/)
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.id))
    .toBe('main-content')
  expect(browserErrors).toEqual([])
})

test('all six document targets load with the expected language', async ({ page }) => {
  const browserErrors = captureBrowserErrors(page)
  for (const entry of bookPages) {
    const response = await page.goto(entry.href)
    expect(response?.ok(), `failed to load ${entry.href}`).toBeTruthy()
    await expect(page.locator('html')).toHaveAttribute('lang', entry.language)
    await expect(page.locator('h1').first()).toBeVisible()
  }
  expect(browserErrors).toEqual([])
})
