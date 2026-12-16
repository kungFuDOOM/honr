import { expect, test } from '@playwright/test'

test('a landed attack changes health without console errors', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })

  await page.goto('/')
  await page.waitForFunction(() => (window.__honr?.getSnapshot().frames ?? 0) > 3)
  await page.evaluate(() => window.__honr?.startDuel('normal', 'hoplite'))
  await page.waitForFunction(() => window.__honr?.getSnapshot().screen === 'fight')
  await page.evaluate(() => window.__honr?.primeOpenHit())
  const before = await page.evaluate(() => window.__honr?.getSnapshot().enemyHealth ?? 0)
  await page.evaluate(() => window.__honr?.attack('light'))
  await page.waitForFunction((hp) => (window.__honr?.getSnapshot().enemyHealth ?? 100) < hp, before)
  const after = await page.evaluate(() => window.__honr?.getSnapshot().enemyHealth ?? 0)
  expect(after).toBeLessThan(before)
  expect(errors, errors.join('\n')).toEqual([])
})
