/**
 * sprites.js — tutta la grafica del gioco, generata via codice (nessuna immagine disegnata a mano).
 *
 * Tecnica: ogni sprite è una mappa di caratteri (una lettera = un pixel, '.' = trasparente)
 * oppure è composto da cerchi e rettangoli "a pixel". Viene disegnato UNA volta su un
 * canvas offscreen e poi riutilizzato con drawImage. Cambiando la tavolozza della stessa
 * mappa si ottengono varianti (kart di ogni colore, caschi di ogni pilota).
 */

export const KART_COLORS = {
    red: '#e53935',
    blue: '#1e88e5',
    yellow: '#fdd835',
    green: '#43a047',
    purple: '#8e24aa',
    orange: '#fb8c00',
    white: '#eceff1',
    cyan: '#00bcd4'
};

/**
 * Caschi dei piloti: solo combinazioni di colori ispirate, nessun disegno originale.
 * base = calotta, stripe = banda, accent = dettaglio sotto la banda.
 */
export const DRIVERS = [
    { name: 'SENNA', base: '#f9d71c', stripe: '#00a651', accent: '#1e3c8c' },
    { name: 'SCHUMY', base: '#d40000', stripe: '#ffffff', accent: '#ffd400' },
    { name: 'VERSTAPPEN', base: '#1b2a6b', stripe: '#ff6d00', accent: '#e10600' },
    { name: 'HAMILTON', base: '#f2f2f2', stripe: '#7b2cbf', accent: '#ffd400' },
    { name: 'HAKKINEN', base: '#f5f5f5', stripe: '#1565c0', accent: '#00a3e0' },
    { name: 'ANTONELLI', base: '#161616', stripe: '#00d2be', accent: '#c0c0c0' }
];

function hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function shade(hex, amt) {
    const [r, g, b] = hexToRgb(hex);
    const f = c => Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt);
    return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
}

function pixelCircle(ctx, cx, cy, r, color) {
    ctx.fillStyle = color;
    for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
            if (dx * dx + dy * dy <= r * r + r * 0.8) ctx.fillRect(cx + dx, cy + dy, 1, 1);
        }
    }
}

function rand(a, b) { return a + Math.random() * (b - a); }

// ---------- KART ----------
// Legenda: . vuoto, K nero/gomme, B carrozzeria, D carrozzeria scura,
// W bianco, S acciaio, V visiera, H casco, L riflesso casco, E scarico
const KART_MAP = [
    '.....KKKKKK.....',
    '....KDDDDDDK....',
    'KKK.KBBBBBBK.KKK',
    'KKKKKBBBBBBKKKKK',
    'KKK.KBBWWBBK.KKK',
    'KKK.KBBWWBBK.KKK',
    '....KBBBBBBK....',
    '...KBBKSSKBBK...',
    '..KBBBVVVVBBBK..',
    '..KBBHHHHHHBBK..',
    '..KBBHHHHHHBBK..',
    '..KBBTTLTTTBBK..',
    '..KBBBHHHHBBBK..',
    '..KDBBBBBBBBDK..',
    'KKKDDDDDDDDDDKKK',
    'KKKKSSSSSSSSKKKK',
    'KKK.KKKEEKKK.KKK',
    'KKK....EE....KKK'
];

export const KART_W = KART_MAP[0].length; // 16
export const KART_H = KART_MAP.length;    // 18

const kartCache = new Map();

/** Restituisce 2 frame (animazione gomme) per la combinazione colore/casco. */
export function getKartFrames(body, helmet, stripe = null) {
    stripe = stripe || shade(helmet, -0.3);
    const key = body + '|' + helmet + '|' + stripe;
    if (kartCache.has(key)) return kartCache.get(key);

    const colors = {
        B: body,
        D: shade(body, -0.4),
        H: helmet,
        L: shade(helmet, 0.6),
        T: stripe,
        W: '#ffffff',
        S: '#a7b0b8',
        V: '#1b1b2a',
        E: '#6b6b6b'
    };
    const frames = [];
    for (let f = 0; f < 2; f++) {
        const c = makeCanvas(KART_W, KART_H);
        const x = c.getContext('2d');
        for (let y = 0; y < KART_H; y++) {
            for (let i = 0; i < KART_W; i++) {
                const ch = KART_MAP[y][i];
                if (ch === '.') continue;
                let col;
                if (ch === 'K') {
                    const tire = i < 3 || i > 12;
                    col = tire && (y + f) % 2 ? '#3d3d3d' : '#121212';
                } else {
                    col = colors[ch];
                }
                x.fillStyle = col;
                x.fillRect(i, y, 1, 1);
            }
        }
        frames.push(c);
    }
    kartCache.set(key, frames);
    return frames;
}

