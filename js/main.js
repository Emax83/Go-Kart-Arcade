/**
 * main.js — punto di ingresso dell'applicazione.
 *
 * Gestisce tutto ciò che sta fuori dalla gara: schermate (home → kart → pilota →
 * pista → gioco), modali (pausa, game over, termini, privacy, donazione), input da
 * tastiera e touch, impostazioni audio e record. Crea una nuova istanza di Game a
 * ogni partita e la distrugge all'uscita.
 */
import { Game } from './game.js';
import { audio } from './audio.js';
import { getRecord, saveRecord, formatTime } from './storage.js';
import { TRACKS, getTrack, renderTrackMap } from './tracks.js';
import { DRIVERS, makeHelmetIcon } from './sprites.js';

const $ = sel => document.querySelector(sel);
const $$ = sel => document.querySelectorAll(sel);

const KARTS = {
    red: { maxSpeed: 145, name: 'ROSSO', img: '/images/gokart-red.png' },
    blue: { maxSpeed: 160, name: 'BLU', img: '/images/gokart-blue.png' },
    yellow: { maxSpeed: 130, name: 'GIALLO', img: '/images/gokart-yellow.png' },
    green: { maxSpeed: 155, name: 'VERDE', img: '/images/gokart-green.png' },
    purple: { maxSpeed: 120, name: 'VIOLA', img: '/images/gokart-purple.png' },
    orange: { maxSpeed: 140, name: 'ARANCIO', img: '/images/gokart-orange.png' }
};


const state = { kart: null, driver: null, track: null };
let game = null;

// ---------------------------------------------------------------- schermate
function showScreen(id) {
    $$('.screen').forEach(s => s.classList.remove('active'));
    $('#' + id).classList.add('active');
    if (id === 'welcome') displayRecord();
}

function displayRecord() {
    const r = getRecord();
    $('#best-record').textContent = r.distance > 0
        ? `🏆 RECORD ${r.distance}m · ${formatTime(r.time)}`
        : '';
}

// ---------------------------------------------------------------- selezione
function buildKartList() {
    const grid = $('.kart-grid');
    grid.innerHTML = '';
    const speeds = Object.values(KARTS).map(k => k.maxSpeed);
    const min = Math.min(...speeds) - 10;
    const max = Math.max(...speeds);
    Object.entries(KARTS).forEach(([key, k], i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'kart-option';
        btn.dataset.kart = key;
        btn.style.setProperty('--kart-color', `var(--k-${key})`);
        const pct = Math.round(((k.maxSpeed - min) / (max - min)) * 100);
        btn.innerHTML = `
            <img src="${k.img}" alt="Kart ${k.name}" class="img-kart">
            <span class="kart-name">#${i + 1} ${k.name}</span>
            <span class="stat"><span class="stat-label">VEL</span>
                <span class="stat-bar"><span style="width:${pct}%"></span></span>
            </span>
            <span class="kart-speed">${k.maxSpeed} KM/H</span>`;
        btn.addEventListener('click', () => {
            $$('.kart-option').forEach(o => o.classList.remove('selected'));
            btn.classList.add('selected');
            state.kart = { color: key, maxSpeed: k.maxSpeed, number: i + 1 };
            $('#kart-next').disabled = false;
        });
        grid.appendChild(btn);
    });
}

function buildDriverList() {
    const list = $('.driver-list');
    list.innerHTML = '';
    DRIVERS.forEach((d, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'driver-option';
        const icon = makeHelmetIcon(d);
        icon.className = 'img-helmet';
        btn.appendChild(icon);
        const label = document.createElement('span');
        label.textContent = d.name;
        btn.appendChild(label);
        btn.addEventListener('click', () => {
            $$('.driver-option').forEach(o => o.classList.remove('selected'));
            btn.classList.add('selected');
            state.driver = { ...d };
            $('#driver-next').disabled = false;
        });
        list.appendChild(btn);
    });
}

