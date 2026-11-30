# Anleitung: „Auf Wohnungssuche“ in die echte Map einbauen

Für das Team, das die Quest in die fertige Map einbaut. Du brauchst **keine Programmierkenntnisse**: Alle Orte trägst du im Spiel mit dem **Setup-Menü** ein, es wird keine Datei bearbeitet. Du brauchst Zugriff auf die Map (Kreativ, Cheats an, die Packs aktiv).

Datei: [housing-setup.js](../../behavior_pack/scripts/quests/housing-setup.js) · Hintergrund: [housing-quest.md](housing-quest.md) (Englisch), [setup-menu.md](../setup-menu.md) (das gemeinsame Menü)

**Wichtig:** Das Menü speichert alles **in der Welt** (`dhsn:housing_map_layout`). Die Orte reisen also mit der Map-Datei mit und überstehen `/scriptevent dhsn:map_cleanup`. Wird die Map später durch eine neue Datei ersetzt, müssen die Orte neu gesetzt werden.

## 1. Vorbereitung: was in der Map stehen muss

| Was | Anforderung |
| --- | --- |
| Seminarraum 209 | Ein Raum mit **einem Stockwerk**. Wer ihn betritt, startet die Quest; wer ihn vor der Lösung verlässt, beendet sie. |
| Zettelhaufen | **Drei** Zettelhaufen (`dhsn:pile_of_papers_2`, `myname:pile_of_paper` oder `myname:papers`), z. B. auf Tischen. Jeder steht für ein Wohnungsangebot (A, B, C). Sie sollten **im Raum** liegen. |
| Dozentin | Ein NPC Prof. Dr. Martina Thönert (`dhsn:martina_thoenert`) im Raum. |

Die Map läuft im **Abenteuermodus**, alles muss in **einer Dimension** liegen.

## 2. Menü öffnen

```text
/scriptevent dhsn:housing_setup
```

Du bekommst den **Kompass „Quest-Setup“**, und das Menü öffnet sich, sobald der Chat zu ist. Rechtsklick mit dem Kompass öffnet wieder das zuletzt geöffnete Menü, **Schleichen + Rechtsklick** wählt die Quest. Jeder Klick speichert sofort; danach schließt sich das Menü, das Ergebnis steht gelb im Chat. Oben im Menü stehen die Punkte, die noch fehlen (✘), darunter die erledigten (✔). Für den nächsten Punkt den Kompass wieder benutzen.

## 3. Orte setzen

Stell dich hin, öffne das Menü, klick den Knopf. „Ansehen“ heißt: erst den Block oder NPC anschauen, dann das Menü öffnen.

| Knopf | So geht’s |
| --- | --- |
| Raum 209: Ecke 1 (am Boden) | In eine Ecke des Raums stellen, auf dem Boden, innerhalb der Wände. |
| Raum 209: Ecke 2 (gegenüber, am Boden) | In die **gegenüberliegende** Ecke stellen. Der Bereich reicht von 1 Block unter den Füßen (Boden) bis 3 Blöcke darüber. |
| Zettelhaufen A / B / C (ansehen) | Den Zettelhaufen ansehen. Andere Blöcke werden abgelehnt, derselbe Haufen zweimal auch. **A** zeigt das Angebot „Am Stadtpark“, **B** „Im Zentrum“ (die richtige Lösung), **C** „Am Stadtrand“. |
| Dozentin (NPC ansehen) | Die Dozentin ansehen. Sie bekommt den Tag `dhsn:housing_lecturer`, eine frühere Dozentin verliert ihn. Der Tag liegt am NPC, nicht im Layout. |
| Quest-Stand zurücksetzen | Löscht den Fortschritt der Quest (schon vergebene ECTS bleiben). |
| Alles löschen | Löscht Raum und Zettelhaufen. Der Tag an der Dozentin bleibt. |

Sind beide Ecken und alle drei Zettelhaufen gesetzt, ist das Layout **sofort aktiv** (oben im Menü grün). Ein gespeicherter Testaufbau wird dabei gelöscht.

## 4. Prüfen

1. `/scriptevent dhsn:quest_housing_state` zeigt „Layout (Setup-Menü)“ und ob die Voraussetzung „Operation Erstsemester“ erfüllt ist.
2. Ohne fertiges „Operation Erstsemester“ startet die Quest nicht. Zum Ausprobieren in der Map entweder erst „Operation Erstsemester“ spielen oder `/scriptevent dhsn:quest_housing_requirement` eingeben: Dann gilt die Voraussetzung nur für diese Quest als erfüllt (rückgängig mit `… off`, `dhsn:map_cleanup` löscht es ebenfalls).
3. Raum verlassen und wieder betreten: Die Dozentin spricht dich an. Alle Schritte stehen unter [Testing](housing-quest.md#testing).
4. Zum Schluss `/scriptevent dhsn:quest_reset_housing`, damit die Map ohne Fortschritt ausgeliefert wird (oder `/scriptevent dhsn:map_cleanup confirm` für alle Quests).
