# Zahlenchaos im Hörsaal: Phase 1 und 2 einrichten

Phase 1 umfasst Begrüßung, Problembeschreibung und die Entscheidung, Professor Brenner zu helfen. Phase 2 erklärt die Matheaufgabe und prüft die Antwort; Lucas bietet im eigenen Dialog einen Hinweis. Die Quest startet ausschließlich durch Interaktion mit dem vorhandenen Professor, nicht durch Betreten eines Bereichs. Phase 0 (Gemurmel) sowie Phase 3 mit Dank und Belohnung sind noch nicht implementiert.

## Vorbereitung und Start

- Behavior- und Resource-Pack müssen aktiv sein. Die Änderungen an Brenners Darstellung erfordern ein erneutes Betreten der Welt mit beiden aktualisierten Packs.
- Das Map-Team platziert `dhsn:prof_dr_brenner` in Raum 120. Das Skript erzeugt oder versetzt keine NPCs. Positionen, Blickrichtungen und Eingangsbereiche müssen nicht konfiguriert werden.
- Lucas (`dhsn:ersti_coach`) steht ebenfalls im Raum und wird für den Hinweis direkt angesprochen. Es ist kein Lucas-Button im Professor-Dialog und keine Platzierung im Setup-Menü nötig.
- Einzige Voraussetzung ist `dhsn:studierendenausweis` im Inventar. Sein Besitz gilt als Nachweis für den Abschluss von „Operation Erstsemester“; deren gespeicherter Fortschritt wird nicht zusätzlich geprüft. Der Ausweis wird nicht verbraucht.

Beim Weltbeitritt und Skriptneuladen wird die Interaktion automatisch aktiviert. Ein noch ungeladener Professor verhindert den Start nicht: Der Spieler spricht ihn an, sobald er vor ihm steht. Normale Respawns erzeugen keinen weiteren Durchlauf. Falls mehrere Brenner-NPCs platziert sind, teilen sie denselben Weltfortschritt; es gibt keine individuelle Quest pro NPC.

## Gemeinsames Setup-Menü

Als Spieler ausführen:

```text
/scriptevent dhsn:number_chaos_setup
```

Danach den Chat schließen. Der gemeinsame Kompass „Quest-Setup“ wird nur einmal vergeben. Rechtsklick öffnet das zuletzt verwendete Menü, Schleichen und Rechtsklick die Quest-Auswahl. Das Zahlenchaos-Menü zeigt Einleitungs-/Aufgabenstand und Hinweisnutzung an und bietet:

- **Quest starten / zurücksetzen:** laufende Interaktionen und Formulare abbrechen, Cleanup abwarten, ausschließlich Zahlenchaos-Einleitung, Aufgabenstand und Hinweisnutzung löschen und die Interaktion neu aktivieren. Andere Queststände und vorhandene Ausweise bleiben bestehen. Die Welt muss dafür keinen geladenen Brenner oder Lucas enthalten.
- **Schließen:** Menü ohne Fortschrittsänderung verlassen.

Es gibt keinen Platzierungs- oder Konfiguration-löschen-Knopf, da beide Phasen keine Map-Konfiguration benötigen. Der frühere Platzhalterbefehl `/dhsn:quest_number_chaos_start` wird nicht registriert.

## Dialog und Speicherung

Die deutschen Einleitungsseiten bilden Begrüßung, Überlastung des Professors und Hilfsangebot ab. Die Formulierungen sind für die Formularseiten angepasst.

