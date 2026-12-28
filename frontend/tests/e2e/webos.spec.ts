import { test, expect } from '@playwright/test';

test.describe('WebOS v2.5 Core Desktop Flows', () => {
  test('boots cleanly into guest desktop and opens Start Menu + Command Palette', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByTestId('desktop')).toBeVisible();
    await expect(page.getByTestId('taskbar')).toBeVisible();

    await page.getByTestId('start-button').click();
    await expect(page.getByTestId('start-menu')).toBeVisible();

    await page.keyboard.press('Control+k');
    await expect(page.getByTestId('command-palette')).toBeVisible();
    await page.keyboard.press('Escape');
  });

  test('switches workspace profiles via taskbar pills', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('workspace-profile-1').click();
    await expect(page.getByTestId('window-text-editor')).toBeVisible();
    await expect(page.getByTestId('window-terminal')).toBeVisible();
  });

  test('opens ARIA and blocks destructive delete behind confirmation dialog', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('desktop-icon-aria').dblclick();
    await expect(page.getByTestId('window-aria')).toBeVisible();

    const input = page.getByPlaceholder(/Ask ARIA/i);
    await input.fill('delete /home/user/Desktop/README.txt');
    await input.press('Enter');
    await expect(page.getByTestId('mcp-confirm-dialog')).toBeVisible();
  });

  test('opens Cloud Apps catalog and renders offline fallback cleanly when Docker is absent', async ({ page }) => {
    await page.goto('/');
    await page.getByTestId('desktop-icon-cloud-apps').dblclick();
    await expect(page.getByTestId('window-cloud-apps')).toBeVisible();
    await page.getByRole('button', { name: /Launch Container/i }).first().click();
    await expect(page.getByTestId('cloud-offline-fallback')).toBeVisible();
  });
});
