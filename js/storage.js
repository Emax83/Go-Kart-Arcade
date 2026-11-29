/**
 * storage.js — persistenza locale in localStorage (record e impostazioni audio).
 *
 * Tutti gli accessi sono protetti da try/catch: in navigazione privata o con lo storage
 * bloccato il gioco funziona lo stesso, semplicemente senza ricordare nulla.
 * Le chiavi sono le stesse della v1, quindi i record esistenti restano validi.
 */

const RECORD_KEY = 'gokart_record';
const AUDIO_KEY = 'audioSettings';

function safeGet(key) {
    try { return localStorage.getItem(key); } catch { return null; }
}

function safeSet(key, value) {
    try { localStorage.setItem(key, value); } catch { /* storage non disponibile */ }
}

function readRecord(key) {
    const raw = safeGet(key);
    if (raw) {
        try {
            const r = JSON.parse(raw);
            if (r && typeof r.distance === 'number' && typeof r.time === 'number') return r;
        } catch (e) {
            console.warn('Record corrotto, resetto:', e);
        }
    }
    return { distance: 0, time: 0 };
}

/** Record assoluto (tutte le piste) o di una singola pista. */
export function getRecord(trackId = null) {
    return readRecord(trackId ? `${RECORD_KEY}_${trackId}` : RECORD_KEY);
}

/**
 * Salva record assoluto e della pista.
 * Ritorna { global, track }: true dove il record è stato battuto.
 */
export function saveRecord(distance, time, trackId = null) {
    const d = Math.floor(distance);
    const value = JSON.stringify({ distance: d, time });
    const result = { global: false, track: false };
    if (d > getRecord().distance) {
        safeSet(RECORD_KEY, value);
        result.global = true;
    }
    if (trackId && d > getRecord(trackId).distance) {
        safeSet(`${RECORD_KEY}_${trackId}`, value);
        result.track = true;
    }
    return result;
}

export function getAudioSettings() {
    const raw = safeGet(AUDIO_KEY);
    if (raw) {
        try {
            const s = JSON.parse(raw);
            return { enabled: !!s.enabled, musicId: Number(s.musicId) || 0 };
        } catch { /* ignora */ }
    }
    return { enabled: false, musicId: 0 };
}

export function saveAudioSettings(enabled, musicId) {
    safeSet(AUDIO_KEY, JSON.stringify({ enabled, musicId }));
}

export function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
