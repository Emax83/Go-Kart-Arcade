// Circuiti: sagome stilizzate (coordinate normalizzate, senso di marcia),
// lunghezza reale del giro e tema grafico/di gioco.
// Le sagome sono ispirate ai tracciati reali, non sono rilievi ufficiali.

const DEFAULT_DECO = { tree: 4, bush: 3, tires: 2, hay: 1 };

export const TRACKS = [
    {
        id: 'monza', name: 'MONZA', country: 'Italia', flag: '🇮🇹', km: 5.793, difficulty: 1,
        desc: 'Il tempio della velocità',
        points: [[25, 70], [25, 26], [22, 21], [27, 18], [33, 8], [43, 5], [48, 10], [53, 13], [58, 12], [64, 18], [66, 27], [62, 40], [58, 54], [61, 58], [56, 63], [48, 72], [40, 80], [31, 83], [25, 78]],
        theme: { grass: ['#3f8f3a', '#378433'], deco: { tree: 7, bush: 2, tires: 2, hay: 1 }, speedBonus: 10 }
    },
    {
        id: 'monaco', name: 'MONTECARLO', country: 'Monaco', flag: '🇲🇨', km: 3.337, difficulty: 3,
        desc: 'Strade strette, guardrail e yacht',
        points: [[22, 56], [50, 52], [56, 46], [64, 32], [70, 22], [78, 18], [84, 24], [80, 31], [74, 29], [70, 34], [74, 42], [84, 48], [88, 56], [80, 62], [62, 64], [56, 60], [44, 66], [32, 64], [26, 68], [18, 64]],
        theme: { ground: 'city', grass: ['#9e9e9e', '#949494'], kerb: ['#eceff1', '#d32f2f'], deco: { building: 6, palm: 3 }, water: { side: 1, from: 14 }, traffic: 1.25 }
    },
    {
        id: 'spa', name: 'SPA', country: 'Belgio', flag: '🇧🇪', km: 7.004, difficulty: 3,
        desc: 'Ardenne, foreste e pioggia',
        points: [[20, 30], [16, 24], [22, 21], [28, 30], [33, 25], [55, 10], [62, 8], [66, 12], [70, 16], [72, 24], [66, 26], [60, 31], [62, 40], [70, 46], [74, 54], [78, 62], [74, 70], [60, 68], [44, 58], [32, 48], [28, 44], [25, 38]],
        theme: { grass: ['#2f6f32', '#2a662d'], deco: { pine: 8, bush: 2, tires: 1 }, rain: true, grip: 0.55, oil: 1.3 }
    },
    {
        id: 'brazil', name: 'BRAZIL', country: 'Interlagos', flag: '🇧🇷', km: 4.309, difficulty: 2,
        desc: 'Saliscendi e tifo infuocato',
        points: [[60, 20], [40, 18], [30, 22], [34, 30], [28, 36], [20, 48], [18, 60], [26, 66], [38, 60], [46, 52], [40, 44], [50, 40], [58, 48], [66, 44], [72, 34], [74, 26], [68, 20]],
        theme: { grass: ['#4c9a3c', '#438d35'], deco: { tree: 3, palm: 3, building: 2, bush: 2 }, traffic: 1.1 }
    },
    {
        id: 'canada', name: 'CANADA', country: 'Montréal', flag: '🇨🇦', km: 4.361, difficulty: 2,
        desc: "Sull'isola, tra fiume e muretti",
        points: [[12, 40], [18, 34], [30, 30], [40, 32], [52, 28], [64, 30], [76, 26], [88, 28], [92, 34], [86, 38], [74, 38], [62, 40], [50, 42], [40, 46], [30, 44], [20, 48], [14, 46]],
        theme: { grass: ['#3d8a45', '#357d3d'], kerb: ['#f5f5f5', '#c62828'], deco: { tree: 5, bush: 3 }, water: { side: 0, from: 18 } }
    },
    {
        id: 'suzuka', name: 'SUZUKA', country: 'Giappone', flag: '🇯🇵', km: 5.807, difficulty: 3,
        desc: "L'unico otto del mondiale",
        points: [[20, 60], [20, 40], [26, 30], [34, 32], [38, 26], [44, 30], [48, 24], [54, 28], [60, 36], [66, 42], [72, 50], [80, 58], [86, 52], [84, 40], [76, 32], [68, 34], [60, 46], [52, 56], [40, 64], [28, 66]],
        theme: { grass: ['#4a9442', '#41873a'], deco: { sakura: 6, tree: 2, bush: 2 }, petals: true }
    },
    {
        id: 'australia', name: 'AUSTRALIA', country: 'Melbourne', flag: '🇦🇺', km: 5.278, difficulty: 1,
        desc: 'Il parco attorno al lago',
        points: [[30, 70], [22, 60], [18, 46], [22, 34], [30, 26], [42, 20], [56, 18], [70, 22], [80, 30], [84, 42], [80, 52], [72, 56], [76, 64], [68, 72], [52, 74], [40, 72]],
        theme: { grass: ['#5a9a3a', '#518d33'], deco: { tree: 4, palm: 2, bush: 2 }, water: { side: 1, from: 20 } }
    },
    {
        id: 'cota', name: 'AMERICAS', country: 'Austin', flag: '🇺🇸', km: 5.513, difficulty: 2,
        desc: 'Salita verso la curva 1, caldo texano',
        points: [[20, 40], [14, 34], [20, 30], [28, 34], [34, 28], [40, 32], [46, 26], [54, 30], [60, 36], [56, 44], [62, 46], [90, 40], [92, 46], [84, 52], [76, 56], [72, 62], [64, 60], [58, 64], [50, 66], [40, 64], [34, 58], [30, 50]],
        theme: { grass: ['#9aa548', '#8e9a40'], deco: { bush: 4, tires: 2, hay: 3, tree: 1 } }
    },
    {
        id: 'hungary', name: 'HUNGARORING', country: 'Budapest', flag: '🇭🇺', km: 4.381, difficulty: 2,
        desc: 'Kart in miniatura: curve continue',
        points: [[20, 62], [20, 30], [24, 22], [30, 26], [34, 40], [40, 46], [46, 40], [52, 28], [60, 22], [68, 26], [66, 36], [72, 44], [80, 40], [84, 48], [78, 58], [66, 60], [58, 66], [44, 70], [30, 70]],
        theme: { grass: ['#86a345', '#7b963e'], deco: { tree: 3, bush: 3, hay: 2, tires: 1 }, traffic: 1.15 }
    },
    {
        id: 'barcelona', name: 'BARCELONA', country: 'Catalunya', flag: '🇪🇸', km: 4.657, difficulty: 1,
        desc: 'Il circuito dei test',
        points: [[20, 62], [60, 62], [70, 58], [66, 52], [76, 44], [82, 34], [76, 24], [64, 22], [56, 28], [48, 24], [40, 18], [30, 20], [26, 30], [34, 36], [30, 44], [24, 48], [16, 52], [14, 58]],
        theme: { grass: ['#6a9e3c', '#619236'], kerb: ['#f5f5f5', '#e53935'], deco: { tree: 2, palm: 2, bush: 3, tires: 2 } }
    }
];

