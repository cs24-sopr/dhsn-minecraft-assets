# ECTS als XP

Datei: [ects.js](../behavior_pack/scripts/ects.js) · Anzeige: [hud_screen.json](../resource_pack/ui/hud_screen.json) · Issue: `project#121` (Repo `cs24-sopr/project`)

Studierende sammeln im Spiel **ECTS**, höchstens **180** im ganzen Spiel. Die Wissensquests vergeben sie beim Abschluss (siehe [ECTS pro Quest](#ects-pro-quest-budget)). Der Stand wird an der XP-Leiste angezeigt, dazu ein Titel je nach Studienfortschritt.

## Grundidee: 1 ECTS = 1 Level

Die ECTS werden **direkt als Level** gesetzt, nicht als Erfahrungspunkte. Erfahrungspunkte pro Level steigen stark an (Level 179 → 180 braucht 1453 Punkte), und eine XP-Flasche gibt zufällig 3 bis 11 Punkte. Mit Punkten käme man nie genau auf 180.

- Die **Zahl über der XP-Leiste** ist der ECTS-Stand.
- Die Leiste selbst bleibt leer, halbe ECTS gibt es nicht.
- Es gibt **keinen ECTS-Trank**. Die ECTS kommen bei Questerfüllung per Befehl (Entscheidung zu Kriterium 4 von `project#121`).

## Speicherung

- Der echte Stand liegt **in der Welt (Map)**, als World-Dynamic-Property `dhsn:ects`, eine Zahl von 0 bis 180. Einmal pro Welt, weil das Spiel Einzelspieler ist (siehe [Speicherung](Speicherung.md)). Ältere Stände mit Spieler-ID (`dhsn:ects:<Spieler-ID>`) werden beim ersten Lesen übernommen, bei mehreren der höchste.
- Das Level ist nur die Anzeige. Ein Abgleich jede Sekunde (und beim Betreten der Welt) setzt es zurück, wenn etwas anderes es verändert hat, z. B. XP von Mobs, eine XP-Flasche, `/xp` oder der Tod. Dabei verschwinden auch Erfahrungspunkte in der Leiste.

## Titel

Angelehnt an einen Bachelor: 180 ECTS = 6 Semester zu je 30 ECTS = 3 Studienjahre zu je 60 ECTS.

| ECTS    | entspricht      | Titel           |
| ------- | --------------- | --------------- |
| 0–59    | 1. Studienjahr  | Ersti           |
| 60–119  | 2. Studienjahr  | Fortgeschritten |
| 120–179 | 3. Studienjahr  | bald fertig!    |
| 180     | alles geschafft | Abschluss 😄    |

Die Grenzen stehen in `TITLES` in `ects.js`.

## Anzeige

- **Punkte:** Level-Zahl über der XP-Leiste.
- **Titel und Punkte dauerhaft:** gelbes Textfeld direkt über der XP-Leiste, z. B. `Ersti · 45 ECTS`.
- **Titelwechsel:** Der neue Titel erscheint groß in der Bildschirmmitte, darunter die ECTS, dazu der Level-up-Ton.
- **Chat (gelb):** bei jeder Vergabe `+5 ECTS (jetzt 50/180)`. Über 180 hinaus: `Du hast schon alle 180 ECTS. 3 ECTS verfallen.`
- **Questlog:** bleibt unverändert, `questlog.js` wird nicht angefasst.

### So funktioniert das Textfeld

Ein Skript kann kein eigenes Textfeld im HUD beschreiben. Der Umweg geht über den Titel-Kanal:

1. `ects.js` schickt den Text als Titel mit der Vorsilbe `ects:`, z. B. `ects:Ersti · 45 ECTS`.
2. In `hud_screen.json` merkt sich ein unsichtbares Element (`data_control`) jeden Titel mit dieser Vorsilbe. Das Label `ects_label` zeigt den gemerkten Text ohne Vorsilbe an, auch nachdem der Titel abgelaufen ist.
3. Die normale Titelanzeige in der Bildschirmmitte blendet Titel mit der Vorsilbe aus, samt ihrem dunklen Hintergrund (`title_background`; sonst blitzt bei jedem Label-Update kurz ein leerer Kasten auf, gesehen 02.12.2026). Andere Titel, z. B. „Halt!“ aus der Bibliotheks-Quest, erscheinen wie gewohnt.
4. Gesendet wird nur nach einer Änderung und beim Betreten der Welt, weil das HUD den Text beim Neuladen der Welt vergisst.
5. **Während ein Formular (Dialog, Menü) offen ist, verpasst das HUD den kurzen Label-Titel**, und das Label verschwindet (im Spiel geprüft beim Abschluss von „Hitze-Hilfe“, 02.12.2026: `/scriptevent dhsn:ects_add 1` bei geschlossenem Dialog brachte es zurück). Quests, die ECTS mitten im Dialog vergeben, schicken das Label nach dem Schließen noch einmal: `refreshEctsLabel(player, ticks)`. Ein großer Titel kurz nach dem Label kann es ebenfalls ausblenden; deshalb schickt `ects.js` es nach seinem eigenen Stufen-Titel noch einmal.

Einstellbar in `hud_screen.json` → `ects_label`: Position (`offset`, derzeit 52 Pixel über dem unteren Rand), Farbe (`color`).

**Hinweis:** Diese Technik stammt aus dem [Bedrock-Wiki (Preserve Title Texts)](https://wiki.bedrock.dev/json-ui/preserve-title-texts). Das Ausblenden der Titel mit Vorsilbe ist aus dem Wiki-Beispiel für das Ausblenden eines bestimmten Titels abgeleitet und im Spiel geprüft (30.11.2026). JSON-UI ist schlecht dokumentiert, und Mojang will es langfristig ersetzen.

## Für Quests: ECTS vergeben

```js
import { addEcts } from '../ects.js'

const QUEST_ECTS = 5

function giveQuestReward(player) {
    addEcts(player, QUEST_ECTS)
}
```

| Funktion                  | Bedeutung                                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `addEcts(player, amount)` | Gibt ECTS, höchstens bis 180. Schreibt die Chat-Meldung, setzt Level und Textfeld, zeigt einen neuen Titel. Gibt zurück, wie viele ECTS tatsächlich vergeben wurden. |
| `getEcts(player)`         | Aktueller Stand (0, falls noch keine).                                                                                                                               |
| `setEcts(player, value)`  | Setzt den Stand (0–180), für Tests. Ohne Chat-Meldung.                                                                                                               |
| `getTitle(ects)`          | Titel zu einem Stand.                                                                                                                                                |
| `MAX_ECTS`                | 180                                                                                                                                                                  |

**Nicht** mit dem Vanilla-Befehl `/xp <n>L` arbeiten: Er kennt das Limit nicht, und der Abgleich setzt das Level nach spätestens einer Sekunde zurück.

## Befehle

| Befehl                           | Wirkung                                    |
| -------------------------------- | ------------------------------------------ |
| `/scriptevent dhsn:ects`         | Stand und Titel im Chat                    |
| `/scriptevent dhsn:ects_add <n>` | `n` ECTS geben (über `addEcts`, mit Limit) |
| `/scriptevent dhsn:ects_set <n>` | Stand setzen (Test)                        |
| `/scriptevent dhsn:ects_reset`   | Stand auf 0 (Test)                         |

Alle brauchen Cheats. Vom Spieler ausgeführt, gelten sie für ihn selbst. **Aus einem Befehlsblock** (ohne Spieler) gelten sie für alle Spieler in der Welt. Das Spiel ist Einzelspieler, also für den einen Spieler. Für einen bestimmten Spieler: `/execute as @p run scriptevent dhsn:ects_add 5`.

## ECTS pro Quest (Budget)

Das Story-Team hat ECTS für **11 Wissensquests** verteilt (`dhsn-minecraft-assets#193`). Deren Belohnungen liegen je nach Fehlern und Hilfe zwischen Minimum und Maximum. Die Summe der Minima ist **90** (= `REQUIRED_ECTS` im Finale), die Summe der Maxima **180** (= `MAX_ECTS`). Erwachen, Operation Erstsemester, die Bibliothek samt Challenge und das Finale geben keine ECTS.

**Mensa Madness** gibt nach einer gelungenen Verkostung einmalig **10 ECTS**. Diese zählen zum gemeinsamen Limit von **180 ECTS**.

| Quest | Issue | Min | Max | Abzüge | Stand |
| --- | --- | --- | --- | --- | --- |
| Zahlenchaos im Hörsaal | `#94` | 5 | 10 | −2 Hinweis von Lucas; −1 je falscher Antwort, höchstens −3 | umgesetzt (`number-chaos/quest.js`) |
| Alles eine Frage der Ableitung | `#97` | 5 | 10 | −2 Hinweis von Lucas; −1 je falscher Antwort, höchstens −3 | offen |
| Schaltalgebra | `project#173` | 15 | 15 | keine | umgesetzt (`QUEST_ECTS` in `schaltalgebra-quest.js`) |
| Der letzte Schliff | `#166` | 5 | 15 | −4 Hinweis von Lucas; −1 je falscher Antwort, höchstens −6 | offen |
| Lost in Translation | `#167` | 10 | 25 | 1 je übersetztem Gegenstand (10 von 15 nötig), **+10** wenn alle 15 übersetzt sind | offen |
| Hitze-Hilfe | `project#202` | 5 | 10 | −1 je Riss, zu dem Prof. Hadid einen Tipp gibt, höchstens −5 | umgesetzt (`heatHelpEcts` in `heat-help-logic.js`) |
| Auf Wohnungssuche | `#124` | 5 | 10 | −5 wenn nicht alle drei Angebote angesehen; −1 je falscher Antwort, höchstens −2 | umgesetzt (`ectsFor` in `housing-quest.js`) |
| Immobilien unter der Lupe | `#125` | 10 | 25 | −1 je falscher Antwort zur Immobilie, höchstens −5; −1 je weiterer falscher Antwort, höchstens −10 | offen |
| Steuerprüfung | `project#199` | 10 | 10 | keine | in Arbeit |
| Finanzielle Zukunft | `#146` | 10 | 20 | 5 Teile mit je höchstens −2, −1 je falscher Antwort | offen |
| Gefahr aus dem Netz | `#142` | 10 | 30 | Grundwert 10, dazu Phishing 5, altes Passwort 3, neues Passwort 4, Caesar 5, Server 3; je Aufgabe −1 je Fehler bis 0 (Caesar höchstens −3), bei Caesar zusätzlich −2 für den Hinweis von Lucas (die anderen Hinweise sind kostenlos); Nachprüfung bei Lovelace holt fehlende Punkte nach | umgesetzt (`net-threat-logic.js`) |
| **Summe** | | **90** | **180** | | |

**Abweichung von der Vorlage:** Bei Lost in Translation nennt die PDF des Story-Teams „+5 wenn alle“. Mit 15 Gegenständen wäre das Maximum dann 20 und die Summe 175. Damit genau 180 erreichbar sind, gibt es **+10**.

### Neue Quest anbinden

1. Min und Max aus der Tabelle oben übernehmen.
2. „bis zu −N für falsche Antworten“ heißt: **−1 je falscher Antwort, höchstens −N insgesamt**.
3. Ein Hinweis (z. B. von Lucas) kostet einmal pro Quest, egal wie oft man ihn ansieht.
4. Das Ergebnis immer auf [Min, Max] begrenzen, dann einmal `addEcts(player, ects)` beim Abschluss.
5. Hier in der Tabelle den Stand auf „umgesetzt“ setzen.

## Testen

Testumgebung: flache Welt, Abenteuermodus, Cheats an, DHSN Behavior und Resource Pack aktiv. Die Welt nach dem Einspielen **neu betreten**, damit das HUD (`hud_screen.json`) geladen wird. `/reload` lädt nur Skripte.

| Test                                              | Erwartung                                                                                                             |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `/scriptevent dhsn:ects_set 42`                   | Level-Zahl 42, über der XP-Leiste `Ersti · 42 ECTS`                                                                   |
| `ects_set` auf 59, dann `ects_add 1`              | Titel „Fortgeschritten“ groß in der Bildschirmmitte mit „60 ECTS“, Level-up-Ton, Textfeld `Fortgeschritten · 60 ECTS` |
| `ects_set` auf 0, 60, 120, 180                    | Textfeld zeigt „Ersti“, „Fortgeschritten“, „bald fertig!“, „Abschluss 😄“                                             |
| `ects_set 175`, dann `ects_add 10`                | Stand 180, Chat: 5 ECTS verfallen                                                                                     |
| bei 180 `ects_add 3`                              | Stand bleibt 180, Chat: schon alle 180 ECTS                                                                           |
| XP-Flasche werfen, Mob töten, `/xp 10L @s`        | Level springt nach spätestens 1 s auf den ECTS-Stand zurück                                                           |
| Welt schließen und neu öffnen                     | Stand unverändert, Textfeld erscheint nach ca. 2 s wieder                                                             |
| Bibliotheks-Quest und Challenge abschließen       | 3 Smaragde, ECTS unverändert                                                                                          |
| In der Bibliotheks-Quest die Bibliothek verlassen | „Halt!“ mit Countdown wie bisher; das Textfeld an der XP-Leiste bleibt                                                |
| Befehlsblock mit `scriptevent dhsn:ects_add 2`    | +2 ECTS                                                                                                               |

**Im Spiel geprüft** (30.11.2026): Das Textfeld erscheint, und `ects:…` blitzt nicht in der Bildschirmmitte auf. Sollte es nach einem Update doch auftauchen, ist das Ausblenden in `hud_screen.json` anzupassen.

## Bekannte Grenzen

- **Titel überschreiben sich:** Kommt eine ECTS-Änderung genau während eines anderen Titels (z. B. des Countdowns „Halt!“), ersetzt der unsichtbare ECTS-Titel diesen kurz. Im normalen Spiel ist das selten.
- **Kreativmodus:** Dort gibt es keine XP-Leiste, also auch keine Level-Zahl. Das Textfeld bleibt.
