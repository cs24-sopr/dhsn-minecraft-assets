# Mensa Madness einrichten

Platziere die Mensaköchin (`dhsn:cafeteria_cook`) in der Mensa. Sie bietet die Quest im Gespräch an, wenn der Spieler einen Studierendenausweis (`dhsn:studierendenausweis`) dabeihat.

## Küche markieren

Öffne das Menü als Spieler mit `/scriptevent dhsn:mensa_madness_setup` und schließe den Chat. Zum Markieren jeweils den Zielblock ansehen, den [Kompass „Quest-Setup“](../setup-menu.md) benutzen und den passenden Eintrag wählen.

| Eintrag | Zielblock und Vorbereitung |
| --- | --- |
| Händewaschen-Knopf | Ein Minecraft-Knopf am Waschbecken. Ein Knopfdruck zählt als Händewaschen. |
| Zutatenfass | Ein Fass mit mindestens drei unterschiedlichen Zutaten. |
| Trichter unter dem Kessel | Ein Trichter direkt unter dem Kessel. Lass ihn nach unten auf einen festen Block zeigen, damit die Zutaten darin liegen bleiben. |
| Suppe-kochen-Knopf | Ein eigener Minecraft-Knopf zum Kochen. |
| Brennstofffass | Ein zweites Fass mit mindestens einer für den Ofen geeigneten Brennstoffsorte. |
| Ofen | Ein normaler Minecraft-Ofen. Der untere Platz ist für den Brennstoff, der obere bleibt frei. |

Wähle anschließend **Aufbau prüfen**. Die Prüfung kontrolliert die markierten Blöcke, den Kessel über dem Trichter und die Mindestanzahl an Sorten in den Fässern. Fülle die Fässer bei mehreren Durchläufen nach Bedarf wieder auf.

## Probelauf

1. Sprich die Mensaköchin ohne Ausweis an. Sie sagt dir, wo du ihn bekommst. Nimm die Quest danach mit Ausweis an und blättere durch das Rezept.
2. Drücke den Knopf am Waschbecken, bevor du eines der Fässer öffnest. Wirf je ein Stück der drei genannten Zutaten in den Kessel und prüfe, ob sie im Trichter ankommen. Lege ein Stück des genannten Brennstoffs unten in den Ofen.
3. Drücke den Kochknopf. Die **Gekochte Suppe** erscheint im Inventar und das Kochziel wird im Questlog grün. Ein weiterer Druck gibt einen Hinweis zur Abgabe. Wähle bei der Mensaköchin **Suppe abschmecken**. Bei einer gelungenen Suppe verschwindet der Questlog-Eintrag und die Quest vergibt einmalig 10 ECTS bis zum [gemeinsamen Limit](../Ects.md).
4. Teste in einem weiteren Durchlauf einen Fehler, etwa ein vor dem Händewaschen geöffnetes Fass. Bei der Verkostung erklärt die Mensaköchin den Fehler. **Neuen Versuch starten** leert Trichter und Ofen und wählt ein Rezept für den neuen Versuch. Prüfe bei Bedarf durch erneutes Betreten der Welt, dass der aktuelle Questlog-Eintrag wieder erscheint.

## Zurücksetzen

- **Quest-Stand zurücksetzen** löscht den Fortschritt von Mensa Madness sofort. Sprich die Mensaköchin erneut an, um von vorn zu beginnen. Den ECTS-Stand kannst du separat mit `/scriptevent dhsn:ects_set <Anzahl>` korrigieren.
- **Konfiguration löschen** entfernt nach Bestätigung die Küchenmarkierungen. Setze sie anschließend im Kompassmenü neu.
- `/scriptevent dhsn:map_cleanup confirm` startet die [globale Map-Bereinigung](../Speicherung.md). Sie löscht Quest-Fortschritt und Testdaten für die gesamte Welt und setzt den ECTS-Stand auf null. Betritt die Welt danach erneut, damit Questlog und Anzeigen frisch starten.
