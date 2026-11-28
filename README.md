# 🏎️ Go-Kart Arcade

Un gioco arcade di corse go-kart in stile retrò anni ’80, creato con HTML5, CSS3 e JavaScript vanilla.

![Go-Kart Arcade](https://img.shields.io/badge/version-1.0.0-brightgreen)
![License](https://img.shields.io/badge/license-MIT-blue)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?logo=css3&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black)

## 🎮 Demo

[Gioca Ora!](https://go-kart-arcade.vercel.app)

## ✨ Caratteristiche

- 🎨 **Pixel art** a bassa risoluzione scalata, effetti neon anni '80
- 🏁 **6 go-kart** con velocità massime diverse (120-160 km/h)
- 👤 **6 piloti**: il colore del casco compare sul kart in gara
- 🗺️ **10 piste** ispirate ai circuiti più famosi, ognuna con sagoma, tema e curve
- ↪️ **Curve vere**: la strada si piega seguendo il tracciato e la forza centrifuga spinge verso l'esterno
- 🌗 **Ciclo giorno / tramonto / notte** con fari e lampioni
- ⛽ **Carburante** a consumo continuo, con bidoni sparsi sulla pista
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
| 🇧🇪 Spa | 7.004 km | Foresta, pioggia, meno aderenza | ★★★ |
| 🇧🇷 Brazil (Interlagos) | 4.309 km | Palme e tifo | ★★☆ |
| 🇨🇦 Canada | 4.361 km | Isola sul fiume | ★★☆ |
| 🇯🇵 Suzuka | 5.807 km | Ciliegi in fiore, tracciato a otto | ★★★ |
| 🇦🇺 Australia | 5.278 km | Parco attorno al lago | ★☆☆ |
| 🇺🇸 Americas (COTA) | 5.513 km | Erba secca texana | ★★☆ |
| 🇭🇺 Hungaroring | 4.381 km | Curve continue, più traffico | ★★☆ |
| 🇪🇸 Barcelona | 4.657 km | Mediterraneo | ★☆☆ |

Le sagome sono **stilizzate e ispirate** ai tracciati reali, non sono rilievi ufficiali.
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
- **Collisione**: -1 litro
- **Turbo**: -1 litro (non attivabile con 1 litro o meno)

### Velocità e traffico

- Accelerazione automatica fino alla velocità massima del kart
- **Turbo**: +40 km/h per 2 secondi
- **Cordolo**: -20% di velocità
- **Collisione**: velocità ridotta del 55% e 1,3 s di invulnerabilità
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

## 📂 Struttura

```
├── index.html          # Schermate e modali
├── css/style.css       # Stile
├── js/main.js          # Schermate, selezione, input, ciclo di vita della partita
├── js/game.js          # Motore: loop a passo fisso, logica, rendering, HUD
├── js/tracks.js        # Piste: sagome, temi, curvatura, mappe pixel art
├── js/sprites.js       # Sprite pixel art generati via codice
├── js/audio.js         # Effetti e musica (caricata solo se serve)
├── js/storage.js       # Record e impostazioni (localStorage)
├── sounds/             # Effetti e musiche chiptune
└── images/             # Kart e caschi per i menu, icone
```

## 🛠️ Note tecniche

- **Loop a passo fisso (60 Hz)**: stessa velocità di gioco su schermi a 60, 120 o 144 Hz
- **Rendering a due livelli**: il mondo è disegnato in pixel art su un canvas piccolo e scalato senza smoothing; l'HUD è disegnato a piena risoluzione
- **Strada curva**: la strada è disegnata dritta su un buffer e poi traslata a fasce di 2px secondo la curvatura del tracciato, così corsie e collisioni restano lineari
- Nessuna dipendenza; il font *Press Start 2P* arriva da Google Fonts, con fallback monospace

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