// default dei temi
for (const t of TRACKS) {
    t.theme = {
        ground: 'grass',
        kerb: ['#f5f5f5', '#d32f2f'],
        deco: DEFAULT_DECO,
        water: null,
        rain: false,
        petals: false,
        grip: 1,
        traffic: 1,
        oil: 1,
        speedBonus: 0,
        ...t.theme
    };
}

export function getTrack(id) {
    return TRACKS.find(t => t.id === id) || TRACKS[0];
}

// ---------------------------------------------------------------- geometria
const LUT_SIZE = 1024;
const geoCache = new Map();

/** Geometria del giro: lunghezze cumulative, curvatura campionata (-1..1). */
export function getGeometry(track) {
    if (geoCache.has(track.id)) return geoCache.get(track.id);
    const p = track.points;
    const n = p.length;
    const seg = [];
    let total = 0;
    for (let i = 0; i < n; i++) {
        const a = p[i], b = p[(i + 1) % n];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        seg.push({ a, b, start: total, len });
        total += len;
    }
    // angolo di svolta a ogni vertice (positivo = destra, con y verso il basso)
    const turns = [];
    for (let i = 0; i < n; i++) {
        const prev = p[(i - 1 + n) % n], cur = p[i], next = p[(i + 1) % n];
        const h1 = Math.atan2(cur[1] - prev[1], cur[0] - prev[0]);
        const h2 = Math.atan2(next[1] - cur[1], next[0] - cur[0]);
        let d = h2 - h1;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        turns.push({ s: seg[i].start / total, angle: d });
    }
    // curvatura liscia: somma di gaussiane centrate sulle curve
    const sigma = Math.max(0.012, 70 / (track.km * 1000));
    const lut = new Float32Array(LUT_SIZE);
    let max = 0;
    for (let i = 0; i < LUT_SIZE; i++) {
        const s = i / LUT_SIZE;
        let c = 0;
        for (const t of turns) {
            let ds = Math.abs(s - t.s);
            ds = Math.min(ds, 1 - ds);
            c += t.angle * Math.exp(-(ds * ds) / (2 * sigma * sigma));
        }
        lut[i] = c;
        max = Math.max(max, Math.abs(c));
    }
    for (let i = 0; i < LUT_SIZE; i++) lut[i] = lut[i] / (max || 1);

    const geo = { seg, total, lut };
    geoCache.set(track.id, geo);
    return geo;
}

