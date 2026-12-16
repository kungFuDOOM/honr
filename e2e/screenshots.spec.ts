import { mkdirSync } from 'node:fs'
import { test, expect } from '@playwright/test'

const viewports = [
  { width: 1280, height: 800, name: '1280x800' },
  { width: 390, height: 844, name: '390x844' },
  { width: 844, height: 390, name: '844x390' },
]

test.beforeAll(() => {
  mkdirSync('docs/screenshots', { recursive: true })
})

for (const viewport of viewports) {
  test(`captures ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await page.goto('/')
    await page.waitForFunction(() => (window.__honr?.getSnapshot().frames ?? 0) > 6)
    await page.screenshot({ path: `docs/screenshots/title-${viewport.name}.png` })

    await page.getByTestId('enter').click()
    await expect(page.getByTestId('select-screen')).toBeVisible()
    await page.screenshot({ path: `docs/screenshots/select-${viewport.name}.png` })

    await page.locator('[data-hero="hoplite"]').click()
    await page.getByTestId('fight').click()
    await page.waitForFunction(() => window.__honr?.getSnapshot().screen === 'fight')
    const beforeFight = await page.evaluate(() => window.__honr?.getSnapshot().frames ?? 0)
    await page.evaluate(() => window.__honr?.holdShowcase())
    await page.waitForFunction((frame) => (window.__honr?.getSnapshot().frames ?? 0) > frame, beforeFight)
    await expect(page.getByTestId('player-stance')).toBeVisible()
    await expect(page.getByTestId('enemy-stance')).toBeVisible()
    await page.screenshot({ path: `docs/screenshots/fight-${viewport.name}.png` })

    await page.evaluate(() => window.__honr?.showcaseImpact('hit'))
    await page.waitForFunction(() => window.__honr?.getSnapshot().callout === 'HIT')
    const beforeHit = await page.evaluate(() => window.__honr?.getSnapshot().frames ?? 0)
    await page.waitForFunction((frame) => (window.__honr?.getSnapshot().frames ?? 0) > frame, beforeHit)
    await page.screenshot({ path: `docs/screenshots/hit-${viewport.name}.png` })
  })
}
