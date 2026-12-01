# Anleitung: Quest „Schaltalgebra“ in die echte Map einbauen

Für das Team, das die Quest in die fertige Map einbaut. Du brauchst **keine Programmierkenntnisse**: Alle Orte trägst du im Spiel mit dem **Setup-Menü** ein, es wird keine Datei bearbeitet. Du brauchst Zugriff auf die Map (Kreativ, Cheats an, die Packs aktiv).

Hintergrund: [schaltalgebra-quest.md](schaltalgebra-quest.md) (Englisch), [setup-menu.md](../setup-menu.md) (das gemeinsame Menü). Vorbild: [Anleitung zur Bibliothek](library-quest-map-guide.md).

**Wichtig:** Das Menü speichert alles **in der Welt**. Die Orte reisen also mit der Map-Datei mit. Wird die Map später durch eine neue Datei ersetzt (z. B. ein neuer Export vom Bau-Team), sind die Orte weg und müssen mit dem Menü neu gesetzt werden.

## Ablauf der Quest

| Schritt | Spieler |
| --- | --- |
| 1 | Drückt im **Hochschulraum** den Knopf auf der Redstone-Lampe. Ohne Studierendenausweis kommt nur ein Hinweis. |
| 2 | Die Lampe leuchtet kurz, der Bildschirm wird schwarz, der Spieler landet im **Rätselraum**. |
| 3 | Stellt die **vier Hebel** so, dass die **Ziel-Lampe** am Ende des Raums leuchtet. |
| 4 | Gelöst: ECTS, und die Lampe im Hochschulraum leuchtet ab jetzt dauerhaft. |
| 5 | Mit dem **Rückkehr-Knopf** geht es jederzeit zurück in den Hochschulraum. |

## 1. Vorbereitung: was in der Map stehen muss

| Was | Anforderung |
| --- | --- |
| Hochschulraum | Eine **Redstone-Lampe** mit einem **Knopf** obendrauf. Der Block **direkt unter der Lampe** muss ein normaler Bodenblock sein, ohne Redstone daneben: Das Skript ersetzt ihn durch einen Redstone-Block, wenn das Rätsel gelöst ist, und setzt ihn beim Zurücksetzen wieder ein. |
| Rätselraum | Geschlossener Raum, **ein Stockwerk**. Der einzige Ausgang ist der Rückkehr-Knopf. |
| Schaltung | Die Redstone-Schaltung mit **vier Hebeln** und der **Ziel-Lampe** (`project#174`, Schaltplan vom Story-Team). **Sind alle Hebel aus, muss die Ziel-Lampe aus sein**, weil das Skript bei jeder Ankunft alle Hebel ausschaltet. |
| Rückkehr-Knopf | Ein Knopf im Rätselraum. |

Die Map läuft im **Abenteuermodus**, beide Räume müssen in **einer Dimension** liegen.

## 2. Menü öffnen

```text
/scriptevent dhsn:switching_algebra_setup
```

Du bekommst einen **Kompass „Quest-Setup“**, und das Menü der Schaltalgebra öffnet sich, sobald der Chat zu ist. Rechtsklick mit dem Kompass öffnet wieder das Menü, das du zuletzt geöffnet hast. Derselbe Kompass dient auch der [Bibliothek](library-quest-map-guide.md), „[Das Erwachen](awakening-quest-map-guide.md)“, „[Auf Wohnungssuche](housing-quest-map-guide.md)“ und „[Gefahr aus dem Netz](net-threat-quest-map-guide.md)“: Mit **Schleichen + Rechtsklick** wählst du die Quest. Mehrere können gleichzeitig einrichten: Jeder Kompass merkt sich sein eigenes Menü, die gesetzten Orte gelten für alle. Jeder Klick speichert sofort; danach schließt sich das Menü, das Ergebnis steht gelb im Chat. Oben im Menü stehen die Punkte, die noch fehlen (✘), darunter die erledigten (✔). Für den nächsten Punkt den Kompass wieder benutzen.

