# Lernpfad: Rechtwinklige Dreiecke

Interaktiver Lernpfad für Mathematik, 9. Jahrgangsstufe, Realschule Bayern (LehrplanPLUS M9, Lernbereich 3). Die Schülerinnen und Schüler erarbeiten den Satz des Pythagoras und seine Anwendungen selbstständig, schreiben Hefteinträge und üben auf ihrem Niveau.

**Lernpfad öffnen:** <https://sallyismyguitar.github.io/Lernpfad-rechtwinklige-Dreiecke/>

| Wahlpflichtfächergruppe | Stand |
|---|---|
| I | für den Unterricht freigegeben (22.12.2026), Erklärvideos noch nicht abgenommen |
| II/III | 🚧 im Aufbau, vollständig bearbeitbar, ohne Videos |

## Für den Unterricht

- **Start:** Link im Browser öffnen, zum Beispiel in Safari auf dem iPad. Es gibt keine Anmeldung.
- **Wahlpflichtfächergruppe wählen:** Der Umschalter „WPFG I | II/III“ steht im Kopf jeder Seite. Das Gerät merkt sich die Auswahl. Beide Gruppen nutzen denselben Link und haben einen getrennten Fortschritt.
- **Material:** Merkheft, Stift, Taschenrechner, Geodreieck.
- **Reihenfolge:** Eine Station öffnet sich, wenn die vorige abgeschlossen ist. Die Zusatzstation öffnet sich nach Station 3 und ist freiwillig.
- **Nachweis:** Nach jedem bestandenen Exit-Ticket erscheint eine Check-in-Karte mit Datum, geübtem Niveau und Kontrollcode.
- **Geteilte iPads:** „Fortschritt zurücksetzen“ auf der Übersicht löscht den Fortschritt der angezeigten Gruppe auf dem Gerät.

## Stationen

| Nr. | Thema |
|---|---|
| 1 | Den Satz des Pythagoras entdecken und begründen |
| 2 | Seitenlängen berechnen (Hypotenuse, Kathete, Einheiten) |
| 3 | Umkehrung: Rechtwinkligkeit prüfen |
| 4 | Ebene Figuren (Rechteck, Dreiecke, Raute, Drachenviereck, Trapez) |
| 5 | Funktionale Abhängigkeiten und Extremwerte |
| 6 | Körper (Quader, Würfel, Pyramide, Zylinder) |
| 7 | Strecken im Koordinatensystem |
| 8 | Streckenlänge in Abhängigkeit von x |
| 9 | Abschluss-Check: 12 Aufgaben, 18 Punkte, bestanden ab 9 Punkten, keine Note |
| Z | Zusatz: Kathetensatz und Höhensatz (nicht im LehrplanPLUS) |

### Ablauf der Stationen 1 bis 8 und der Zusatzstation

1. **Entdecken:** Experiment oder geführte Schritte mit direkter Rückmeldung.
2. **Ins Heft:** In vielen Schritten folgt nach der Lösung eine vollständige Beispielrechnung zum Übertragen.
3. **Merkheft-Eintrag:** Merkkasten in Teilen a), b), c) … mit Skizzen zum Abzeichnen.
4. **Üben:** drei Niveaus mit zufällig erzeugten Aufgaben, Tipps und Lösungsweg.
5. **Exit-Ticket:** drei Fragen, bestanden ab zwei richtigen Antworten.

### Hefteinträge

Alle Einträge stehen vollständig im Lernpfad, die Videos sind dafür nicht nötig. „📒 Merkheft“ im Kopf der Seite zeigt die Merkkästen und Beispiele aller abgeschlossenen Stationen. Dort lassen sie sich auch drucken oder als PDF sichern.

### Zusatzaufgaben

„🧩 Zusatz“ enthält freiwillige Aufgaben mit Tipp und Lösung, die sich einzeln aufklappen lassen. Sie zählen nicht für Exit-Ticket und Abschluss-Check.

## Unterschiede zwischen WPFG I und II/III

