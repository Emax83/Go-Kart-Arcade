// Configurazione Playwright: tre dispositivi, tutti su Chromium (in CI si installa solo quello).
import { defineConfig, devices } from '@playwright/test';

const CI = !!process.env.CI;

export default defineConfig({
    testDir: '.',
    fullyParallel: true,
    forbidOnly: CI,
    retries: CI ? 1 : 0,
    workers: CI ? 2 : undefined,
    timeout: 45_000,
    reporter: CI ? [['github'], ['html', { open: 'never' }]] : 'list',
    use: {
        // Nessun server: fixtures.js intercetta le richieste a questo host e serve i file dal disco.
        baseURL: 'http://game.local',
        trace: CI ? 'retain-on-failure' : 'off',
        screenshot: 'only-on-failure'
    },
    projects: [
        { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
        // I profili iPhone usano WebKit per default: forziamo Chromium con le stesse dimensioni e il touch.
        { name: 'iphone-se', use: { ...devices['iPhone SE'], browserName: 'chromium' } },
        { name: 'iphone-13', use: { ...devices['iPhone 13'], browserName: 'chromium' } }
    ]
});