/** Curvatura (-1..1) alla frazione di giro s (0..1). */
export function curvatureAt(geo, s) {
    const f = (((s % 1) + 1) % 1) * LUT_SIZE;
    const i = Math.floor(f);
    const t = f - i;
    return geo.lut[i % LUT_SIZE] * (1 - t) + geo.lut[(i + 1) % LUT_SIZE] * t;
}

/** Punto (coordinate normalizzate) alla frazione di giro s. */
export function pointAt(track, s) {
    const geo = getGeometry(track);
    const d = (((s % 1) + 1) % 1) * geo.total;
    for (const sg of geo.seg) {
        if (d <= sg.start + sg.len) {
            const t = (d - sg.start) / (sg.len || 1);
            return [sg.a[0] + (sg.b[0] - sg.a[0]) * t, sg.a[1] + (sg.b[1] - sg.a[1]) * t];
        }
    }
    return track.points[0];
}

/**
 * Disegna la sagoma del circuito in pixel art su un canvas w×h.
 * Ritorna { canvas, map(x,y) } dove map converte coordinate normalizzate in pixel.
 */
export function renderTrackMap(track, w, h, { bg = null, brush = 2 } = {}) {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    if (bg) {
        x.fillStyle = bg;
        x.fillRect(0, 0, w, h);
    }
    const xs = track.points.map(p => p[0]), ys = track.points.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = brush + 3;
    const sc = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
    const ox = (w - (maxX - minX) * sc) / 2, oy = (h - (maxY - minY) * sc) / 2;
    const map = (px, py) => [ox + (px - minX) * sc, oy + (py - minY) * sc];

    const stroke = (r, color) => {
        x.fillStyle = color;
        const pts = track.points;
        for (let i = 0; i < pts.length; i++) {
            const [ax, ay] = map(...pts[i]);
            const [bx, by] = map(...pts[(i + 1) % pts.length]);
            const steps = Math.ceil(Math.hypot(bx - ax, by - ay) * 2);
            for (let k = 0; k <= steps; k++) {
                const t = k / steps;
                const px = Math.round(ax + (bx - ax) * t), py = Math.round(ay + (by - ay) * t);
                x.fillRect(px - r, py - r, r * 2 + 1, r * 2 + 1);
            }
        }
    };
    stroke(brush + 1, '#ffffff');
    stroke(brush, '#37474f');

    // linea di partenza a scacchi
    const [sx, sy] = map(...track.points[0]);
    const r = brush + 1;
    for (let i = -r; i <= r; i++) {
        for (let j = -1; j <= 0; j++) {
            x.fillStyle = (i + j) & 1 ? '#000' : '#fff';
            x.fillRect(Math.round(sx) + i, Math.round(sy) + j, 1, 1);
        }
    }
    return { canvas: c, map };
}