function buildTrackList() {
    const list = $('.track-grid');
    list.innerHTML = '';
    for (const t of TRACKS) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'track-option';
        btn.dataset.track = t.id;
        const bg = t.theme.ground === 'city' ? '#5d5a55' : t.theme.grass[1];
        const { canvas } = renderTrackMap(t, 256, 144, { bg, line: 9, res: 2 });
        canvas.className = 'track-map';
        const rec = getRecord(t.id);
        const stars = '★'.repeat(t.difficulty) + '☆'.repeat(3 - t.difficulty);
        const tags = [
            t.theme.rain && '🌧️ PIOGGIA',
            t.theme.water && '🌊 ACQUA',
            t.theme.ground === 'city' && '🏙️ CITTÀ',
            t.theme.petals && '🌸 SAKURA',
            t.theme.speedBonus && `⚡ +${t.theme.speedBonus} KM/H`
        ].filter(Boolean).join(' ');
        btn.innerHTML = `
            <span class="track-name">${t.flag} ${t.name}</span>
            <span class="track-meta">${t.country} · ${t.km.toFixed(3)} km</span>
            <span class="track-desc">${t.desc}</span>
            <span class="track-meta"><span class="diff-stars">${stars}</span> ${tags}</span>
            <span class="track-record">${rec.distance > 0 ? `🏆 ${rec.distance}m` : '&nbsp;'}</span>`;
        btn.insertBefore(canvas, btn.firstChild);
        if (state.track === t.id) btn.classList.add('selected');
        btn.addEventListener('click', () => {
            $$('.track-option').forEach(o => o.classList.remove('selected'));
            btn.classList.add('selected');
            state.track = t.id;
            $('#track-next').disabled = false;
        });
        list.appendChild(btn);
    }
}

// ---------------------------------------------------------------- audio UI
function syncAudioUI() {
    $$('.audio-toggle').forEach(b => {
        b.classList.toggle('active', audio.enabled);
        b.textContent = audio.enabled ? '🔊 AUDIO ON' : '🔇 AUDIO OFF';
    });
    $$('.music-btn').forEach(b => {
        b.classList.toggle('active', Number(b.dataset.music) === audio.musicId);
        b.disabled = !audio.enabled;
    });
}

function bindAudioUI() {
    $$('.audio-toggle').forEach(b => b.addEventListener('click', () => {
        audio.setEnabled(!audio.enabled);
        syncAudioUI();
    }));
    $$('.music-btn').forEach(b => b.addEventListener('click', () => {
        audio.setMusic(Number(b.dataset.music));
        // nel menu pausa la musica non parte: riprende con il gioco
        syncAudioUI();
    }));
}

// ---------------------------------------------------------------- partita
function startGame() {
    if (!state.kart || !state.driver || !state.track) return;
    showScreen('game');
    closeModals();
    if (game) game.destroy();
    game = new Game({
        canvas: $('#game-canvas'),
        kart: state.kart,
        driver: state.driver,
        track: getTrack(state.track),
        audio,
        getControlsTop: () => {
            const c = $('.controls');
            if (!c || getComputedStyle(c).display === 'none') return window.innerHeight;
            const btn = c.querySelector('.control-btn.big');
            const el = btn && getComputedStyle(btn).display !== 'none' ? btn : c;
            return el.getBoundingClientRect().top;
        },
        onGameOver: showGameOver
    });
    game.start();
    // strumento di sviluppo: ?debug espone la partita corrente in console
    if (new URLSearchParams(location.search).has('debug')) window.__game = game;
    audio.startMusic(true);
}

function setPaused(p) {
    if (!game || game.state === 'over') return;
    game.setPaused(p);
    $('#pause-modal').classList.toggle('active', p);
    if (p) {
        const r = getRecord(state.track);
        $('#pause-record').textContent = `${r.distance}m · ${formatTime(r.time)}`;
        audio.pauseMusic();
        syncAudioUI();
    } else {
        audio.startMusic();
    }
}

function togglePause() {
    if (game) setPaused(!game.paused);
}

function showGameOver(stats) {
    audio.pauseMusic();
    const prev = getRecord(stats.track);
    const isNew = saveRecord(stats.distance, stats.time, stats.track).track;
    $('#go-distance').textContent = `${stats.distance}m`;
    $('#go-time').textContent = formatTime(stats.time);
    $('#go-overtakes').textContent = stats.overtakes;
    $('#go-near').textContent = stats.nearMisses;
    $('#go-laps').textContent = stats.laps;
    $('#go-pits').textContent = stats.pitStops;
    $('#go-reason').textContent = stats.reason === 'damage' ? '💥 KART DISTRUTTO' : '⛽ CARBURANTE ESAURITO';
    $('#go-record').innerHTML = isNew
        ? `<span class="new-record">🏆 NUOVO RECORD ${getTrack(stats.track).name}! 🏆</span>`
        : `🏆 RECORD ${getTrack(stats.track).name} ${prev.distance}m · ${formatTime(prev.time)}`;
    if (isNew) audio.play('victory');
    $('#gameover-modal').classList.add('active');
}

