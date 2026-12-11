import { test, expect, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Worlds worth/ })).toBeVisible();
}
const panel = (page: Page) => page.getByRole('dialog', { name: 'Dice roller' });
const trayCount = (page: Page, sides: number) => panel(page).getByRole('listitem').filter({ hasText: `d${sides} count` }).locator('strong');

async function latestRoll(page: Page) {
  const summary = panel(page).getByLabel('Latest roll');
  const values = (await summary.locator('.roll-value').allTextContents()).map(Number);
  const total = Number(await summary.getByLabel('Total').textContent());
  return { values, total };
}

test('dice roller: build a pool, roll, keep history across navigation and refresh, clear', async ({ page }, testInfo) => {
  const errors: string[] = []; page.on('pageerror', e => errors.push(e.message));
  await open(page);

  // Launcher opens the panel; minimize collapses it back.
  await page.getByRole('button', { name: 'Open dice roller' }).click();
  await expect(panel(page)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open dice roller' })).toHaveCount(0);
  await expect(panel(page).getByRole('button', { name: 'Roll', exact: true })).toBeDisabled();

  // Repeated clicks add dice; +/− change counts; zero removes the die.
  for (let i = 0; i < 3; i++) await panel(page).getByRole('button', { name: 'Add d6', exact: true }).click();
  await panel(page).getByRole('button', { name: 'Add d20', exact: true }).click();
  await panel(page).getByRole('button', { name: 'Add d100', exact: true }).click();
  await expect(trayCount(page, 6)).toHaveText('3');
  await panel(page).getByRole('button', { name: 'Increase d6', exact: true }).click();
  await expect(trayCount(page, 6)).toHaveText('4');
  await panel(page).getByRole('button', { name: 'Decrease d6', exact: true }).click();
  await expect(trayCount(page, 6)).toHaveText('3');
  await panel(page).getByRole('button', { name: 'Decrease d100', exact: true }).click();
  await expect(panel(page).getByRole('button', { name: 'Increase d100', exact: true })).toHaveCount(0);

  // Modifier by typing (negative) and by +/−.
  const modifier = panel(page).getByLabel('Modifier value');
  await modifier.fill('-3');
  await panel(page).getByRole('button', { name: 'Increase modifier' }).click();
  await expect(modifier).toHaveValue('-2');
  await panel(page).getByRole('button', { name: 'Decrease modifier' }).click();
  await panel(page).getByRole('button', { name: 'Increase modifier' }).click();
  await expect(modifier).toHaveValue('-2');

  // Roll: individual results and total = sum + modifier.
  await panel(page).getByRole('button', { name: /^Roll 3d6 \+ 1d20 − 2$/ }).click();
  const first = await latestRoll(page);
  expect(first.values).toHaveLength(4);
  first.values.slice(0, 3).forEach(v => { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(6); });
  expect(first.values[3]).toBeGreaterThanOrEqual(1); expect(first.values[3]).toBeLessThanOrEqual(20);
  expect(first.total).toBe(first.values.reduce((a, b) => a + b, 0) - 2);
  await panel(page).getByRole('button', { name: /^Roll \d/ }).click();
  await page.screenshot({ path: testInfo.outputPath('dice-panel.png') });

  // Drag by the toolbar; the panel moves and stays inside the viewport.
  const before = (await panel(page).boundingBox())!;
  const toolbar = panel(page).getByRole('toolbar');
  const grip = (await toolbar.locator('.dice-grip').boundingBox())!;
  await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(200, 150, { steps: 5 });
  await page.mouse.up();
  const moved = (await panel(page).boundingBox())!;
  expect(Math.abs(moved.x - before.x) + Math.abs(moved.y - before.y)).toBeGreaterThan(100);
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  await page.mouse.move(-500, -500, { steps: 5 });
  await page.mouse.up();
  const clamped = (await panel(page).boundingBox())!;
  expect(clamped.x).toBeGreaterThanOrEqual(0);
  expect(clamped.y).toBeGreaterThanOrEqual(0);

  // State survives navigation; history is shown with the same information.
  await page.getByRole('link', { name: 'Settings & backups' }).first().click();
  await expect(trayCount(page, 6)).toHaveText('3');
  await panel(page).getByRole('button', { name: 'Roll history' }).click();
  const entries = panel(page).getByRole('list', { name: 'Past rolls' }).locator(':scope > li');
  await expect(entries).toHaveCount(2);
  await expect(entries.last()).toContainText('3d6 + 1d20 − 2');
  await expect(entries.last().getByLabel('Total')).toHaveText(String(first.total));

  // History persists across a refresh, but the tray does not; then clear it.
  await page.reload();
  await page.getByRole('button', { name: 'Open dice roller' }).click();
  await panel(page).getByRole('button', { name: 'Roll history' }).click();
  await expect(entries).toHaveCount(2);
  await panel(page).getByRole('button', { name: 'Clear history' }).click();
  await expect(entries).toHaveCount(0);
  await expect(panel(page)).toContainText('No rolls yet');
  expect(await page.evaluate(() => localStorage.getItem('frp-campaigner.dice-history'))).toBeNull();

  // Clear empties the tray; Escape minimizes and returns focus to the launcher.
  await panel(page).getByRole('button', { name: 'Add d8', exact: true }).click();
  await expect(panel(page).getByRole('list', { name: 'Selected dice' })).toBeVisible();
  await panel(page).getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(panel(page)).toContainText('Pick dice from the toolbar');
  await modifier.focus();
  await page.keyboard.press('Escape');
  await expect(panel(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Open dice roller' })).toBeFocused();
  expect(errors).toEqual([]);
});

test('dice roller works by keyboard and fits a phone screen', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page);
  await page.getByRole('button', { name: 'Open dice roller' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('button', { name: 'Add d2', exact: true })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  const box = (await panel(page).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await panel(page).getByRole('button', { name: /^Roll 2d2$/ }).focus();
  await page.keyboard.press('Enter');
  const { values, total } = await latestRoll(page);
  expect(values).toHaveLength(2);
  values.forEach(v => expect([1, 2]).toContain(v));
  expect(total).toBe(values[0] + values[1]);
  await expect(panel(page).getByRole('button', { name: 'Minimize dice roller' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('dice-mobile.png') });
});
