# Speicherung in der Welt

Dateien: [util/storage.js](../behavior_pack/scripts/util/storage.js) · [util/command-coordinates.js](../behavior_pack/scripts/util/command-coordinates.js)

Alles, was das Add-on sich merkt, liegt **in der Welt (Map)** als World-Dynamic-Property mit dem Präfix `dhsn:`. Es übersteht `/reload`, Neustarts und das Verlassen der Welt und steckt in der Map-Datei.

## Regel: einmal pro Welt, ohne Spieler-ID

Das Spiel ist **Einzelspieler**. Quest-Fortschritt wird deshalb **einmal pro Welt** gespeichert, ohne Spieler-ID im Schlüssel, z. B. `dhsn:quest_library`. So macht es auch Operation Erstsemester (`dhsn:operation_freshman_…`).

Frühere Versionen speicherten pro Spieler (`dhsn:quest_library:<Spieler-ID>`). `takeOverPerPlayerValue(key)` übernimmt solche Werte beim ersten Lesen unter den neuen Schlüssel und löscht die alten. Schlägt das Schreiben fehl, versucht es der nächste Lesezugriff erneut. Werte, die zur Map gehören, aber nicht auf `_map_layout` enden, meldet eine Quest mit `keepOnCleanup(key)` an, damit `dhsn:map_cleanup` sie behält.

```js
import { takeOverPerPlayerValue } from '../util/storage.js'

const raw = takeOverPerPlayerValue('dhsn:quest_meine_quest') // alter Wert wird übernommen, falls vorhanden
```

## Was gespeichert wird

| Art                                                                                                 | Beispiele                                                                                                                                                                                                                                         | Bei `dhsn:map_cleanup`                           |
| --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| Quest-Fortschritt                                                                                   | `dhsn:quest_library`, `dhsn:ects`, `dhsn:quest_schaltalgebra`                                                                                                                                                                                     | gelöscht                                         |
| Redstone-Block unter der Schaltalgebra-Lampe: Ort und ursprünglicher Block                          | `dhsn:schaltalgebra_lamp_power`                                                                                                                                                                                                                   | **bleibt** (gehört zur Map, per `keepOnCleanup`) |
| Testaufbau der Schaltalgebra                                                                        | `dhsn:schaltalgebra_test_layout`, `dhsn:schaltalgebra_test_substitute`                                                                                                                                                                            | gelöscht                                         |
| Orte der Schaltalgebra in der fertigen Map                                                          | `dhsn:schaltalgebra_map_layout` (per Befehlsblock gesetzt)                                                                                                                                                                                        | **bleibt**                                       |
| Fortschritt „Auf Wohnungssuche“                                                                     | `dhsn:quest_housing`                                                                                                                                                                                                                              | gelöscht                                         |
| Testaufbau „Auf Wohnungssuche“                                                                      | `dhsn:housing_test_layout`                                                                                                                                                                                                                        | gelöscht                                         |
| Voraussetzung „Operation Erstsemester“ für „Auf Wohnungssuche“ übersprungen (Test)                  | `dhsn:housing_requirement_override`                                                                                                                                                                                                               | gelöscht                                         |
| Orte von „Auf Wohnungssuche“ in der fertigen Map                                                    | `dhsn:housing_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:housing_setup`)                                                                                                                                                         | **bleibt**                                       |
| Frau Humboldt in Raum 113                                                                           | `dhsn:operation_freshman_mrs_humboldt_113_map_layout`                                                                                                                                                                                             | **bleibt**                                       |
| Frau Humboldt in Raum 114                                                                           | `dhsn:operation_freshman_mrs_humboldt_114_map_layout`                                                                                                                                                                                             | **bleibt**                                       |
| Eingänge von „Operation Erstsemester“, auch mit noch fehlenden Ecken                                | `dhsn:operation_freshman_zones_map_layout`                                                                                                                                                                                                        | **bleibt**                                       |
| Fortschritt „Operation Erstsemester“: Name, Studiengang, Dialoge, Lucas-Auswahl und Ausweisübergabe | `dhsn:operation_freshman_name`, `dhsn:operation_freshman_course`, `dhsn:operation_freshman_lucas_dialog`, `dhsn:operation_freshman_mrs_humboldt_dialog`, `dhsn:operation_freshman_selected_lucas`, `dhsn:operation_freshman_student_id_delivered` | gelöscht                                         |
| Delivery-Modus (erlaubt dauerhafte Änderungen, siehe [delivery-mode.md](delivery-mode.md))          | `dhsn:delivery_mode`                                                                                                                                                                                                                              | **bleibt** (per `keepOnCleanup`)                 |
| Fortschritt „Das große Finale“                                                                      | `dhsn:quest_finale`                                                                                                                                                                                                                               | gelöscht                                         |
| Testaufbau „Das große Finale“                                                                       | `dhsn:finale_test_layout`                                                                                                                                                                                                                         | gelöscht                                         |
| Orte von „Das große Finale“ in der fertigen Map                                                     | `dhsn:finale_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:finale_setup`)                                                                                                                                                           | **bleibt**                                       |
| Zustand der Map-Welt                                                                                | `dhsn:library_highscores`, `dhsn:shelf_contents:…`                                                                                                                                                                                                | gelöscht                                         |
| Testaufbauten                                                                                       | `dhsn:library_test_area`, `dhsn:library_test_sign`                                                                                                                                                                                                | gelöscht                                         |
| Einstellungen der fertigen Map                                                                      | `dhsn:library_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:library_setup`)                                                                                                                                                         | **bleibt**                                       |

