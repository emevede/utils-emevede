import { defineConfig, devices } from '@playwright/test';

const puerto = 8121; // distinto del de desarrollo
export default defineConfig({
  testDir: 'pruebas/navegador', fullyParallel: true, reporter: 'list', forbidOnly: Boolean(process.env.CI),
  use: { baseURL: `http://localhost:${puerto}` },
  webServer: { command: 'node herramientas/servidor.js', url: `http://localhost:${puerto}`, env: { PORT: String(puerto) } },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'] },
    { name: 'firefox', use: devices['Desktop Firefox'], testMatch: 'herramientas.spec.js' },
    { name: 'webkit', use: devices['Desktop Safari'], testMatch: 'herramientas.spec.js' },
  ],
});
