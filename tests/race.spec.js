// Gara: avvio, carburante, danni, box, limite di soste, pausa e record.
// I casi limite si raggiungono modificando window.__game (disponibile con /?debug).
import { test, expect, goToRace, driveIntoPit } from './fixtures.js';

test('la gara parte dopo il semaforo e la distanza aumenta', async ({ page }) => {
    await goToRace(page);
    const d0 = await page.evaluate(() => window.__game.distance);
    await page.waitForFunction(d => window.__game.distance > d + 50, d0, { timeout: 10_000 });
    expect(await page.evaluate(() => window.__game.speed)).toBeGreaterThan(0);
});

test('carburante finito: game over con motivo, giri e record della pista salvato', async ({ page }) => {
    await goToRace(page, { track: 'monaco' });
    await page.waitForFunction(() => window.__game.distance > 100, null, { timeout: 10_000 });
    await page.evaluate(() => { window.__game.fuel = 0.01; });

    await expect(page.locator('#gameover-modal')).toHaveClass(/active/, { timeout: 10_000 });
    await expect(page.locator('#go-reason')).toContainText('CARBURANTE');
    await expect(page.locator('#go-laps')).toHaveText('0');

    const rec = await page.evaluate(() => JSON.parse(localStorage.getItem('gokart_record_monaco')));
    expect(rec.distance).toBeGreaterThan(100);

    // Rigioca: nuova partita con le stesse scelte
    await page.locator('#retry-btn').click();
    await expect(page.locator('#gameover-modal')).not.toHaveClass(/active/);
    await expect(page.locator('#game')).toHaveClass(/active/);
});

test('danni al 100%: kart distrutto', async ({ page }) => {
    await goToRace(page);
    await page.evaluate(() => { window.__game.damage = 100; });
    await expect(page.locator('#gameover-modal')).toHaveClass(/active/, { timeout: 10_000 });
    await expect(page.locator('#go-reason')).toContainText('KART DISTRUTTO');
});

test('box: ripara i danni e fa il pieno', async ({ page }) => {
    await goToRace(page);
    await page.evaluate(() => { window.__game.damage = 65; window.__game.fuel = 3; });
    await driveIntoPit(page);

    const g = await page.evaluate(() => ({ damage: window.__game.damage, fuel: window.__game.fuel, pits: window.__game.pitStops }));
    expect(g.pits).toBe(1);
    expect(g.damage).toBeLessThan(1);
    expect(g.fuel).toBeGreaterThan(9.5);
});

test('box: il kart resta visibile anche se si entra subito dopo un urto', async ({ page }) => {
    await goToRace(page);
    // invulnerabilità lunga: deve essere ancora attiva quando il kart si ferma ai box
    await page.evaluate(() => { window.__game.damage = 40; window.__game.invuln = 30; });
    await page.evaluate(() => { const g = window.__game; g.distance = g.lapLen - 300; g.entities = []; g.lx = 100; });
    // Durante la sosta l'invulnerabilità (che fa lampeggiare il kart) deve essere azzerata
    await page.waitForFunction(() => {
        const g = window.__game;
        if (g.state === 'race' && !(g.pitZone && g.pitZone.checked)) g.lx = 100;
        return g.state === 'pit';
    }, null, { timeout: 20_000, polling: 50 });
    expect(await page.evaluate(() => window.__game.invuln)).toBe(0);
});

test('dopo 3 soste la corsia box non si apre più', async ({ page }) => {
    await goToRace(page);
    await page.evaluate(() => {
        const g = window.__game;
        g.pitStops = 3;
        g.distance = g.lapLen - 300;
        g.entities = [];
    });
    // Attende il traguardo del giro: la zona box non deve essere stata creata
    await page.waitForFunction(() => window.__game.lapsSpawned >= 1, null, { timeout: 15_000 });
    expect(await page.evaluate(() => window.__game.pitZone)).toBeNull();
});

test('pausa da tastiera e ripresa', async ({ page, isMobile }) => {
    test.skip(isMobile, 'la tastiera è solo su desktop');
    await goToRace(page);
    await page.keyboard.press('p');
    await expect(page.locator('#pause-modal')).toHaveClass(/active/);
    expect(await page.evaluate(() => window.__game.paused)).toBe(true);

    const t = await page.evaluate(() => window.__game.time);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.__game.time), 'il tempo non avanza in pausa').toBe(t);

    await page.locator('#resume-btn').click();
    await expect(page.locator('#pause-modal')).not.toHaveClass(/active/);
    expect(await page.evaluate(() => window.__game.paused)).toBe(false);
});

test('pausa dal pulsante a schermo', async ({ page }) => {
    await goToRace(page);
    await page.locator('#pause-btn').click();
    await expect(page.locator('#pause-modal')).toHaveClass(/active/);
    await page.locator('#exit-btn').click();
    await expect(page.locator('#welcome')).toHaveClass(/active/);
});
