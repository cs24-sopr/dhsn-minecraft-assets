# „Das große Finale“ verdrahten (Kurzfassung)

Kurze Schrittfolge, um die letzte Quest in die echte Map einzubauen und zu testen. Details zum Setup-Menü: [finale-quest-map-guide.md](finale-quest-map-guide.md).

## Der Delivery-Modus

Die Finale-Quest verändert die Welt **dauerhaft**: Beim Szenenwechsel werden alle NPCs aus dem Hochschulgebäude vor das Gebäude versetzt, Lucas wird verschoben, der Ghast Nimbus erscheint und es wird Nacht. Das lässt sich nicht rückgängig machen.

Damit das nie aus Versehen in unserer Hauptwelt passiert, laufen diese Schritte nur, wenn in der Welt der **Delivery-Modus** an ist. Ist er aus, zeigt die Quest an dieser Stelle nur ein Hinweisfenster, und oben im Questlog steht rot „Delivery-Modus aus“. Zum **Verdrahten** braucht man ihn nicht, nur zum **Testen** (in einer Sicherung) und für die Auslieferungsversion (in einer Kopie). Mehr: [delivery-mode.md](../delivery-mode.md).

## Schritte

1. Nachdem die Quest veröffentlicht ist, auf unseren **Entwicklungsserver** gehen.
2. Das Setup-Menü öffnen:

   ```text
   /scriptevent dhsn:finale_setup
   ```

3. Im Menü alles eintragen: Lucas in Raum 403, das Gebäude, den Vorplatz, Lucas' Platz bei der Rede, das Publikum, Nimbus und die Feuerwerk-Punkte (Kamerafahrt optional). Am Ende meldet das Menü „Alles gesetzt: das Layout ist aktiv.“ **Hier nicht den Delivery-Modus einschalten.**
4. Zum Testen eine **Sicherung (Backup) der Welt** erstellen und herunterladen. Wie das auf dem Server geht, erfährst du beim **Organisationsteam**.
5. Die heruntergeladene Welt **lokal** öffnen (Cheats an) und dort den Delivery-Modus einschalten:

   ```text
   /scriptevent dhsn:delivery_mode
   ```

   Im Fenster genau `I understand the consequences of this action` eintippen und „Aktivieren“ drücken.
6. Dir 90 ECTS geben, damit die Quest freigeschaltet wird:

   ```text
   /scriptevent dhsn:ects_set 90
   ```

   Nach ca. 2 Sekunden erscheint der Questlog-Eintrag. Mit `/gamemode adventure` in den Abenteuermodus wechseln, zu Lucas in Raum 403 gehen, ihn ansprechen und „Ich bin bereit …“ wählen.
7. Die Quest durchspielen und prüfen: Szenenwechsel, Kamerafahrt, NPCs vor dem Gebäude, Rede, Doktorhut, Zeugnis, Feuerwerk, Nimbus reiten, Kreativmodus. Die Einzelschritte stehen unter [Testing](finale-quest.md#testing). Fehler auf dem Entwicklungsserver im Menü korrigieren und bei Bedarf ab Schritt 4 neu testen. Die lokale Testwelt danach verwerfen.
