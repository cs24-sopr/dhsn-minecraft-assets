# Anleitung: „Operation Erstsemester“ einrichten

Die Orte dieser Einzelspieler-Quest werden im Spiel mit dem Kompass **„Quest-Setup“** festgelegt. Positionen und Fortschritt liegen in der Welt und bleiben beim Verlassen und erneuten Öffnen erhalten.

Das Menü gehört zu [operation-freshman/setup.js](../../behavior_pack/scripts/quests/operation-freshman/setup.js). Die allgemeinen Kompass-Funktionen erklärt [setup-menu.md](../setup-menu.md).

## Vorbereitung

- Behavior- und Resource-Pack müssen in der Welt aktiv sein. Zum Einrichten brauchst du Zugriff auf Befehle; Kreativmodus erleichtert das Platzieren.
- Räume **113 und 114** benötigen je eine geeignete Position für Frau Humboldt. Beide Räume müssen in derselben Dimension liegen.
- Konfiguriere Lucas-Platzierungen so, dass die Coaches die Spieler an den vorgesehenen Eingängen erreichen können. Die Quest erzeugt die Coaches als `dhsn:ersti_coach` mit dem Tag `dhsn:operation_freshman_lucas`. Beim ersten erfolgreichen Eintritt wird der nächste geladene Lucas aus dieser Gruppe ausgewählt.
- Frau Humboldt (`dhsn:frau_humboldt`) wird im zum Studiengang passenden Raum wiederverwendet oder erzeugt: **113** für Informatik und Nachhaltige Ingenieurwissenschaft für Immobilien und Anlagen, **114** für die übrigen Studiengänge. Es müssen nicht zwei Humboldt-NPCs platziert werden.

Raumnummer-Schilder und Goldblöcke sind für die Einrichtung nicht erforderlich. Der frühere Befehl `/dhsn:quest_operation_freshman_start` und seine Markersuche wurden entfernt.

## Menü öffnen

Führe den Befehl als Spieler im Chat aus:

```text
/scriptevent dhsn:operation_freshman_setup
```

Schließe danach den Chat, damit das Formular erscheinen kann. Du erhältst den gemeinsamen Setup-Kompass, sofern du ihn noch nicht besitzt.

- **Rechtsklick:** zuletzt geöffnetes Setup-Menü öffnen.
- **Schleichen + Rechtsklick:** zwischen den Quest-Menüs wechseln.

Der Kompass öffnet ausschließlich Menüs. Positionen werden durch die entsprechenden Formular-Knöpfe erfasst.

## Frau Humboldt platzieren

1. Stelle dich in Raum 113 genau an die gewünschte NPC-Position und schaue in die gewünschte Richtung.
2. Öffne das Menü und wähle **„Frau Humboldt: Raum 113 (Position und Blickrichtung)“**.
3. Schließe das Menü, gehe nach Raum 114 und wiederhole den Vorgang mit dessen Knopf.

Gespeichert werden die genaue Spielerposition, Blickrichtung und Dimension, jeweils unabhängig für den Raum. Ein erneuter Klick überschreibt diese Platzierung. Ein Häkchen und die Positionsangabe zeigen den gespeicherten Stand.

## Lucas-Platzierungen konfigurieren

Die Anzahl der Lucas-Platzierungen ist frei wählbar. Jede Platzierung speichert die genaue Spielerposition, Blickrichtung und Dimension.

1. Stelle dich an die gewünschte Lucas-Position und schaue in die gewünschte Richtung.
2. Öffne das Menü und wähle **„Lucas hinzufügen“**. Die Platzierung wird sofort gespeichert.
3. Wiederhole die Schritte an weiteren Positionen.
4. Zum Ändern: Stelle dich an die neue Position, öffne das Menü und wähle **„Lucas N: Position und Blickrichtung“**.
5. **„Lucas-Platzierungen entfernen“** öffnet eine Liste. Ein Klick löscht nur die gewählte Platzierung; die Liste wird aktualisiert. „Zurück“ führt ins Hauptmenü.