// ---------- CASCO (menu selezione pilota, vista laterale) ----------
// Mappa ricavata dal disegno di riferimento (casco integrale bianco, griglia 35×34):
// contorno, calotta, visiera e mentoniera sono quelli del disegno; banda, filo e
// riflesso sulla calotta sono aggiunti per i colori del pilota.
// Legenda: K contorno, H calotta, L riflesso, S banda, A filo, F bordo visiera,
//          V visiera, G riflesso visiera, N foro della presa d'aria, '.' trasparente
const HELMET_MAP = [
    '...........KKKKKKKKKKKK............',
    '.........KKHHHHHHHHHHHHKKK.........',
    '.......KKHHLLLLHHHHHHHHHHHK........',
    '......KHHLLLHHHHHHHHHHHHHHHKK......',
    '.....KHHLLHHHHHHHHHHHHHHHHHHHK.....',
    '....KHHHHHHHHHHHHHHHHHHHHHHHHHK....',
    '...KSSSSSSSSSSSSSSSSSSSSSSSSSSSK...',
    '..KSSSSSSSSSSSSSSSSSSSSSSSSSSSSSK..',
    '..KAAAAAAAAAAAAAAAAAAAAAAAAAAAAAK..',
    '.KHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHK.',
    '.KHHHHHHHHHHKKKKKKKKKKKKKKKKKKKKKK.',
    'KHHHHHHHHHHKFFFFFFFFFFFFFFFFFFFFK..',
    'KHHHHHHHHHKFFVVVVVVVVVVVVVVVVVVFK..',
    'KHHHHHHHHHKFVVVVVVVVVVVVVVVVVGVFK..',
    'KHHHHHHHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHHHHHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHKKHHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHKNKHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHKNKHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHHKKHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    'KHHHHHKHHHKFVVVVVVVVVVVVVVVVVVVFK..',
    '.KHHHHHHHHKFFVVVVVVVVVVVVVVVVVVFK..',
    '.KHHHHHHHHHKFFFVVVVVVVVVVVVVVVVFK..',
    '.KHHHHHHHHHHKFFFVVVVVVVVVVVVVVVFKKK',
    '.KHHHHHHHHHHHKKFFFFFFFFFFFFFFFFFFFK',
    '.KHHHHHHHHHHHHHKKKKKKKKKKKKKKKKKKKK',
    '.KKHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHHK',
    '...KHHHHHHHHHHHHHHHHHHHKHHHHHHHHHHK',
    '...KKHHHHHHHHHHHHHHHHHHKHHHHHHHHHHK',
    '....KKHHHHHHHHHHHHHHHHHKHHHHHHHHHK.',
    '......KKKHHHHHHHHHHHHHHKHHHHHHHHHK.',
    '.........KKHHHHHHHHHHHHKHHHHHHHHK..',
    '...........KKKHHHHHHHHHKHHHHHHHK...',
    '..............KKKKKKKKKKKKKKKKK....'
];

export function makeHelmetIcon(d) {
    const w = HELMET_MAP[0].length, h = HELMET_MAP.length;
    const c = makeCanvas(w, h);
    const x = c.getContext('2d');
    // casco scuro: contorno chiaro, altrimenti la sagoma sparisce sullo sfondo scuro del menu
    const [r, g, b] = hexToRgb(d.base);
    const dark = (0.299 * r + 0.587 * g + 0.114 * b) < 60;
    const colors = {
        K: dark ? '#7a8099' : '#0b0b12',
        H: d.base,
        L: shade(d.base, 0.55),
        S: d.stripe,
        A: d.accent,
        F: shade(d.base, -0.3),
        V: '#1b1f3a',
        G: '#9ad7ff',
        N: '#455a64'
    };
    for (let y = 0; y < h; y++) {
        for (let i = 0; i < w; i++) {
            const ch = HELMET_MAP[y][i];
            if (ch === '.') continue;
            x.fillStyle = colors[ch];
            x.fillRect(i, y, 1, 1);
        }
    }
    return c;
}

