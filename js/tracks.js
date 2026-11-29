/**
 * tracks.js — i circuiti.
 *
 * Ogni pista ha: sagoma (punti ricalcati dalle mappe ufficiali, in pixel della mappa,
 * y verso il basso, nel senso di marcia e a partire dal traguardo), lunghezza reale del
 * giro e un tema (terreno, decorazioni, acqua, meteo, aderenza, traffico).
 *
 * Pipeline geometrica
 * 1. getSmoothPath: spline Catmull-Rom centripeta sui punti → tracciato liscio.
 * 2. getGeometry: angoli di svolta lungo il tracciato → curvatura liscia in una tabella
 *    (LUT) di 1024 campioni per giro, normalizzata in -1..1.
 * 3. Il motore legge la curvatura (curvatureAt) per piegare la strada e calcolare la
 *    forza centrifuga; la minimappa usa pointAt per posizionare il kart.
 */

const DEFAULT_DECO = { tree: 4, bush: 3, tires: 2, hay: 1 };

export const TRACKS = [
    {
        id: 'monza', name: 'MONZA', country: 'Italia', flag: '🇮🇹', km: 5.793, difficulty: 1,
        desc: 'Il tempio della velocità',
        points: [[905, 513], [760, 515], [600, 516], [492, 516], [480, 510], [477, 498], [462, 494], [400, 499], [320, 503], [272, 497], [245, 482], [222, 452], [211, 405], [204, 340], [197, 268], [199, 243], [186, 234], [181, 218], [168, 170], [148, 120], [133, 92], [136, 72], [158, 62], [210, 57], [248, 54], [264, 64], [300, 115], [345, 180], [395, 245], [455, 315], [520, 377], [540, 384], [563, 374], [592, 377], [612, 394], [660, 398], [760, 400], [880, 402], [1015, 405], [1042, 420], [1047, 448], [1032, 476], [995, 496], [955, 506]],
        theme: { grass: ['#3f8f3a', '#378433'], deco: { tree: 7, bush: 2, tires: 2, hay: 1 }, speedBonus: 10 }
    },
    {
        id: 'monaco', name: 'MONTECARLO', country: 'Monaco', flag: '🇲🇨', km: 3.337, difficulty: 3,
        desc: 'Strade strette, guardrail e yacht',
        points: [[128, 268], [175, 228], [240, 175], [298, 141], [345, 124], [362, 130], [420, 170], [500, 220], [580, 265], [650, 296], [720, 336], [765, 366], [790, 362], [805, 330], [815, 275], [842, 245], [930, 228], [1012, 218], [1030, 226], [1030, 252], [1010, 282], [996, 318], [1004, 337], [1018, 330], [1030, 292], [1048, 278], [1080, 290], [1100, 312], [1088, 332], [1040, 370], [962, 414], [880, 446], [822, 444], [760, 415], [690, 386], [620, 355], [582, 336], [562, 322], [546, 328], [534, 315], [480, 270], [420, 226], [382, 196], [364, 190], [338, 206], [302, 236], [272, 270], [255, 302], [232, 345], [204, 373], [182, 380], [165, 392], [150, 440], [141, 482], [138, 520], [124, 536], [104, 522], [80, 504], [82, 470], [96, 410], [112, 330]],
        theme: { ground: 'city', grass: ['#9e9e9e', '#949494'], kerb: ['#eceff1', '#d32f2f'], deco: { building: 6, palm: 3 }, water: { side: 1, from: 14 }, traffic: 1.25 }
    },
    {
        id: 'barcelona', name: 'CATALUNYA', country: 'Barcellona', flag: '🇪🇸', km: 4.657, difficulty: 1,
        desc: 'Il circuito dei test',
        points: [[840, 487], [650, 487], [460, 487], [260, 487], [205, 483], [191, 460], [184, 432], [160, 398], [118, 372], [70, 342], [44, 292], [44, 245], [78, 202], [150, 172], [250, 162], [370, 162], [412, 168], [421, 198], [402, 238], [365, 262], [300, 274], [205, 280], [175, 292], [166, 312], [200, 345], [260, 382], [320, 405], [400, 414], [452, 410], [466, 392], [466, 352], [482, 310], [522, 250], [570, 192], [600, 178], [640, 196], [740, 252], [860, 318], [960, 376], [995, 390], [1016, 378], [1022, 340], [1004, 302], [962, 282], [925, 262], [906, 232], [918, 205], [955, 196], [1030, 210], [1100, 232], [1122, 262], [1125, 320], [1122, 400], [1116, 450], [1100, 474], [1050, 486], [950, 487]],
        theme: { grass: ['#6a9e3c', '#619236'], kerb: ['#f5f5f5', '#e53935'], deco: { tree: 2, palm: 2, bush: 3, tires: 2 } }
    },
    {
        id: 'suzuka', name: 'SUZUKA', country: 'Giappone', flag: '🇯🇵', km: 5.807, difficulty: 3,
        desc: "L'unico otto del mondiale",
        points: [[860, 236], [930, 312], [1000, 402], [1048, 488], [1056, 532], [1040, 570], [1016, 585], [994, 570], [970, 538], [940, 524], [920, 502], [904, 480], [876, 470], [856, 454], [846, 426], [816, 410], [790, 400], [776, 376], [772, 342], [778, 315], [768, 290], [744, 271], [700, 268], [660, 280], [624, 302], [600, 332], [584, 356], [560, 370], [510, 378], [492, 370], [488, 330], [482, 252], [479, 192], [486, 150], [497, 132], [478, 160], [440, 200], [390, 230], [332, 240], [300, 232], [252, 206], [212, 162], [190, 106], [172, 80], [148, 74], [102, 90], [86, 116], [102, 142], [142, 170], [202, 206], [282, 246], [362, 280], [442, 305], [512, 324], [562, 320], [620, 285], [668, 228], [690, 230], [705, 238], [722, 225], [762, 205], [802, 214], [840, 228]],
        theme: { grass: ['#4a9442', '#41873a'], deco: { sakura: 6, tree: 2, bush: 2 }, petals: true }
    },
    {
        id: 'brasile', name: 'INTERLAGOS', country: 'Brasile', flag: '🇧🇷', km: 4.309, difficulty: 2,
        desc: 'Saliscendi e tifo infuocato',
        points: [[330, 58], [260, 78], [190, 103], [118, 140], [90, 172], [94, 196], [112, 218], [124, 245], [116, 292], [110, 350], [120, 410], [160, 458], [230, 490], [320, 512], [420, 538], [520, 562], [620, 585], [700, 602], [748, 604], [768, 580], [772, 520], [762, 470], [732, 425], [660, 368], [580, 312], [512, 262], [482, 222], [482, 182], [504, 128], [540, 98], [584, 90], [622, 96], [640, 118], [626, 152], [630, 190], [650, 206], [692, 182], [752, 150], [804, 126], [846, 138], [842, 170], [802, 192], [780, 232], [776, 280], [800, 320], [868, 378], [930, 410], [960, 410], [988, 350], [998, 290], [984, 220], [962, 160], [930, 104], [850, 72], [760, 48], [690, 34], [600, 24], [520, 30], [430, 42]],
        theme: { grass: ['#4c9a3c', '#438d35'], deco: { tree: 3, palm: 3, building: 2, bush: 2 }, traffic: 1.1 }
    },
    {
        id: 'canada', name: 'CANADA', country: 'Gilles Villeneuve', flag: '🇨🇦', km: 4.361, difficulty: 2,
        desc: "Sull'isola, tra fiume e muretti",
        points: [[920, 252], [990, 274], [1050, 300], [1080, 300], [1105, 296], [1124, 302], [1126, 322], [1108, 346], [1060, 378], [1010, 400], [972, 412], [952, 420], [940, 410], [905, 398], [855, 428], [820, 440], [770, 428], [722, 410], [702, 400], [688, 418], [674, 444], [620, 444], [540, 425], [470, 396], [400, 352], [352, 308], [344, 290], [356, 266], [330, 228], [270, 182], [200, 138], [130, 104], [72, 82], [44, 80], [52, 96], [96, 104], [160, 96], [240, 96], [330, 104], [430, 124], [540, 148], [650, 172], [712, 182], [722, 200], [740, 212], [800, 226], [860, 238]],
        theme: { grass: ['#3d8a45', '#357d3d'], kerb: ['#f5f5f5', '#c62828'], deco: { tree: 5, bush: 3 }, water: { side: 0, from: 18 } }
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
const smoothCache = new Map();

/**
 * Tracciato levigato: spline Catmull-Rom centripeta chiusa sui punti ricalcati.
 * La variante centripeta (alpha 0.5) non crea anelli né cuspidi nelle chicane strette.
 */
export function getSmoothPath(track) {
    if (smoothCache.has(track.id)) return smoothCache.get(track.id);
    const p = track.points;
    const n = p.length;
    const out = [];
    const tj = (ti, a, b) => ti + Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5);
    for (let i = 0; i < n; i++) {
        const p0 = p[(i - 1 + n) % n], p1 = p[i], p2 = p[(i + 1) % n], p3 = p[(i + 2) % n];
        const t0 = 0, t1 = tj(t0, p0, p1), t2 = tj(t1, p1, p2), t3 = tj(t2, p2, p3);
        const segLen = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
        const steps = Math.max(2, Math.ceil(segLen / 6));
        for (let k = 0; k < steps; k++) {
            const t = t1 + ((t2 - t1) * k) / steps;
            const lerp = (a, b, ta, tb) => {
                const d = tb - ta || 1e-6;
                return [a[0] * (tb - t) / d + b[0] * (t - ta) / d, a[1] * (tb - t) / d + b[1] * (t - ta) / d];
            };
            const a1 = lerp(p0, p1, t0, t1), a2 = lerp(p1, p2, t1, t2), a3 = lerp(p2, p3, t2, t3);
            const b1 = lerp(a1, a2, t0, t2), b2 = lerp(a2, a3, t1, t3);
            out.push(lerp(b1, b2, t1, t2));
        }
    }
    smoothCache.set(track.id, out);
    return out;
}

/** Geometria del giro: lunghezze cumulative, curvatura campionata (-1..1). */
export function getGeometry(track) {
    if (geoCache.has(track.id)) return geoCache.get(track.id);
    const p = getSmoothPath(track);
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
    // curvatura liscia: somma di gaussiane centrate sulle svolte
    const sigma = Math.max(0.012, 70 / (track.km * 1000));
    const lut = new Float32Array(LUT_SIZE);
    let max = 0;
    for (let i = 0; i < LUT_SIZE; i++) {
        const s = i / LUT_SIZE;
        let c = 0;
        for (const t of turns) {
            let ds = Math.abs(s - t.s);
            ds = Math.min(ds, 1 - ds);
            if (ds > sigma * 4) continue;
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

/** Punto (coordinate della mappa) alla frazione di giro s. */
export function pointAt(track, s) {
    const geo = getGeometry(track);
    const d = (((s % 1) + 1) % 1) * geo.total;
    // ricerca binaria sul segmento
    let lo = 0, hi = geo.seg.length - 1;
    while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (geo.seg[mid].start + geo.seg[mid].len < d) lo = mid + 1;
        else hi = mid;
    }
    const sg = geo.seg[lo];
    const t = (d - sg.start) / (sg.len || 1);
    return [sg.a[0] + (sg.b[0] - sg.a[0]) * t, sg.a[1] + (sg.b[1] - sg.a[1]) * t];
}

/**
 * Disegna la mappa del circuito (vettoriale, antialiasata) su un canvas.
 * w e h sono le dimensioni logiche; il canvas è renderizzato a `res` volte.
 * Ritorna { canvas, w, h, map(x,y) } con map in coordinate logiche.
 */
export function renderTrackMap(track, w, h, { bg = null, line = 4, res = 3 } = {}) {
    const c = document.createElement('canvas');
    c.width = Math.round(w * res);
    c.height = Math.round(h * res);
    const x = c.getContext('2d');
    x.scale(res, res);

    if (bg) {
        const grd = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.7);
        grd.addColorStop(0, bg);
        grd.addColorStop(1, 'rgba(0,0,0,0.55)');
        x.fillStyle = bg;
        x.fillRect(0, 0, w, h);
        x.fillStyle = grd;
        x.fillRect(0, 0, w, h);
    }

    const path = getSmoothPath(track);
    const xs = path.map(p => p[0]), ys = path.map(p => p[1]);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const pad = line * 1.6 + 2;
    const sc = Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY));
    const ox = (w - (maxX - minX) * sc) / 2, oy = (h - (maxY - minY) * sc) / 2;
    const map = (px, py) => [ox + (px - minX) * sc, oy + (py - minY) * sc];

    const trace = () => {
        x.beginPath();
        path.forEach((p, i) => {
            const [px, py] = map(p[0], p[1]);
            if (i === 0) x.moveTo(px, py);
            else x.lineTo(px, py);
        });
        x.closePath();
    };
    x.lineJoin = 'round';
    x.lineCap = 'round';

    // ombra
    x.save();
    x.translate(line * 0.35, line * 0.45);
    trace();
    x.strokeStyle = 'rgba(0,0,0,0.35)';
    x.lineWidth = line * 1.7;
    x.stroke();
    x.restore();
    // bordo bianco, asfalto, mezzeria
    trace();
    x.strokeStyle = '#f5f5f5';
    x.lineWidth = line * 1.55;
    x.stroke();
    trace();
    x.strokeStyle = '#2b2f3a';
    x.lineWidth = line;
    x.stroke();
    if (line >= 3) {
        trace();
        x.strokeStyle = 'rgba(255,255,255,0.22)';
        x.lineWidth = Math.max(0.6, line * 0.12);
        x.setLineDash([line * 0.8, line * 0.8]);
        x.stroke();
        x.setLineDash([]);
    }

    // traguardo a scacchi, perpendicolare al verso di marcia
    const [sx, sy] = map(...path[0]);
    const [nx, ny] = map(...path[Math.min(3, path.length - 1)]);
    const ang = Math.atan2(ny - sy, nx - sx);
    x.save();
    x.translate(sx, sy);
    x.rotate(ang);
    const half = line * 0.78;
    const sq = half / 2;
    for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 2; j++) {
            x.fillStyle = (i + j) % 2 ? '#111' : '#fff';
            x.fillRect(-sq + j * sq, -half + i * sq, sq, sq);
        }
    }
    x.restore();

    return { canvas: c, w, h, map };
}