**Die Platzierungsknöpfe speichern nur die Konfiguration.** Beim ersten Start verwendet die Quest diese Platzierungen für die Coaches. „Quest starten / zurücksetzen“ übernimmt Änderungen für eine bereits vorhandene Gruppe. Pro Eingangs-Dimension muss mindestens eine gültige Lucas-Platzierung vorhanden sein, und alle angelegten Platzierungen müssen gültig sein.

Geladene Positionen werden sofort bestückt. Für ungeladene Chunks bleibt der Spawn ausstehend und wird regelmäßig sowie vor der ersten Lucas-Auswahl erneut versucht. Ein Welt- oder Skriptneustart setzt diese ausstehenden Spawns mit den beim Start oder Reset erfassten Positionen fort. Nach erfolgreichem Spawn wird die Position aus der Liste ausstehender Spawns entfernt. Bei einem normalen Reload werden bereits erzeugte Coaches daher nicht erneut erzeugt. Eine vorhandene Generation bleibt beim erneuten Beitritt bestehen.

Jeder Reset erhöht einen in der Welt gespeicherten Generationszähler um genau eins. Lucas trägt das Eigentums-Tag `dhsn:operation_freshman_lucas`, dazu `dhsn:operation_freshman_lucas_generation_N` für Generation N und `dhsn:operation_freshman_lucas_placement_<id>` für seinen konfigurierten Platz. Ausgewählt wird der nächste geladene Coach der aktuellen Generation in der Dimension des Spielers. Andere Generationen werden entfernt, wenn sie geladen sind oder später geladen werden. Es gibt keine Auswahl beliebiger ungetaggter Coaches mehr.

**Nach dem Wechsel vom früheren Entity-ID-Verzeichnis auf Generationen einmal „Quest starten / zurücksetzen“ ausführen.** Dabei werden die bisherigen quest-getaggten Coaches ersetzt und der alte Weltwert `dhsn:operation_freshman_lucas_spawn_state` gelöscht. Ein Beitritt allein migriert oder verwirft den gespeicherten Quest-Fortschritt nicht.

Die sichtbare Nummerierung passt sich nach dem Löschen an. Jede gültige Platzierung hat zusätzlich eine interne, stabile ID, die beim Bearbeiten und beim Entfernen anderer Einträge erhalten bleibt.

## Eingänge hinzufügen und bearbeiten

Die Anzahl der Eingänge ist frei wählbar. Jeder Eingang ist ein quaderförmiger Auslösebereich mit zwei Eckpunkten.

1. Wähle **„Eingang hinzufügen“**. Das Menü ergänzt **„Eingang N: Ecke 1“** und **„Eingang N: Ecke 2“**. Der neue, noch leere Eingang wird sofort gespeichert.
2. Schließe das Menü und stelle dich am Boden in die erste Ecke des gewünschten Bereichs.
3. Öffne das Menü mit dem Kompass und wähle **„Eingang N: Ecke 1 (am Boden)“**.
4. Schließe das Menü, gehe zur gegenüberliegenden Ecke und wähle nach dem erneuten Öffnen **„Eingang N: Ecke 2 (gegenüber, am Boden)“**.
5. Wiederhole die Schritte für weitere Eingänge.

Die Ecken verwenden den Block, in dem deine Füße stehen. Beide müssen in derselben Dimension liegen. Bei gleicher Bodenhöhe ist der Bereich **drei Blöcke hoch**: vom Fußblock bis einschließlich zwei Blöcke darüber. Bei unterschiedlichen Höhen reicht er von der niedrigeren Ecke bis zwei Blöcke über die höhere Ecke.

Jede Ecke kann später mit ihrem Knopf neu gesetzt werden. Häkchen zeigen, welche Ecken vorhanden sind. Auch unvollständige Eingänge bleiben nach einem Weltneustart erhalten; die Quest kann erst starten, wenn **alle** angelegten Eingänge vollständig sind.

## Eingänge und Einstellungen löschen