Weitere Quests ergänzen hier ihre Schlüssel (ECTS, Schaltalgebra, …). Orte der fertigen Map setzt man am einfachsten mit einem Setup-Menü (Kompass „Quest-Setup“, siehe [setup-menu.md](setup-menu.md)).

„Operation Erstsemester“ liest seine drei Konfigurationswerte bei jedem Weltbeitritt und setzt gespeicherten Fortschritt automatisch fort. Der Menüknopf „Quest starten / zurücksetzen“ behält die Konfiguration und löscht den Quest-Fortschritt. „Konfiguration löschen“ entfernt dagegen die drei Konfigurationswerte und behält den Fortschritt. Bereits laufende Durchläufe verwenden weiterhin ihr beim Start eingelesenes Konfigurationsobjekt. Siehe [Einrichtungsanleitung](quests/operation-freshman-map-guide.md).

**Einzige Ausnahme, am Spieler gespeichert:** `dhsn:setup_menu_last`, welches Setup-Menü der Kompass dieses Spielers zuletzt geöffnet hat. So können mehrere Spieler gleichzeitig verschiedene Quests einrichten. Die Orte selbst liegen weiter in der Welt. `dhsn:progress` und `dhsn:map_cleanup` sehen diesen Wert nicht.

## Befehle

| Befehl                                  | Wirkung                                                                                                                                                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/scriptevent dhsn:progress`            | Listet alles, was in dieser Welt gespeichert ist. Regal-Zähler werden nur gezählt.                                                                                                                                      |
| `/scriptevent dhsn:map_cleanup confirm` | Löscht **allen Fortschritt und alle Testdaten** dieser Welt. Nur die Map-Einstellungen (`…_map_layout` und per `keepOnCleanup` angemeldete Werte) bleiben. Ohne `confirm` passiert nichts, es kommt nur eine Erklärung. |

### Vor dem Ausliefern der Map

Wer in der Map-Welt testet, hinterlässt dort Fortschritt, Bestzeiten, Regal-Zähler und Testaufbauten. **Testaufbauten haben Vorrang vor den Map-Einstellungen** und würden z. B. die echte Bibliothek außer Kraft setzen. Deshalb vor dem Ausliefern:

1. `/scriptevent dhsn:progress`: prüfen, was gespeichert ist.
2. `/scriptevent dhsn:map_cleanup confirm`
3. Welt verlassen und neu betreten, damit Questlog und Anzeigen frisch starten.
4. `/scriptevent dhsn:progress`: Es sollten nur noch die Map-Einstellungen übrig sein (`…_map_layout` und per `keepOnCleanup` angemeldete Werte).

Gebaute Blöcke (z. B. Testaufbauten in der Welt) entfernt der Befehl nicht.

## Koordinaten in Befehlen

Script-Event-Befehle, die Koordinaten im Befehl erwarten (z. B. aus einem Befehlsblock), nehmen Koordinaten wie normale Minecraft-Befehle: absolut oder mit `~` relativ zum Befehlsblock. Minecraft löst `~` in `/scriptevent`-Nachrichten nicht selbst auf; das übernimmt `parseCoordinates` aus `util/command-coordinates.js`.
