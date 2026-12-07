# Setup-Menüs für Quests (Kompass „Quest-Setup“)

Datei: [util/setup-menu.js](../behavior_pack/scripts/util/setup-menu.js)

Mit einem Setup-Menü trägt das Map-Team die Orte einer Quest **im Spiel** ein, statt Koordinaten im Code zu pflegen: hinstellen oder einen Block ansehen, Menü öffnen, Knopf klicken. Die Orte werden in der Welt gespeichert (siehe [Speicherung](Speicherung.md)); nur welches Menü der Kompass zuletzt geöffnet hat, merkt sich jeder Spieler selbst.

Vorhandene Menüs:

| Quest                  | Befehl                                       | Datei                                | Anleitung                                                                                                                           |
| ---------------------- | -------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| Das Erwachen           | `/scriptevent dhsn:awakening_setup`          | `quests/awakening-setup.js`          | [awakening-quest-map-guide.md](quests/awakening-quest-map-guide.md)                                                                 |
| Bibliothek             | `/scriptevent dhsn:library_setup`            | `quests/library-setup.js`            | [library-quest-map-guide.md](quests/library-quest-map-guide.md)                                                                     |
| Auf Wohnungssuche      | `/scriptevent dhsn:housing_setup`            | `quests/housing-setup.js`            | [housing-quest-map-guide.md](quests/housing-quest-map-guide.md)                                                                     |
| Operation Erstsemester | `/scriptevent dhsn:operation_freshman_setup` | `quests/operation-freshman/setup.js` | [operation-freshman-map-guide.md](quests/operation-freshman-map-guide.md)                                                           |
| Das große Finale       | `/scriptevent dhsn:finale_setup`             | `quests/finale-setup.js`             | [finale-quest-map-guide.md](quests/finale-quest-map-guide.md), Kurzfassung: [finale-quest-wiring.md](quests/finale-quest-wiring.md) |
| Zahlenchaos im Hörsaal | `/scriptevent dhsn:number_chaos_setup`       | `quests/number-chaos/setup.js`       | [number-chaos-map-guide.md](quests/number-chaos-map-guide.md)                                                                       |

## Ein Kompass für alle Quests

- Jeder Befehl gibt den Kompass **„Quest-Setup“** (nur einmal) und öffnet **sein** Menü direkt.
- **Rechtsklick mit dem Kompass** öffnet das Menü, das **dieser Spieler** zuletzt geöffnet hat (egal ob per Befehl oder Kompass).
- **Schleichen + Rechtsklick** zeigt eine Auswahl aller angemeldeten Menüs („Welche Quest willst du einrichten?“, das letzte ist mit „(zuletzt)“ markiert). Die Auswahl kommt auch, solange noch kein Menü geöffnet wurde. Ist nur ein Menü angemeldet, öffnet es immer direkt.
- Jedes Menü zeigt unten den Hinweis zum Wechseln, sobald mehr als ein Menü angemeldet ist.
- **Mehrere Spieler gleichzeitig:** Jeder Spieler hat sein eigenes zuletzt geöffnetes Menü. Es wird **am Spieler** gespeichert (`dhsn:setup_menu_last` als Dynamic Property des Spielers). So kann z. B. einer die Bibliothek und ein anderer „Das Erwachen“ einrichten, ohne dass der Kompass des anderen umspringt.
- **Die Orte der Quests** speichert weiterhin die Quest **in der Welt** (z. B. `dhsn:library_map_layout`, `dhsn:awakening_setup`). Alle Spieler sehen und ändern also dieselben Werte; es gilt der zuletzt gespeicherte Wert.
- `/scriptevent dhsn:map_cleanup` und `/scriptevent dhsn:progress` betreffen nur Werte der Welt. Das gemerkte Menü am Spieler bleibt, es ist harmlos (nur die Wahl des Kompasses).
- Früher hatte „Das Erwachen“ einen eigenen Kompass mit demselben Namen. Ein zweiter Kompass hätte immer das Erwachen-Menü geöffnet; deshalb gibt es jetzt den gemeinsamen.

