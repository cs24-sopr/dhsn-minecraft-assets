# Anleitung: „Das große Finale“ in die echte Map einbauen

Für das Team, das die Quest in die fertige Map einbaut. Du brauchst **keine Programmierkenntnisse**: Alle Orte trägst du im Spiel mit dem **Setup-Menü** ein, es wird keine Datei bearbeitet. Du brauchst Zugriff auf die Map (Kreativ, Cheats an, die Packs aktiv).

Datei: [finale-setup.js](../../behavior_pack/scripts/quests/finale-setup.js) · Hintergrund: [finale-quest.md](finale-quest.md) (Englisch), [setup-menu.md](../setup-menu.md) (das gemeinsame Menü)

**Wichtig:** Das Menü speichert alles **in der Welt** (`dhsn:finale_map_layout`). Die Orte reisen also mit der Map-Datei mit und überstehen `/scriptevent dhsn:map_cleanup`. Wird die Map später durch eine neue Datei ersetzt, müssen die Orte neu gesetzt werden.

## 1. Vorbereitung: was in der Map stehen muss

| Was | Anforderung |
| --- | --- |
| Lucas | Ein NPC Lucas (`dhsn:ersti_coach`) im Dozentenraum (Raum 403). Es kann derselbe Lucas wie bei „Operation Erstsemester“ sein oder ein zweiter. |
| Hochschulgebäude | Alle NPCs, die bei der Feier draußen stehen sollen, stehen **im Gebäude**. |
| Vorplatz | Freie Fläche vor dem Gebäude für den Spieler, Lucas, das Publikum (2 Blöcke Abstand pro NPC) und Nimbus (ca. 5 × 5 × 5 Blöcke frei). |
| Feuerwerk | Ein bis acht Abschusspunkte **hinter** dem Gebäude, unter freiem Himmel. Die Raketen steigen etwa 20 bis 28 Blöcke hoch, das Gebäude sollte also nicht viel höher sein. Nicht weiter als ca. 60 Blöcke vom Vorplatz weg, sonst ist der Bereich nicht geladen. |

Die Map läuft im **Abenteuermodus**, alles muss in **einer Dimension** liegen.

## 2. Menü öffnen

```text
/scriptevent dhsn:finale_setup
```

Du bekommst den **Kompass „Quest-Setup“**, und das Menü öffnet sich, sobald der Chat zu ist. Rechtsklick mit dem Kompass öffnet wieder das zuletzt geöffnete Menü, **Schleichen + Rechtsklick** wählt die Quest. Jeder Klick speichert sofort, ✔ und ✘ zeigen, was fehlt. Zum Laufen das Menü schließen und mit dem Kompass neu öffnen.

## 3. Orte setzen

Stell dich hin, öffne das Menü, klick den Knopf. „Ansehen“ heißt: erst den NPC anschauen, dann das Menü öffnen.

