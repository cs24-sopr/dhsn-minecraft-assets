# Delivery-Modus

Datei: [delivery-mode.js](../behavior_pack/scripts/util/delivery-mode.js)

Schützt die Map, an der wir bauen: Schritte, die die Welt **dauerhaft** verändern, laufen nur in einer Welt mit eingeschaltetem Delivery-Modus. Das sind zurzeit:

- der Szenenwechsel der Quest [„Das große Finale“](quests/finale-quest.md): alle NPCs verlassen das Hochschulgebäude, Lucas wird verschoben, Nimbus erscheint, es wird Nacht;
- der Testaufbau dieser Quest (`/scriptevent dhsn:quest_test_finale`), der Blöcke überschreibt.

Ist der Modus aus, zeigt die Quest an dieser Stelle statt des Teleports ein Fenster, das erklärt, was jetzt passieren würde, und den Befehl zum Einschalten nennt. Die Quest bleibt freigeschaltet. Solange der Modus aus ist, steht oben im Questlog in Rot **„Delivery-Modus aus“**; ist er an, wird nichts angezeigt.

## Nur in diesen zwei Fällen einschalten

1. Um die Finale-Quest zu **testen**, **unbedingt in einer Sicherungskopie** der Welt.
2. Um die finale **Auslieferungsversion** der Welt zu erstellen, **unbedingt in einer Kopie**, damit die Originalwelt unverändert bleibt.

**Niemals in der Hauptwelt.** Zum Verdrahten der Quest mit dem Setup-Menü braucht man den Modus nicht, siehe [finale-quest-wiring.md](quests/finale-quest-wiring.md).

## Befehle

| Befehl | Wirkung |
| --- | --- |
| `/scriptevent dhsn:delivery_mode` | Zeigt die Warnung. Eingeschaltet wird nur, wenn man genau `I understand the consequences of this action` eintippt. |
| `/scriptevent dhsn:delivery_mode off` | Schaltet den Modus wieder aus (ohne Rückfrage). |

Gespeichert in der Welt (`dhsn:delivery_mode`). Der Wert **bleibt** bei `/scriptevent dhsn:map_cleanup`, damit die ausgelieferte Kopie ihn behält. Eine Kopie einer Welt mit eingeschaltetem Modus hat ihn also ebenfalls an.