| Aktion | Ergebnis |
| --- | --- |
| NPC ohne Ausweis im Inventar ansprechen | Hinweis im Chat; kein Fortschritt und kein neuer Questlog-Eintrag. |
| Berechtigte Interaktion | Professor dreht sich zum Spieler; seine Idle-Gesten pausieren während des Dialogs. |
| Zurück / Weiter | Einleitungs- beziehungsweise Aufgabenseite wird sofort in der Welt gespeichert. |
| Dialog schließen | Kein automatisches Wiederöffnen; die nächste Interaktion setzt die gespeicherte Seite fort. |
| Hilfe ablehnen | Abschied anzeigen und Einleitungsstand löschen; nach Schließen des Abschieds verschwindet der Questlog-Eintrag. Nächste Interaktion beginnt von vorn. |
| Hilfe zusagen | Zusage speichern; direkt zur Aufgabenerklärung übergehen. Bereits gespeicherte Zusagen aus Phase 1 können ohne Reset durch Ansprechen Brenners fortgesetzt werden. |
| Leere oder nicht ganzzahlige Antwort | Eingabehinweis im selben Formular; Aufgabe bleibt sichtbar. |
| Falsche ganze Zahl | Professor erinnert an die Reserveplätze; weitere Eingaben sind möglich. |
| Richtige Antwort | `solved: true` speichern und Formular schließen. Questlog zeigt den gelösten Aufgabenstand; erneute Interaktion meldet die bereits gelöste Aufgabe. Noch kein Dank, Gesamtabschluss oder ECTS. |
| Welt verlassen oder Reset | Formulare und Listener beenden; Idle-Darstellung wiederherstellen. Keine alten Dialogaktionen dürfen nach dem Reset speichern. |

Gespeichert werden `dhsn:number_chaos_intro_dialog` mit `{ page, accepted }` und `dhsn:number_chaos_task_dialog` mit `{ page, hintUsed, solved }` über World-Dynamic-Properties. `/scriptevent dhsn:progress` zeigt beide Werte. Die allgemeine Map-Bereinigung entfernt sie; sie verändert keine platzierten NPCs. Nach der allgemeinen Bereinigung die Welt wie in [Speicherung.md](../Speicherung.md) beschrieben erneut betreten. Eine ungültige Speicherung wird gemeldet und nicht still überschrieben; der Reset im Setup-Menü bleibt erreichbar.

## Aufgabe und Lucas-Hinweis

Nach der kurzen Erklärung zeigt Brenner die Aufgabe gleichzeitig mit dem Eingabefeld: **90 Studierende, 6 Reserveplätze, 12 Plätze pro Sitzreihe**. Die richtige Anzahl ist **8**. Führende Nullen und Leerzeichen um eine ganze Zahl sind erlaubt; Dezimalzahlen, Vorzeichen, Ausdrücke wie `96/12`, Text wie `8 Reihen` und leere Eingaben werden abgewiesen. Nicht abgesendete Eingaben bleiben nur während desselben Formularversuchs erhalten und werden nach Schließen oder Reload neu eingegeben.

Wer Hilfe möchte, schließt Brenners Dialog und spricht Lucas an. Während die Aufgabe angenommen und ungelöst ist und der Ausweis im Inventar liegt, öffnet sich dessen eigener Dialog mit dem Hinweis auf die spätere geringere ECTS-Belohnung. **Nur „Hinweis ansehen (weniger ECTS)“ setzt die Hinweisnutzung und zeigt die Hilfestellung.** Bloßes Ansprechen oder Schließen des Angebots setzt sie nicht. Lucas erklärt, dass zunächst alle Plätze zusammengezählt und dann auf Reihen mit je zwölf Sitzen verteilt werden müssen. Die fertige Antwort wird nicht genannt.

Bereits angeforderte Hinweise können erneut gelesen werden. `hintUsed` bleibt nach Schließen, falschen Antworten, erneutem Ansprechen und Reload erhalten. Zurück bei Brenner wird die Aufgabenseite fortgesetzt. Nach richtiger Lösung ist der Hinweisdialog nicht mehr verfügbar. Welche ECTS-Zahlen gelten, bleibt der späteren Phase 3 vorbehalten.

