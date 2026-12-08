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

| Art | Beispiele | Bei `dhsn:map_cleanup` |
| --- | --- | --- |
| Quest-Fortschritt | `dhsn:quest_library`, `dhsn:ects`, `dhsn:quest_schaltalgebra` | gelöscht |
| Redstone-Block unter der Schaltalgebra-Lampe: Ort und ursprünglicher Block | `dhsn:schaltalgebra_lamp_power` | **bleibt** (gehört zur Map, per `keepOnCleanup`) |
| Orte von „Das Erwachen“ in der fertigen Map: Werte des Setup-Menüs (inkl. Kamerafahrt) und fertiges Layout | `dhsn:awakening_setup`, `dhsn:awakening_setup_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:awakening_setup`) | **bleibt** (per `keepOnCleanup`, alte Namen ohne `_map_layout`) |
| Fortschritt und Testaufbau „Das Erwachen“ | `dhsn:quest_awakening:<Spieler-ID>`, `dhsn:awakening_test_layout` | gelöscht |
| Testaufbau der Schaltalgebra (Ersatz-Schaltung; `dhsn:schaltalgebra_test_layout` nur aus älteren Versionen) | `dhsn:schaltalgebra_test_substitute`, `dhsn:schaltalgebra_test_layout` | gelöscht |
| Orte der Schaltalgebra in der fertigen Map | `dhsn:schaltalgebra_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:switching_algebra_setup`) | **bleibt** |
| Fortschritt „Auf Wohnungssuche“ | `dhsn:quest_housing` | gelöscht |
| Testaufbau „Auf Wohnungssuche“ | `dhsn:housing_test_layout` | gelöscht |
| Voraussetzung „Operation Erstsemester“ für „Auf Wohnungssuche“ übersprungen (Test) | `dhsn:housing_requirement_override` | gelöscht |
| Orte von „Auf Wohnungssuche“ in der fertigen Map | `dhsn:housing_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:housing_setup`) | **bleibt** |
| Fortschritt „Gefahr aus dem Netz“ (Aufgabe, Fehler, Hinweise, gelesene Mail/Zettel) | `dhsn:quest_net_threat` | gelöscht |
| Voraussetzung „Operation Erstsemester“ für „Gefahr aus dem Netz“ übersprungen (Test) | `dhsn:net_threat_requirement_override` | gelöscht |
| Orte von „Gefahr aus dem Netz“ in der fertigen Map | `dhsn:net_threat_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:net_threat_setup`) | **bleibt** |
| Frau Humboldt in Raum 113 | `dhsn:operation_freshman_mrs_humboldt_113_map_layout` | **bleibt** |
| Frau Humboldt in Raum 114 | `dhsn:operation_freshman_mrs_humboldt_114_map_layout` | **bleibt** |
| Eingänge von „Operation Erstsemester“, auch mit noch fehlenden Ecken | `dhsn:operation_freshman_zones_map_layout` | **bleibt** |
| Lucas-Platzierungen von „Operation Erstsemester“ | `dhsn:operation_freshman_lucas_map_layout` | **bleibt** |
| Generationszähler der Erstsemester-Lucas-NPCs | `dhsn:operation_freshman_lucas_generation` | **bleibt** (per `keepOnCleanup`, verhindert Wiederverwendung alter Generationen) |
| Ausstehender Erstsemester-Reset und noch nicht erzeugte Lucas-Platzierungen | `dhsn:operation_freshman_lucas_pending_spawns` | gelöscht |
| Fortschritt „Operation Erstsemester“: Name, Studiengang, Dialoge, Lucas-Auswahl und Ausweisübergabe | `dhsn:operation_freshman_name`, `dhsn:operation_freshman_course`, `dhsn:operation_freshman_lucas_dialog`, `dhsn:operation_freshman_mrs_humboldt_dialog`, `dhsn:operation_freshman_selected_lucas`, `dhsn:operation_freshman_student_id_delivered` | gelöscht |
| Phase 1 „Zahlenchaos im Hörsaal“: Dialogseite und Zusage | `dhsn:number_chaos_intro_dialog` | gelöscht |
| Phase 2 „Zahlenchaos im Hörsaal“: Aufgabenseite, Lucas-Hinweis und richtige Lösung | `dhsn:number_chaos_task_dialog` | gelöscht |
| Phase 3 „Zahlenchaos im Hörsaal“: Abschlussseite, Bestätigung und Gesamtabschluss | `dhsn:number_chaos_final_dialog` | gelöscht |
| Lucas-Spawnpunkt für „Zahlenchaos im Hörsaal“: Position, Rotation und Dimension | `dhsn:number_chaos_lucas_map_layout` | **bleibt** |
| Quest-Lucas von „Zahlenchaos im Hörsaal“: Entity-ID | `dhsn:number_chaos_lucas_entity` | gelöscht |
| Fortschritt „Hitze-Hilfe“ ([heat-help-quest.md](quests/heat-help-quest.md)) | `dhsn:quest_heat_help` | gelöscht (die Risse der Quest verschwinden bis zum nächsten Start) |
| Voraussetzung „Operation Erstsemester“ für „Hitze-Hilfe“ übersprungen (Test) | `dhsn:heat_help_requirement_override` | gelöscht |
| Orte von „Hitze-Hilfe“ in der fertigen Map | `dhsn:heat_help_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:heat_help_setup`) | **bleibt** |
| Delivery-Modus (erlaubt dauerhafte Änderungen, siehe [delivery-mode.md](delivery-mode.md)) | `dhsn:delivery_mode` | **bleibt** (per `keepOnCleanup`) |
| Fortschritt „Das große Finale“ | `dhsn:quest_finale` | gelöscht |
| Testaufbau „Das große Finale“ | `dhsn:finale_test_layout` | gelöscht |
| Orte von „Das große Finale“ in der fertigen Map | `dhsn:finale_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:finale_setup`) | **bleibt** |
| Zustand der Map-Welt | `dhsn:library_highscores`, `dhsn:shelf_contents:…` | gelöscht |
| Mit dem Werkzeugkoffer abgedichtete Risse ([toolbox.md](toolbox.md)) | `dhsn:silenced_cracks` | gelöscht (die Risse dampfen wieder) |
| Testaufbauten | `dhsn:library_test_area`, `dhsn:library_test_sign` | gelöscht |
| Einstellungen der fertigen Map | `dhsn:library_map_layout` (mit dem Setup-Menü gesetzt, `/scriptevent dhsn:library_setup`) | **bleibt** |