| Knopf                 | Wirkung                                                                                                                                                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Eingänge entfernen    | Öffnet eine Liste mit den Ecken und der Dimension jedes Eingangs. Ein Klick löscht den gewählten Eingang sofort; die Liste wird aktualisiert. „Zurück“ führt ins Hauptmenü. Die übrigen Eingänge werden neu durchnummeriert. |
| Lucas-Platzierungen entfernen | Öffnet die Liste der Lucas-Platzierungen und löscht einzelne Einträge. Vorhandene NPCs und Quest-Fortschritt bleiben erhalten. |
| Konfiguration löschen | Löscht sofort beide gespeicherten Humboldt-Platzierungen, alle Lucas-Platzierungen und sämtliche Eingänge. Quest-Fortschritt und vorhandene NPCs bleiben erhalten. |

Eine bereits laufende Quest verwendet weiterhin ihre beim Start eingelesene Konfiguration. Humboldt- und Eingangseinstellungen werden beim nächsten Start/Reset oder erneuten Weltbeitritt eingelesen. Eine vorhandene Lucas-Gruppe verwendet ihren bisherigen Spawnplan. Bei einem Reset oder beim Neuaufbau eines fehlenden Spawnplans gelten die aktuell gespeicherten Platzierungen.

## Starten, zurücksetzen und automatisch fortsetzen

Mit der Ankunft durch das Portal endet [„Das Erwachen“](awakening-quest-map-guide.md) und „Operation Erstsemester“ erscheint im Questlog. Lucas nähert sich beim Betreten eines im Setup gespeicherten Eingangs. Der Zielpunkt des Portals wird separat eingerichtet.

**„Quest starten / zurücksetzen“** prüft die gespeicherten Einstellungen und beendet den bisherigen Durchlauf samt Listenern und Dialogen. Bevor alte NPCs entfernt werden, speichert es einen Reset-Auftrag mit der nächsten Generation, allen Spawnpositionen und `resetPending: true`. Anschließend erhöht es den Generationszähler, entfernt geladene Lucas-NPCs älterer Generationen und löscht den Quest-Fortschritt. Erst danach wird der Reset-Auftrag als erledigt markiert und je konfigurierter Platzierung ein Coach erzeugt, sobald der Chunk geladen ist. Alte getaggte Coaches in ungeladenen Chunks werden beim späteren Laden entfernt. Scheitert ein Schritt nach dem Speichern des Auftrags, kann der nächste Beitritt/Skriptneustart ihn vor dem Start neuer Quest-Listener fortsetzen, ohne die Generation erneut zu erhöhen. Nach erfolgreichem Start schließt sich das Menü. Lucas' Annäherung beginnt beim Betreten eines Eingangs.

Voraussetzungen für den manuellen Start:

- Beide Humboldt-Platzierungen sind vorhanden und liegen in derselben gültigen Dimension.
- Mindestens ein Eingang ist vorhanden, und jeder Eingang besitzt beide Ecken.
- Alle Lucas-Platzierungen sind gültig; jede Eingangs-Dimension hat mindestens eine Platzierung. Ein manuell platzierter oder bereits geladener Coach ist nicht erforderlich. Geladene Spawnpositionen werden vor dem Reset auf ungültige Koordinaten geprüft; ungeladene Chunks verhindern den Reset nicht.

Bei einem Fehler bleibt das Menü offen und zeigt einen Hinweis; Details stehen im Chat und Content-Log. Fehlende Einstellungen werden vor dem Zurücksetzen des Fortschritts erkannt.

Nach abgeschlossenem „Das Erwachen“ wird die Quest beim **erneuten Betreten der Welt** oder beim Skriptneuladen am gespeicherten Stand fortgesetzt. Fehlt vor dem Lucas-Dialog der Spawnplan, etwa nach der allgemeinen Map-Bereinigung, baut die Quest ihn aus den gespeicherten Platzierungen auf. Sie behält dabei eine vorhandene Generation und verwendet geladene Coaches mit passenden Tags wieder. Ein normaler Respawn nach dem Tod startet keinen weiteren Durchlauf.

