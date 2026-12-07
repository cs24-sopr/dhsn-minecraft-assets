# Hitze-Hilfe-Test – Aufbau für die Quest „Hitze-Hilfe“

Datei: [test-heat-help.js](../../behavior_pack/scripts/events/test-heat-help.js) · Quest: [heat-help-quest.md](../quests/heat-help-quest.md) (Englisch)

Ein kleines Haus mit drei Etagen zum Ausprobieren, solange das Bau-Team die echten Räume noch nicht fertig hat. **Gehört nicht zur echten Map.**

## Testumgebung

Flache Welt, Abenteuermodus, Cheats an, DHSN-Packs aktiv, Content-Log an. Nach Osten (+X) etwa 31 Blöcke Platz.

Das Haus reicht 7 Blöcke unter deine Füße (Keller). In einer flachen Welt ist dort schon das Ende der Welt; dann baut der Befehl das Haus so viel höher, dass der Keller passt, stellt dich hinein und sagt das im Chat. Geht beim Bauen etwas schief, steht der Fehler gelb im Chat.

## Starten

```
/scriptevent dhsn:quest_test_heat_help
```

Der Befehl setzt den Quest-Stand zurück, baut von deiner Position aus nach Osten auf, stellt dich in den Eingang von Raum 203 und gibt dir den Kompass „Quest-Setup“:

| Etage | Räume | Leck |
| --- | --- | --- |
| Dach (offen) | „Dach“ | Leck 3, an einer kleinen Wand |
| Erdgeschoss (Boden = 1 Block unter deiner Startposition; in einer flachen Welt höher, siehe oben) | Raum 203 mit Prof. Hadid und Leiter · Seminargruppenraum · Eingang · Bibliothek | Leck 1, 2, 5 |
| Keller | „Keller“ | Leck 4 |

Alle Risse hängen an der Nordwand und dampfen. Schilder zeigen Raum und Leck-Nummer. Fackeln auf dem Boden machen jeden Raum hell (Keller, Erdgeschoss, Dach). Die Leiter in Raum 203 führt vom Keller bis aufs Dach.

Wie in der echten Map setzt du die Orte selbst mit dem Setup-Menü (Rechtsklick mit dem Kompass; nach jedem Knopf schließt sich das Menü, für den nächsten Punkt den Kompass wieder benutzen):

1. Prof. Hadid anschauen → „Raum 203: Prof. Hadid“.
2. Im Erdgeschoss auf den Boden stellen → „Erdgeschoss: Boden“.
3. Jeden Riss anschauen → sein Leck setzen. Der Riss verschwindet danach (bis zum Start der Quest).
4. „Aufbau prüfen“, Kompass weglegen, Prof. Hadid ansprechen.

Den Ablauf und die Prüfschritte beschreibt [heat-help-quest.md](../quests/heat-help-quest.md#testing).

**Voraussetzung:** Die Quest startet nur mit Studierendenausweis und abgeschlossener Operation Erstsemester. Der Testaufbau überspringt Operation Erstsemester für diese Welt und gibt dir einen Studierendenausweis, falls du keinen hast. Im Setup-Menü schaltet „Test: Operation Erstsemester wieder prüfen“ die Prüfung wieder an; `/scriptevent dhsn:map_cleanup` setzt sie ebenfalls zurück.

## Danach

Den Befehl noch einmal ausführen baut alles neu auf und setzt die Quest zurück. Sind von einem früheren Aufbau noch Orte gespeichert, meldet der Befehl das: dann im Menü „Alles löschen“ und neu setzen.

## Test-Befehle

| Befehl / Knopf | Wirkung |
| --- | --- |
| `/scriptevent dhsn:quest_test_heat_help` | Testaufbau (neu) bauen, Quest-Stand zurücksetzen, Kompass geben |
| `/scriptevent dhsn:heat_help_setup` | Kompass und Setup-Menü |
| Menü „Test: alle Lecks bis auf eins abdichten“ | schnell zum Abschluss: nur Leck 5 (Bibliothek) ist offen |
| Menü „Test: Operation Erstsemester überspringen / wieder prüfen“ | Voraussetzung zum Testen aus- oder einschalten (der Ausweis wird weiter geprüft) |
| Menü „Quest-Stand anzeigen“ / „zurücksetzen“ | Stand im Chat / Stand löschen |
| `/clear @s dhsn:crack_o_meter` | Thermometer weg, um den Ersatz bei Hadid zu testen |
| `/clear @s dhsn:energieausweis_d` | Ausweis D weg, um die Kopie nach der Quest zu testen |