function closeModals() {
    $('#pause-modal').classList.remove('active');
    $('#gameover-modal').classList.remove('active');
}

function exitToMenu() {
    buildTrackList(); // aggiorna i record mostrati sulle card
    if (game) {
        game.destroy();
        game = null;
    }
    audio.pauseMusic();
    closeModals();
    showScreen('welcome');
}

// ---------------------------------------------------------------- input
function bindHold(el, key) {
    const on = e => {
        e.preventDefault();
        if (game) game.input[key] = true;
        el.setPointerCapture?.(e.pointerId);
        el.classList.add('pressed');
    };
    const off = () => {
        if (game) game.input[key] = false;
        el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', on);
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('lostpointercapture', off);
    el.addEventListener('contextmenu', e => e.preventDefault());
}

function bindControls() {
    bindHold($('#left-btn'), 'left');
    bindHold($('#right-btn'), 'right');
    $('#turbo-btn').addEventListener('pointerdown', e => {
        e.preventDefault();
        game?.activateTurbo();
    });
    $('#pause-btn').addEventListener('click', togglePause);

    const keys = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
    document.addEventListener('keydown', e => {
        if (!game || !$('#game').classList.contains('active')) return;
        if (keys[e.key]) game.input[keys[e.key]] = true;
        if (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w' || e.key === 'W') {
            e.preventDefault();
            game.activateTurbo();
        }
        if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') togglePause();
    });
    document.addEventListener('keyup', e => {
        if (game && keys[e.key]) game.input[keys[e.key]] = false;
    });

    document.addEventListener('visibilitychange', () => {
        if (document.hidden && game && !game.paused && game.state !== 'over') setPaused(true);
    });
    window.addEventListener('blur', () => {
        if (game) { game.input.left = false; game.input.right = false; }
    });
}

// ---------------------------------------------------------------- modali informative
function bindInfoModals() {
    let lastFocus = null;
    const open = id => {
        lastFocus = document.activeElement;
        const m = $('#' + id);
        m.classList.add('active');
        const legal = m.querySelector('.legal');
        if (legal) legal.scrollTop = 0;
        m.querySelector('.modal-close')?.focus();
    };
    const close = m => {
        m.classList.remove('active');
        lastFocus?.focus?.();
    };
    $$('[data-open]').forEach(b => b.addEventListener('click', () => open(b.dataset.open)));
    $$('.modal-info').forEach(m => {
        m.querySelector('.modal-close').addEventListener('click', () => close(m));
        // clic sullo sfondo scuro per chiudere
        m.addEventListener('click', e => { if (e.target === m) close(m); });
    });
    document.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        const m = document.querySelector('.modal-info.active');
        if (m) close(m);
    });
}

// ---------------------------------------------------------------- avvio
function init() {
    bindInfoModals();
    buildKartList();
    buildDriverList();
    buildTrackList();
    bindAudioUI();
    bindControls();
    syncAudioUI();
    displayRecord();

    $('#btn-start').addEventListener('click', () => showScreen('kart-select'));
    $('#kart-back').addEventListener('click', () => showScreen('welcome'));
    $('#kart-next').addEventListener('click', () => showScreen('driver-select'));
    $('#driver-back').addEventListener('click', () => showScreen('kart-select'));
    $('#driver-next').addEventListener('click', () => showScreen('track-select'));
    $('#track-back').addEventListener('click', () => showScreen('driver-select'));
    $('#track-next').addEventListener('click', startGame);
    $('#resume-btn').addEventListener('click', () => setPaused(false));
    $('#exit-btn').addEventListener('click', exitToMenu);
    $('#retry-btn').addEventListener('click', startGame);
    $('#menu-btn').addEventListener('click', exitToMenu);
}

init();
