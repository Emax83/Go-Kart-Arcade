/**
 * Fixture condivise.
 *
 * - Serve i file del sito direttamente dal disco intercettando le richieste a http://game.local:
 *   nessun server da avviare, identico in locale e su GitHub Actions.
 * - Blocca e registra ogni richiesta verso altri domini (il sito non deve contattarne).
 * - Fa fallire il test se la pagina genera errori JavaScript.
 */
import { test as base, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.wav': 'audio/wav',
    '.mp3': 'audio/mpeg',
    '.webmanifest': 'application/manifest+json',
    '.txt': 'text/plain'
};

export const test = base.extend({
    page: async ({ page }, use) => {
        const errors = [];
        const external = [];
        page.on('pageerror', e => errors.push(e.message));

        await page.route('**/*', route => {
            const url = new URL(route.request().url());
            if (url.hostname !== 'game.local') {
                external.push(url.hostname);
                return route.abort();
            }
            const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
            const file = path.join(ROOT, rel);
            if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
                return route.fulfill({ status: 404, body: 'not found' });
            }
            return route.fulfill({
                status: 200,
                body: fs.readFileSync(file),
                contentType: TYPES[path.extname(file)] || 'application/octet-stream'
            });
        });

        page.externalRequests = external;
        await use(page);
        expect(errors, 'errori JavaScript nella pagina').toEqual([]);
    }
});

export { expect };

/**
 * Dalla home alla gara: kart, pilota e pista, poi attende la fine del semaforo.
 * Usa /?debug, che espone la partita corrente come window.__game.
 */
export async function goToRace(page, { kart = 1, driver = 0, track = 'monza' } = {}) {
    await page.goto('/?debug');
    // START pulsa all'infinito: per Playwright non è mai "fermo", quindi force.
    await page.locator('#btn-start').click({ force: true });
    await page.locator('.kart-option').nth(kart).click();
    await page.locator('#kart-next').click();
    await page.locator('.driver-option').nth(driver).click();
    await page.locator('#driver-next').click();
    await page.locator(`.track-option[data-track="${track}"]`).click();
    await page.locator('#track-next').click();
    await page.waitForFunction(() => window.__game?.state === 'race', null, { timeout: 10_000 });
}

/** Porta il kart in corsia box poco prima del traguardo e attende la fine della sosta. */
export async function driveIntoPit(page) {
    await page.evaluate(() => {
        const g = window.__game;
        g.distance = g.lapLen - 300;
        g.entities = [];
        g.lx = 100;
    });
    // Tiene il kart nella corsia di destra finché non entra ai box (sterzo e centrifuga lo sposterebbero).
    await page.waitForFunction(() => {
        const g = window.__game;
        if (g.state === 'race' && !(g.pitZone && g.pitZone.checked)) g.lx = 100;
        return g.pitStops > 0 && g.state === 'race';
    }, null, { timeout: 20_000, polling: 50 });
}