Weitere Quests ergänzen hier ihre Schlüssel (ECTS, Schaltalgebra, …). Orte der fertigen Map setzt man am einfachsten mit einem Setup-Menü (Kompass „Quest-Setup“, siehe [setup-menu.md](setup-menu.md)).

„Operation Erstsemester“ liest die Humboldt-Platzierungen und Eingänge bei jedem Weltbeitritt und setzt gespeicherten Fortschritt automatisch fort. `dhsn:operation_freshman_lucas_map_layout` speichert eine variable Liste von Lucas-Platzierungen als JSON: je Eintrag `id`, `position`, `rotation`, `dimensionId`. Die stabile `id` bezeichnet die Platzierung, keine Entity; fehlerhafte Einträge oder wiederholte IDs erscheinen im Menü als nicht gesetzt, ohne den Weltwert beim Lesen zu überschreiben. Nach Validierung und Stoppen des bisherigen Durchlaufs speichert Start/Reset zuerst `{ generation, pending, resetPending: true }` in `dhsn:operation_freshman_lucas_pending_spawns`. Erst danach erhöht es `dhsn:operation_freshman_lucas_generation` um eins, entfernt alte Quest-Lucas und löscht den Quest-Fortschritt. Die Warteliste und der Zähler bleiben dabei erhalten; `resetPending: false` erlaubt anschließend das Spawning. Ein teilweise fehlgeschlagener Reset kann beim nächsten Beitritt/Skriptneustart vor dem Start neuer Quest-Listener fortgesetzt werden.

