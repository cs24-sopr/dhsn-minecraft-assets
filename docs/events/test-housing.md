# Wohnungssuche-Test – Aufbau für die Quest „Auf Wohnungssuche“

Datei: [test-housing.js](../../behavior_pack/scripts/events/test-housing.js) · [Übersicht](../Events.md) · [Quest-Doku](../quests/housing-quest.md) (Englisch)

Ersetzt Seminarraum 209 der echten Map: Der Befehl baut alles, was die Quest braucht. **Er gehört nicht zur ausgelieferten Map**; dort setzt man die Orte mit dem [Setup-Menü](../quests/housing-quest-map-guide.md). Die Quest selbst kennt den Test nicht, sie liest nur ein Layout, das der Test speichert.

## Testumgebung

- **Flache Welt**, **Abenteuermodus** (wie die Map), **Cheats an**.
- DHSN Behavior Pack und Resource Pack aktiv.
- Empfohlen: Content-Log einschalten (Einstellungen → Creator → Content-Log), dort erscheinen Skriptfehler.

## Starten

1. Auf eine freie, ebene Stelle stellen. Östlich davon sind ca. 14 Blöcke frei.
2. Ausführen:

   ```text
   /scriptevent dhsn:quest_test_housing
   ```

3. Es entsteht, vom Spieler aus nach Osten (+X); alles über dem Boden wird zuerst geleert:

| Was | Wo (relativ zum Spieler, Z+ = Süden) | Details |
| --- | --- | --- |
| Seminarraum 209 | Wände x 2 bis 12, z −5 bis 5 | Weißer Beton, Holzboden, Decke mit Lampen, Tafel an der Ostwand. Innen x 3 bis 11, z −4 bis 4. |
| Tür | x 2, z 0 (Westwand) | Zwei Blöcke hohe Öffnung, daneben das Schild „Seminarraum 209“. |
| Zettelhaufen A | x 4, z −3 | Auf einem Tisch (`myname:desk`, zwei Blöcke breit bis x 5; sonst Fichtenholz), Schild „Angebot A“ davor. |
| Zettelhaufen B | x 6, z 3 | ebenso, „Angebot B“ (die Lösung) |
| Zettelhaufen C | x 8, z −3 | ebenso, „Angebot C“ |
| Dozentin | x 10, z 0 | `dhsn:martina_thoenert` mit dem Tag `dhsn:housing_lecturer`, schaut zur Tür. |

Danach stehst du vor der Tür und schaust in den Raum. Im Chat steht eine Zeile mit der Lösung und dem Befehl zum Zurücksetzen. Ein erneuter Aufruf baut alles an der neuen Position neu auf (die Dozentin des letzten Durchlaufs wird am Tag erkannt und ersetzt) und setzt die Quest zurück.

Das Layout wird **in der Welt gespeichert** (`dhsn:housing_test_layout`) und gilt auch nach `/reload`. Es hat Vorrang vor dem Setup-Menü und `LAYOUT` im Code, bis es mit `/scriptevent dhsn:quest_test_housing_clear` gelöscht wird oder das Setup-Menü speichert. Im Test entfällt die Voraussetzung „Operation Erstsemester“.

## Danach

Der Ablauf der Quest und alle Testschritte stehen in der [Quest-Doku](../quests/housing-quest.md#testing) (Englisch).

## Test-Befehle

| Befehl | Wirkung |
| --- | --- |
| `/scriptevent dhsn:quest_test_housing` | Baut den Testaufbau an der aktuellen Position (neu) auf und setzt die Quest zurück. |
| `/scriptevent dhsn:quest_test_housing_clear` | Löscht das gespeicherte Layout. Die Blöcke bleiben stehen. |
| `/scriptevent dhsn:quest_reset_housing` | Setzt den Quest-Stand zurück. |
| `/scriptevent dhsn:quest_housing_state` | Schreibt den Stand in den Chat. |
