/**
 * audio.js — effetti sonori e musica (HTMLAudioElement, nessuna libreria).
 *
 * - Gli effetti sono clonati a ogni riproduzione, così due suoni uguali possono sovrapporsi.
 * - La musica (circa 4 MB per traccia) viene scaricata solo quando serve davvero.
 * - Nulla parte senza audio attivo: i browser bloccano comunque l'audio prima di un'interazione.
 */
import { getAudioSettings, saveAudioSettings } from './storage.js';

const SFX_FILES = {
    collision: '/sounds/collision.wav',
    fuel: '/sounds/fuel.wav',
    start: '/sounds/start.wav',
    finish: '/sounds/finish.wav',
    victory: '/sounds/victory.wav',
    turbo: '/sounds/turbo.wav'
};

const MUSIC_FILES = {
    1: '/sounds/music-01.mp3',
    2: '/sounds/music-02.mp3'
};

class AudioManager {
    constructor() {
        const s = getAudioSettings();
        this.enabled = s.enabled;
        this.musicId = s.musicId;
        this.music = null;
        this.musicLoadedId = 0;
        this.sfx = {};
        for (const [name, src] of Object.entries(SFX_FILES)) {
            const a = new Audio(src);
            a.preload = 'auto';
            this.sfx[name] = a;
        }
    }

    play(name, volume = 0.7) {
        if (!this.enabled) return;
        const base = this.sfx[name];
        if (!base) return;
        // clone: permette suoni sovrapposti senza troncare il precedente
        const s = base.cloneNode();
        s.volume = volume;
        s.play().catch(() => {});
    }

    setEnabled(value) {
        this.enabled = value;
        if (!value) this.pauseMusic();
        this.save();
    }

    setMusic(id) {
        this.musicId = id;
        this.save();
    }

    /** Avvia (o riprende) la musica selezionata, se l'audio è attivo. */
    startMusic(restart = false) {
        if (!this.enabled || !this.musicId) {
            this.pauseMusic();
            return;
        }
        if (this.musicLoadedId !== this.musicId) {
            if (this.music) this.music.pause();
            this.music = new Audio(MUSIC_FILES[this.musicId]);
            this.music.loop = true;
            this.music.volume = 0.35;
            this.musicLoadedId = this.musicId;
        } else if (restart) {
            this.music.currentTime = 0;
        }
        this.music.play().catch(() => {});
    }

    pauseMusic() {
        if (this.music) this.music.pause();
    }

    save() {
        saveAudioSettings(this.enabled, this.musicId);
    }
}

export const audio = new AudioManager();
