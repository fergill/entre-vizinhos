import { test, expect } from '@playwright/test';
for (const width of [375, 1280]) {
  test('Demonstração pública sem envio de arquivos em ' + width + 'px', async ({ page }) => {
    await page.setViewportSize({ width, height: 820 });
    const api = [];
    await page.route('**/*', async (route) => {
      const name = new URL(route.request().url()).pathname;
      if (name.startsWith('/api/')) api.push(name);
      if (!/^\/(assets\/[\w.-]+|icon\.svg|cidade\.svg)?$/.test(name)) return route.abort();
      return route.fulfill({ path: 'demo/dist' + (name === '/' ? '/index.html' : name) });
    });
    await page.goto('https://demo.invalid/');
    await page.getByRole('link', { name: 'Meu perfil' }).click();
    await expect(page.getByRole('heading', { name: 'Minhas faturas' })).toBeVisible();
    await page.getByRole('button', { name: 'Novembro' }).click();
    await expect(page.getByText('R$ 565,00')).toBeVisible();
    await expect(page.locator('input[type=file]')).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(page.getByText('R$ 570,00')).toBeVisible();
    await page.getByText('Voltar ao portal').click();
    await page
      .getByRole('navigation', { name: 'Portal' })
      .getByRole('link', { name: 'Indicações', exact: true })
      .click();
    await expect(page.getByText('Veterinária em domicílio', { exact: true }).first()).toBeVisible();
    expect(api).toEqual([]);
  });
}
