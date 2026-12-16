import { test as base, expect } from '@playwright/test';
import { startLab } from '../../micro/lab.mjs';
export const button = (p, name) => p.getByRole('button', { name, exact: true });
export const section = (p, name) =>
  p.getByRole('navigation').getByRole('link', { name, exact: true }).click();
export async function login(p, origin, code) {
  await p.goto(origin);
  await p.getByLabel('Seu código de acesso').fill(code);
  await button(p, 'Entrar na comunidade').click();
  await expect(button(p, 'Sair')).toBeVisible();
}
export const test = base.extend({
  portal: async ({}, use) => {
    const lab = await startLab();
    try {
      await use(lab);
    } finally {
      await lab.dispose();
    }
  },
  admin: async ({ page, portal }, use) => {
    await login(page, portal.origin, portal.admin);
    await use(page);
  },
  resident: async ({ browser, portal }, use) => {
    const page = await browser.newPage();
    try {
      await login(page, portal.origin, portal.resident);
      await use(page);
    } finally {
      await page.close();
    }
  },
});
export { expect };
