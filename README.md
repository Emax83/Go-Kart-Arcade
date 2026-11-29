# 🏎️ Go-Kart Arcade

Un gioco arcade di corse go-kart in stile retrò anni ’80, creato con HTML5, CSS3 e JavaScript vanilla.

![Go-Kart Arcade](https://img.shields.io/badge/version-2.0.0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 🎮 Demo

[Gioca Ora!](https://go-kart-arcade.vercel.app)

## ✨ Caratteristiche

- 🎨 **Pixel art** a bassa risoluzione scalata, effetti neon anni '80
- 🏁 **6 go-kart** con velocità massime diverse (120-160 km/h)
- 👤 **6 piloti iconici** (Senna, Schumy, Verstappen, Hamilton, Hakkinen, Antonelli): caschi in pixel art con colori ispirati, identici sul kart in gara
- 🗺️ **6 piste** ispirate ai circuiti più famosi, ognuna con sagoma, tema e curve
- ↪️ **Curve vere**: la strada si piega seguendo il tracciato e la forza centrifuga spinge verso l'esterno
- 🌗 **Ciclo giorno / tramonto / notte** con fari e lampioni
- ⛽ **Carburante** a consumo continuo, con bidoni sparsi sulla pista
- 💥 **Danni** in una barra: rallentano il kart, fumo e scintille, al 100% la gara finisce
- 🔧 **Box** a fine giro (max 3 per partita): corsia di destra, sosta con meccanici, riparazione e pieno
- 🏎️ **Avversari** che guidano e cambiano corsia con la freccia
- 🛢️ **Macchie d'olio** che fanno girare il kart
- 🚀 **Turbo** con fiammata e linee di velocità
- 🏆 **Record** assoluto e per singola pista (localStorage)
- 📱 **Responsive**: tastiera su desktop, pulsanti touch su telefono e tablet

## 🗺️ Piste

| Pista | Lunghezza reale | Tema | Difficoltà |
|-------|-----------------|------|------------|
| 🇮🇹 Monza | 5.793 km | Parco, +10 km/h di velocità massima | ★☆☆ |
| 🇲🇨 Montecarlo | 3.337 km | Città, porto con yacht, più traffico | ★★★ |
| 🇪🇸 Catalunya (Barcellona) | 4.657 km | Mediterraneo | ★☆☆ |
| 🇯🇵 Suzuka | 5.807 km | Ciliegi in fiore, tracciato a otto | ★★★ |
| 🇧🇷 Interlagos (Brasile) | 4.309 km | Palme e tifo | ★★☆ |
| 🇨🇦 Canada (Gilles Villeneuve) | 4.361 km | Isola sul fiume | ★★☆ |

Le sagome sono **ricalcate a mano dalle mappe ufficiali** e semplificate (40-60 punti per circuito), nel verso di marcia reale.
In gioco un giro è lungo **la metà** di quello reale, così si completa con un pieno e qualche bidone.

## 🎯 Obiettivo

Percorri la **massima distanza possibile**. Il carburante cala in modo continuo: quando finisce, la gara termina.
Raccogli i bidoni rossi sulla pista per continuare.

## 🕹️ Controlli

### ⌨️ Desktop

- **← / A**: sinistra
- **→ / D**: destra
- **↑ / W / Spazio**: turbo
- **ESC / P**: pausa

### 📱 Touch

- **◄ / ►**: sterzo (tieni premuto)
- **⚡**: turbo
- **❚❚**: pausa

## ⚙️ Regole

### Carburante

- **Inizio**: 10 litri
- **Consumo**: continuo, 1 litro ogni 500 metri
- **Bidone**: +1 litro (max 10L); compaiono più spesso quando il serbatoio è basso
- **Turbo**: -1 litro (non attivabile con 1 litro o meno)

### Danni

- **Collisione**: +15%
- **Olio**: +6%
- **Cordolo**: +2% al secondo
- Effetti: fino a -30% di velocità massima e sterzo più lento; fumo oltre il 50%, scintille oltre l'80%
- **100%**: kart distrutto, fine gara

### Box

- Prima di ogni traguardo la **corsia di destra diventa corsia box** (fondo blu, scritta PIT)
- **Massimo 3 soste per partita**: finite le soste, la corsia box non si apre più (le soste rimaste sono nell'HUD, accanto al tempo)
- Se la imbocchi con danni o serbatoio non pieno, il kart si ferma: i meccanici **riparano tutto e fanno il pieno**
- La sosta dura in base al lavoro (da 1,2 s a circa 5 s) e costa tempo, non distanza
- Mentre la corsia box è in arrivo, in quella corsia non compaiono avversari

### Velocità e traffico

- Accelerazione automatica fino alla velocità massima del kart
- **Turbo**: +40 km/h per 2 secondi
- **Cordolo**: -20% di velocità
- **Collisione**: velocità ridotta del 55%, +15% di danni e 1,3 s di invulnerabilità
- **Olio**: testacoda e -20% di velocità
- Ogni km aumentano traffico e velocità degli avversari, e compaiono olio e cambi di corsia
- Almeno una corsia è sempre libera

## 📦 Esecuzione

Il gioco usa **moduli ES**, quindi va servito via HTTP (aprire `index.html` con `file://` non funziona):

```bash
python -m http.server 8000
# http://localhost:8000
```

Su Vercel il deploy è statico, senza build.

## 🧰 Stack tecnologico

| Livello | Tecnologia | Note |
|---|---|---|
| Linguaggio | **JavaScript vanilla (ES2020+)** | Moduli ES nativi (`<script type="module">`), nessun framework |
| Rendering | **HTML5 Canvas 2D** | Mondo in pixel art a bassa risoluzione, HUD a piena risoluzione |
| Interfaccia | **HTML5 + CSS3** | Schermate e modali nel DOM; Grid, Flexbox, `clamp()`, `dvh`, variabili CSS |
| Grafica | **Generata via codice** | Kart, caschi, alberi, edifici, yacht, mappe dei circuiti: nessuna immagine disegnata a mano |
| Font | **Press Start 2P** (SIL OFL 1.1) | Ospitato in `fonts/` in formato WOFF2, nessuna richiesta a Google Fonts |
| Audio | **HTMLAudioElement** | Effetti WAV, musiche MP3 chiptune caricate solo se attivate |
| Input | **Pointer Events + tastiera** | Un solo modello per mouse, touch e penna; `pointercancel` gestito |
| Persistenza | **localStorage** | Record (assoluto e per pista) e impostazioni audio |
| Hosting | **Vercel** (sito statico) | Nessuna build: i file sono serviti così come sono |
| Dipendenze | **Nessuna** | Niente `package.json`, niente bundler |

## 🏗️ Architettura

```
index.html          Schermate (home, kart, pilota, pista, gioco) e modali
css/style.css       Stile retrò neon, layout responsive, font locale
fonts/              Press Start 2P (WOFF2) e licenza OFL
js/
├── main.js         Ingresso: schermate, selezioni, input, audio UI, ciclo di vita della partita
├── game.js         Motore (classe Game): loop, fisica, IA, danni, box, rendering, HUD
├── tracks.js       Circuiti: sagome, temi, spline, curvatura, mappe pixel art
├── sprites.js      Sprite generati via codice e caschi dei piloti
├── audio.js        Effetti sovrapponibili e musica caricata solo quando serve
└── storage.js      Record e impostazioni in localStorage
sounds/             Effetti e musiche chiptune
images/             Kart per i menu, logo e icone
```

Flusso: `main.js` gestisce le schermate e, al via, crea un `new Game({...})` con kart,
pilota e pista scelti. La partita comunica con l'esterno solo tramite la callback
`onGameOver(stats)`; all'uscita `main.js` chiama `game.destroy()`.

## 🔬 Come funziona

**Loop a passo fisso.** `update()` gira sempre a 60 Hz: il tempo reale si accumula e
viene consumato a fette di 1/60 s, mentre `render()` disegna a ogni frame del browser.
La velocità di gioco è identica su schermi a 60, 120 o 144 Hz.

**Pixel art a due livelli.** Il mondo è disegnato su un canvas piccolo (circa 150×320
pixel logici su telefono) e ingrandito senza smoothing (`imageSmoothingEnabled = false`).
L'HUD è disegnato sopra a piena risoluzione, così i testi restano nitidi.

**Sprite come mappe di caratteri.** Ogni sprite è una griglia di lettere, una per pixel:

```js
'..KBBHHHHHHBBK..',   // K = contorno, B = carrozzeria, H = casco
'..KBBTTLTTTBBK..',   // T = banda del casco, L = riflesso
```

La stessa mappa con tavolozze diverse dà tutti i kart e tutti i caschi. Ogni sprite
viene disegnato una volta su un canvas offscreen e poi riutilizzato.

**Strada curva su un gioco a scorrimento verticale.** Cordoli, asfalto e oggetti a terra
sono disegnati dritti su un buffer, poi copiati a fasce orizzontali di 2 px, ognuna
spostata di lato. Lo spostamento si ottiene integrando due volte la curvatura del
circuito (curvatura → direzione → spostamento), riga per riga dal kart verso l'alto.
Corsie e collisioni restano lineari; la forza centrifuga spinge il kart verso l'esterno.

**Circuiti.** Le sagome sono ricalcate a mano dalle mappe ufficiali e levigate con una
spline **Catmull-Rom centripeta**, che non crea anelli nelle chicane strette. Dagli angoli
di svolta si ricava una tabella di curvatura (1024 campioni per giro) letta dal motore.

**Traffico equo.** Gli ostacoli arrivano a "righe": una corsia resta sempre libera ed è
raggiungibile da quella libera della riga precedente; gli avversari non cambiano corsia
a ridosso del giocatore e non chiudono mai tutte e tre le corsie.

**Notte.** Un secondo canvas viene riempito di buio e "bucato" (`destination-out`) con
gradienti radiali in corrispondenza di fari, lampioni e bidoni, poi steso sul mondo.

**Box.** Macchina a stati `in → stop → out`: frenata e allineamento, riparazione e
rifornimento con durata proporzionale al lavoro, ripartenza.

## 🧪 Sviluppo e test

- **Avvio locale:** servono i file via HTTP (vedi *Esecuzione*).
- **Debug:** aprendo `/?debug` la partita corrente è esposta come `window.__game` nella
  console (per esempio `__game.damage = 90` oppure `__game.distance = __game.lapLen - 300`).

### Test end-to-end

I test usano **Playwright** e stanno in `tests/`, con un proprio `package.json`: il sito resta
statico e la cartella non viene pubblicata (`.vercelignore`). Non serve avviare un server:
i test intercettano le richieste del browser e servono i file direttamente dal disco.

```bash
cd tests
npm ci
npx playwright install chromium   # solo la prima volta
npx playwright test               # 45 test su desktop, iPhone SE e iPhone 13
```

Cosa verificano:

| File | Copertura |
|---|---|
| `home.spec.js` | Home, logo, font locale, **nessuna richiesta a domini esterni**, selezioni (6 kart, 6 piloti, 6 piste), modali, privacy e link PayPal |
| `race.spec.js` | Avvio dopo il semaforo, game over per carburante e per danni, record per pista, box (riparazione, pieno, kart visibile dopo un urto), limite di 3 soste, pausa |
| `layout.spec.js` | Regressioni grafiche su telefono: pulsanti audio, footer, pulsante pausa sotto l'HUD, comandi touch |

### Integrazione continua

La GitHub Action `.github/workflows/tests.yml` esegue tutti i test a ogni push su `main` e
`test` e a ogni pull request. Se un test fallisce, il report con screenshot e trace è
scaricabile dalla pagina del job (artifact `playwright-report`).

## 🎵 Audio
🎵 music-01.mp3 – musica di sottofondo v.1, basso synth in 8-bit  
🎵 music-02.mp3 – musica di sottofondo v.2, basso synth in 8-bit  
💥 collision.wav – colpo breve tipo “explosion pixelata”  
⛽ fuel.wav – suono acuto positivo, classico power-up  
🚦 start.wav – tre toni ascendenti “ready-set-go”  
🏁 finish.wav – scala discendente tipo “game over”  


## 🐛 Bug conosciuti

Segnala eventuali problemi nella sezione [Issues](../../issues).

## 🤝 Contribuire

I contributi sono benvenuti!

1. Fai il fork del progetto
1. Crea un branch per la tua feature (`git checkout -b feature/AmazingFeature`)
1. Committa le modifiche (`git commit -m 'Add some AmazingFeature'`)
1. Pusha sul branch (`git push origin feature/AmazingFeature`)
1. Apri una Pull Request

## 📝 Roadmap

Funzionalità future pianificate:

- [ ] Modalità multiplayer locale
- [ ] Power-up aggiuntivi (scudo, missile, etc.)
- [ ] Classifiche online
- [x] Più tracciati/piste
- [x] Modalità notturna
- [ ] Sistema di livelli
- [x] Effetti sonori e musica
- [ ] Salvataggio progressi

## 📄 Licenza

Questo progetto è distribuito con licenza MIT. Vedi il file `LICENSE` per maggiori dettagli.

## 👨‍💻 Autore

Creato con ❤️ per gli amanti dei giochi arcade retrò

## 🙏 Ringraziamenti

- Ispirato ai classici giochi arcade degli anni ’80
- La community di developer che mantiene vivo lo spirito retro gaming

## 📞 Contatti

- 🐛 Report bug: [Issues](../../issues)
- 💡 Richieste feature: [Issues](../../issues)
- 🌟 Se ti piace il progetto, lascia una stella!

-----

**Divertiti e batti il tuo record! 🏎️💨**