| Gespeicherter Stand                                                                | Fortsetzung                                                                                                                    |
| ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| Lucas hat noch keinen Dialogstand gespeichert                                      | Auf das Betreten eines Eingangs warten; dann die Annäherung starten.                                                           |
| Lucas-Dialog begonnen, aber nicht bestätigt; Lucas ist ausgewählt                  | Mit dem ausgewählten Lucas interagieren, um den gespeicherten Dialog fortzusetzen.                                             |
| Lucas-Dialog bestätigt, Humboldt-Dialog offen                                      | Frau Humboldt im passenden Raum ansprechen. Die Quest wartet bei Bedarf, bis der Raum-Chunk geladen ist.                       |
| Humboldt-Dialog bestätigt, Ausweisübergabe ausdrücklich als ausstehend gespeichert | Den Ausweis übergeben, ohne den Dialog erneut abzuspielen. Bei vollem Inventar wird er an der Spielerposition fallen gelassen. |
| Humboldt-Dialog und Ausweisübergabe abgeschlossen                                  | Die Quest bleibt abgeschlossen.                                                                                                |

Ältere Spielstände mit bestätigtem Humboldt-Dialog, aber ohne Ausweisübergabe-Schlüssel gelten ebenfalls als abgeschlossen, damit sie keinen weiteren Ausweis erhalten.

Eine unvollständige oder ungültige Konfiguration verhindert den automatischen Start. Der Grund steht im Content-Log unter `[Operation Erstsemester startup skipped]`. Nach der Korrektur die Welt erneut betreten oder bewusst **„Quest starten / zurücksetzen“** wählen.

Der Reset behält die Map-Einstellungen und nimmt bereits vergebene Ausweise nicht aus dem Inventar. Er ersetzt ausschließlich die getaggten Lucas-NPCs dieser Quest. Andere Lucas-NPCs und andere Quests bleiben erhalten. Scheitert ein Spawn oder das Entfernen seiner Position aus der Warteliste, wird eine neu erzeugte, unvollständig eingerichtete Entität nach Möglichkeit entfernt; der Spawn bleibt ausstehend und ein Hinweis erscheint im Content-Log. Ein bereits vorhandener Coach mit passenden Generations- und Platzierungs-Tags kann für einen ausstehenden Spawn wiederverwendet werden. Ein nach erfolgreichem Spawn gezielt gelöschter NPC wird nicht automatisch ersetzt; dafür ist ein bewusster Reset erforderlich.

## Speicherung und Skriptstruktur

Die vier Konfigurationen liegen getrennt als JSON in World-Dynamic-Properties:

| Schlüssel                                             | Inhalt                                                                                |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `dhsn:operation_freshman_mrs_humboldt_113_map_layout` | Humboldt-Platzierung für Raum 113: `position`, `rotation`, `dimensionId`.             |
| `dhsn:operation_freshman_mrs_humboldt_114_map_layout` | Humboldt-Platzierung für Raum 114, unabhängig von Raum 113.                           |
| `dhsn:operation_freshman_zones_map_layout`            | Eingangsliste mit optionalen Ecken `a`, `b` und gemeinsamer `dimensionId` je Eingang. |
| `dhsn:operation_freshman_lucas_map_layout` | Lucas-Platzierungsliste mit `id`, `position`, `rotation`, `dimensionId`; ungültige Einträge erscheinen als nicht gesetzte Plätze. |

Die Konfigurationen überstehen sowohl den Quest-Reset als auch die allgemeine Map-Bereinigung, weil ihre Schlüssel auf `_map_layout` enden. **„Konfiguration löschen“** entfernt sie ausdrücklich. Fortschritt, Name, Studiengang, ausgewählter Lucas und die Ausweisübergabe (`dhsn:operation_freshman_student_id_delivered`) liegen getrennt in Weltwerten. `/scriptevent dhsn:progress` zeigt die gespeicherten Werte; siehe [Speicherung.md](../Speicherung.md).

Bereits gespeicherte Eingänge im früheren Format mit `from`/`to` werden beim Lesen in Eckdaten umgewandelt; ihre Auslösebereiche bleiben dabei gleich.

