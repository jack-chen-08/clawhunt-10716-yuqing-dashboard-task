// 截图取证：1280×800 与 768×1024 两档首屏（启动 preview 后运行）
// 用法：node_modules/.bin/tsx ../_build/make_screenshots.ts
import { chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const base = process.env.BASE_URL ?? 'http://127.0.0.1:4381';
const out = resolve(here, '../../evidence');

const browser = await chromium.launch();
for (const [w, h, name] of [
  [1280, 800, '首屏_1280x800.png'],
  [768, 1024, '首屏_768x1024.png'],
] as [number, number, string][]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => document.documentElement.dataset.ready === '1');
  await page.screenshot({ path: resolve(out, name), fullPage: false });
  await ctx.close();
  console.log('shot', name);
}
await browser.close();