| | WPFG I | WPFG II/III |
|---|---|---|
| Betrag eines Vektors (Station 7) | ja | nein, Streckenlängen direkt mit dem Satz des Pythagoras |
| Zusatzaufgaben | 52 | 48 |
| Erklärvideos | ja | nein |
| Hinweis „Im Aufbau“ | nein | auf jeder Seite |

- In II/III entfallen vier Zusatzaufgaben: eine zum Betrag und drei, die quadratische Gleichungen oder den Oberflächeninhalt der Pyramide voraussetzen.
- **Vor Station 8** müssen Geraden der Form y = mx + t unterrichtet sein. In II/III stehen sie im LehrplanPLUS erst in M9, Lernbereich 5, im Schulbuch schon in Kapitel 2.
- **Sinus, Kosinus und Tangens** gehören zum selben Lernbereich, kommen im Lernpfad aber nicht vor. Sie müssen in beiden Gruppen gesondert unterrichtet werden.

Grundlage ist der Abgleich mit „Mathematik 9“ (Westermann, Ausgabe 2016), WPFG I Kapitel 5 und WPFG II/III Kapitel 6, jeweils S. 80–99.

## Lehrkraft-Ansicht

Mit `?lehrer=1` am Ende der Adresse sind alle Stationen freigeschaltet. Die Übersicht zeigt dann zusätzlich die gültigen Kontrollcodes für ein wählbares Datum.

Der Kontrollcode ist nur eine Plausibilitätsprüfung und schützt nicht vor Manipulation.

## Datenschutz

- Der Lernpfad fragt keine Namen ab und sendet keine Eingaben an einen Server.
- Fortschritt, Ergebnisse und die gewählte Gruppe liegen nur im Browserspeicher (`localStorage`) des Geräts.
- Die eigenen Erklärvideos kommen vom selben Server wie die Seite und laden erst beim Abspielen.
- YouTube-Videos gibt es nur in WPFG I. Sie laden erst nach einem Klick, dabei gehen Daten wie die IP-Adresse an Google.
- Die Seite liegt auf GitHub Pages. Ob das für den Einsatz in der Klasse nach KDG zulässig ist, ist noch nicht geklärt.

## Technik

| Pfad | Inhalt |
|---|---|
| `index.html` | gesamter Lernpfad: HTML, CSS und JavaScript ohne Bibliotheken und ohne Build-Schritt |
| `videos/` | 59 eigene Erklärvideos (MP4) mit Vorschaubildern (JPG) für WPFG I |
| `tests/regression.test.js` | Regressionstests im Browser (Playwright) |

Änderungen auf `main` veröffentlicht GitHub Pages automatisch.

### Inhalte ändern

Alles steht im Skript von `index.html`:

| Konstante | Inhalt |
|---|---|
| `STATIONS` | Stationen und ihre Schritte |
| `MERK` | Merkheft-Einträge je Station |
| `HEFT` | Beispiele „Ins Heft“ je Station und Schritt |
| `EXTRA` | Zusatzaufgaben |
| `CLIPS` | eigene Erklärvideos in der Reihenfolge der Schritte |
| `VIDEOS` | YouTube-Videos (ID und Suchbegriff) je Station |
| `W23` | `true` in WPFG II/III, steuert alle Unterschiede zwischen den Gruppen |

### Tests

```sh
node tests/regression.test.js
```

Voraussetzung sind Node.js und Playwright mit Chromium.

### Schreibweisen

Die Notation folgt dem [Zeichenkatalog des ISB für Mathematik an der Realschule](https://www.lehrplanplus.bayern.de/fm/71/RS_M_5_10_Zeichenkatalog.pdf). In den Heftskizzen ist a blau, b grün und die Hypotenuse orange. Die Videos verwenden andere Farben (a orange, b grün, c lila).

Aufgaben, Merkkästen und Texte sind eigene Formulierungen und nicht aus Schulbüchern übernommen.

## Noch offen

- [ ] WPFG II/III fertigstellen und freigeben
- [ ] Hosting auf GitHub Pages nach KDG klären
- [ ] 59 eigene Erklärvideos abnehmen
- [ ] YouTube-Videos in WPFG I ansehen und prüfen. Station 5 behandelt nur die quadratische Ergänzung, Station 6 nur Quader und Würfel.