Lucas-Platzierungs-IDs sind Konfigurationskennungen, keine Entity-IDs. `dhsn:operation_freshman_lucas_generation` speichert den aktuellen positiven Generationszähler als Zahl. Er wird beim Quest-Reset erhöht und übersteht die allgemeine Map-Bereinigung durch `keepOnCleanup`; dadurch werden Generationen nicht wiederverwendet. Der getrennte Fortschrittswert `dhsn:operation_freshman_lucas_pending_spawns` speichert `{ generation, pending, resetPending }`, mit vollständigen Platzierungsständen nur für noch ausstehende Spawns. Erfolgreich erzeugte Coaches brauchen keinen Eintrag in einer Entity-ID-Liste. Nur die Identität des einmal ausgewählten Dialogpartners bleibt wie bisher separat gespeichert.

Fehlerhafte Spawnpläne werden gemeldet und nicht als leere Warteliste behandelt; das Setup erlaubt weiterhin einen expliziten Reset. Ein beschädigter Generationszähler wird nicht stillschweigend neu begonnen. Die allgemeine Map-Bereinigung löscht den Spawnplan und damit ausstehende Spawns, behält aber Zähler und Map-Konfiguration. Aktuelle Coaches bleiben anhand ihrer Tags zugeordnet; fremde Coaches werden auch ohne Spawnplan nicht ausgewählt. Um die ganze Gruppe nach der Bereinigung neu zu erzeugen, bewusst Start/Reset wählen. „Konfiguration löschen“ allein löscht weder Zähler noch Spawnplan. Fehlerhafte Einträge oder wiederholte IDs in der Map-Konfiguration erscheinen als nicht gesetzt und können ersetzt oder entfernt werden. Lesen verändert den gespeicherten Wert nicht.

Ungültiges JSON oder ein falscher Datentyp in den Konfigurationswerten gilt beim Lesen als nicht gesetzt. Eine ungültige Humboldt-Platzierung wird als fehlend angezeigt; eine ungültige Eingangsliste gilt als leer. Einzelne fehlerhafte Eingänge bleiben als bearbeitbare, unvollständige Einträge erhalten. Gültige Ecken werden beibehalten, sofern ihre Dimension vorhanden ist; ungültige Ecken gelten als nicht gesetzt. Dadurch bleibt das Menü einschließlich „Konfiguration löschen“ erreichbar. Lesen überschreibt die gespeicherten Werte nicht; gültige neue Einstellungen werden erst durch eine Menüaktion gespeichert. Fehler beim Zugriff auf den Weltspeicher werden weiterhin gemeldet.

| Datei                                                                          | Aufgabe                                                                                   |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| [index.js](../../behavior_pack/scripts/quests/operation-freshman/index.js)     | Menü laden, Start beim Beitritt/Skriptneuladen einplanen und beim Verlassen aufräumen.    |
| [setup.js](../../behavior_pack/scripts/quests/operation-freshman/setup.js)     | Formulare, Humboldt- und Lucas-Platzierungen sowie dynamische Eckknöpfe. |
| [persist.js](../../behavior_pack/scripts/quests/operation-freshman/persist.js) | Typisierte Lese-/Schreibzugriffe und Prüfung gespeicherter Werte.                         |
| [control.js](../../behavior_pack/scripts/quests/operation-freshman/control.js) | Vollständige Konfiguration einlesen und validieren; Start, Reset und Resume koordinieren. |
| [quest.js](../../behavior_pack/scripts/quests/operation-freshman/quest.js)     | Ablauf mit `initializeQuest(config)` und dem Konfigurationsobjekt dieses Durchlaufs.      |
| [dialog.js](../../behavior_pack/scripts/quests/operation-freshman/dialog.js)   | Dialoge, Eingaben und Wiederaufnahme gespeicherter Seiten.                                |
| [run.js](../../behavior_pack/scripts/quests/operation-freshman/run.js)         | Abbruch laufender Warteaktionen und Dialoge bei Reset oder Verlassen.                     |
| [utils.js](../../behavior_pack/scripts/quests/operation-freshman/utils.js)     | NPC-Auswahl, Platzierung, Bewegung, Effekte und Cleanup.                                  |