// ---------- TILE ----------
export function makeAsphaltTile() {
    const c = makeCanvas(64, 64);
    const x = c.getContext('2d');
    x.fillStyle = '#4b4c55';
    x.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 380; i++) {
        x.fillStyle = Math.random() < 0.5 ? '#43444c' : '#555661';
        x.fillRect((Math.random() * 64) | 0, (Math.random() * 64) | 0, 1, 1);
    }
    // qualche crepa / macchia
    for (let i = 0; i < 3; i++) {
        x.fillStyle = 'rgba(0,0,0,0.12)';
        const px = (Math.random() * 56) | 0, py = (Math.random() * 56) | 0;
        x.fillRect(px, py, 3 + ((Math.random() * 4) | 0), 1);
    }
    return c;
}

export function makeGrassTile(colors = ['#3f8f3a', '#378433']) {
    const c = makeCanvas(64, 64);
    const x = c.getContext('2d');
    x.fillStyle = colors[0];
    x.fillRect(0, 0, 64, 32);
    x.fillStyle = colors[1];
    x.fillRect(0, 32, 64, 32);
    for (let i = 0; i < 260; i++) {
        x.fillStyle = Math.random() < 0.5 ? shade(colors[0], 0.15) : shade(colors[1], -0.18);
        const px = (Math.random() * 64) | 0, py = (Math.random() * 64) | 0;
        x.fillRect(px, py, 1, Math.random() < 0.3 ? 2 : 1);
    }
    // fiorellini
    for (let i = 0; i < 6; i++) {
        x.fillStyle = Math.random() < 0.5 ? '#ffeb3b' : '#ffffff';
        x.fillRect((Math.random() * 64) | 0, (Math.random() * 64) | 0, 1, 1);
    }
    return c;
}

/** Marciapiede/lastricato per i circuiti cittadini. */
export function makeCityTile() {
    const c = makeCanvas(64, 64);
    const x = c.getContext('2d');
    x.fillStyle = '#a8a29a';
    x.fillRect(0, 0, 64, 64);
    for (let yy = 0; yy < 64; yy += 8) {
        for (let xx = 0; xx < 64; xx += 16) {
            const off = (yy / 8) % 2 ? 8 : 0;
            x.fillStyle = Math.random() < 0.5 ? '#b3ada4' : '#9d978f';
            x.fillRect(xx + off + 1, yy + 1, 14, 6);
        }
    }
    x.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 120; i++) x.fillRect((Math.random() * 64) | 0, (Math.random() * 64) | 0, 1, 1);
    return c;
}

// ---------- DECORAZIONI ----------
function makeTree(variant) {
    const c = makeCanvas(22, 22);
    const x = c.getContext('2d');
    const tones = variant === 0
        ? ['#1d5a27', '#2e7d32', '#4caf50']
        : ['#24502a', '#33691e', '#7cb342'];
    pixelCircle(x, 11, 11, 9, tones[0]);
    pixelCircle(x, 10, 10, 7, tones[1]);
    pixelCircle(x, 8, 8, 4, tones[2]);
    for (let i = 0; i < 20; i++) {
        x.fillStyle = Math.random() < 0.5 ? tones[0] : tones[2];
        const a = Math.random() * Math.PI * 2, r = Math.random() * 7;
        x.fillRect((11 + Math.cos(a) * r) | 0, (11 + Math.sin(a) * r) | 0, 1, 1);
    }
    return c;
}

function makeBush() {
    const c = makeCanvas(14, 10);
    const x = c.getContext('2d');
    pixelCircle(x, 4, 5, 3, '#2e7d32');
    pixelCircle(x, 9, 5, 4, '#2e7d32');
    pixelCircle(x, 8, 4, 2, '#66bb6a');
    pixelCircle(x, 3, 4, 1, '#66bb6a');
    return c;
}

