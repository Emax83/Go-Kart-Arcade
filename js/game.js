/**
 * game.js — motore di gioco (una istanza di Game per partita).
 *
 * Architettura
 * - Loop a passo fisso: update() gira sempre a 60 Hz (STEP), render() a ogni frame
 *   del browser. La velocità di gioco non dipende dalla frequenza dello schermo.
 * - Due livelli di disegno: il mondo è disegnato in pixel art su un canvas piccolo
 *   (this.low, W×H "pixel logici") e poi ingrandito senza smoothing sul canvas
 *   visibile; l'HUD è disegnato sopra a piena risoluzione (testi nitidi).
 * - Strada curva: cordoli, asfalto e oggetti a terra sono disegnati DRITTI su un
 *   buffer (this.strip), poi copiati a fasce orizzontali spostate secondo la
 *   curvatura del circuito (computeRowShift). Corsie e collisioni restano lineari.
 * - Coordinate: gli oggetti in pista usano lx (0..ROAD_W, relativa alla strada) e y
 *   (riga dello schermo, cresce verso il basso). screenX() converte in pixel logici.
 * - Stati: 'countdown' → 'race' ⇄ 'pit' → 'over'.
 */
import {
    buildSprites, getKartFrames, KART_COLORS, DRIVERS, KART_W, KART_H, rand
} from './sprites.js';
import { getGeometry, curvatureAt, pointAt, renderTrackMap } from './tracks.js';
import { formatTime } from './storage.js';

// ---- COSTANTI DI GIOCO ----
const LANES = 3;
const LANE_W = 40;
const ROAD_W = LANES * LANE_W;      // larghezza asfalto (px logici)
const KERB_W = 6;
const STRIP_W = ROAD_W + KERB_W * 2;
const KMH_TO_PX = 1.5;              // km/h -> px logici al secondo di scorrimento
const METERS_PER_KMH = 0.6;         // stesso ritmo della v1: record confrontabili
const PX_PER_M = KMH_TO_PX / METERS_PER_KMH;
const FUEL_EVERY_M = 500;
const MAX_FUEL = 10;
const TURBO_TIME = 2;
const TURBO_BONUS = 40;
const STEP = 1 / 60;
const DAY_CYCLE_M = 9000;
const BAND = 2;                     // altezza delle fasce della strada curva
const LAP_SCALE = 0.5;
const PIT_LEN = 180;                // lunghezza (px logici) della corsia box prima del traguardo
const PIT_LANE = 2;                 // il box si imbocca dalla corsia di destra
const MAX_PITS = 3;                 // soste ai box disponibili per partita
const DMG_CRASH = 15;
const DMG_OIL = 6;
const DMG_KERB_PER_S = 2;

const laneCenter = l => LANE_W * (l + 0.5);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoothstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const mod = (a, n) => ((a % n) + n) % n;

const DECO_W = { tree: 22, pine: 20, sakura: 22, palm: 22, bush: 14, tires: 12, hay: 14 };

const spriteCache = new Map();

export class Game {
    /**
     * @param {object} o
     * @param {HTMLCanvasElement} o.canvas
     * @param {{color:string, maxSpeed:number, number:number}} o.kart
     * @param {{name:string, base:string, stripe:string, accent:string}} o.driver
     * @param {object} o.track
     * @param {object} o.audio
     * @param {() => number} o.getControlsTop  y (css px) del bordo superiore dei controlli touch
     * @param {(stats:object) => void} o.onGameOver
     */
    constructor(o) {
        this.track = o.track;
        this.theme = o.track.theme;
        if (!spriteCache.has(this.track.id)) spriteCache.set(this.track.id, buildSprites(this.theme));
        this.S = spriteCache.get(this.track.id);
        this.geo = getGeometry(this.track);
        // giro in gioco = metà della lunghezza reale: completabile con un pieno + qualche bidone
        this.lapLen = this.track.km * 1000 * LAP_SCALE;
        this.minimap = renderTrackMap(this.track, 96, 54, { line: 3 });

        this.canvas = o.canvas;
        this.ctx = this.canvas.getContext('2d');
        this.kartSpec = o.kart;
        this.maxSpeed = o.kart.maxSpeed + this.theme.speedBonus;
        this.driver = o.driver;
        this.audio = o.audio;
        this.getControlsTop = o.getControlsTop;
        this.onGameOver = o.onGameOver;

        this.low = document.createElement('canvas');
        this.g = this.low.getContext('2d');
        this.light = document.createElement('canvas');
        this.lg = this.light.getContext('2d');
        this.strip = document.createElement('canvas');
        this.sg = this.strip.getContext('2d');

        this.input = { left: false, right: false };
        this.playerColor = KART_COLORS[o.kart.color] || '#e53935';
        this.playerFrames = getKartFrames(this.playerColor, o.driver.base, o.driver.stripe);

        this.onResize = () => this.resize();
        window.addEventListener('resize', this.onResize);
        this.resize();
        this.reset();
    }

    // ---------------------------------------------------------------- setup
    resize() {
        const cw = this.canvas.clientWidth || window.innerWidth;
        const ch = this.canvas.clientHeight || window.innerHeight;
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.cw = cw;
        this.ch = ch;
        this.canvas.width = Math.round(cw * this.dpr);
        this.canvas.height = Math.round(ch * this.dpr);

        this.scale = Math.max(1, Math.min(cw / 150, ch / 280));
        this.W = Math.ceil(cw / this.scale);
        this.H = Math.ceil(ch / this.scale);
        this.low.width = this.light.width = this.W;
        this.low.height = this.light.height = this.H;
        this.strip.width = STRIP_W;
        this.strip.height = this.H;
        this.g.imageSmoothingEnabled = false;
        this.sg.imageSmoothingEnabled = false;
        this.rowShift = new Float32Array(this.H + 1);

        this.roadX = Math.floor((this.W - ROAD_W) / 2);
        this.sideW = this.roadX - KERB_W;
        // ampiezza delle curve: limitata dallo spazio ai lati (sul telefono è quasi dritta)
        this.amp = clamp(this.sideW * 0.8, 6, 46);

        let controlsTop = this.getControlsTop ? this.getControlsTop() : ch;
        if (!controlsTop || controlsTop > ch) controlsTop = ch;
        this.baseY = Math.min(this.H - 40, controlsTop / this.scale - 20);
        this.baseY = Math.max(this.H * 0.55, this.baseY);
    }

    /** Riporta la partita allo stato iniziale e popola scenario, linea di partenza e meteo. */
    reset() {
        this.state = 'countdown';
        this.countdown = 3.2;
        this.time = 0;
        this.distance = 0;
        this.speed = 0;
        this.fuel = MAX_FUEL;
        this.damage = 0;
        this.pitStops = 0;
        this.pit = null;
        this.pitZone = null;
        this.pitSpawned = 0;
        this.smokeT = 0;
        this.endReason = null;
        this.level = 0;
        this.overtakes = 0;
        this.nearMisses = 0;
        this.lapsSpawned = 0;

        this.lx = laneCenter(1);
        this.vx = 0;
        this.lift = 0;
        this.rot = 0;
        this.turbo = 0;
        this.invuln = 0;
        this.spin = 0;
        this.wheel = 0;
        this.onKerb = false;
        this.scroll = 0;

        this.worldScroll = 0;
        this.rowAcc = 0;
        this.rowGap = 160;
        this.prevFree = 1;
        this.decoAcc = 0;
        this.nextDeco = 20;
        this.lampAcc = 0;

        this.entities = [];
        this.decos = [];
        this.marks = [];
        this.particles = [];
        this.texts = [];
        this.banner = null;
        this.shakeT = 0;
        this.shakeMag = 0;
        this.exhaustT = 0;
        this.overT = 0;
        this.crowdT = 0;
        this.weather = [];

        for (let y = this.H + 30; y > -30; y -= rand(12, 30)) this.spawnDeco(y);
        for (let y = this.H; y > -30; y -= 150) this.spawnLamps(y);
        this.marks.push({ y: this.baseY + 16, lap: 0, passed: true, start: true });

        const wCount = this.theme.rain ? 90 : this.theme.petals ? 26 : 0;
        for (let i = 0; i < wCount; i++) {
            this.weather.push({ x: rand(0, this.W), y: rand(0, this.H), p: rand(0, 6) });
        }
    }

