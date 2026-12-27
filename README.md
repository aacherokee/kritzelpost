# kritzelpost

Partyspiel zum Malen und Raten im Browser, ohne App und ohne Konto.

- **Stille Post:** Malen, raten, weitergeben. Was bleibt vom Satz übrig?
- **Montagsmaler:** Malen gegen die Uhr.
- **Eigene Handys:** Beide Spiele mit 3 bis 10 Leuten, jeder am eigenen Gerät. Beitritt per QR-Code.

Nach jeder Runde Stille Post lassen sich alle Mappen als PDF speichern.

Beim Spiel mit eigenen Handys verbinden sich die Geräte per WebRTC. Zum Finden nutzen sie den öffentlichen Dienst [PeerJS](https://peerjs.com).

## Ändern

Der Quelltext liegt in `src/`. Die `index.html` im Hauptordner wird daraus gebaut:

    npm install
    npm run build