function makeTires(painted) {
    const c = makeCanvas(12, 12);
    const x = c.getContext('2d');
    pixelCircle(x, 6, 6, 5, painted ? '#e8e8e8' : '#1a1a1a');
    pixelCircle(x, 6, 6, 4, '#151515');
    pixelCircle(x, 6, 6, 2, '#4a4a4a');
    x.fillStyle = '#333';
    x.fillRect(6, 6, 1, 1);
    return c;
}

function makeHay() {
    const c = makeCanvas(14, 9);
    const x = c.getContext('2d');
    x.fillStyle = '#8d6e2a';
    x.fillRect(0, 0, 14, 9);
    x.fillStyle = '#d8b04a';
    x.fillRect(1, 1, 12, 7);
    x.fillStyle = '#b08a2e';
    for (let i = 2; i < 13; i += 3) x.fillRect(i, 1, 1, 7);
    x.fillStyle = '#f0cf6a';
    x.fillRect(1, 1, 12, 1);
    return c;
}

function makeGrandstand(frame) {
    const c = makeCanvas(26, 90);
    const x = c.getContext('2d');
    x.fillStyle = '#37474f';
    x.fillRect(0, 0, 26, 90);
    for (let row = 0; row < 6; row++) {
        x.fillStyle = row % 2 ? '#78909c' : '#90a4ae';
        x.fillRect(2 + row * 4, 2, 4, 86);
    }
    const crowd = ['#ffcc80', '#8d5524', '#f1c27d', '#e53935', '#1e88e5', '#fdd835', '#ffffff', '#43a047'];
    for (let row = 0; row < 6; row++) {
        for (let y = 3; y < 87; y += 3) {
            if (Math.random() < 0.15) continue;
            x.fillStyle = crowd[(Math.random() * crowd.length) | 0];
            const jump = frame && Math.random() < 0.3 ? -1 : 0;
            x.fillRect(3 + row * 4, y + jump, 2, 2);
        }
    }
    // tetto
    x.fillStyle = '#c62828';
    x.fillRect(24, 0, 2, 90);
    return c;
}

function makeOil() {
    const c = makeCanvas(18, 12);
    const x = c.getContext('2d');
    pixelCircle(x, 6, 6, 4, '#0d0d14');
    pixelCircle(x, 11, 5, 4, '#0d0d14');
    pixelCircle(x, 13, 8, 2, '#0d0d14');
    pixelCircle(x, 4, 8, 2, '#0d0d14');
    x.fillStyle = '#3c3c78';
    x.fillRect(5, 4, 2, 1);
    x.fillStyle = '#6a3c78';
    x.fillRect(10, 3, 2, 1);
    x.fillStyle = '#2f6a6a';
    x.fillRect(12, 6, 1, 1);
    return c;
}

function makeFuelCan() {
    const c = makeCanvas(12, 14);
    const x = c.getContext('2d');
    x.fillStyle = '#5d0d0d';
    x.fillRect(1, 2, 10, 12);
    x.fillStyle = '#d32f2f';
    x.fillRect(2, 3, 8, 10);
    x.fillStyle = '#ff6659';
    x.fillRect(2, 3, 8, 1);
    x.fillRect(2, 3, 1, 9);
    // X in rilievo
    x.fillStyle = '#9a1b1b';
    for (let i = 0; i < 6; i++) {
        x.fillRect(3 + i, 5 + i, 1, 1);
        x.fillRect(8 - i, 5 + i, 1, 1);
    }
    // maniglia e tappo
    x.fillStyle = '#222';
    x.fillRect(3, 0, 4, 2);
    x.fillStyle = '#ffd600';
    x.fillRect(8, 0, 3, 3);
    return c;
}

function makePine() {
    const c = makeCanvas(20, 20);
    const x = c.getContext('2d');
    pixelCircle(x, 10, 10, 8, '#123d1c');
    // rami a raggiera
    x.fillStyle = '#1b5e20';
    for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2;
        for (let r = 0; r < 9; r++) x.fillRect((10 + Math.cos(ang) * r) | 0, (10 + Math.sin(ang) * r) | 0, 1, 1);
    }
    pixelCircle(x, 10, 10, 3, '#2e7d32');
    x.fillStyle = '#5d4037';
    x.fillRect(10, 10, 1, 1);
    return c;
}