## 3. Orte setzen

Stell dich hin, öffne das Menü, klick den Knopf. „Ansehen“ heißt: erst den Block anschauen (höchstens 10 Blöcke entfernt), dann das Menü öffnen. „Position + Blick“ heißt: an die Stelle stellen und dorthin schauen, wohin der Spieler nach dem Teleport schauen soll.

| Knopf | So geht’s |
| --- | --- |
| Hochschulraum: Startknopf (ansehen) | Den Knopf auf der Lampe ansehen. Andere Blöcke werden abgelehnt. |
| Hochschulraum: Lampe (ansehen) | Die Redstone-Lampe ansehen. |
| Hochschulraum: Rückkehrpunkt (Position + Blick) | Dort hinstellen, wo der Spieler nach dem Rückkehr-Knopf landet, und in die gewünschte Richtung schauen (z. B. zur Lampe). |
| Rätselraum: Ankunft (Position + Blick) | Dort hinstellen, wo der Spieler im Rätselraum landet, Blick z. B. zu den Hebeln. |
| Rätselraum: Ecke 1 (am Boden) | In eine Ecke des Rätselraums stellen, auf dem Boden. |
| Rätselraum: Ecke 2 (gegenüber, am Boden) | In die **gegenüberliegende** Ecke stellen. Der Bereich reicht von 1 Block unter den Füßen bis 4 Blöcke darüber. |
| Rätselraum: Rückkehr-Knopf (ansehen) | Den Knopf ansehen, der zurückführt. |
| Rätselraum: Ziel-Lampe (ansehen) | Die Redstone-Lampe am Ende der Schaltung ansehen. |
| Rätselraum: Hebel 1–4 (ansehen) | Jeden der vier Hebel ansehen und den passenden Knopf drücken. Die Reihenfolge ist egal. |
| Aufbau prüfen | Zeigt, was fehlt, und prüft die gespeicherten Orte: richtige Blöcke, kein Hebel doppelt, alles vom Rätselraum liegt im Bereich, Rückkehrpunkt und Startknopf liegen außerhalb. |
| Quest-Stand zurücksetzen | Setzt den Fortschritt zurück (zum Testen), die Lampe im Hochschulraum geht aus. |
| Alles löschen | Löscht alle Orte (mit Rückfrage). |

Regeln:

- Sind alle 11 Werte gesetzt, ist die Quest **sofort aktiv**.
- Wird die Lampe im Hochschulraum neu gesetzt, nachdem die Quest gelöst war, räumt das Skript den Redstone-Block unter der alten Lampe weg und schaltet die neue an.

## 4. Testen

Abenteuermodus, Content-Log an (Einstellungen → Creator). Vorher im Menü **Quest-Stand zurücksetzen** und **Aufbau prüfen**. Ein Studierendenausweis: `/give @s dhsn:studierendenausweis`.

**Ohne fertige Map üben** (z. B. in einer flachen Testwelt): `/scriptevent dhsn:quest_test_switching_algebra` baut beide Räume mit einer Ersatz-Schaltung und gibt den Kompass. Die Orte setzt du dort genauso mit dem Menü wie in der echten Map. Details: [test-schaltalgebra.md](../events/test-schaltalgebra.md).

| # | Prüfen | Erwartung |
| --- | --- | --- |
| 1 | Knopf ohne Ausweis | Nur ein Hinweis, kein Teleport. |
| 2 | Knopf mit Ausweis | Lampe leuchtet kurz, Teleport in den Rätselraum, Blick in die gesetzte Richtung, alle Hebel aus, Questlog-Eintrag. |
| 3 | Falsche Hebelstellung | Nichts passiert. |
| 4 | Rückkehr-Knopf | Zurück am Rückkehrpunkt, Lampe im Hochschulraum aus. |
| 5 | Richtige Hebelstellung | Ziel-Lampe leuchtet, Meldung, ECTS, Questlog grün. |
| 6 | Zurück in den Hochschulraum | Die Lampe leuchtet dauerhaft, auch nach Neustart der Welt. |

