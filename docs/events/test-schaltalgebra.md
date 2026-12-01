# Schaltalgebra-Test – Aufbau für die Quest „Schaltalgebra“

Datei: [test-schaltalgebra.js](../../behavior_pack/scripts/events/test-schaltalgebra.js) · [Übersicht](../Events.md) · [Quest-Doku](../quests/schaltalgebra-quest.md) (Englisch)

Ersetzt die Räume, solange das Building-Team sie noch nicht gebaut hat (`project#174`). **Er gehört nicht zur ausgelieferten Map.** Der Befehl startet nichts und ändert den Quest-Stand nicht.

Der Testaufbau **baut nur die Räume**. Wo Knöpfe, Lampen, Hebel und Ankunftspunkte sind, setzt du selbst mit dem [Setup-Menü](../setup-menu.md), genau wie in der echten Map. So übt der Test auch das Einrichten.

## Testumgebung

- **Flache Welt**, **Abenteuermodus** (wie die Map), **Cheats an**.
- DHSN Behavior Pack und Resource Pack aktiv.
- Empfohlen: Content-Log einschalten (Einstellungen → Creator → Content-Log).

## Starten

1. Auf eine freie, ebene Stelle stellen. Nach Osten müssen ca. 26 Blöcke frei sein, nach Norden und Süden je 4.
2. Ausführen:

   ```text
   /scriptevent dhsn:quest_test_switching_algebra
   ```

3. Es entsteht, vom Spieler aus nach Osten (+X); alles über dem Boden wird zuerst geleert:

| Was | Wo (relativ zum Spieler) | Details |
| --- | --- | --- |
| Hochschulraum | x −1 bis 7 | Holzboden, Wände aus Steinziegeln, Eingang nach Westen. Du stehst darin. |
| Lampe mit Knopf | x 4, auf Fußhöhe | Redstone-Lampe, Steinknopf obendrauf. Darunter der Bodenblock, den die Quest später durch einen Redstone-Block ersetzt. |
| Kiste mit Studierendenausweis | x 1, drei Blöcke südlich | Im Hochschulraum, mit Schild daneben. Enthält einen `dhsn:studierendenausweis`; wird bei jedem Aufbau neu befüllt. |
| Rätselraum | x 12 bis 25 | Geschlossen, glatter Steinboden. |
| Schalter A–D | x 15, 17, 19, 21, eine Reihe nördlich | Hebel auf dem Boden, Schilder „Schalter A“ … dahinter. |
| Ziel-Lampe | x 23, auf einem Sockel | Am Ende des Rätselraums. |
| Rückkehr-Knopf | x 14, zwei Blöcke südlich | Schild „Zurück“ dahinter. |
| Schild mit Test-Lösung | x 22, drei Blöcke südlich | `A UND (NICHT B) UND C UND D` |

4. Du bekommst den **Kompass „Quest-Setup“**. Im Chat steht, was zu setzen ist. Sind schon Orte gespeichert (z. B. von einem früheren Aufbau), steht dort ein Hinweis: dann im Menü **Alles löschen** und neu setzen.

Die Positionen der Ersatz-Schaltung (Hebel und Sockel) stehen in der Welt (`dhsn:schaltalgebra_test_substitute`), damit sie nach `/reload` und Neustart weiterläuft. Der Testaufbau speichert **keine** Orte für die Quest.

## Orte mit dem Setup-Menü setzen