Beide NPCs teilen eine Laufzeitsperre gegen parallele Zahlenchaos-Formulare. Ein kleiner Routing-Guard im vorhandenen Erstsemester-Lucas-Listener überlässt die Interaktion während dieser aktiven Aufgabe dem Hinweisdialog, unabhängig von der Registrierungsreihenfolge. Sonst behält Lucas sein bisheriges Verhalten; Erstsemester-Fortschritt wird dabei weder geprüft noch geändert.

Die visuelle Entity-Property `dhsn:number_chaos_talking` pausiert nur die Idle-Animationen. Sie wird beim Laden und nach Gesprächsende zurückgesetzt und ist kein Quest-Checkpoint.

## Prüfungen durch den Nutzer

Agentenseitig sind ausschließlich statische Prüfungen vorgesehen. Folgende Verhaltenstests führt der Nutzer aus:

1. Raum betreten: kein Dialog. Brenner ohne Ausweis ansprechen: nur Hinweis im Chat, kein neuer Fortschritt. Mit Ausweis: Einleitung; der Ausweis bleibt erhalten.
2. Einen Ausweis ohne gespeicherten Erstsemester-Abschluss im Inventar haben: Einleitung ist trotzdem verfügbar. Ein gespeicherter Abschluss ohne Ausweis im Inventar genügt dagegen nicht.
3. Vorwärts und zurück blättern, schließen und erneut ansprechen: gespeicherte Seite wiederherstellen. Ablehnen und erneut ansprechen: von vorn beginnen, keine ECTS erhalten.
4. Zusagen: Erklärung und danach Aufgabe öffnen sich. Welt erneut betreten und Brenner ansprechen: Zusage und Aufgabenseite bleiben erhalten, kein erneuter Einleitungsdialog.
5. Wiederholt schnell interagieren: höchstens ein Dialog und ein Questlog-Eintrag. Nach Gesprächsende und nach erneutem Weltbeitritt Idle-Gesten kontrollieren.
6. Während eines offenen Einleitungsschritts verlassen, Skripte neu laden oder bewusst über das Setup-Menü zurücksetzen: keine doppelten Listener und keine nachträglichen Fortschrittsänderungen durch alte Formulare.
7. Mit zunächst ungeladenem Professor die Welt betreten, danach Raum 120 aufsuchen: Interaktion bleibt verfügbar, kein weiterer NPC wird erzeugt. Normalen Todes-Respawn ebenfalls auf doppelte Dialoge prüfen.
8. Gemeinsamen Kompass zwischen Quests wechseln und Zahlenchaos zurücksetzen: andere Queststände und vorhandene NPCs bleiben erhalten. Allgemeine Map-Bereinigung nur bewusst ausführen; sie löscht auch Fortschritt anderer Quests.
9. Bei sichtbarer Aufgabe leere Eingabe, `8.0`, `96/12`, `8 Reihen` und eine falsche ganze Zahl absenden: passende Rückmeldung, Aufgabe bleibt sichtbar, kein Lösungscheckpoint. `8`, ` 8 ` und `08` jeweils in einem frischen Durchlauf prüfen: gelöst, keine Belohnung.
10. Brenners Dialog schließen, Lucas ansprechen und das Angebot schließen: Hinweisflag bleibt aus. Erneut ansprechen und Hinweis ausdrücklich ansehen: Flag bleibt bei weiteren Versuchen und Reload an; keine Zahl 8 im Hinweisdialog.
11. Lucas-Hinweis vor Annahme und nach richtiger Lösung nicht als Zahlenchaos-Dialog anbieten. Bei einer noch offenen Erstsemester-Lucas-Wiederholung und manuell vorhandenem Ausweis auf genau einen Lucas-Dialog achten.
12. Während Aufgaben- oder Hinweisdialog die Welt verlassen beziehungsweise über das Menü zurücksetzen: alte Formulare bleiben geschlossen, Seiten-/Hinweis-/Lösungsstand passen zur Wiederaufnahme oder zum Reset. Bereits gelöste Aufgaben nach Reload nicht erneut abfragen; noch keine ECTS oder Gesamtabschluss.
