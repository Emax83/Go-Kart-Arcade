// Home, selezioni, modali informative e privacy tecnica (nessuna richiesta esterna).
import { test, expect } from './fixtures.js';

test('home: logo, START, footer e nessuna richiesta a domini esterni', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.title-logo')).toBeVisible();
    await expect(page.locator('#btn-start')).toBeVisible();
    await expect(page.locator('.footer-links [data-open]')).toHaveText(['Termini e condizioni', 'Privacy', '☕ Dona']);

    // Font locale caricato (niente Google Fonts)
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.fonts.check('16px "Press Start 2P"'))).toBe(true);
    expect(page.externalRequests, 'domini esterni contattati').toEqual([]);
});

test('selezioni: 6 kart, 6 piloti, 6 piste e pulsanti NEXT abilitati solo dopo la scelta', async ({ page }) => {
    await page.goto('/');
    await page.locator('#btn-start').click({ force: true });

    await expect(page.locator('.kart-option')).toHaveCount(6);
    await expect(page.locator('#kart-next')).toBeDisabled();
    await page.locator('.kart-option').first().click();
    await expect(page.locator('#kart-next')).toBeEnabled();
    await page.locator('#kart-next').click();

    await expect(page.locator('.driver-option span')).toHaveText(
        ['SENNA', 'SCHUMY', 'VERSTAPPEN', 'HAMILTON', 'HAKKINEN', 'ANTONELLI']);
    // I caschi sono canvas generati, non immagini
    await expect(page.locator('.driver-option canvas.img-helmet')).toHaveCount(6);
    await expect(page.locator('#driver-next')).toBeDisabled();
    await page.locator('.driver-option').first().click();
    await page.locator('#driver-next').click();

    await expect(page.locator('.track-option')).toHaveCount(6);
    await expect(page.locator('.track-option .track-name')).toContainText(
        ['MONZA', 'MONTECARLO', 'CATALUNYA', 'SUZUKA', 'INTERLAGOS', 'CANADA']);
    await expect(page.locator('#track-next')).toBeDisabled();
});

test('modali: termini, privacy e donazione si aprono e si chiudono', async ({ page }) => {
    await page.goto('/');

    for (const id of ['terms-modal', 'privacy-modal', 'donate-modal']) {
        await page.locator(`[data-open="${id}"]`).click();
        await expect(page.locator(`#${id}`)).toHaveClass(/active/);
        await page.keyboard.press('Escape');
        await expect(page.locator(`#${id}`)).not.toHaveClass(/active/);
    }

    // Chiusura con il pulsante e con un clic sullo sfondo
    await page.locator('[data-open="privacy-modal"]').click();
    await page.locator('#privacy-modal .modal-close').click();
    await expect(page.locator('#privacy-modal')).not.toHaveClass(/active/);
    await page.locator('[data-open="donate-modal"]').click();
    await page.mouse.click(3, 3);
    await expect(page.locator('#donate-modal')).not.toHaveClass(/active/);
});

test('privacy e donazioni: titolare, contatto e link PayPal corretti', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#privacy-modal')).toContainText('Emanuele Mignano');
    await expect(page.locator('#privacy-modal a[href="mailto:admin@emax83dev.it"]').first()).toBeAttached();

    const links = page.locator('.donate-btn');
    await expect(links).toHaveCount(2);
    await expect(links.nth(0)).toHaveAttribute('href', 'https://paypal.me/emax83dev/1');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://paypal.me/emax83dev/2');
    for (const i of [0, 1]) {
        await expect(links.nth(i)).toHaveAttribute('target', '_blank');
        await expect(links.nth(i)).toHaveAttribute('rel', /noopener/);
    }
});