Rechtsklick mit dem Kompass öffnet das Menü (sonst Schleichen + Rechtsklick → „Schaltalgebra“, oder `/scriptevent dhsn:switching_algebra_setup`). „Ansehen“ heißt: erst den Block anschauen, dann das Menü öffnen. Ausführlich: [Anleitung für das Map-Team](../quests/schaltalgebra-quest-map-guide.md#3-orte-setzen).

| Knopf im Menü | Im Testaufbau |
| --- | --- |
| Hochschulraum: Startknopf (ansehen) | Steinknopf auf der Lampe (x 4) |
| Hochschulraum: Lampe (ansehen) | die Redstone-Lampe darunter |
| Hochschulraum: Rückkehrpunkt (Position + Blick) | z. B. x 2 im Hochschulraum, Blick zur Lampe |
| Rätselraum: Ankunft (Position + Blick) | z. B. x 14 im Rätselraum, Blick zu den Schaltern |
| Rätselraum: Ecke 1 / Ecke 2 (am Boden) | innen in zwei gegenüberliegenden Ecken des Rätselraums (x 13 und x 24) |
| Rätselraum: Rückkehr-Knopf (ansehen) | Knopf beim Schild „Zurück“ |
| Rätselraum: Ziel-Lampe (ansehen) | Lampe auf dem Sockel (x 23) |
| Rätselraum: Hebel 1–4 (ansehen) | Schalter A–D, Reihenfolge egal |

Danach **Aufbau prüfen**: Es muss „Alles gesetzt und geprüft“ erscheinen. Menü schließen, dann die Quest spielen.

## Ersatz-Schaltung

Die echte Redstone-Schaltung baut das Building-Team. Im Test übernimmt eine **Ersatz-Schaltung im Skript** ihre Aufgabe:
- Alle 4 Ticks liest sie die vier Hebel.
- Bei der Test-Lösung **A an, B aus, C an, D an** ersetzt sie den Sockel unter der Ziel-Lampe durch einen Redstone-Block, und die Lampe leuchtet.
- Bei jeder anderen Stellung setzt sie den Sockel zurück, und die Lampe geht aus.

Die Quest merkt davon nichts. Sie prüft nur, ob die Ziel-Lampe leuchtet, genau wie später in der echten Map. Die Test-Lösung steht in `TEST_SOLUTION` in `test-schaltalgebra.js`.

## Test-Befehle

| Befehl | Wirkung |
| --- | --- |
| `/scriptevent dhsn:quest_test_switching_algebra` | Baut den Testaufbau an der aktuellen Position (neu) auf und gibt den Kompass. Setzt keine Orte. |
| `/scriptevent dhsn:quest_test_switching_algebra_clear` | Schaltet die Ersatz-Schaltung ab. Die Blöcke und die Orte aus dem Setup-Menü bleiben (Orte löschen: im Menü „Alles löschen“). |
| `/scriptevent dhsn:switching_algebra_setup` | Kompass und Setup-Menü der Schaltalgebra. |
| `/scriptevent dhsn:quest_reset_switching_algebra` | Setzt den Quest-Stand zurück (einmal pro Welt), Lampe im Hochschulraum aus. |
| `/scriptevent dhsn:quest_switching_algebra_state` | Stand im Chat. |
| `/scriptevent dhsn:quest_switching_algebra_solve` | Löst das Rätsel ohne Schaltung. |
| `/give @s dhsn:studierendenausweis` | Studierendenausweis ohne Kiste, z. B. nach `/clear`. |

## Zurücksetzen

Kompletter Neustart:

```text
/clear
/scriptevent dhsn:quest_reset_switching_algebra
/scriptevent dhsn:quest_test_switching_algebra
```

Danach im Setup-Menü **Alles löschen** und alle Orte neu setzen. An derselben Stelle neu aufgebaut, stimmen die alten Orte noch; „Aufbau prüfen“ zeigt es.

Ein Aufbau an einer anderen Stelle lässt den alten stehen. Die Quest nutzt weiter die Orte im Setup-Menü, bis du sie neu setzt; die Ersatz-Schaltung arbeitet schon mit den neuen Hebeln.

## Ablauf und Checkliste

Der Ablauf der Quest steht in der [Quest-Doku](../quests/schaltalgebra-quest.md#testing) (Englisch). Die Checkliste zum Abhaken steht im Plan unter „Checkliste Playtest“.