Lucas trägt das Eigentums-Tag `dhsn:operation_freshman_lucas`, das Generations-Tag `dhsn:operation_freshman_lucas_generation_N` und ein Platzierungs-Tag `dhsn:operation_freshman_lucas_placement_<id>`. Nach erfolgreichem Spawn wird die Position aus `pending` entfernt. Eine vollständige Entity-ID-Liste wird nicht gespeichert; nur der ausgewählte Dialogpartner behält seinen bisherigen separaten Entity-ID-Wert. Auswahl und Bereinigung verwenden Eigentum und Generation. Änderungen der Lucas-Konfiguration gelten erst nach Start/Reset. Ungültige Spawnpläne werden gemeldet und können durch einen expliziten Reset ersetzt werden; ein beschädigter Zähler wird nicht stillschweigend neu begonnen. Der Zähler übersteht die allgemeine Map-Bereinigung per `keepOnCleanup`, während diese den Spawnplan und damit ausstehende Spawns löscht. Bereits vorhandene aktuelle Coaches bleiben anhand ihrer Tags zugeordnet; fremde Coaches werden auch ohne Warteliste nicht ausgewählt. Start/Reset erzeugt bei Bedarf die vollständige Gruppe neu. „Konfiguration löschen“ entfernt nur die vier Map-Konfigurationswerte und behält Fortschritt, NPCs, Zähler und Spawnplan. Die frühere Entity-ID-Liste `dhsn:operation_freshman_lucas_spawn_state` wird beim nächsten bewussten Quest-Reset gelöscht; nach dem Umstieg ist dieser Reset einmal erforderlich. Ungetaggte Coaches und andere Quests bleiben unverändert. Siehe [Einrichtungsanleitung](quests/operation-freshman-map-guide.md).

„Zahlenchaos im Hörsaal“ speichert `{ page, accepted }` als JSON in `dhsn:number_chaos_intro_dialog`, einmal pro Welt. Schließen bewahrt die Dialogseite, Ablehnen löscht den Einleitungsstand und Zusagen setzt `accepted: true` als Übergang zu Phase 2. Deren Weltwert `dhsn:number_chaos_task_dialog` enthält `{ page, hintUsed, solved, mistakes }`; `mistakes` zählt abgeschickte falsche Zahlen (fehlt in älteren Ständen und gilt dann als 0). Ein vorhandener Ausweis im Inventar ist die einzige Voraussetzung; Erstsemester-Checkpoints werden nicht geprüft. Nur die ausdrücklich angeforderte Lucas-Hilfe setzt `hintUsed: true`; dieser Wert bleibt bei erneuten Versuchen und Reloads erhalten. Nur eine korrekt eingereichte Antwort setzt `solved: true` und öffnet Phase 3.

Phase 3 speichert `{ page, confirmed, completed }` in `dhsn:number_chaos_final_dialog`. Erst die ausdrückliche Bestätigung der letzten Seite erlaubt die Belohnung: 10 ECTS, −2 bei `hintUsed`, −1 je falscher Antwort (`mistakes`, höchstens −3), also 5 bis 10 (`dhsn-minecraft-assets#193`). Wie andere Quests verwendet Zahlenchaos das bestehende `addEcts` und vergleicht den ECTS-Stand vorher und nachher. Nach erfolgreicher Gutschrift oder bei bereits vollem ECTS-Stand setzt die Quest `completed: true`. Eine bestätigte, noch nicht abgeschlossene Übergabe wird beim Weltbeitritt/Skriptneuladen ohne erneutes Gespräch fortgesetzt. Siehe [Ects.md](Ects.md).

