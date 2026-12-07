# Anleitung: „Hitze-Hilfe“ in die echte Map einbauen

Für das Map-Team. Die Quest kennt keine festen Koordinaten: Prof. Hadid, die 5 Lecks und das Erdgeschoss werden im Spiel mit dem Kompass „Quest-Setup“ gesetzt und in der Welt gespeichert (`dhsn:heat_help_map_layout`, bleibt bei `dhsn:map_cleanup`). Wie die Quest abläuft: [heat-help-quest.md](heat-help-quest.md) (Englisch).

## 1. Vorbereitung: was in der Map stehen muss

| Was | Wo | Hinweis |
| --- | --- | --- |
| Prof. Dr. Zaha Hadid: ein NPC `dhsn:zaha_hadid` | Seminarraum 203 | dasselbe Asset wie Prof. Dr. Martina Thönert / Zaha Hadid, aber ein **eigener** NPC (nicht die Dozentin von „Auf Wohnungssuche“). Den Namen setzt das Skript. |
| Leck 1: Riss `dhsn:cracks` | Seminargruppenraum (gekipptes Fenster) | Den Riss **vor eine Wand** setzen (in einen Luftblock). Er zeigt in die Richtung, in die man beim Setzen schaut. |
| Leck 2: Riss | Eingangsbereich (Eingangstür) | |
| Leck 3: Riss | Dach (ungedämmte Stelle) | |
| Leck 4: Riss | Keller (Heizungsrohre) | muss unter dem Erdgeschoss-Boden liegen |
| Leck 5: Riss | Bibliothek (Heizkörper) | |

**Etagen:** Eine Etage ist 5 Blöcke hoch (4 Blöcke Raum, der 5. ist der Boden der nächsten Etage). Das Thermometer zeigt die Temperatur nur für Lecks auf der eigenen Etage; sonst „Die Wärme kommt von oben / unten“. Weicht das Gebäude davon ab, bitte im Coding-Team melden.

## 2. Menü öffnen

1. Cheats an, dann `/scriptevent dhsn:heat_help_setup`: Du bekommst den Kompass „Quest-Setup“, das Menü öffnet sich, sobald der Chat zu ist.
2. Danach: **Rechtsklick** mit dem Kompass öffnet das zuletzt benutzte Menü; Schleichen + Rechtsklick zeigt alle Quests. Jeder Klick speichert sofort; danach schließt sich das Menü, das Ergebnis steht gelb im Chat. Oben im Menü stehen die Punkte, die noch fehlen (✘), darunter die erledigten (✔). Für den nächsten Punkt den Kompass wieder benutzen.
3. „Ansehen“ heißt: erst das Ziel anschauen (max. 10 Blöcke), dann das Menü öffnen. Das Menü merkt sich die Blickrichtung beim Öffnen.

Ein Rechtsklick mit dem Kompass **auf** Prof. Hadid oder einen Block öffnet nur das Menü: Prof. Hadid startet keinen Quest-Dialog. So kannst du sie direkt anschauen und anklicken.

## 3. Orte setzen

| Knopf | So geht's |
| --- | --- |
| Raum 203: Prof. Hadid (NPC ansehen) | Prof. Hadid anschauen, Menü öffnen, Knopf. Eine früher gesetzte Prof. Hadid verliert ihren Tag. |
| Leck 1 Seminargruppenraum … Leck 5 Bibliothek (Riss ansehen) | Den Riss anschauen, Menü öffnen, Knopf. **Danach verschwindet der Riss**: Die Quest blendet ihre Risse aus, bis ein Spieler sie startet. Das ist richtig so. |
| Erdgeschoss: Boden (draufstellen) | Im Erdgeschoss auf den normalen Boden stellen, Knopf. Gespeichert wird die Höhe des Blocks unter den Füßen. |

Einen Riss neu setzen: Den Riss wieder an die Stelle bauen (er ist ja ausgeblendet), anschauen, Knopf.

## 4. Prüfen

„Aufbau prüfen“ meldet:

- fehlende Werte,
- an einem Leck etwas anderes als ein Riss oder Luft (Luft ist richtig, solange die Quest nicht läuft),
- zwei Lecks auf demselben Block,
- Leck 4 (Keller) nicht unter dem Erdgeschoss-Boden,
- keine oder mehr als eine Prof. Hadid.

Steht oben „Alles gesetzt: die Quest ist aktiv“, ist die Quest bereit.

## 5. Ausprobieren und zurücksetzen

| Knopf | Wirkung |
| --- | --- |
| Quest-Stand anzeigen | Status, Lecks (offen / still / weg), Studiengang im Chat |
| Test: alle Lecks bis auf eins abdichten | startet die Quest (mit Thermometer und Koffer), nur Leck 5 (Bibliothek) ist noch offen |
| Test: Operation Erstsemester überspringen / wieder prüfen | nur zum Testen; der Studierendenausweis wird weiter geprüft. `/scriptevent dhsn:map_cleanup` setzt es zurück. |
| Quest-Stand zurücksetzen | Fortschritt weg, Risse weg bis zum nächsten Start (mit Rückfrage). ECTS und Items im Inventar bleiben. |
| Alles löschen | alle Orte weg (mit Rückfrage). Ausgeblendete Risse bleiben weg. |

Vor der Abgabe der Map: `/scriptevent dhsn:map_cleanup confirm`. Das löscht den Fortschritt; die Orte bleiben.

## Häufige Probleme

| Problem | Lösung |
| --- | --- |
| „Hitze-Hilfe ist noch nicht eingerichtet“ beim Ansprechen | Es fehlt ein Wert; „Aufbau prüfen“. |
| Der Riss verschwindet nach dem Setzen | gewollt, siehe oben. Er erscheint beim Start der Quest. |
| Ein Riss erscheint beim Start nicht | An der Stelle steht kein Luftblock mehr (die Quest überschreibt nichts), oder der Bereich ist nicht geladen (hingehen). |
| Prof. Hadid heißt „NPC“ | Sie hat den Tag nicht; im Menü setzen. Mit Tag setzt das Skript den Namen jede Sekunde. |
| Prof. Hadid startet keine Quest, obwohl alles gesetzt ist | Mit dem Kompass in der Hand öffnet sich nur das Menü: anderes Item wählen. |
| Prof. Hadid verlangt den Studierendenausweis | Voraussetzung: Studierendenausweis im Inventar und Operation Erstsemester abgeschlossen. Zum Testen im Menü „Test: Operation Erstsemester überspringen“ (der Ausweis wird weiter geprüft). |
