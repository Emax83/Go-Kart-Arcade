// Layout: regressioni grafiche già incontrate su telefono, verificate con le posizioni degli elementi.
import { test, expect, goToRace } from './fixtures.js';

/** Rettangolo di un elemento in pixel CSS. */
const box = (page, selector) => page.locator(selector).first().boundingBox();

test('home: pulsanti audio su due righe stabili e footer senza sovrapposizioni', async ({ page }) => {
    await page.goto('/');
    const buttons = page.locator('#welcome .audio-controls button');
    await expect(buttons).toHaveCount(4);

    const tops = [];
    for (let i = 0; i < 4; i++) tops.push(Math.round((await buttons.nth(i).boundingBox()).y));
    // AUDIO su una riga, le tre musiche insieme sulla riga sotto
    expect(tops[1]).toBeGreaterThan(tops[0]);
    expect(new Set(tops.slice(1)).size).toBe(1);

    const audio = await box(page, '#welcome .audio-controls');
    const footer = await box(page, '.madeby');
    expect(footer.y, 'il footer non deve coprire i pulsanti audio').toBeGreaterThanOrEqual(audio.y + audio.height);
});

test('gioco: il pulsante pausa sta sotto il pannello dell\'HUD', async ({ page }) => {
    await goToRace(page);
    const hudH = await page.evaluate(() => window.__game.hudH);
    expect(hudH).toBeGreaterThan(0);
    const pause = await box(page, '#pause-btn');
    expect(pause.y, 'il pulsante pausa non deve coprire l\'HUD').toBeGreaterThanOrEqual(hudH);
});

test('gioco: i comandi touch ci sono solo sui dispositivi touch', async ({ page, isMobile }) => {
    await goToRace(page);
    const controls = page.locator('.controls');
    if (isMobile) await expect(controls).toBeVisible();
    else await expect(controls).toBeHidden();
});