„Quest starten / zurücksetzen“ im Setup-Menü (`/scriptevent dhsn:number_chaos_setup`) prüft zuerst die Lucas-Konfiguration und löscht anschließend alle drei Dialogstände und die Lucas-Entity-ID, nachdem laufende Dialoge beendet und geladene Quest-Lucas-NPCs entfernt wurden. Bereits vergebene ECTS bleiben erhalten; ein bewusst neuer Durchlauf kann die Belohnung erneut verdienen. Der getrennte Weltwert `dhsn:number_chaos_lucas_map_layout` speichert `{ position, rotation, dimensionId }` für Lucas und bleibt bei Quest-Reset und allgemeiner Map-Bereinigung erhalten. „Konfiguration löschen“ entfernt nur diesen Wert. Ungültige Platzierungswerte werden im Menü als nicht gesetzt behandelt, ohne sie beim Lesen zu überschreiben. Aktive Durchläufe verwenden ihre beim Weltbeitritt oder Reset gelesene Konfiguration. Nach Annahme der Quest wird Lucas am konfigurierten Punkt erzeugt oder beim Reload wiederverwendet; er trägt `dhsn:number_chaos_lucas` als Entity-Tag. Seine Identität wird einmal pro Welt in `dhsn:number_chaos_lucas_entity` gespeichert, ohne Spieler-Schlüssel. Nur dieser Lucas bietet den Zahlenchaos-Hinweis an. Nach erfolgreichem Abschluss wird er entfernt und seine Entity-ID gelöscht; ungeladene oder alte Quest-Lucas-NPCs werden beim Laden bereinigt. Andere Lucas-NPCs und der vorhandene Professor Turing bleiben erhalten. Die Entity-Property `dhsn:number_chaos_talking` steuert ausschließlich Turings Darstellung und enthält keinen Quest-Fortschritt. Siehe [Einrichtungsanleitung](quests/number-chaos-map-guide.md).

**Einzige Ausnahme, am Spieler gespeichert:** `dhsn:setup_menu_last`, welches Setup-Menü der Kompass dieses Spielers zuletzt geöffnet hat. So können mehrere Spieler gleichzeitig verschiedene Quests einrichten. Die Orte selbst liegen weiter in der Welt. `dhsn:progress` und `dhsn:map_cleanup` sehen diesen Wert nicht.

## Befehle

| Befehl                                  | Wirkung                                                                                                                                                                                                                 |
| --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/scriptevent dhsn:progress`            | Listet alles, was in dieser Welt gespeichert ist. Regal-Zähler werden nur gezählt.                                                                                                                                      |
| `/scriptevent dhsn:map_cleanup confirm` | Löscht **allen Fortschritt und alle Testdaten** dieser Welt. Nur die Map-Einstellungen (`…_map_layout` und per `keepOnCleanup` angemeldete Werte) bleiben. Ohne `confirm` passiert nichts, es kommt nur eine Erklärung. |

### Vor dem Ausliefern der Map

Wer in der Map-Welt testet, hinterlässt dort Fortschritt, Bestzeiten, Regal-Zähler und Testaufbauten. **Testaufbauten haben Vorrang vor den Map-Einstellungen** und würden z. B. die echte Bibliothek außer Kraft setzen. (Ausnahme: Der Testaufbau der Schaltalgebra speichert keine Orte, dort setzt man sie auch im Test mit dem Setup-Menü.) Deshalb vor dem Ausliefern:

1. `/scriptevent dhsn:progress`: prüfen, was gespeichert ist.
2. `/scriptevent dhsn:map_cleanup confirm`
3. Welt verlassen und neu betreten, damit Questlog und Anzeigen frisch starten.
4. `/scriptevent dhsn:progress`: Es sollten nur noch die Map-Einstellungen übrig sein (`…_map_layout` und per `keepOnCleanup` angemeldete Werte).

Gebaute Blöcke (z. B. Testaufbauten in der Welt) entfernt der Befehl nicht.

## Koordinaten in Befehlen

Script-Event-Befehle, die Koordinaten im Befehl erwarten (z. B. aus einem Befehlsblock), nehmen Koordinaten wie normale Minecraft-Befehle: absolut oder mit `~` relativ zum Befehlsblock. Minecraft löst `~` in `/scriptevent`-Nachrichten nicht selbst auf; das übernimmt `parseCoordinates` aus `util/command-coordinates.js`.