| Knopf | So geht’s |
| --- | --- |
| Lucas in Raum 403 (NPC ansehen) | Lucas ansehen und das Menü **über den Chat** öffnen (`/scriptevent dhsn:finale_setup`), denn ein Rechtsklick mit dem Kompass auf Lucas öffnet seinen Dialog. Er bekommt den Tag `dhsn:finale_lucas`, ein früherer Lucas verliert ihn. |
| Gebäude: Ecke 1 (unten) | In eine Ecke des Gebäudes stellen, im untersten Stockwerk (Keller mitzählen, wenn dort NPCs stehen). |
| Gebäude: Ecke 2 (gegenüber, oberstes Stockwerk) | In die **gegenüberliegende** Ecke, im obersten Stockwerk oder auf dem Dach (fliegen geht). Der Bereich reicht von 1 Block unter Ecke 1 bis 3 Blöcke über Ecke 2. **Alle NPCs darin** gehen bei der Feier nach draußen, außer Lucas. |
| Vorplatz: Spieler (hinstellen, zum Gebäude schauen) | Dahin stellen, wo der Spieler bei der Feier steht, und **zum Gebäude schauen**: Die Blickrichtung wird mitgespeichert. Muss außerhalb des Gebäude-Bereichs liegen (sonst rote Warnung). |
| Vorplatz: Lucas bei der Rede (hinstellen) | Lucas' Platz bei der Rede, z. B. 3 bis 5 Blöcke vor dem Spieler, zum Gebäude hin. Er schaut zum Spieler. |
| Publikum: Ecke 1 / Ecke 2 (am Boden) | Zwei gegenüberliegende Ecken der Fläche für die NPCs, auf dem Boden. Sie stellen sich im 2-Block-Raster auf, die nächsten zu Lucas zuerst, und schauen zu Lucas. Platz für alle NPCs einplanen (z. B. 9 × 9 Blöcke für 25 NPCs). |
| Nimbus, der Ghast (hinstellen) | Wo der freundliche Ghast wartet. Ca. 5 × 5 × 5 Blöcke frei. |
| Feuerwerk … | Untermenü: hinter dem Gebäude an jeden Abschusspunkt stellen und „Abschusspunkt hier hinzufügen“ (1 bis 8). „Feuerwerk testen“ spielt das Feuerwerk sofort ab (sobald alles gesetzt ist). „Feuerwerk-Punkte löschen“ fängt von vorn an. |
| Kamerafahrt … (optional) | Ohne Punkte fliegt die Kamera nach dem Abblenden automatisch von hoch über dem Vorplatz zum Spieler hinunter. Für eine eigene Fahrt: hinstellen oder fliegen, in die gewünschte Richtung schauen, „Kamerapunkt hier hinzufügen“; der erste Punkt ist der Start, zu jedem weiteren fliegt die Kamera 3 s. Am Ende fliegt sie immer in die Augen des Spielers. „Kamerafahrt ansehen“ spielt sie ab. |
| Quest-Stand zurücksetzen | Löscht den Fortschritt der Quest. Verschobene NPCs, Nimbus und Items bleiben. |
| Alles löschen | Löscht alle Orte. Der Tag an Lucas bleibt. |

Sind Gebäude, Vorplatz, Lucas' Platz, Publikum, mindestens ein Feuerwerk-Punkt und Nimbus gesetzt, ist das Layout **sofort aktiv** (oben im Menü grün). Ein gespeicherter Testaufbau wird dabei gelöscht.

## 4. Prüfen

**Achtung:** Ein Durchlauf verändert die Welt wirklich: Die NPCs stehen danach vor dem Gebäude, Nimbus ist da, es ist Nacht. Zum Prüfen also eine **Kopie der Map** nehmen oder vorher sichern.

1. `/scriptevent dhsn:quest_finale_state` zeigt „Layout (Setup-Menü)“ und ob Lucas geladen ist.
2. `/scriptevent dhsn:finale_fireworks` spielt das Feuerwerk ab (auch im Menü: „Feuerwerk testen“).
3. In der **Kopie** den Delivery-Modus einschalten: `/scriptevent dhsn:delivery_mode`, den Satz `I understand the consequences of this action` eintippen (siehe [delivery-mode.md](../delivery-mode.md)). Ohne ihn zeigt die Quest beim Szenenwechsel nur ein Hinweisfenster.
4. Ohne 90 ECTS wird die Quest nicht freigeschaltet. Zum Ausprobieren `/scriptevent dhsn:ects_set 90` eingeben; nach ca. 2 Sekunden erscheint der Questlog-Eintrag.
5. Zurück in den Abenteuermodus (`/gamemode adventure`), zu Lucas in Raum 403 gehen, ansprechen, „Ich bin bereit …“. Alle Schritte stehen unter [Testing](finale-quest.md#testing).
6. Zum Schluss die Prüf-Kopie verwerfen. Die echte Map (Hauptwelt) bekommt **nie** den Delivery-Modus.
7. **Auslieferungsversion:** eine eigene Kopie der fertigen Map machen, darin den Delivery-Modus einschalten (er bleibt bei `map_cleanup` erhalten) und `/scriptevent dhsn:map_cleanup confirm` ausführen, damit sie ohne Fortschritt ausgeliefert wird.