## Ein neues Menü anlegen (für Entwickler)

```js
import {
    boxOf,
    feetBlock,
    format,
    giveSetupCompass,
    lookedBlock,
    mark,
    registerSetupMenu,
    runMenu,
} from '../util/setup-menu.js'

function openMenu(player, note) {
    return runMenu(player, {
        id: 'meine_quest',
        title: 'Quest-Setup: Meine Quest',
        note,
        render: () => ({
            lines: ['§7Es fehlt noch: …§r'],
            entries: [
                {
                    text: `${mark(gesetzt)}Startpunkt`,
                    run: () => {
                        /* speichern */ return 'Startpunkt gesetzt.'
                    },
                },
                { text: 'Schließen', run: () => 'close' },
            ],
        }),
    })
}

registerSetupMenu({
    id: 'meine_quest',
    title: 'Meine Quest',
    open: (player) => openMenu(player),
})
// eigener Befehl: giveSetupCompass(player); openMenu(player);
```

| Teil                                           | Zweck                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `runMenu(player, { id, title, render, note })` | Menü-Schleife: Knopf → Aktion → Ergebnis oben anzeigen → Menü wieder zeigen, bis eine Aktion `"close"` zurückgibt. `render` läuft vor jedem Anzeigen, ✔ / ✘ sind also immer aktuell. Wirft eine Aktion einen Fehler, bleibt das Menü offen: Die Fehlermeldung steht gelb im Chat (und im Content-Log), oben im Menü ein kurzer Hinweis. Dasselbe Menü öffnet sich pro Spieler nur einmal. Merkt sich `id` am Spieler als zuletzt geöffnetes Menü; `id` muss deshalb dieselbe sein wie bei `registerSetupMenu`. |
| `registerSetupMenu({ id, title, open })`       | Menü für die Kompass-Auswahl anmelden.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `giveSetupCompass(player)`                     | Kompass geben (nicht doppelt).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `showForm(player, form)`                       | Formular anzeigen; ist der Chat noch offen, wird es einige Sekunden lang neu versucht.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `confirm(player, title, body, yes, no)`        | Rückfrage, `true` beim ersten Knopf.                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `feetBlock(player)`                            | Block, in dem die Füße stehen.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| `lookedBlock(player, accepts, what, options)`  | Block, den der Spieler ansieht (max. 10 Blöcke), nur wenn `accepts(typeId)`; sonst ein Fehlertext. Mit `{ includePassableBlocks: true }` zählen auch Blöcke ohne Kollision (z. B. Zettelhaufen).                                                                                                                                                                                                                                                                                                               |
| `lookPoint(player)`                            | Punkt 10 Blöcke in Blickrichtung (für „wohin schauen“).                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `boxOf(corners, { below, above })`             | Bereich aus zwei Eckblöcken plus Höhe.                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `vec`, `format`, `mark`, `LOOK_RANGE`          | Runden, „x y z“ als Text, ✔ / ✘, Reichweite fürs Ansehen.                                                                                                                                                                                                                                                                                                                                                                                                                                                      |

Die Speicherung bleibt Sache der Quest: Das Menü ruft nur Funktionen der Quest auf (bei der Bibliothek `setLibraryMapValues`, beim Erwachen `setAwakeningSetupLayout`, bei „Auf Wohnungssuche“ `setHousingMapValues`, bei „Das große Finale“ `setFinaleMapValues`).