Es gibt keine globalen Map-Konfigurationen mehr in einer `config.js`. Jeder Durchlauf erhält einen neuen, validierten Stand aus der Persistenz. Unvollständige Einstellungen werden dabei nicht durch feste Standardkoordinaten ersetzt.

## Im Spiel prüfen

- In einer Kopie der eingerichteten Map ohne Quest-Fortschritt beitreten. Bis zum Portal ist „Das Erwachen“ aktiv. Nach der Ankunft steht „Operation Erstsemester“ im Questlog. Erst das Betreten eines eingerichteten Eingangs löst Lucas' Annäherung aus.
- Direkt nach der Ankunft die Welt verlassen und wieder betreten. Im Questlog steht weiterhin „Operation Erstsemester“ und die gespeicherten Eingänge funktionieren.
- Mehrere Lucas-Platzierungen hinzufügen, Position/Blickrichtung/Dimension nach erneutem Weltbeitritt prüfen, eine Platzierung bearbeiten und gezielt entfernen. Dabei dürfen keine NPCs erzeugt oder entfernt werden.
- Lucas-Platzierungen bei einem Quest-Reset beibehalten und prüfen, dass die alten getaggten NPCs durch genau einen neuen Coach pro Platzierung mit passender Position, Blickrichtung und Dimension ersetzt werden. Mehrfach zurücksetzen und auf Duplikate achten.
- Einen ungetaggten Lucas und den Zahlenchaos-Lucas in der Nähe belassen: Reset und anschließende Auswahl müssen beide erhalten und nur die neue Erstsemester-Gruppe verwenden.
- Alte Coaches und neue Spawnpositionen beim Reset ungeladen lassen; Chunks später laden und dazwischen die Welt/Skripte neu laden. Alte getaggte Coaches müssen verschwinden, ausstehende Spawns einmal erscheinen und bereits gespeicherte Coaches erhalten bleiben.
- Mehrfach zurücksetzen und die steigende Generation in `/scriptevent dhsn:progress` prüfen. In einer Map-Kopie die allgemeine Map-Bereinigung ausführen, neu beitreten und beide Quests bis zum ersten Lucas-Dialog spielen. Die gespeicherten Platzierungen und Eingänge gelten weiter, und der vorhandene Generationszähler bleibt erhalten.
- Ohne Lucas-Platzierung, mit fehlerhaftem Eintrag oder fehlender Platzierung für eine Eingangs-Dimension zurücksetzen: Der bisherige Durchlauf und seine NPCs müssen erhalten bleiben.
- Lucas-Konfiguration während eines laufenden Durchlaufs ändern oder löschen und erneut beitreten: Erst ein bewusster Reset darf die Gruppe ersetzen; „Konfiguration löschen“ allein verändert weder Fortschritt noch NPCs.
- Eingang hinzufügen, beide Ecken setzen, eine Ecke bearbeiten und einen bestimmten Eingang entfernen; unvollständige Eingänge nach erneutem Weltbeitritt kontrollieren.
- Fehlende Humboldt-Platzierung oder Ecke beim Start erkennen; anschließend vollständige Einrichtung starten.
- Vor dem ersten Eintritt und während beider Dialoge die Welt verlassen und wieder betreten; gespeicherte Eingaben und Seiten prüfen.
- Einen abgeschlossenen Durchlauf erneut laden und auf unveränderten Abschluss sowie ausbleibende erneute Belohnung achten.
- Während eines offenen Quest-Schritts das Setup-Menü öffnen und Start/Reset wählen; auf einen einzelnen Questlog-Eintrag und einen einzelnen Dialog achten.
- Humboldt-Raum erst nach dem Resume laden; die spätere NPC-Bereitstellung prüfen.
- „Konfiguration löschen“ prüfen und anschließend kontrollieren, dass die Konfiguration fehlt, der gespeicherte Fortschritt aber erhalten ist.
