# Zahlenchaos im Hörsaal: Phase 1 einrichten

Phase 1 umfasst Begrüßung, Problembeschreibung und die Entscheidung, Professor Brenner zu helfen. Sie startet ausschließlich durch Interaktion mit dem vorhandenen NPC, nicht durch Betreten eines Bereichs. Phase 0 (Gemurmel), Matheaufgabe, Lucas-Hinweis und Belohnung sind noch nicht implementiert.

## Vorbereitung und Start

- Behavior- und Resource-Pack müssen aktiv sein. Die Änderungen an Brenners Darstellung erfordern ein erneutes Betreten der Welt mit beiden aktualisierten Packs.
- Das Map-Team platziert `dhsn:prof_dr_brenner` in Raum 120. Das Skript erzeugt oder versetzt keine NPCs. Positionen, Blickrichtungen und Eingangsbereiche müssen nicht konfiguriert werden.
- Einzige Voraussetzung ist `dhsn:studierendenausweis` im Inventar. Sein Besitz gilt als Nachweis für den Abschluss von „Operation Erstsemester“; deren gespeicherter Fortschritt wird nicht zusätzlich geprüft. Der Ausweis wird nicht verbraucht.

Beim Weltbeitritt und Skriptneuladen wird die Interaktion automatisch aktiviert. Ein noch ungeladener Professor verhindert den Start nicht: Der Spieler spricht ihn an, sobald er vor ihm steht. Normale Respawns erzeugen keinen weiteren Durchlauf. Falls mehrere Brenner-NPCs platziert sind, teilen sie denselben Weltfortschritt; es gibt keine individuelle Quest pro NPC.

## Gemeinsames Setup-Menü

Als Spieler ausführen:

```text
/scriptevent dhsn:number_chaos_setup
```

Danach den Chat schließen. Der gemeinsame Kompass „Quest-Setup“ wird nur einmal vergeben. Rechtsklick öffnet das zuletzt verwendete Menü, Schleichen und Rechtsklick die Quest-Auswahl. Das Zahlenchaos-Menü zeigt den aktuellen Einleitungsstand und bietet:

- **Quest starten / zurücksetzen:** laufende Interaktionen und Formulare abbrechen, Cleanup abwarten, ausschließlich den Zahlenchaos-Einleitungsstand löschen und die Interaktion neu aktivieren. Voraussetzungen bleiben bestehen. Die Welt muss dafür keinen geladenen Brenner enthalten.
- **Schließen:** Menü ohne Fortschrittsänderung verlassen.

Es gibt keinen Platzierungs- oder Konfiguration-löschen-Knopf, da diese Phase keine Map-Konfiguration benötigt. Der frühere Platzhalterbefehl `/dhsn:quest_number_chaos_start` wird nicht registriert.

## Dialog und Speicherung

Die deutschen Einleitungsseiten bilden Begrüßung, Überlastung des Professors und Hilfsangebot ab. Die Formulierungen sind für die Formularseiten angepasst.

| Aktion | Ergebnis |
| --- | --- |
| NPC ohne Ausweis im Inventar ansprechen | Hinweis im Chat; kein Fortschritt und kein neuer Questlog-Eintrag. |
| Berechtigte Interaktion | Professor dreht sich zum Spieler; seine Idle-Gesten pausieren während des Dialogs. |
| Zurück / Weiter | Einleitungsseite wird sofort in der Welt gespeichert. |
| Dialog schließen | Kein automatisches Wiederöffnen; die nächste Interaktion setzt die gespeicherte Seite fort. |
| Hilfe ablehnen | Abschied anzeigen und Einleitungsstand löschen; nach Schließen des Abschieds verschwindet der Questlog-Eintrag. Nächste Interaktion beginnt von vorn. |
| Hilfe zusagen | Zusage vor dem Schließen speichern; Phase 1 ist abgeschlossen, der Questlog-Eintrag bleibt bestehen. Weitere Interaktion meldet die vorhandene Zusage. Phase 2 folgt später. |
| Welt verlassen oder Reset | Formulare und Listener beenden; Idle-Darstellung wiederherstellen. Keine alten Dialogaktionen dürfen nach dem Reset speichern. |

Gespeichert wird ausschließlich `dhsn:number_chaos_intro_dialog` mit `{ page, accepted }` über World-Dynamic-Properties. `/scriptevent dhsn:progress` zeigt den Wert. Die allgemeine Map-Bereinigung entfernt ihn; sie verändert keine platzierten NPCs. Nach der allgemeinen Bereinigung die Welt wie in [Speicherung.md](../Speicherung.md) beschrieben erneut betreten. Eine ungültige Speicherung wird gemeldet und nicht still überschrieben; der Reset im Setup-Menü bleibt erreichbar.

Die visuelle Entity-Property `dhsn:number_chaos_talking` pausiert nur die Idle-Animationen. Sie wird beim Laden und nach Gesprächsende zurückgesetzt und ist kein Quest-Checkpoint.

## Prüfungen durch den Nutzer

Agentenseitig sind ausschließlich statische Prüfungen vorgesehen. Folgende Verhaltenstests führt der Nutzer aus:

1. Raum betreten: kein Dialog. Brenner ohne Ausweis ansprechen: nur Hinweis im Chat, kein neuer Fortschritt. Mit Ausweis: Einleitung; der Ausweis bleibt erhalten.
2. Einen Ausweis ohne gespeicherten Erstsemester-Abschluss im Inventar haben: Einleitung ist trotzdem verfügbar. Ein gespeicherter Abschluss ohne Ausweis im Inventar genügt dagegen nicht.
3. Vorwärts und zurück blättern, schließen und erneut ansprechen: gespeicherte Seite wiederherstellen. Ablehnen und erneut ansprechen: von vorn beginnen, keine ECTS erhalten.
4. Zusagen, Welt erneut betreten und Brenner ansprechen: Zusage bleibt erhalten, kein erneuter Einleitungsdialog, keine Belohnung und kein fälschlicher Gesamtabschluss.
5. Wiederholt schnell interagieren: höchstens ein Dialog und ein Questlog-Eintrag. Nach Gesprächsende und nach erneutem Weltbeitritt Idle-Gesten kontrollieren.
6. Während eines offenen Einleitungsschritts verlassen, Skripte neu laden oder bewusst über das Setup-Menü zurücksetzen: keine doppelten Listener und keine nachträglichen Fortschrittsänderungen durch alte Formulare.
7. Mit zunächst ungeladenem Professor die Welt betreten, danach Raum 120 aufsuchen: Interaktion bleibt verfügbar, kein weiterer NPC wird erzeugt. Normalen Todes-Respawn ebenfalls auf doppelte Dialoge prüfen.
8. Gemeinsamen Kompass zwischen Quests wechseln und Zahlenchaos zurücksetzen: andere Queststände und vorhandene NPCs bleiben erhalten. Allgemeine Map-Bereinigung nur bewusst ausführen; sie löscht auch Fortschritt anderer Quests.
