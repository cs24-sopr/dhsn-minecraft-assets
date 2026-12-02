# Finale-Test – Aufbau für die Quest „Das große Finale“

Datei: [test-finale.js](../../behavior_pack/scripts/events/test-finale.js) · [Übersicht](../Events.md) · [Quest-Doku](../quests/finale-quest.md) (Englisch)

Ersetzt Hochschulgebäude, Raum 403 und Vorplatz der echten Map: Der Befehl baut alles, was die Quest braucht. **Er gehört nicht zur ausgelieferten Map**; dort setzt man die Orte mit dem [Setup-Menü](../quests/finale-quest-map-guide.md). Die Quest selbst kennt den Test nicht, sie liest nur ein Layout, das der Test speichert.

## Testumgebung

- **Flache Welt**, **Abenteuermodus** (wie die Map), **Cheats an**.
- DHSN Behavior Pack und Resource Pack aktiv (das Resource Pack bringt die Feuerwerk-Partikel mit).
- Empfohlen: Content-Log einschalten (Einstellungen → Creator → Content-Log), dort erscheinen Skriptfehler.

## Starten

1. Auf eine freie, ebene Stelle stellen. Östlich davon sind ca. 40 Blöcke frei, nach Norden und Süden je 13.
2. Ausführen:

   ```text
   /scriptevent dhsn:quest_test_finale
   ```

3. Es entsteht, vom Spieler aus nach Osten (+X); alles über dem Boden wird zuerst geleert:

| Was | Wo (relativ zum Spieler, Z+ = Süden) | Details |
| --- | --- | --- |
| Vorplatz | x −2 bis 13, z −11 bis 11 | Andesit. Der Spieler steht bei der Feier auf x 6, z 0 und schaut zum Gebäude. |
| Lucas' Platz | x 10, z 0 | Auf einem kleinen Podest aus Goldblöcken. |
| Publikum | x 1 bis 9, z 3 bis 8 | 15 Plätze im 2-Block-Raster. |
| Nimbus | x 5, z −8 | Der freundliche Ghast erscheint erst beim Szenenwechsel. |
| Hochschulgebäude | Wände x 14 bis 30, z −8 bis 8 | Ziegel, 5 Blöcke hoch, leuchtende Fenster in der Front, Eingang bei x 14, z 0 mit Schild „Duale Hochschule Sachsen“. |
| NPCs im Gebäude | Flur | Sieben NPCs (Prof. Dr. Martina Thönert, Prof. Tieserg, Sabine Graser, die Köchin, Prof. Dr. Brenner, Tanaka Yasuko, Adrian Breun), alle mit dem Tag `dhsn:finale_test_npc`. |
| Raum 403 (Dozentenraum) | innen x 23 bis 29, z 2 bis 7 | Weiße Wände, Tür bei x 22, z 4 mit Schild „Raum 403 Dozentenraum“. |
| Lucas | x 27, z 4 | `dhsn:ersti_coach` „Lucas“ mit dem Tag `dhsn:finale_lucas`, schaut zur Tür. |
| Feuerwerk | x 34, z −6 / 0 / 6 | Drei Abschusspunkte hinter dem Gebäude, mit schwarzem Stein markiert. |

Danach stehst du im Flur vor Raum 403 und schaust zu Lucas. Es ist Tag, du bist im Abenteuermodus (so sieht man die Nacht und den Kreativmodus der Quest). Die Quest wird nach ca. 2 Sekunden freigeschaltet, **ohne 90 ECTS**. Die Kamerafahrt ist die automatische (keine Kamerapunkte).

Für die Feier selbst (Szenenwechsel) muss in der Testwelt der [Delivery-Modus](../delivery-mode.md) an sein: `/scriptevent dhsn:delivery_mode` und genau `I understand the consequences of this action` eintippen. Ohne ihn zeigt Lucas nach „Ich bin bereit …“ nur ein Hinweisfenster. Der Testaufbau selbst braucht ihn nicht.

Ein erneuter Aufruf entfernt die NPCs, Lucas und Nimbus des letzten Durchlaufs (auch wenn sie schon draußen stehen), baut alles an der neuen Position neu auf und setzt die Quest zurück. So lässt sich die Feier beliebig oft wiederholen.

Das Layout wird **in der Welt gespeichert** (`dhsn:finale_test_layout`) und gilt auch nach `/reload`. Es hat Vorrang vor dem Setup-Menü und `LAYOUT` im Code, bis es mit `/scriptevent dhsn:quest_test_finale_clear` gelöscht wird oder das Setup-Menü speichert.

## Danach

Der Ablauf der Quest und alle Testschritte stehen in der [Quest-Doku](../quests/finale-quest.md#testing) (Englisch).

## Test-Befehle

| Befehl | Wirkung |
| --- | --- |
| `/scriptevent dhsn:quest_test_finale` | Baut den Testaufbau an der aktuellen Position (neu) auf und setzt die Quest zurück. |
| `/scriptevent dhsn:quest_test_finale_clear` | Löscht das gespeicherte Layout. Die Blöcke bleiben stehen. |
| `/scriptevent dhsn:quest_reset_finale` | Setzt nur den Quest-Stand zurück (NPCs, Nimbus und Items bleiben). |
| `/scriptevent dhsn:quest_finale_state` | Schreibt den Stand in den Chat. |
| `/scriptevent dhsn:finale_fireworks` | Spielt das Feuerwerk ab. |
