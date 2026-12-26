import { defineConfig } from '@playwright/test';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default defineConfig({
  testDir: './tests',
  // 产物目录放到系统临时目录（本机题包落在 /mnt/c 的 drvfs 上，Chromium 下载写 drvfs 会被取消）
  outputDir: join(tmpdir(), 'pw-10716-artifacts'),
  timeout: 60_000,
  retries: 2, // 本机可能同时跑多个实例的构建/测试，偶发慢盘/下载抖动允许重试 2 次
  workers: 1,
  reporter: [['line']],
  use: {
    baseURL: 'http://127.0.0.1:4381',
    viewport: { width: 1280, height: 800 },
    headless: true,
  },
  webServer: {
    command: 'npm run preview',
    url: 'http://127.0.0.1:4381',
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