function makeSakura() {
    const c = makeCanvas(22, 22);
    const x = c.getContext('2d');
    pixelCircle(x, 11, 11, 9, '#c2185b');
    pixelCircle(x, 10, 10, 7, '#f06292');
    pixelCircle(x, 8, 8, 4, '#f8bbd0');
    for (let i = 0; i < 24; i++) {
        x.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#ad1457';
        const a = Math.random() * Math.PI * 2, r = Math.random() * 8;
        x.fillRect((11 + Math.cos(a) * r) | 0, (11 + Math.sin(a) * r) | 0, 1, 1);
    }
    return c;
}

function makePalm() {
    const c = makeCanvas(22, 22);
    const x = c.getContext('2d');
    for (let a = 0; a < 7; a++) {
        const ang = (a / 7) * Math.PI * 2 + 0.3;
        for (let r = 1; r < 10; r++) {
            x.fillStyle = r > 6 ? '#558b2f' : '#2e7d32';
            const px = 11 + Math.cos(ang) * r, py = 11 + Math.sin(ang) * r + (r * r) / 30;
            x.fillRect(px | 0, py | 0, 2, 1);
        }
    }
    pixelCircle(x, 11, 11, 2, '#6d4c41');
    return c;
}

function makeBuilding(w, h) {
    const roofs = ['#b0513a', '#c9a27e', '#e0d6c3', '#8d6e63', '#d7ccc8', '#bf6f4a'];
    const c = makeCanvas(w, h);
    const x = c.getContext('2d');
    const roof = roofs[(Math.random() * roofs.length) | 0];
    x.fillStyle = shade(roof, -0.45);
    x.fillRect(0, 0, w, h);
    x.fillStyle = roof;
    x.fillRect(1, 1, w - 2, h - 2);
    x.fillStyle = shade(roof, 0.25);
    x.fillRect(1, 1, w - 2, 1);
    // dettagli sul tetto: condizionatori, lucernari, piscina
    for (let i = 0; i < 3; i++) {
        x.fillStyle = Math.random() < 0.5 ? '#cfd8dc' : '#78909c';
        x.fillRect(2 + ((Math.random() * (w - 6)) | 0), 3 + ((Math.random() * (h - 7)) | 0), 3, 2);
    }
    if (w > 22 && h > 22 && Math.random() < 0.5) {
        x.fillStyle = '#4fc3f7';
        x.fillRect(4, h - 10, 8, 6);
        x.fillStyle = '#b3e5fc';
        x.fillRect(5, h - 9, 3, 1);
    }
    return c;
}

function makeYacht() {
    const c = makeCanvas(10, 24);
    const x = c.getContext('2d');
    x.fillStyle = '#eceff1';
    x.fillRect(2, 4, 6, 19);
    x.fillRect(3, 2, 4, 2);
    x.fillRect(4, 0, 2, 2);
    x.fillStyle = '#90a4ae';
    x.fillRect(1, 8, 1, 14);
    x.fillRect(8, 8, 1, 14);
    x.fillStyle = '#1565c0';
    x.fillRect(3, 10, 4, 6);
    x.fillStyle = '#c8a27a';
    x.fillRect(3, 18, 4, 4);
    return c;
}

export function buildSprites(theme = {}) {
    return {
        asphalt: makeAsphaltTile(),
        ground: theme.ground === 'city' ? makeCityTile() : makeGrassTile(theme.grass),
        trees: [makeTree(0), makeTree(1)],
        pine: makePine(),
        sakura: makeSakura(),
        palm: makePalm(),
        buildings: [makeBuilding(24, 30), makeBuilding(30, 22), makeBuilding(20, 36), makeBuilding(28, 40)],
        yacht: makeYacht(),
        bush: makeBush(),
        tires: [makeTires(false), makeTires(true)],
        hay: makeHay(),
        grandstand: [makeGrandstand(0), makeGrandstand(1)],
        oil: makeOil(),
        fuel: makeFuelCan()
    };
}

export { rand };