    /**
     * Avvia il loop a passo fisso: il tempo reale si accumula in this.acc e viene
     * consumato a fette di STEP (1/60 s). Il frame massimo è limitato a 0,1 s per non
     * "teletrasportare" il kart dopo un cambio di scheda o un rallentamento.
     */
    start() {
        this.running = true;
        this.paused = false;
        this.last = performance.now();
        this.acc = 0;
        this.audio.play('start');
        const loop = now => {
            if (!this.running) return;
            const frame = Math.min(0.1, (now - this.last) / 1000);
            this.last = now;
            if (!this.paused) {
                this.acc += frame;
                while (this.acc >= STEP) {
                    this.update(STEP);
                    this.acc -= STEP;
                }
            }
            this.render();
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
    }

    /** Pausa o ripresa; alla ripresa azzera il riferimento temporale per non accumulare il tempo passato in pausa. */
    setPaused(p) {
        this.paused = p;
        if (!p) this.last = performance.now();
    }

    /** Ferma il loop e rimuove i listener: da chiamare quando si esce dalla partita. */
    destroy() {
        this.running = false;
        cancelAnimationFrame(this.raf);
        window.removeEventListener('resize', this.onResize);
    }

    /** Giro corrente (da 1). */
    get lap() {
        return Math.floor(this.distance / this.lapLen) + 1;
    }

    /** Curvatura normalizzata (-1..1) del tracciato a m metri dal via; positiva = curva a destra. */
    curvAtMeters(m) {
        return curvatureAt(this.geo, m / this.lapLen);
    }

    // ---------------------------------------------------------------- input
    activateTurbo() {
        if (this.state !== 'race' || this.paused || this.turbo > 0) return;
        if (this.fuel <= 1) {
            this.floatText('NO FUEL!', this.lx, this.baseY - 20, '#ff5252');
            return;
        }
        this.fuel -= 1;
        this.turbo = TURBO_TIME;
        this.audio.play('turbo');
        this.shake(0.25, 2);
    }

    // ---------------------------------------------------------------- update
    update(dt) {
        this.crowdT += dt;
        this.updateParticles(dt);
        this.updateWeather(dt);

        if (this.state === 'countdown') {
            this.countdown -= dt;
            if (this.countdown <= 0) {
                this.state = 'race';
                this.showBanner('GO!', '#00e676');
            }
            this.updateTexts(dt);
            return;
        }

        if (this.state === 'over') {
            this.overT += dt;
            this.speed = Math.max(0, this.speed - 120 * dt);
            this.scrollWorld(dt);
            this.updateTexts(dt);
            if (this.overT > 1.6 && !this.overNotified) {
                this.overNotified = true;
                this.onGameOver({
                    distance: Math.floor(this.distance),
                    time: this.time,
                    overtakes: this.overtakes,
                    nearMisses: this.nearMisses,
                    laps: Math.floor(this.distance / this.lapLen),
                    pitStops: this.pitStops,
                    reason: this.endReason,
                    track: this.track.id
                });
            }
            return;
        }

        if (this.state === 'pit') {
            this.updatePit(dt);
            return;
        }

        // ---- RACE ----
        this.time += dt;
        const grip = this.theme.grip;

        // sterzo con inerzia (meno aderenza sul bagnato) + forza centrifuga in curva
        const steer = this.spin > 0 ? 0 : (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
        const dmgK = this.damage / 100;
        this.vx += (steer * 150 - this.vx) * Math.min(1, dt * 12 * grip * (1 - 0.35 * dmgK));
        const curv = this.curvAtMeters(this.distance);
        const drift = -curv * this.speed * 0.3 / Math.max(0.6, grip);
        this.lx = clamp(this.lx + (this.vx + drift) * dt, 7, ROAD_W - 7);
        this.onKerb = this.lx < 11 || this.lx > ROAD_W - 11;

        if (this.spin > 0) {
            this.spin -= dt;
            this.rot += dt * 18;
            if (this.spin <= 0) this.rot = 0;
        } else {
            this.rot += (((this.vx + drift) / 150) * 0.2 - this.rot) * Math.min(1, dt * 10);
        }

        // velocità
        let target = this.maxSpeed * (1 - 0.3 * dmgK) + (this.turbo > 0 ? TURBO_BONUS : 0);
        if (this.onKerb) {
            target *= 0.8;
            if (this.speed > 30) this.addDamage(DMG_KERB_PER_S * dt);
        }
        if (this.spin > 0) target *= 0.6;
        if (this.speed < target) {
            this.speed = Math.min(target, this.speed + (this.turbo > 0 ? 120 : 38) * dt);
        } else {
            this.speed = Math.max(target, this.speed - 70 * dt);
        }

        if (this.turbo > 0) {
            this.turbo -= dt;
            this.lift += (-18 - this.lift) * Math.min(1, dt * 6);
        } else {
            this.lift += (0 - this.lift) * Math.min(1, dt * 3);
        }
        if (this.invuln > 0) this.invuln -= dt;

        const meters = this.speed * METERS_PER_KMH * dt;
        this.distance += meters;
        this.level = Math.min(8, Math.floor(this.distance / 1000));

        // carburante: consumo continuo (1L ogni 500m)
        this.fuel = Math.max(0, this.fuel - meters / FUEL_EVERY_M);

        // traguardo a fine giro e corsia box poco prima
        this.spawnLapMarks();

        this.scrollWorld(dt);
        this.updateEntities(dt);
        this.updatePitZone();
        this.emitKartFx(dt);
        this.updateTexts(dt);

        if (this.fuel <= 0) this.endGame('fuel');
        else if (this.damage >= 100) this.endGame('damage');
    }


    // ---------------------------------------------------------------- danni e box
    addDamage(v) {
        if (this.state !== 'race') return;
        this.damage = Math.min(100, this.damage + v);
    }

    /** Traguardo a fine giro e, poco prima, la corsia box. */
    spawnLapMarks() {
        const nextLap = this.lapsSpawned + 1;
        const lead = (this.baseY + 10) / PX_PER_M;
        const lapEnd = nextLap * this.lapLen;
        if (this.pitSpawned < nextLap && this.distance >= lapEnd - lead - PIT_LEN / PX_PER_M) {
            this.pitSpawned = nextLap;
            // finite le soste, la corsia box non viene più aperta
            if (this.pitStops < MAX_PITS) this.pitZone = { y: -10, checked: false };
        }
        if (this.distance >= lapEnd - lead) {
            this.lapsSpawned = nextLap;
            this.marks.push({ y: -10, lap: nextLap, passed: false });
            for (const side of [0, 1]) {
                if (this.sideMax(side) >= 30) this.decos.push({ kind: 'stand', side, d: 3, y: -60 });
            }
        }
    }

    /** All'ingresso della corsia box: se il kart è nella corsia di destra, si ferma. */
    updatePitZone() {
        const z = this.pitZone;
        if (!z || z.checked || z.y < this.baseY) return;
        z.checked = true;
        if (this.lx < LANE_W * PIT_LANE) return;
        const needs = this.damage >= 1 || this.fuel < MAX_FUEL - 0.3;
        if (!needs) {
            this.floatText('BOX: TUTTO OK', this.lx, this.baseY - 18, '#80deea');
            return;
        }
        this.state = 'pit';
        this.pit = { phase: 'in', t: 0, dur: 0, dmg0: 0, fuel0: 0 };
        // il lampeggio dell'invulnerabilità si fermerebbe a metà durante la sosta: kart invisibile
        this.invuln = 0;
        this.turbo = 0;
        this.spin = 0;
        this.vx = 0;
        this.showBanner('BOX!', '#22e6ff');
    }

    /**
     * Macchina a stati della sosta ai box:
     * 'in'   frenata e allineamento al centro della corsia box,
     * 'stop' riparazione e rifornimento interpolati per p.dur secondi (meccanici a schermo),
     * 'out'  ripartenza; sopra i 70 km/h si torna allo stato 'race' con 1,2 s di invulnerabilità.
     */
    updatePit(dt) {
        const p = this.pit;
        this.time += dt;
        p.t += dt;

        // il kart si allinea al centro della corsia box e raddrizza
        const tx = laneCenter(PIT_LANE);
        this.lx += clamp(tx - this.lx, -80 * dt, 80 * dt);
        this.rot += (0 - this.rot) * Math.min(1, dt * 8);
        this.lift += (0 - this.lift) * Math.min(1, dt * 4);

        if (p.phase === 'in') {
            this.speed = Math.max(0, this.speed - 110 * dt);
            if (this.speed === 0) {
                p.phase = 'stop';
                p.t = 0;
                p.dmg0 = this.damage;
                p.fuel0 = this.fuel;
                // durata proporzionale al lavoro: riparazione + rifornimento
                p.dur = 1.2 + (p.dmg0 / 100) * 2.5 + (MAX_FUEL - p.fuel0) * 0.15;
                this.audio.play('fuel');
            }
        } else if (p.phase === 'stop') {
            const k = Math.min(1, p.t / p.dur);
            this.damage = p.dmg0 * (1 - k);
            this.fuel = p.fuel0 + (MAX_FUEL - p.fuel0) * k;
            if (Math.random() < 0.25) {
                const y = this.baseY;
                const x = this.screenX(this.lx, y) + (Math.random() < 0.5 ? -9 : 9);
                this.particles.push({ x, y: y + rand(-6, 6), vx: rand(-40, 40), vy: rand(-50, 0), life: 0.2, max: 0.2, size: 1, color: '#fff59d', ground: false });
            }
            if (k >= 1) {
                p.phase = 'out';
                this.pitStops++;
                const left = MAX_PITS - this.pitStops;
                this.floatText(left > 0 ? `PRONTO! BOX RIMASTI: ${left}` : 'ULTIMA SOSTA!', this.lx, this.baseY - 18, left > 0 ? '#69f0ae' : '#ffab40');
                this.audio.play('start', 0.5);
            }
        } else {
            this.speed = Math.min(this.maxSpeed, this.speed + 45 * dt);
            if (this.speed >= 70) {
                this.state = 'race';
                this.pit = null;
                this.invuln = 1.2;
            }
        }

        const meters = this.speed * METERS_PER_KMH * dt;
        this.distance += meters;
        this.spawnLapMarks();

        // gli avversari non attraversano il kart fermo: si spostano di corsia
        for (const e of this.entities) {
            if (e.type === 'kart' && !e.knocked && e.lane === PIT_LANE && Math.abs(e.y - this.baseY) < 70) {
                e.lane = 1;
                e.pending = 1;
                e.blink = 0;
            }
        }

        this.scrollWorld(dt);
        this.updateEntities(dt);
        this.updateTexts(dt);
    }

    /** Corsia box dipinta sulla corsia di destra, dal punto d'ingresso fino al traguardo. */
    drawPitLane(sg, yEntry) {
        const x0 = KERB_W + LANE_W * PIT_LANE;
        const top = Math.floor(yEntry - PIT_LEN);
        const h = PIT_LEN;
        sg.fillStyle = 'rgba(33,150,243,0.30)';
        sg.fillRect(x0, top, LANE_W, h);
        // linea continua di separazione
        sg.fillStyle = '#fafafa';
        sg.fillRect(x0 - 1, top, 2, h);
        // frecce verso l'alto
        sg.fillStyle = 'rgba(255,255,255,0.75)';
        const cx = x0 + LANE_W / 2;
        for (let i = 1; i < 4; i++) {
            const ay = top + (h / 4) * i;
            for (let k = 0; k < 4; k++) {
                sg.fillRect(cx - 4 + k, ay + 3 - k, 1, 2);
                sg.fillRect(cx + 3 - k, ay + 3 - k, 1, 2);
            }
        }
        // scritta PIT in pixel all'ingresso
        const glyphs = {
            P: ['111', '101', '111', '100', '100'],
            I: ['111', '010', '010', '010', '111'],
            T: ['111', '010', '010', '010', '010']
        };
        sg.fillStyle = '#ffffff';
        let gx = cx - 7;
        const gy = Math.floor(yEntry) - 12;
        for (const ch of 'PIT') {
            glyphs[ch].forEach((row, r) => {
                [...row].forEach((v, c) => { if (v === '1') sg.fillRect(gx + c * 1.5, gy + r * 1.5, 1.5, 1.5); });
            });
            gx += 5.5;
        }
    }

    /** Piazzola del box attorno al kart fermo. */
    drawPitBox(sg) {
        const x = Math.round(KERB_W + this.lx - 13);
        const y = Math.round(this.baseY - 15);
        sg.fillStyle = '#ffd600';
        sg.fillRect(x, y, 26, 2);
        sg.fillRect(x, y + 28, 26, 2);
        sg.fillRect(x, y, 2, 30);
        sg.fillRect(x + 24, y, 2, 30);
    }

    /** Meccanici in pixel art attorno al kart durante la sosta. */
    drawCrew(g, x, y) {
        const t = this.crowdT;
        const suit = this.playerColor;
        const spots = [[-14, -7], [13, -7], [-14, 6], [13, 6]];
        spots.forEach(([ox, oy], i) => {
            const bob = Math.floor(t * 8 + i) % 2;
            const px = Math.round(x + ox);
            const py = Math.round(y + oy + bob);
            g.fillStyle = 'rgba(0,0,0,0.3)';
            g.fillRect(px - 1, py + 1, 4, 4);
            g.fillStyle = suit;
            g.fillRect(px - 1, py, 3, 4);
            g.fillStyle = '#eceff1';
            g.fillRect(px - 1, py - 3, 3, 3);
            // braccio con avvitatore verso la ruota
            g.fillStyle = '#90a4ae';
            g.fillRect(ox < 0 ? px + 2 : px - 3, py + 1 - bob, 2, 1);
        });
        // uomo con il "lecca-lecca" davanti al kart
        const lx = Math.round(x);
        const ly = Math.round(y - 20);
        g.fillStyle = suit;
        g.fillRect(lx - 1, ly, 3, 4);
        g.fillStyle = '#eceff1';
        g.fillRect(lx - 1, ly - 3, 3, 3);
        g.fillStyle = '#9e9e9e';
        g.fillRect(lx, ly - 8, 1, 5);
        g.fillStyle = this.pit && this.pit.t / (this.pit.dur || 1) > 0.95 ? '#00e676' : '#ff1744';
        g.fillRect(lx - 2, ly - 11, 5, 4);
    }

    /** Pannello di avanzamento durante la sosta, oppure l'avviso "BOX APERTO" quando la corsia box è in arrivo. */
    drawPitHud(ctx, f, font) {
        f = Math.max(f, 16);
        const cw = this.cw;
        ctx.textAlign = 'center';
        if (this.pit) {
            const p = this.pit;
            const k = p.phase === 'stop' ? Math.min(1, p.t / (p.dur || 1)) : p.phase === 'out' ? 1 : 0;
            const w = Math.min(cw * 0.6, 280);
            const x = (cw - w) / 2;
            const y = this.ch * 0.46;
            const bh = f * 0.9;
            ctx.fillStyle = 'rgba(10,0,30,0.75)';
            ctx.fillRect(x - f, y - f * 0.8, w + f * 2, f * 6);
            ctx.strokeStyle = '#22e6ff';
            ctx.lineWidth = 2;
            ctx.strokeRect(x - f, y - f * 0.8, w + f * 2, f * 6);
            ctx.font = font(f * 0.9);
            ctx.fillStyle = '#22e6ff';
            ctx.fillText('🔧 BOX', cw / 2, y);
            const bar = (label, value, by, col) => {
                ctx.font = font(Math.max(10, f * 0.55));
                ctx.fillStyle = '#fff';
                ctx.fillText(label, cw / 2, by);
                ctx.fillStyle = 'rgba(255,255,255,0.15)';
                ctx.fillRect(x, by + f * 0.7, w, bh);
                ctx.fillStyle = col;
                ctx.fillRect(x, by + f * 0.7, w * value, bh);
            };
            bar('RIPARAZIONE', k, y + f * 1.3, '#ff9100');
            bar('RIFORNIMENTO', k, y + f * 3.1, '#00e676');
            return;
        }
        const z = this.pitZone;
        if (this.state === 'race' && z && !z.checked) {
            const urgent = this.damage > 25 || this.fuel < 6;
            const blink = Math.floor(performance.now() / 300) % 2 === 0;
            if (!urgent && !blink) return;
            ctx.font = font(Math.max(urgent ? 11 : 10, f * (urgent ? 0.8 : 0.6)));
            const left = MAX_PITS - this.pitStops;
            const msg = urgent ? `BOX APERTO ▶ CORSIA DESTRA (${left}/${MAX_PITS})` : `BOX APERTO ▶ ${left}/${MAX_PITS}`;
            const y = this.ch * 0.5;
            ctx.fillStyle = '#000';
            ctx.fillText(msg, cw / 2 + 2, y + 2);
            ctx.fillStyle = urgent && blink ? '#ffea00' : '#22e6ff';
            ctx.fillText(msg, cw / 2, y);
        }
    }

    /**
     * Fa scorrere verso il basso scenario, linee e decorazioni in base alla velocità,
     * e genera nuove decorazioni e nuove "righe" di traffico in cima allo schermo.
     */
    scrollWorld(dt) {
        const scroll = this.speed * KMH_TO_PX * dt;
        this.scroll = scroll;
        this.worldScroll += scroll;
        this.wheel += this.speed * dt * 0.25;

        for (const d of this.decos) d.y += scroll;
        this.decos = this.decos.filter(d => d.y < this.H + 100);

        for (const m of this.marks) m.y += scroll;
        if (this.pitZone) {
            this.pitZone.y += scroll;
            if (this.pitZone.y - PIT_LEN > this.H + 20) this.pitZone = null;
        }
        this.marks = this.marks.filter(m => m.y < this.H + 20);

        this.decoAcc += scroll;
        if (this.decoAcc >= this.nextDeco) {
            this.decoAcc = 0;
            this.nextDeco = rand(12, 30);
            this.spawnDeco(-40);
        }
        this.lampAcc += scroll;
        if (this.lampAcc >= 150) {
            this.lampAcc = 0;
            this.spawnLamps(-20);
        }

        if (this.state === 'race') {
            this.rowAcc += scroll;
            if (this.rowAcc >= this.rowGap) {
                this.rowAcc = 0;
                this.spawnRow();
                this.rowGap = Math.max(72, 150 - this.level * 10) * rand(0.85, 1.25) / this.theme.traffic;
            }
        }
    }

    // ---------------------------------------------------------------- spawn
    /** Spazio utilizzabile per le decorazioni su un lato (l'acqua lo riduce). */
    sideMax(side) {
        const w = this.theme.water;
        return w && w.side === side ? Math.min(this.sideW, w.from) : this.sideW;
    }

    /** Estrae un tipo di decorazione secondo i pesi del tema della pista. */
    pickDecoKind() {
        const weights = this.theme.deco;
        const total = Object.values(weights).reduce((a, b) => a + b, 0);
        let r = Math.random() * total;
        for (const [k, w] of Object.entries(weights)) {
            r -= w;
            if (r <= 0) return k;
        }
        return 'bush';
    }

    /** Crea una decorazione ai lati della pista; rispetta l'acqua e lo spazio disponibile. */
    spawnDeco(y) {
        const water = this.theme.water;
        // yacht in acqua
        if (water && Math.random() < 0.12 && this.sideW > water.from + 14) {
            this.decos.push({ kind: 'yacht', side: water.side, d: rand(water.from + 3, this.sideW - 8), y });
            return;
        }
        if (this.sideW < 10) return;
        const kind = this.pickDecoKind();
        const v = (Math.random() * 4) | 0;
        const w = kind === 'building' ? this.S.buildings[v].width : DECO_W[kind];
        let side = Math.random() < 0.5 ? 0 : 1;
        if (this.sideMax(side) - w < 1) side = 1 - side;
        const max = this.sideMax(side);
        const limit = this.theme.water && this.theme.water.side === side ? max - w : this.sideW - 4;
        if (limit < 1) return;
        const near = kind === 'tires' || kind === 'hay';
        const d = near ? rand(1, Math.min(10, limit)) : rand(Math.min(4, limit), limit);
        this.decos.push({ kind, side, d, y, v });
    }

    /** Lampioni sfalsati sui due lati (fanno luce di notte). */
    spawnLamps(y) {
        if (this.sideW < 8) return;
        this.decos.push({ kind: 'lamp', side: 0, d: 2, y });
        this.decos.push({ kind: 'lamp', side: 1, d: 2, y: y - 75 });
    }

    /** True se in quella corsia c'è già qualcosa appena entrato dall'alto (evita sovrapposizioni). */
    laneBusyNearTop(lane) {
        return this.entities.some(e => e.lane === lane && e.y < 30);
    }

    /**
     * Genera una "riga" di ostacoli. Regola di equità: una corsia resta sempre libera
     * ed è raggiungibile da quella libera della riga precedente (mai più di una corsia di
     * distanza). Con la corsia box in arrivo, la corsia libera è forzata su PIT_LANE.
     */
    spawnRow() {
        // una corsia sempre libera, raggiungibile da quella libera precedente
        const pitOpen = this.pitZone && !this.pitZone.checked;
        const pf = pitOpen ? PIT_LANE : clamp(this.prevFree + randInt(-1, 1), 0, 2);
        this.prevFree = pf;

        if (Math.random() < 0.12) {
            if (Math.random() < 0.5) this.spawnFuel(pf);
            return;
        }

        const p2 = Math.min(0.6, 0.15 + this.level * 0.06);
        const blockCount = Math.random() < p2 ? 2 : 1;
        const others = [0, 1, 2].filter(l => l !== pf).sort(() => Math.random() - 0.5);
        const blocked = others.slice(0, blockCount);
        const oilP = this.level >= 1 ? (0.18 + this.level * 0.02) * this.theme.oil : 0;

        for (const l of blocked) {
            if (this.laneBusyNearTop(l)) continue;
            if (Math.random() < oilP) this.spawnOil(l);
            else this.spawnOpponent(l);
        }

        // bidoni di carburante in una corsia libera, più frequenti col serbatoio basso
        const fuelP = 0.12 + 0.3 * (1 - this.fuel / MAX_FUEL);
        if (Math.random() < fuelP) this.spawnFuel(pf);
    }

    /** Kart avversario: colore diverso da quello del giocatore, casco di uno dei piloti. */
    spawnOpponent(lane) {
        const colors = Object.values(KART_COLORS).filter(c => c !== this.playerColor);
        const body = colors[(Math.random() * colors.length) | 0];
        const rival = DRIVERS[(Math.random() * DRIVERS.length) | 0];
        this.entities.push({
            type: 'kart', lane, lx: laneCenter(lane), y: -20,
            kmh: Math.min(125, 70 + this.level * 7),
            frames: getKartFrames(body, rival.base, rival.stripe),
            wheel: Math.random() * 2,
            changeT: rand(1.5, 4.5), blink: 0, pending: lane,
            rot: 0, rotV: 0, kvx: 0, knocked: false, passed: false
        });
    }

    /** Macchia d'olio: fa girare il kart e aggiunge danni. */
    spawnOil(lane) {
        this.entities.push({ type: 'oil', lane, lx: laneCenter(lane) + rand(-6, 6), y: -20, used: false });
    }

    /** Bidone di carburante (+1 L). */
    spawnFuel(lane) {
        if (this.laneBusyNearTop(lane)) return;
        this.entities.push({ type: 'fuel', lane, lx: laneCenter(lane), y: -24, t: 0 });
    }

    // ---------------------------------------------------------------- entities
    updateEntities(dt) {
        const scroll = this.scroll;
        const px = this.lx;
        const py = this.baseY + this.lift;

        for (const e of this.entities) {
            if (e.type === 'kart') {
                e.y += (this.speed - e.kmh) * KMH_TO_PX * dt;
                e.wheel += e.kmh * dt * 0.25;
                if (e.knocked) {
                    e.lx += e.kvx * dt;
                    e.kvx *= 1 - Math.min(1, dt * 2);
                    e.rot += e.rotV * dt;
                    e.rotV *= 1 - Math.min(1, dt * 1.5);
                    e.kmh = Math.max(20, e.kmh - 60 * dt);
                } else {
                    this.updateAI(e, dt, py);
                }
            } else {
                e.y += scroll;
                if (e.type === 'fuel') e.t += dt;
            }

            if (e.dead) continue;
            const dx = Math.abs(e.lx - px);
            const dy = Math.abs(e.y - py);

            if (e.type === 'kart' && !e.knocked) {
                if (dx < 13 && dy < 15 && this.invuln <= 0 && this.state === 'race') this.crash(e);
                if (!e.passed && e.y - 12 > py) {
                    e.passed = true;
                    this.overtakes++;
                    if (dx < 22) {
                        this.nearMisses++;
                        this.floatText('SFIORATO!', this.lx, py - 16, '#ffd740');
                    }
                }
            } else if (e.type === 'fuel') {
                if (dx < 12 && dy < 14) {
                    e.dead = true;
                    this.fuel = Math.min(MAX_FUEL, this.fuel + 1);
                    this.audio.play('fuel');
                    this.floatText('+1L', e.lx, e.y - 8, '#69f0ae');
                    this.burst(this.screenX(e.lx, e.y), e.y, ['#69f0ae', '#ffff8d', '#ffffff'], 14, 60);
                }
            } else if (e.type === 'oil') {
                if (!e.used && dx < 10 && dy < 8 && this.spin <= 0) {
                    e.used = true;
                    this.spin = 0.7;
                    this.speed *= 0.8;
                    this.addDamage(DMG_OIL);
                    this.shake(0.3, 2);
                    this.floatText('OLIO!', this.lx, py - 16, '#b388ff');
                }
            }
        }
        this.entities = this.entities.filter(e => !e.dead && e.y < this.H + 40 && e.y > -90);
    }

    /**
     * IA degli avversari: seguono la corsia e, dal primo km, ogni tanto la cambiano
     * con la freccia. Mai a ridosso del giocatore e mai chiudendo tutte e tre le corsie.
     */
    updateAI(e, dt, py) {
        const tx = laneCenter(e.lane);
        const step = 45 * dt;
        e.lx += clamp(tx - e.lx, -step, step);

        if (e.blink > 0) {
            e.blink -= dt;
            if (e.blink <= 0) e.lane = e.pending;
            return;
        }
        if (this.level < 1) return;
        e.changeT -= dt;
        if (e.changeT > 0) return;
        e.changeT = rand(2, 5);

        // mai cambi di corsia a ridosso del giocatore
        if (e.y < 0 || e.y > py - 90) return;
        const nl = e.lane + (Math.random() < 0.5 ? -1 : 1);
        if (nl < 0 || nl > 2) return;
        const near = this.entities.filter(o => o !== e && o.type !== 'fuel' && !o.knocked && Math.abs(o.y - e.y) < 36);
        if (near.some(o => o.lane === nl || o.pending === nl)) return;
        const lanes = new Set(near.map(o => o.lane));
        lanes.add(nl);
        if (lanes.size >= 3) return; // non chiudere tutte le corsie
        e.pending = nl;
        e.blink = 0.7;
    }

    /** Urto con un avversario: l'avversario viene sbalzato, il giocatore rallenta, prende danni e diventa invulnerabile per 1,3 s. */
    crash(e) {
        const side = Math.sign(e.lx - this.lx) || 1;
        e.knocked = true;
        e.kvx = side * 70;
        e.rotV = side * 9;
        this.vx = -side * 120;
        this.invuln = 1.3;
        this.speed *= 0.45;
        this.addDamage(DMG_CRASH);
        this.audio.play('collision');
        this.shake(0.4, 4);
        const cy = (this.baseY + e.y) / 2;
        const cx = this.screenX((this.lx + e.lx) / 2, cy);
        this.burst(cx, cy, ['#ffeb3b', '#ffffff', '#ff9800'], 22, 110);
        this.burst(cx, cy, ['#9e9e9e', '#757575'], 8, 30, true);
        this.floatText(`+${DMG_CRASH}% DANNI`, this.lx, this.baseY - 18, '#ff5252');
    }

    /** Fine partita ('fuel' o 'damage'); onGameOver viene chiamato dopo 1,6 s di rallentamento. */
    endGame(reason = 'fuel') {
        if (this.state === 'over') return;
        this.state = 'over';
        this.endReason = reason;
        this.turbo = 0;
        this.audio.play('finish');
        this.showBanner(reason === 'damage' ? 'KART DISTRUTTO' : 'FUEL ESAURITO', '#ff5252');
        if (reason === 'damage') {
            const y = this.baseY + this.lift;
            this.burst(this.screenX(this.lx, y), y, ['#ff6d00', '#ffea00', '#ffffff'], 30, 120);
            this.burst(this.screenX(this.lx, y), y, ['#616161', '#424242'], 14, 40, true);
        }
    }

    // ---------------------------------------------------------------- fx
    shake(t, mag) {
        this.shakeMag = this.shakeT > 0 ? Math.max(mag, this.shakeMag) : mag;
        this.shakeT = Math.max(this.shakeT, t);
    }

    /** Esplosione di particelle (scintille, fumo, raccolta carburante). */
    burst(x, y, colors, n, speed, smoke = false) {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const v = rand(0.3, 1) * speed;
            this.particles.push({
                x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
                life: rand(0.3, 0.6) * (smoke ? 2 : 1), max: 0.6 * (smoke ? 2 : 1),
                size: smoke ? 3 : 1, color: colors[(Math.random() * colors.length) | 0],
                ground: smoke
            });
        }
    }

    /** Effetti continui del kart: scarico, fumo da danni, spruzzi sul bagnato, fiamma del turbo, polvere sul cordolo, segni del testacoda. */
    emitKartFx(dt) {
        const y = this.baseY + this.lift;
        const x = this.screenX(this.lx, y);
        if (this.damage > 50) {
            this.smokeT -= dt;
            if (this.smokeT <= 0) {
                this.smokeT = this.damage > 80 ? 0.04 : 0.1;
                const dark = this.damage > 80;
                this.particles.push({ x: x + rand(-3, 3), y: y + rand(-2, 4), vx: rand(-10, 10), vy: rand(-25, -5), life: 0.9, max: 0.9, size: 3, color: dark ? 'rgba(40,40,40,0.7)' : 'rgba(150,150,150,0.55)', ground: true });
                if (dark && Math.random() < 0.4) {
                    this.particles.push({ x: x + rand(-4, 4), y: y + rand(-4, 6), vx: rand(-40, 40), vy: rand(-40, 10), life: 0.25, max: 0.25, size: 1, color: Math.random() < 0.5 ? '#ffab00' : '#ff3d00', ground: false });
                }
            }
        }
        this.exhaustT -= dt;
        if (this.exhaustT <= 0) {
            this.exhaustT = 0.06;
            this.particles.push({ x: x + rand(-1, 1), y: y + 9, vx: rand(-6, 6), vy: 10, life: 0.5, max: 0.5, size: 2, color: 'rgba(200,200,200,0.5)', ground: true });
        }
        if (this.theme.rain && this.speed > 40 && Math.random() < 0.5) {
            // spruzzi d'acqua dalle gomme posteriori
            this.particles.push({ x: x + (Math.random() < 0.5 ? -7 : 7), y: y + 8, vx: rand(-20, 20), vy: rand(20, 50), life: 0.3, max: 0.3, size: 1, color: 'rgba(200,220,255,0.8)', ground: true });
        }
        if (this.turbo > 0) {
            for (let i = 0; i < 3; i++) {
                this.particles.push({ x: x + rand(-1.5, 1.5), y: y + 10, vx: rand(-10, 10), vy: rand(50, 110), life: 0.18, max: 0.18, size: rand(1, 3) | 0, color: Math.random() < 0.5 ? '#ff6d00' : '#ffea00', ground: false });
            }
            if (Math.random() < 0.6) {
                this.particles.push({ x: rand(0, this.W), y: -10, vx: 0, vy: 700, life: 0.6, max: 0.6, size: 1, color: 'rgba(255,255,255,0.5)', line: true });
            }
        }
        if (this.onKerb && this.speed > 30) {
            this.shake(0.05, 1);
            this.particles.push({ x: x + rand(-8, 8), y: y + 8, vx: rand(-15, 15), vy: rand(0, 20), life: 0.4, max: 0.4, size: 2, color: '#a1887f', ground: true });
        }
        if (this.spin > 0) {
            this.particles.push({ x: x + rand(-6, 6), y: y + rand(-6, 6), vx: 0, vy: 0, life: 1.2, max: 1.2, size: 2, color: 'rgba(20,20,20,0.5)', ground: true });
        }
    }

    /** Avanza le particelle; quelle "a terra" scorrono con la strada. Massimo 500 per non pesare sui telefoni. */
    updateParticles(dt) {
        const scroll = this.scroll || 0;
        for (const p of this.particles) {
            p.x += p.vx * dt;
            p.y += p.vy * dt + (p.ground ? scroll : 0);
            p.life -= dt;
        }
        this.particles = this.particles.filter(p => p.life > 0 && p.y < this.H + 20);
        if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
        if (this.shakeT > 0) this.shakeT -= dt;
    }

    /** Pioggia (Spa e simili) o petali di ciliegio (Suzuka). */
    updateWeather(dt) {
        if (!this.weather.length) return;
        const scroll = this.scroll || 0;
        for (const w of this.weather) {
            if (this.theme.rain) {
                w.x -= 60 * dt;
                w.y += 420 * dt + scroll * 0.5;
            } else {
                w.p += dt * 2;
                w.x += Math.sin(w.p) * 20 * dt + 10 * dt;
                w.y += 25 * dt + scroll;
            }
            if (w.y > this.H) { w.y = -4; w.x = rand(0, this.W + 40); }
            if (w.x < -4) w.x = this.W;
            if (w.x > this.W + 4) w.x = 0;
        }
    }

    /** Testo che sale e svanisce sopra il kart (+1L, SFIORATO!, danni...). */
    floatText(text, lx, y, color) {
        this.texts.push({ text, x: this.screenX(lx, y), y, t: 0, color });
    }

    /** Scritta grande al centro (GO!, GIRO 2, BOX!, fine gara). */
    showBanner(text, color) {
        this.banner = { text, color, t: 0 };
    }

    /** Aggiorna testi fluttuanti e banner; mostra "GIRO n" quando il kart supera il traguardo. */
    updateTexts(dt) {
        for (const t of this.texts) { t.t += dt; t.y -= 20 * dt; }
        this.texts = this.texts.filter(t => t.t < 1);
        if (this.banner) {
            this.banner.t += dt;
            if (this.banner.t > 1.8 && this.state !== 'over') this.banner = null;
        }
        const py = this.baseY;
        for (const m of this.marks) {
            if (m.start) continue;
            if (!m.passed && m.y > py) {
                m.passed = true;
                this.showBanner(`GIRO ${m.lap + 1}`, '#ffd740');
                this.audio.play('victory', 0.5);
            }
        }
    }

    // ---------------------------------------------------------------- curve
    /**
     * Calcola lo spostamento orizzontale di ogni riga dello schermo:
     * si integra la curvatura (direzione) e poi la direzione (spostamento),
     * partendo dalla riga del kart verso l'alto e verso il basso.
     */
    computeRowShift() {
        const H = this.H;
        const rs = this.rowShift;
        const base = clamp(Math.round(this.baseY), 0, H);
        const k = (2 * this.amp) / (220 * 220);
        const limit = this.amp * 1.4;
        rs[base] = 0;
        for (const dir of [-1, 1]) {
            let heading = 0;
            let x = 0;
            for (let y = base + dir; y >= 0 && y <= H; y += dir) {
                const ahead = (base - y) / PX_PER_M;
                const c = this.curvAtMeters(this.distance + ahead);
                heading += c * k * -dir;
                x += heading;
                rs[y] = clamp(x, -limit, limit);
            }
        }
    }

    /** Spostamento orizzontale della strada alla riga y dello schermo (vedi computeRowShift). */
    shiftAt(y) {
        const i = clamp(Math.round(y), 0, this.H);
        return this.rowShift[i];
    }

    /** Converte una posizione relativa alla strada (lx) nella x in pixel logici, curva compresa. */
    screenX(lx, y) {
        return this.roadX + lx + this.shiftAt(y);
    }

    // ---------------------------------------------------------------- render
    dayNight() {
        const cyc = (this.distance % DAY_CYCLE_M) / DAY_CYCLE_M;
        const night = smoothstep(0.28, 0.45, cyc) * (1 - smoothstep(0.85, 1.0, cyc));
        const warm = Math.max(0, 1 - Math.abs(cyc - 0.33) / 0.1) + Math.max(0, 1 - Math.abs(cyc - 0.93) / 0.07);
        return { night, warm: Math.min(1, warm) };
    }

    /** x in pixel logici di una decorazione larga w: lato sinistro o destro, distanza dal cordolo, curva. */
    decoX(d, w) {
        const sh = this.shiftAt(d.y + (d.kind === 'stand' ? 45 : 8));
        return (d.side === 0
            ? this.roadX - KERB_W - d.d - w
            : this.roadX + ROAD_W + KERB_W + d.d) + sh;
    }

    /**
     * Disegno di un frame, dal fondo verso l'alto:
     * terreno → acqua → decorazioni → strada curva → particelle a terra → kart (ordinati per y)
     * → meccanici → particelle in aria → meteo → luce (pioggia, tramonto, notte) → canvas visibile → HUD.
     */
    render() {
        const g = this.g;
        const { W, H, roadX, S } = this;
        const ws = this.worldScroll;
        this.computeRowShift();

        // terreno
        const go = mod(ws, 64);
        for (let y = go - 64; y < H; y += 64) {
            for (let x = 0; x < W; x += 64) g.drawImage(S.ground, x, Math.floor(y));
        }

        // acqua (fiume, lago, porto)
        if (this.theme.water) this.drawWater(g);

        // decorazioni
        for (const d of this.decos) this.drawDeco(g, d);

        // strada dritta sul buffer, poi piegata a fasce
        this.drawStrip();
        for (let y = 0; y < H; y += BAND) {
            const sh = Math.round(this.rowShift[y]);
            g.drawImage(this.strip, 0, y, STRIP_W, BAND, roadX - KERB_W + sh, y, STRIP_W, BAND);
        }

        // particelle a terra
        this.drawParticles(g, true);

        // kart (ordinati per y)
        const karts = this.entities.filter(e => e.type === 'kart');
        const py = this.baseY + this.lift;
        const list = karts.map(e => ({ e, y: e.y }));
        list.push({ e: null, y: py });
        list.sort((a, b) => a.y - b.y);
        for (const it of list) {
            if (it.e) {
                const e = it.e;
                const blinkOn = e.blink > 0 && Math.floor(e.blink * 8) % 2 === 0;
                this.drawKart(g, e.frames[Math.floor(e.wheel) % 2], this.screenX(e.lx, e.y), e.y, e.rot,
                    blinkOn ? Math.sign(e.pending - e.lane) : 0);
            } else {
                const visible = this.invuln <= 0 || Math.floor(this.invuln * 12) % 2 === 0;
                if (visible) {
                    this.drawKart(g, this.playerFrames[Math.floor(this.wheel) % 2], this.screenX(this.lx, py), py, this.rot, 0);
                }
            }
        }

        if (this.pit && this.pit.phase === 'stop') this.drawCrew(g, this.screenX(this.lx, py), py);

        this.drawParticles(g, false);
        this.drawWeather(g);

        // luce: pioggia, tramonto, notte
        const { night, warm } = this.dayNight();
        if (this.theme.rain) {
            g.fillStyle = 'rgba(40,55,90,0.28)';
            g.fillRect(0, 0, W, H);
        }
        if (warm > 0.01) {
            g.fillStyle = `rgba(255,110,40,${0.2 * warm})`;
            g.fillRect(0, 0, W, H);
        }
        if (night > 0.01) this.drawNight(g, night, karts, py);

        this.present();
        this.drawHud();
    }

    /** Cordoli, asfalto, segnaletica e oggetti a terra, in coordinate dritte. */
    drawStrip() {
        const sg = this.sg;
        const H = this.H;
        const ws = this.worldScroll;
        const [k1, k2] = this.theme.kerb;

        const ko = mod(ws, 24);
        for (let i = -2; i * 12 < H + 24; i++) {
            const y = Math.floor(i * 12 + ko);
            sg.fillStyle = (i & 1) ? k2 : k1;
            sg.fillRect(0, y, KERB_W, 12);
            sg.fillRect(KERB_W + ROAD_W, y, KERB_W, 12);
        }

        const ao = mod(ws, 64);
        for (let y = ao - 64; y < H; y += 64) {
            for (let x = 0; x < ROAD_W; x += 64) {
                const w = Math.min(64, ROAD_W - x);
                sg.drawImage(this.S.asphalt, 0, 0, w, 64, KERB_W + x, Math.floor(y), w, 64);
            }
        }
        if (this.theme.rain) {
            // asfalto bagnato: riflessi
            sg.fillStyle = 'rgba(160,190,255,0.10)';
            for (let i = 0; i < 6; i++) {
                const y = mod(i * 47 + ws * 0.9, H + 20) - 10;
                sg.fillRect(KERB_W + 8 + ((i * 37) % (ROAD_W - 30)), y, 14, 3);
            }
        }
        sg.fillStyle = '#e0e0e0';
        sg.fillRect(KERB_W, 0, 1, H);
        sg.fillRect(KERB_W + ROAD_W - 1, 0, 1, H);

        sg.fillStyle = 'rgba(255,255,255,0.85)';
        const lo = mod(ws, 24);
        for (let i = -1; i * 24 < H + 24; i++) {
            const y = Math.floor(i * 24 + lo);
            for (let l = 1; l < LANES; l++) sg.fillRect(KERB_W + LANE_W * l - 1, y, 2, 12);
        }

        if (this.pitZone) this.drawPitLane(sg, this.pitZone.y);
        for (const m of this.marks) this.drawCheckered(sg, Math.floor(m.y));
        if (this.pit && this.pit.phase === 'stop') this.drawPitBox(sg);

        for (const e of this.entities) {
            const x = Math.round(KERB_W + e.lx);
            const y = Math.round(e.y);
            if (e.type === 'oil') sg.drawImage(this.S.oil, x - 9, y - 6);
            else if (e.type === 'fuel') {
                const bob = Math.round(Math.sin(e.t * 6));
                sg.fillStyle = 'rgba(0,0,0,0.3)';
                sg.fillRect(x - 5, y + 6, 12, 3);
                sg.drawImage(this.S.fuel, x - 6, y - 7 + bob);
            }
        }
    }

    /** Fiume, lago o porto su un lato, a fasce che seguono la curva della strada, con riva e onde animate. */
    drawWater(g) {
        const w = this.theme.water;
        const H = this.H;
        const t = this.crowdT;
        for (let y = 0; y < H; y += BAND) {
            const sh = Math.round(this.rowShift[y]);
            let x0, x1;
            if (w.side === 0) {
                x0 = 0;
                x1 = this.roadX - KERB_W - w.from + sh;
            } else {
                x0 = this.roadX + ROAD_W + KERB_W + w.from + sh;
                x1 = this.W;
            }
            if (x1 <= x0) continue;
            g.fillStyle = '#1565c0';
            g.fillRect(x0, y, x1 - x0, BAND);
            // riva
            g.fillStyle = '#d7c48f';
            g.fillRect(w.side === 0 ? x1 - 2 : x0, y, 2, BAND);
        }
        // onde
        g.fillStyle = 'rgba(144,202,249,0.7)';
        const span = Math.max(1, this.sideW - w.from);
        for (let i = 0; i < 40; i++) {
            const y = mod(i * 29 + this.worldScroll, H + 10) - 5;
            const sh = this.shiftAt(y);
            const off = mod(i * 53 + Math.sin(t * 2 + i) * 3, span);
            const x = w.side === 0
                ? this.roadX - KERB_W - w.from - 4 - off + sh
                : this.roadX + ROAD_W + KERB_W + w.from + 4 + off + sh;
            g.fillRect(Math.round(x), Math.round(y), 3, 1);
        }
    }

    /** Disegna una decorazione (alberi, edifici, yacht, gomme, balle di fieno, tribune, lampioni). */
    drawDeco(g, d) {
        const y = Math.floor(d.y);
        const S = this.S;
        switch (d.kind) {
            case 'tree': case 'sakura': case 'palm': case 'pine': {
                const w = DECO_W[d.kind];
                const s = d.kind === 'tree' ? S.trees[d.v % 2] : S[d.kind];
                const x = Math.floor(this.decoX(d, w));
                g.fillStyle = 'rgba(0,0,0,0.25)';
                g.beginPath();
                g.ellipse(x + w / 2 + 3, y + w / 2 + 3, w * 0.4, w * 0.34, 0, 0, Math.PI * 2);
                g.fill();
                g.drawImage(s, x, y);
                break;
            }
            case 'building': {
                const s = S.buildings[d.v];
                const x = Math.floor(this.decoX(d, s.width));
                g.fillStyle = 'rgba(0,0,0,0.3)';
                g.fillRect(x + 4, y + 4, s.width, s.height);
                g.drawImage(s, x, y);
                break;
            }
            case 'yacht': {
                const x = Math.floor(this.decoX(d, 10));
                g.fillStyle = 'rgba(255,255,255,0.35)';
                g.fillRect(x + 3, y + 24, 4, 6);
                g.drawImage(S.yacht, x, y);
                break;
            }
            case 'bush':
                g.drawImage(S.bush, Math.floor(this.decoX(d, 14)), y);
                break;
            case 'tires': {
                const x = Math.floor(this.decoX(d, 12));
                g.drawImage(S.tires[d.v % 2], x, y);
                g.drawImage(S.tires[1 - (d.v % 2)], x, y + 10);
                break;
            }
            case 'hay':
                g.drawImage(S.hay, Math.floor(this.decoX(d, 14)), y);
                break;
            case 'stand': {
                const frame = Math.floor(this.crowdT * 4) % 2;
                const x = Math.floor(this.decoX(d, 26));
                g.save();
                if (d.side === 1) {
                    g.translate(x + 26, 0);
                    g.scale(-1, 1);
                    g.drawImage(S.grandstand[frame], 0, y);
                } else {
                    g.drawImage(S.grandstand[frame], x, y);
                }
                g.restore();
                break;
            }
            case 'lamp': {
                const x = Math.floor(this.decoX(d, 3));
                g.fillStyle = 'rgba(0,0,0,0.3)';
                g.fillRect(x + 1, y + 2, 3, 3);
                g.fillStyle = '#607d8b';
                g.fillRect(x, y, 3, 3);
                const ax = d.side === 0 ? x + 3 : x - 5;
                g.fillStyle = '#90a4ae';
                g.fillRect(ax, y + 1, 5, 1);
                g.fillStyle = '#fff59d';
                g.fillRect(d.side === 0 ? ax + 4 : ax, y, 2, 3);
                break;
            }
        }
    }

    /** Linea a scacchi del traguardo sul buffer della strada. */
    drawCheckered(g, y) {
        const sq = 5;
        for (let r = 0; r < 2; r++) {
            for (let c = 0; c * sq < ROAD_W; c++) {
                g.fillStyle = (r + c) % 2 ? '#111' : '#fafafa';
                g.fillRect(KERB_W + c * sq, y + r * sq, Math.min(sq, ROAD_W - c * sq), sq);
            }
        }
    }

    /** Kart con ombra, rotazione (sterzo, testacoda, urto) e freccia per il cambio corsia. */
    drawKart(g, frame, x, y, rot, blinkDir) {
        const rx = Math.round(x);
        const ry = Math.round(y);
        g.fillStyle = 'rgba(0,0,0,0.3)';
        g.fillRect(rx - KART_W / 2 + 2, ry - KART_H / 2 + 3, KART_W, KART_H);
        if (Math.abs(rot) > 0.03) {
            g.save();
            g.translate(rx, ry);
            g.rotate(rot);
            g.drawImage(frame, -KART_W / 2, -KART_H / 2);
            g.restore();
        } else {
            g.drawImage(frame, rx - KART_W / 2, ry - KART_H / 2);
        }
        if (blinkDir) {
            g.fillStyle = '#ffab00';
            const bx = blinkDir > 0 ? rx + 4 : rx - 5;
            g.fillRect(bx, ry - 9, 1, 1);
            g.fillRect(bx, ry + 6, 1, 2);
        }
    }

    /** Particelle a terra (sotto i kart) o in aria (sopra i kart), con dissolvenza. */
    drawParticles(g, ground) {
        for (const p of this.particles) {
            if (!!p.ground !== ground) continue;
            g.globalAlpha = clamp(p.life / p.max, 0, 1);
            g.fillStyle = p.color;
            if (p.line) g.fillRect(Math.round(p.x), Math.round(p.y), 1, 10);
            else g.fillRect(Math.round(p.x - p.size / 2), Math.round(p.y - p.size / 2), p.size, p.size);
        }
        g.globalAlpha = 1;
    }

    /** Gocce di pioggia o petali. */
    drawWeather(g) {
        if (!this.weather.length) return;
        if (this.theme.rain) {
            g.fillStyle = 'rgba(190,210,255,0.55)';
            for (const w of this.weather) {
                g.fillRect(Math.round(w.x), Math.round(w.y), 1, 4);
                g.fillRect(Math.round(w.x) - 1, Math.round(w.y) + 4, 1, 2);
            }
        } else {
            for (const w of this.weather) {
                g.fillStyle = Math.sin(w.p) > 0 ? '#f8bbd0' : '#f48fb1';
                g.fillRect(Math.round(w.x), Math.round(w.y), 2, 1);
            }
        }
    }

    /**
     * Notte: un canvas di luce viene riempito di buio e "bucato" (destination-out)
     * con gradienti radiali in corrispondenza di fari, lampioni e bidoni, poi steso sul mondo.
     * Le luci posteriori rosse sono disegnate dopo, quindi restano sempre accese.
     */
    drawNight(g, night, karts, py) {
        const lg = this.lg;
        const { W, H } = this;
        lg.globalCompositeOperation = 'source-over';
        lg.clearRect(0, 0, W, H);
        lg.fillStyle = `rgba(6,8,30,${0.82 * night})`;
        lg.fillRect(0, 0, W, H);
        lg.globalCompositeOperation = 'destination-out';

        const glow = (x, y, r, a = 1) => {
            const grd = lg.createRadialGradient(x, y, 0, x, y, r);
            grd.addColorStop(0, `rgba(0,0,0,${a})`);
            grd.addColorStop(1, 'rgba(0,0,0,0)');
            lg.fillStyle = grd;
            lg.fillRect(x - r, y - r, r * 2, r * 2);
        };

        const px = this.screenX(this.lx, py);
        glow(this.screenX(this.lx, py - 34), py - 34, 46, 1);
        glow(this.screenX(this.lx, py - 70), py - 70, 34, 0.7);
        glow(px, py, 14, 0.8);
        for (const e of karts) glow(this.screenX(e.lx, e.y - 18), e.y - 18, 22, 0.8);
        for (const d of this.decos) {
            if (d.kind === 'lamp') {
                const x = this.decoX(d, 3) + (d.side === 0 ? 8 : -4);
                glow(x, d.y + 1, 28, 0.85);
            }
        }
        for (const e of this.entities) if (e.type === 'fuel') glow(this.screenX(e.lx, e.y), e.y, 12, 0.7);
        g.drawImage(this.light, 0, 0);

        g.fillStyle = '#ff1744';
        for (const e of karts) {
            const x = Math.round(this.screenX(e.lx, e.y));
            g.fillRect(x - 5, Math.round(e.y) + 8, 2, 1);
            g.fillRect(x + 3, Math.round(e.y) + 8, 2, 1);
        }
        g.fillRect(Math.round(px) - 5, Math.round(py) + 8, 2, 1);
        g.fillRect(Math.round(px) + 3, Math.round(py) + 8, 2, 1);
    }

    /** Copia il canvas pixel art su quello visibile, ingrandito senza smoothing, applicando lo scuotimento dello schermo. */
    present() {
        const ctx = this.ctx;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.imageSmoothingEnabled = false;
        let sx = 0, sy = 0;
        if (this.shakeT > 0) {
            const m = this.shakeMag * this.scale * this.dpr;
            sx = Math.round(rand(-m, m));
            sy = Math.round(rand(-m, m));
        }
        ctx.fillStyle = '#000';
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
        ctx.drawImage(this.low, 0, 0, this.W, this.H, sx, sy,
            this.W * this.scale * this.dpr, this.H * this.scale * this.dpr);
    }

    // ---------------------------------------------------------------- HUD
    drawHud() {
        const ctx = this.ctx;
        const s = this.scale;
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
        const cw = this.cw;
        const f = clamp(cw / 42, 9, 18);
        const font = px => `${Math.round(px)}px "Press Start 2P", "Courier New", monospace`;
        ctx.textBaseline = 'top';

        if (this.turbo > 0) {
            const grd = ctx.createRadialGradient(cw / 2, this.ch / 2, this.ch * 0.3, cw / 2, this.ch / 2, this.ch * 0.8);
            grd.addColorStop(0, 'rgba(255,120,0,0)');
            grd.addColorStop(1, 'rgba(255,120,0,0.28)');
            ctx.fillStyle = grd;
            ctx.fillRect(0, 0, cw, this.ch);
        }

        // pannello superiore: dimensioni minime assolute, leggibili anche su telefono
        const label = Math.max(10, f * 0.7);
        const big = Math.max(16, f * 1.25);
        const small = Math.max(10, f * 0.65);
        const pad = Math.max(8, f * 0.8);
        const gap = Math.max(4, f * 0.35);
        const wide = cw >= 600;
        const y1 = pad;
        const y2 = y1 + label + gap;
        const y3 = y2 + big + gap;
        const dh = small + 4;
        const panelH = y3 + dh + pad + (wide ? small + gap : 0);
        this.hudFont = font;
        // il pulsante pausa (DOM) si posiziona sotto il pannello reale
        if (this.hudH !== Math.ceil(panelH)) {
            this.hudH = Math.ceil(panelH);
            document.documentElement.style.setProperty('--hud-h', `${this.hudH}px`);
        }
        ctx.fillStyle = 'rgba(10,0,30,0.62)';
        ctx.fillRect(0, 0, cw, panelH);
        ctx.fillStyle = 'rgba(255,0,255,0.6)';
        ctx.fillRect(0, panelH, cw, 2);

        // sinistra: giro, distanza, tempo
        ctx.textAlign = 'left';
        ctx.fillStyle = '#80deea';
        ctx.font = font(label);
        ctx.fillText(`GIRO ${this.lap}`, pad, y1);
        ctx.fillStyle = '#fff';
        ctx.font = font(big);
        ctx.fillText(`${Math.floor(this.distance)}m`, pad, y2);
        ctx.fillStyle = '#cfd8dc';
        ctx.font = font(small);
        ctx.fillText(formatTime(this.time), pad, y3 + 2);

        // destra: velocità, sorpassi
        ctx.textAlign = 'right';
        ctx.fillStyle = '#80deea';
        ctx.font = font(label);
        ctx.fillText('KM/H', cw - pad, y1);
        ctx.fillStyle = this.turbo > 0 ? '#ffab40' : '#fff';
        ctx.font = font(big);
        ctx.fillText(`${Math.floor(this.speed)}`, cw - pad, y2);
        ctx.fillStyle = '#cfd8dc';
        ctx.font = font(small);
        ctx.fillText(`${wide ? 'SORPASSI' : 'SORP.'} ${this.overtakes}`, cw - pad, y3 + 2);

        // centro: carburante
        const cells = MAX_FUEL;
        const barW = Math.min(cw * 0.36, 240);
        const cellW = barW / cells;
        const bx = (cw - barW) / 2;
        ctx.textAlign = 'center';
        ctx.font = font(label);
        const blink = this.fuel <= 2 && Math.floor(performance.now() / 250) % 2 === 0;
        ctx.fillStyle = blink ? '#ff1744' : '#80deea';
        ctx.fillText(`FUEL ${this.fuel.toFixed(1)}L`, cw / 2, y1);
        const col = this.fuel <= 2 ? '#ff1744' : this.fuel <= 5 ? '#ffea00' : '#00e676';
        for (let i = 0; i < cells; i++) {
            const fill = clamp(this.fuel - i, 0, 1);
            ctx.fillStyle = 'rgba(255,255,255,0.12)';
            ctx.fillRect(bx + i * cellW + 1, y2, cellW - 2, big);
            if (fill > 0) {
                ctx.fillStyle = col;
                ctx.fillRect(bx + i * cellW + 1, y2, (cellW - 2) * fill, big);
            }
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 1.5, y2 - 1.5, barW + 3, big + 3);

        // danni
        const dk = clamp(this.damage / 100, 0, 1);
        const dBlink = dk > 0.8 && Math.floor(performance.now() / 200) % 2 === 0;
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(bx, y3, barW, dh);
        const dcol = dk > 0.8 ? '#ff1744' : dk > 0.5 ? '#ff9100' : dk > 0.25 ? '#ffea00' : '#00e676';
        ctx.fillStyle = dBlink ? '#fff' : dcol;
        ctx.fillRect(bx, y3, barW * dk, dh);
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.strokeRect(bx - 1.5, y3 - 1.5, barW + 3, dh + 3);
        const dFont = Math.max(9, small * 0.9);
        ctx.font = font(dFont);
        ctx.fillStyle = '#000';
        ctx.fillText(`DANNI ${Math.round(this.damage)}%`, cw / 2 + 1, y3 + (dh - dFont) / 2 + 1);
        ctx.fillStyle = '#fff';
        ctx.fillText(`DANNI ${Math.round(this.damage)}%`, cw / 2, y3 + (dh - dFont) / 2);
        // pista e pilota solo sugli schermi larghi: sul telefono non c'è spazio leggibile
        if (wide) {
            ctx.fillStyle = '#ffd740';
            ctx.font = font(small);
            ctx.fillText(`${this.track.name} · ${this.driver.name} #${this.kartSpec.number}`, cw / 2, y3 + dh + gap + 2);
        }

        this.drawPitHud(ctx, f, font);

        this.drawMinimap(ctx, panelH);

        // testi fluttuanti
        ctx.textAlign = 'center';
        ctx.font = font(Math.max(12, f * 0.8));
        for (const t of this.texts) {
            ctx.globalAlpha = clamp(1 - t.t, 0, 1);
            ctx.fillStyle = '#000';
            ctx.fillText(t.text, t.x * s + 2, t.y * s + 2);
            ctx.fillStyle = t.color;
            ctx.fillText(t.text, t.x * s, t.y * s);
        }
        ctx.globalAlpha = 1;

        if (this.state === 'countdown') this.drawLights(ctx, f);

        if (this.banner) {
            const b = this.banner;
            const pop = Math.min(1, b.t * 6);
            const size = Math.max(22, f * 2.2) * (0.6 + 0.4 * pop);
            ctx.font = font(size);
            ctx.globalAlpha = this.state === 'over' ? 1 : clamp(2 - b.t, 0, 1);
            const y = this.ch * 0.36;
            ctx.fillStyle = '#000';
            ctx.fillText(b.text, cw / 2 + 3, y + 3);
            ctx.fillStyle = b.color;
            ctx.fillText(b.text, cw / 2, y);
            ctx.globalAlpha = 1;
        }

        if (this.state === 'countdown') {
            ctx.font = font(Math.max(10, f * 0.6));
            ctx.fillStyle = 'rgba(255,255,255,0.9)';
            ctx.fillText(`${this.track.name} · GIRO ${(this.lapLen / 1000).toFixed(2)} KM`, cw / 2, this.ch * 0.22 + Math.max(f, 13) * 4.8);
            if (!('ontouchstart' in window)) {
                ctx.fillText('← → STERZO · SPAZIO TURBO · P PAUSA', cw / 2, this.ch * 0.62);
            }
        }
    }

    /** Minimappa del circuito con la posizione del kart (frazione del giro) e le soste ai box rimaste. */
    drawMinimap(ctx, panelH) {
        const mm = this.minimap;
        // sugli schermi stretti la minimappa copre la strada: più piccola e trasparente
        const narrow = this.sideW * this.scale < 90;
        const w = narrow ? 72 : clamp(this.cw * 0.22, 96, 176);
        const h = w * 0.5625;
        const x = 8;
        const y = panelH + 8;
        const k = w / mm.w;
        ctx.globalAlpha = narrow ? 0.6 : 1;
        ctx.fillStyle = 'rgba(10,0,30,0.55)';
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(mm.canvas, x, y, w, h);
        ctx.imageSmoothingEnabled = false;
        const s = (this.distance % this.lapLen) / this.lapLen;
        const [nx, ny] = pointAt(this.track, s);
        const [mx, my] = mm.map(nx, ny);
        const blink = Math.floor(performance.now() / 200) % 2 === 0;
        ctx.fillStyle = blink ? '#ffea00' : this.playerColor;
        const r = Math.max(3, k * 2);
        ctx.fillRect(x + mx * k - r, y + my * k - r, r * 2, r * 2);
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 1;
        ctx.strokeRect(x + mx * k - r, y + my * k - r, r * 2, r * 2);
        ctx.globalAlpha = 1;
        // soste ai box rimaste
        const left = MAX_PITS - this.pitStops;
        const fs = 10;
        ctx.fillStyle = 'rgba(10,0,30,0.62)';
        ctx.fillRect(x - 3, y + h + 3, w + 6, fs + 8);
        ctx.font = this.hudFont ? this.hudFont(fs) : `${fs}px monospace`;
        ctx.textAlign = 'left';
        ctx.fillStyle = left > 0 ? '#22e6ff' : '#ff5252';
        ctx.fillText(`BOX ${left}/${MAX_PITS}`, x + 2, y + h + 7);
    }

    /** Semaforo di partenza: tre luci rosse una alla volta, poi verde. */
    drawLights(ctx, f) {
        f = Math.max(f, 13);
        const r = f * 1.1;
        const gap = r * 0.6;
        const w = r * 6 + gap * 4;
        const h = r * 2 + gap * 2;
        const x = (this.cw - w) / 2;
        const y = this.ch * 0.22;
        ctx.fillStyle = '#111';
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);
        const lit = this.countdown > 2.2 ? 1 : this.countdown > 1.2 ? 2 : 3;
        for (let i = 0; i < 3; i++) {
            ctx.beginPath();
            ctx.arc(x + gap + r + i * (2 * r + gap), y + h / 2, r, 0, Math.PI * 2);
            ctx.fillStyle = i < lit ? '#ff1744' : '#3a0a0a';
            if (this.countdown <= 0.2) ctx.fillStyle = '#00e676';
            ctx.fill();
        }
    }
}