Bei „Operation Erstsemester“ schreibt das Menü über `quests/operation-freshman/persist.js` getrennte Weltwerte für Raum 113, Raum 114, die Eingänge und eine variable Liste von Lucas-Platzierungen. „Eingang hinzufügen“ ergänzt je zwei Eckknöpfe. „Lucas hinzufügen“ speichert sofort die aktuelle Position, Blickrichtung und Dimension; die einzelnen Lucas-Knöpfe aktualisieren diese Werte. „Lucas-Platzierungen entfernen“ löscht gezielt Einträge. „Quest starten / zurücksetzen“ prüft alle Platzierungen und verlangt mindestens einen Lucas je Eingangs-Dimension, bevor es den bisherigen Durchlauf beendet. Dann speichert es einen Reset-/Spawnplan, erhöht den Weltzähler `dhsn:operation_freshman_lucas_generation` um eins, entfernt quest-eigene NPCs älterer Generationen und setzt den Quest-Fortschritt zurück. Neue Coaches tragen Eigentums-, Generations- und Platzierungs-Tags. Die Warteliste `dhsn:operation_freshman_lucas_pending_spawns` enthält nur ausstehende Spawns und den Reset-Checkpoint; erfolgreich erzeugte Positionen werden entfernt. Alte ungeladene Coaches werden beim Laden entfernt; ausstehende Resets/Spawns werden auch nach einem Reload fortgesetzt. Auswahl und Bereinigung benötigen keine vollständige Entity-ID-Liste. Nach dem Wechsel von der alten Liste einmal bewusst Start/Reset wählen. Ein gewöhnlicher Beitritt erhöht den Zähler nicht. Änderungen der Lucas-Platzierungen werden erst mit dem nächsten Start/Reset übernommen. Humboldt- und Eingangseinstellungen werden beim Start/Reset oder Weltbeitritt als validiertes Konfigurationsobjekt eingelesen. Alle Map-Einstellungen bleiben beim Quest-Reset erhalten. „Konfiguration löschen“ entfernt nur die vier Map-Konfigurationswerte; Fortschritt, vorhandene NPCs, Zähler und Spawnplan bleiben erhalten. Die allgemeine Map-Bereinigung behält den Zähler, löscht aber die ausstehenden Spawns. Ungetaggte Coaches und andere Quests werden beim Reset nicht verändert. Details stehen in der [Einrichtungsanleitung](quests/operation-freshman-map-guide.md).

„Zahlenchaos im Hörsaal“ bietet mit „Lucas: Position und Blickrichtung“ eine Platzierungskonfiguration nach dem Vorbild von Frau Humboldt: am Spawnpunkt stehen und in die gewünschte Richtung schauen. Exakte Position, Rotation und Dimension werden sofort in `dhsn:number_chaos_lucas_map_layout` gespeichert und im Menü angezeigt. „Konfiguration löschen“ entfernt nur diesen Weltwert; aktive Durchläufe behalten ihre beim Weltbeitritt oder Reset gelesene Konfiguration. Lucas erscheint bei der Zusage zu Turings Bitte und verschwindet nach erfolgreichem Questabschluss. Er ist mit `dhsn:number_chaos_lucas` getaggt; seine Entity-ID liegt in `dhsn:number_chaos_lucas_entity`. Nur dieser Lucas bietet den Hinweis an. Das Menü zeigt Einleitung, Aufgabe, Hinweisnutzung und Abschlussstand an und verwendet denselben Kompass. „Quest starten / zurücksetzen“ prüft zuerst die Lucas-Konfiguration, beendet dann laufende Dialoge, entfernt den geladenen Quest-Lucas und setzt Zahlenchaos-Fortschritt und Lucas-Identität zurück. Spawnpunkt, andere NPCs und Quests sowie bereits vergebene ECTS bleiben erhalten. Fehlende oder ungültige Konfiguration lehnt den Reset ab, bevor der aktive Durchlauf verändert wird. Nach einem bewussten Reset kann die Belohnung erneut verdient werden. Beim Weltbeitritt oder Skriptneuladen wird gespeicherter Fortschritt ohne Reset fortgesetzt und der Quest-Lucas wiederverwendet oder nachgeladen. Siehe [Einrichtungsanleitung](quests/number-chaos-map-guide.md).
