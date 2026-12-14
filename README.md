# gedankenwelten.org — die Website

Der Code hinter [gedankenwelten.org](https://gedankenwelten.org). Die Notes selbst — Denker, Zeitgeist,
Panoramen, Spuren und alles andere — liegen im Schwester-Repo
[gedankenwelten/gedankenwelten](https://github.com/gedankenwelten/gedankenwelten) (CC BY-SA 4.0).
Dieses Repo macht aus ihnen eine Seite: gebaut mit [Astro](https://astro.build), statisch, ohne Framework im Browser.

Der Code ist in deutscher Prosa kommentiert, und zwar meist mit dem *Warum* — wer verstehen will, weshalb
etwas so ist, liest am besten die Kommentare.

## Was drin ist

| Ort | Was |
|---|---|
| `src/lib/notizen.mjs` | liest den Markdown-Pool (Obsidian-Notes mit Frontmatter) und baut daraus den Index |
| `src/lib/graph.mjs`, `faden.mjs` | das Link-Netz zwischen den Notes, Begründungen der Verbindungen |
| `src/plugins/remark-gedankenwelten.mjs` | Obsidian-Markdown → HTML: Wikilinks, Callouts, Einbettungen, Zeitstempel |
| `src/pages/` | Startseite, Rubriken, Notes (`[...pfad].astro`), Feeds, Sitemap |
| `src/layouts/Note.astro` | die Seite einer Note |
| `public/*.js` | das Wenige, das im Browser läuft: Suche, Lesezeit, Vorschau beim Überfahren eines Links, Rückmeldung |
| `scripts/` | Vorschaubilder (`vorschau.mjs`), Berichte, der nächtliche Build auf dem Server |

Und wer auf dem Bild einer Note zweimal hinsieht, findet in `src/pages/raum/` einen Raum, den keine
Navigation verrät.

## Selbst bauen

```bash
git clone https://github.com/gedankenwelten/gedankenwelten      # die Notes
git clone https://github.com/gedankenwelten/website             # dieses Repo
cd website
npm ci
ln -sfn ../../gedankenwelten/content/assets public/assets            # Banner und Bilder
GW_INHALT=../gedankenwelten/content node scripts/vorschau.mjs   # verkleinerte Banner (einmalig)
GW_INHALT=../gedankenwelten/content npm run build               # → dist/
npx astro preview
```

`GW_INHALT` zeigt auf den `content/`-Ordner der Notes. Ohne `NOINDEX=0` baut die Seite mit `noindex` —
damit eine Kopie nicht mit dem Original um Suchtreffer konkurriert.

## Messen

Die Seite zählt mit einer eigenen [Umami](https://umami.is)-Instanz: cookielos, ohne IP, ohne Profil;
Bildschirmgröße und Sprache verlassen den Browser nicht. Was genau gemessen wird (Lesezeit, Teilen, Klicks
nach draußen), steht in `public/lesezeit.js` und `public/leser.js` — und in der
[Datenschutzerklärung](https://gedankenwelten.org/Datenschutz). Wer nicht gezählt werden will, hängt einmal
`?nicht-zaehlen` an eine Adresse.

## Lizenz

Code: [MIT](LICENSE). Schriften: SIL Open Font License (`public/schrift/OFL-*.txt`). Notes: CC BY-SA 4.0 im
Schwester-Repo.

## Gedankenraum lokal

Mit gesetztem `GW_INHALT` und verlinkten Bannern startet `npm run dev` den Raum unter
[localhost:4321/raum](http://localhost:4321/raum). Für den Mausfang braucht der Browser
localhost oder HTTPS. **F** oder **Maus einfangen** schaltet ihn ein, **Esc** gibt die Maus
frei. **WASD** und Pfeiltasten bewegen dich, **Shift** beschleunigt. Im Mausmodus wählt
ein Klick das Objekt unter dem Punkt in der Mitte aus. Ziehen und Antippen funktionieren
weiterhin ohne Mausfang.

`npm run dev` und `npm run build` erzeugen die slop3.js-Texturen und das Browsermodul
vor dem Start. Nach Änderungen an `src/raum/` während der Entwicklung reicht
`npm run raum` und ein Neuladen. `npm run check:raum` prüft die TypeScript-Integration,
`npm run test:raum` prüft Bewegung, Sonnenstand und die Geometrie der Türrahmen.

Die Wanduhr über dem Eingang und der Himmel folgen der lokalen Gerätezeit.
Die Sonnenbahn orientiert sich an 50° nördlicher Breite und ist für den Blick
durch die Oberlichter angehoben. Der Browser fragt keinen Standort ab.
Mit `/raum?himmel=tag&wolken=0` oder `/raum?himmel=nacht` lässt sich die Beleuchtung
testen. Die Wanduhr zeigt dabei weiterhin die aktuelle Zeit.

Der WebGL-Shader verfolgt vom Boden einen Reflexionsstrahl zu den Wänden, zum Hauptbild,
zur Decke und zu den Sitzflächen des jeweiligen Saals. Ein zweiter Strahl prüft den
Schatten der Sitzflächen. Seitenbilder, Nachbarsäle und weitere Reflexionen bleiben
ausgespart. Die Lichtstrahlen im Staub nutzen `slop3.js/webgl/volumetric-light` und
dieselben Fensteröffnungen wie die Lichtflecken am Boden. Bei reduzierter Bewegung
ruhen die Staubkörner. `/raum?raytracing=aus` schaltet Reflexionen und Staub aus.

Zwei hintereinander sichtbare Türbögen zeigen die echten Säle. Beim Überschreiten der
Schwelle wird der bereits sichtbare Raum weiterverwendet. Hinter weiteren Bögen zeichnet
ein Shader die Raumhülle mit Wandfarbe und Boden des Ziels. So bleibt die Zahl der
gleichzeitig geladenen Bilder begrenzt. Die gewölbten Oberlichter und die Ringe der
Kuppel teilen sich je Raumtyp eine Geometrie. Der Kalkputz wird mit
`slop3.js/materials/tile-noise` einmal für alle Säle erzeugt.

Die Tapeten kombinieren ein gewebtes Damastmuster mit der Farbe der Rubrik.
Der Notizpfad und die Position der Tür bestimmen die Stuckvariante. Alle Säle
teilen sich sechs Rahmenformen, drei Ornamente mit und ohne Goldakzent.
Stuck und Türlaibungen teilen sich eine prozedurale Textur für Kalkadern,
Körnung und Poren. Die Goldleisten reflektieren das Licht abhängig vom Blickwinkel.
Die Eichenmaserung der Bänke entsteht beim Build mit dem `oak`-Preset aus
`slop3.js/materials/presets`.