Abkürzungen (brauchen Cheats): `dhsn:quest_switching_algebra_state` zeigt den Stand, die Lampe und woher das Layout kommt; `dhsn:quest_reset_switching_algebra` setzt zurück; `dhsn:quest_switching_algebra_solve` löst ohne Schaltung.

## 5. Testaufbau nicht mitliefern

Der Befehl `dhsn:quest_test_switching_algebra` **baut Test-Räume** und überschreibt dabei alle Blöcke an der Stelle, an der man steht. Orte setzt er nicht. In der echten Map darf er nie laufen. Lösch dafür `behavior_pack/scripts/events/test-schaltalgebra.js` und die Import-Zeile dazu in `behavior_pack/scripts/main.js`. Lief er doch: `/scriptevent dhsn:quest_test_switching_algebra_clear` schaltet die Ersatz-Schaltung ab; die zerstörten Blöcke muss das Bau-Team wiederherstellen.

Das Setup-Menü darf bleiben. Du kannst `quests/schaltalgebra-setup.js` samt Import auch löschen, wenn alles fertig ist; die gespeicherten Orte gelten weiter.

## 6. Map sauber ausliefern

1. Stand zurücksetzen: `/scriptevent dhsn:quest_reset_switching_algebra` (die Lampe geht aus, der Bodenblock kommt zurück).
2. Alles andere Gespeicherte (Fortschritt, Testdaten) löschen, die Orte aus dem Menü bleiben: `/scriptevent dhsn:map_cleanup confirm`.
3. Prüfen: `/scriptevent dhsn:progress` zeigt `dhsn:schaltalgebra_map_layout`, das Menü zeigt kein ✘ und als Quelle „Setup-Menü“.
4. Welt neu betreten. Wenn möglich: frische Kopie der Map als neuer Spieler öffnen und die Quest einmal durchspielen.

## 7. Wenn etwas nicht klappt

Content-Log einschalten, dort stehen Skriptfehler.

| Problem | Ursache |
| --- | --- |
| Knopf im Hochschulraum tut nichts | Layout unvollständig (Menü zeigt ✘) oder ein anderer Knopf wurde angesehen. „Aufbau prüfen“. |
| Kein Teleport, „Der Teleport hat nicht geklappt“ | Ankunftspunkt im Rätselraum liegt in einem Block oder außerhalb der Welt. Neu setzen. |
| Lösung wird nicht erkannt | Ziel-Lampe falsch gesetzt, oder sie leuchtete schon bei der Ankunft (dann einen Hebel aus und wieder an). |
| Zählt schon beim Betreten als gelöst | Die Schaltung lässt die Ziel-Lampe bei allen Hebeln aus leuchten. Schaltung prüfen. |
| Questlog bleibt nach dem Lösen grün / verschwindet nicht | Rätselraum-Bereich falsch; Ecken neu setzen. |
| Lampe im Hochschulraum bleibt nach dem Lösen aus | Der Bereich war nicht geladen; sie geht an, sobald man in der Nähe ist. Sonst „Aufbau prüfen“. |
| Rechtsklick mit dem Kompass öffnet das falsche Menü | Der Kompass öffnet das zuletzt geöffnete Menü. Schleichen + Rechtsklick und „Schaltalgebra“ wählen, oder den Befehl `dhsn:switching_algebra_setup` nutzen. |
| Gelbe Meldung „Fehler bei „…““ im Chat | Ein Knopf im Menü ist fehlgeschlagen, z. B. weil der Block zu weit weg oder nicht geladen war. Näher hingehen und den Knopf erneut wählen. Kommt die Meldung wieder, sie dem Coding-Team schicken. |

## 8. Was noch Platzhalter ist

Nicht deine Aufgabe, aber gut zu wissen:

- **Texte** im Chat.
- **Belohnung:** 10 ECTS.
