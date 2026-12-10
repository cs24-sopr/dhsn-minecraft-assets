# Zahlenchaos im Hörsaal einrichten

Phase 1 umfasst Begrüßung, Problembeschreibung und die Entscheidung, Professor Turing zu helfen. Phase 2 erklärt die Matheaufgabe und prüft die Antwort; Lucas bietet im eigenen Dialog einen Hinweis. In Phase 3 bedankt sich Turing und vergibt nach Bestätigung des Abschlussgesprächs **5 bis 10 ECTS**: 10, −2 für Lucas' Hinweis, −1 je falscher Antwort (höchstens −3; siehe [Ects.md](../Ects.md)). Die Quest startet ausschließlich durch Interaktion mit dem vorhandenen Professor, nicht durch Betreten eines Bereichs. Phase 0 (Gemurmel) ist weiterhin nicht implementiert.

## Vorbereitung und Start

- Behavior- und Resource-Pack müssen aktiv sein. Die Änderungen an Turings Darstellung erfordern ein erneutes Betreten der Welt mit beiden aktualisierten Packs.
- Das Map-Team platziert `dhsn:alan_turing` in Raum 120. Der Professor wird nicht erzeugt oder versetzt; für ihn müssen keine Positionen, Blickrichtungen oder Eingangsbereiche konfiguriert werden.
- Für Lucas (`dhsn:ersti_coach`) im Setup-Menü einen Spawnpunkt mit Blickrichtung setzen und anschließend „Quest starten / zurücksetzen“ wählen oder die Welt erneut betreten. Sobald der Spieler Turings Bitte annimmt, erscheint dort ein eigener Quest-Lucas. Nach erfolgreichem Abschluss verschwindet er. Andere Lucas-NPCs übernehmen den Zahlenchaos-Hinweis nicht.
- Einzige Voraussetzung ist `dhsn:studierendenausweis` im Inventar. Sein Besitz gilt als Nachweis für den Abschluss von „Operation Erstsemester“; deren gespeicherter Fortschritt wird nicht zusätzlich geprüft. Der Ausweis wird nicht verbraucht.

Beim Weltbeitritt und Skriptneuladen wird die Interaktion automatisch aktiviert. Ein noch ungeladener Professor verhindert den Start nicht: Der Spieler spricht ihn an, sobald er vor ihm steht. Normale Respawns erzeugen keinen weiteren Durchlauf. Falls mehrere Turing-NPCs platziert sind, teilen sie denselben Weltfortschritt; es gibt keine individuelle Quest pro NPC.

## Gemeinsames Setup-Menü

Als Spieler ausführen:

```text
/scriptevent dhsn:number_chaos_setup
```

Danach den Chat schließen. Der gemeinsame Kompass „Quest-Setup“ wird nur einmal vergeben. Rechtsklick öffnet das zuletzt verwendete Menü, Schleichen und Rechtsklick die Quest-Auswahl. Das Zahlenchaos-Menü zeigt Einleitungs-/Aufgabenstand und Hinweisnutzung an und bietet:

- **Lucas: Position und Blickrichtung:** an den künftigen Spawnpunkt stellen, in die gewünschte Blickrichtung schauen und den Knopf wählen. Exakte Position, Rotation und Dimension werden sofort in der Welt gespeichert. Das Menü zeigt die gespeicherten Werte und markiert den Knopf als gesetzt. Fehlende oder ungültige Konfiguration erscheint als „nicht gesetzt“ und kann ersetzt oder gelöscht werden.
- **Konfiguration löschen:** ausschließlich den Lucas-Spawnpunkt löschen. Quest-Fortschritt, vorhandene NPCs, Ausweise und ECTS bleiben bestehen.
- **Quest starten / zurücksetzen:** zuerst die Lucas-Konfiguration einschließlich Dimension prüfen; bei ungültiger Konfiguration bleiben der aktive Durchlauf und sein Fortschritt bestehen. Anschließend laufende Interaktionen und Formulare abbrechen, Cleanup abwarten, geladene Quest-Lucas-NPCs entfernen, Zahlenchaos-Fortschritt und die gespeicherte Lucas-Identität löschen und die Interaktion neu aktivieren. Der Lucas-Spawnpunkt, andere NPCs und Queststände, vorhandene Ausweise und bereits vergebene ECTS bleiben bestehen. Lucas erscheint erst nach erneuter Zusage bei Turing. Ein neuer Durchlauf kann die Belohnung erneut verdienen. Die Welt muss für den Reset keinen geladenen Turing oder Lucas enthalten.
- **Schließen:** Menü ohne Fortschrittsänderung verlassen.

Der Spawnpunkt liegt getrennt vom Fortschritt als `{ position, rotation, dimensionId }` in `dhsn:number_chaos_lucas_map_layout`. Er übersteht Welt-/Skriptneustarts, Quest-Reset und die allgemeine Map-Bereinigung. Speichern oder Löschen verändert keine laufenden Dialoge und versetzt keinen aktiven Lucas: Jeder Durchlauf nutzt die beim Weltbeitritt oder Reset gelesene Konfiguration. Änderungen gelten beim nächsten Reset oder Weltbeitritt. Ohne gültigen Spawnpunkt kann kein neuer Durchlauf mit Turing begonnen oder zurückgesetzt werden; der Hinweis ohne Ausweis und bereits gespeicherte Abschlüsse bleiben verfügbar. Der frühere Platzhalterbefehl `/dhsn:quest_number_chaos_start` wird nicht registriert.

Lucas trägt das Entity-Tag `dhsn:number_chaos_lucas`. Seine Entity-ID liegt einmal pro Welt in `dhsn:number_chaos_lucas_entity`; nur dieser getaggte Lucas bietet den Hinweis an. Welt-/Skriptneustarts verwenden ihn erneut, statt bei jeder Interaktion einen neuen zu erzeugen. Ist der Spawn-Chunk ungeladen, wird ungefähr einmal pro Sekunde erneut geprüft, ohne Dialoge zu blockieren oder Chunks zu erzwingen. Geladene Duplikate mit dem Quest-Tag werden entfernt; später geladene alte Quest-Lucas-NPCs werden anhand des gespeicherten Fortschritts und der Entity-ID ebenfalls entfernt. Bei bereits angenommenen älteren Spielständen ohne Entity-ID wird Lucas nachgeladen. Nach einer richtigen Antwort bleibt er bis zur endgültigen Bestätigung und erfolgreichen Verbuchung der Belohnung vorhanden.

## Dialog und Speicherung

Die gesprochenen Texte der Phasen 1–3 einschließlich Ablehnung, Fehlermeldung und Lucas-Hinweis entsprechen dem Wortlaut der Quest-Spezifikation und sind auf Formularseiten verteilt. Der Professor heißt weiterhin Alan Turing. Die vorhandenen Knopftexte und ergänzenden Bedienhinweise bleiben erhalten; Lucas' Knopf heißt „Hinweis ansehen“.

| Aktion | Ergebnis |
| --- | --- |
| Turing ohne Ausweis im Inventar ansprechen | Turing nennt den Raum der Studienorganisation für den gespeicherten Studiengang. Ohne gespeicherten Studiengang verweist er auf Lucas. Quest-Fortschritt und Questlog bleiben unverändert. |
| Berechtigte Interaktion | Professor dreht sich zum Spieler; seine Idle-Gesten pausieren während des Dialogs. Vor der Zusage bleibt der Questlog-Eintrag ausgeblendet, auch bei erneutem Ansprechen oder Reload. |
| Zurück / Weiter | Einleitungs-, Aufgaben- beziehungsweise Abschlussseite wird sofort in der Welt gespeichert. |
| Dialog schließen | Kein automatisches Wiederöffnen; die nächste Interaktion setzt die gespeicherte Seite fort. |
| Hilfe ablehnen | Abschied anzeigen und Einleitungsstand löschen; kein Questlog-Eintrag. Nächste Interaktion beginnt von vorn. |
| Hilfe zusagen | Zusage speichern, Questlog-Eintrag erstellen, Quest-Lucas am konfigurierten Punkt erzeugen und direkt zur Aufgabenerklärung übergehen. Bereits gespeicherte Zusagen stellen Questlog und Lucas beim Weltbeitritt oder Reload wieder her. |
| Leere oder nicht ganzzahlige Antwort | Eingabehinweis im selben Formular; Aufgabe bleibt sichtbar. |
| Falsche ganze Zahl | Professor erinnert an die Reserveplätze; weitere Eingaben sind möglich. |
| Richtige Antwort | `solved: true` speichern und unmittelbar Turings Abschlussgespräch öffnen. Ein vorhandener gelöster Phase-2-Spielstand setzt hier ohne Reset fort. |
| Abschlussgespräch schließen | Seite speichern; beim erneuten Ansprechen fortsetzen. Noch keine ECTS. |
| Letzte Seite mit „Abschließen“ bestätigen | ECTS einmalig verbuchen, Quest abschließen, Quest-Lucas und Questlog-Eintrag entfernen. Ungeladener Quest-Lucas wird beim nächsten Laden entfernt. |
| Turing nach Abschluss ansprechen | Kurzer Dank im Chat; kein erneuter Dialog oder weitere Belohnung. |
| Welt verlassen oder Reset | Formulare und Listener beenden; Idle-Darstellung wiederherstellen. Keine alten Dialogaktionen dürfen nach dem Reset speichern. |

Gespeichert werden `dhsn:number_chaos_intro_dialog` mit `{ page, accepted }`, `dhsn:number_chaos_task_dialog` mit `{ page, hintUsed, solved, mistakes }`, `dhsn:number_chaos_final_dialog` mit `{ page, confirmed, completed }` und die Lucas-Entity-ID. Alles liegt in World-Dynamic-Properties. `/scriptevent dhsn:progress` zeigt die Werte. Die allgemeine Map-Bereinigung entfernt Fortschritt, Entity-ID und ECTS, behält aber den Lucas-Spawnpunkt. Bei der anschließenden Wiederaufnahme werden verbleibende getaggte Quest-Lucas-NPCs entfernt; andere platzierte NPCs bleiben erhalten. Danach die Welt wie in [Speicherung.md](../Speicherung.md) beschrieben erneut betreten. Eine ungültige Speicherung wird gemeldet und nicht still überschrieben; nach Setzen einer gültigen Lucas-Konfiguration bleibt der Reset für beschädigten Fortschritt erreichbar.

## Aufgabe und Lucas-Hinweis

Nach der kurzen Erklärung zeigt Turing die Aufgabe gleichzeitig mit dem Eingabefeld: **90 Studierende, 6 Reserveplätze, 12 Plätze pro Sitzreihe**. Die richtige Anzahl ist **8**. Führende Nullen und Leerzeichen um eine ganze Zahl sind erlaubt; Dezimalzahlen, Vorzeichen, Ausdrücke wie `96/12`, Text wie `8 Reihen` und leere Eingaben werden abgewiesen. Nicht abgesendete Eingaben bleiben nur während desselben Formularversuchs erhalten und werden nach Schließen oder Reload neu eingegeben.

Wer Hilfe möchte, schließt Turings Dialog und spricht Lucas an. Während die Aufgabe angenommen und ungelöst ist und der Ausweis im Inventar liegt, öffnet sich dessen eigener Dialog. **Nur „Hinweis ansehen“ setzt die Hinweisnutzung und zeigt die Hilfestellung.** Bloßes Ansprechen oder Schließen des Angebots setzt sie nicht. Lucas wiederholt die gesuchte Reihenzahl sowie die Angaben zu 90 Sitzplätzen, 6 weiteren Plätzen und 12 Sitzen pro Reihe. Die fertige Antwort wird nicht genannt.

Bereits angeforderte Hinweise können erneut gelesen werden. `hintUsed` bleibt nach Schließen, falschen Antworten, erneutem Ansprechen und Reload erhalten und kostet 2 ECTS. Zurück bei Turing wird die Aufgabenseite fortgesetzt. Nach richtiger Lösung ist der Hinweisdialog nicht mehr verfügbar. Jede abgeschickte falsche ganze Zahl kostet 1 ECTS (höchstens 3); eine Eingabe, die keine ganze Zahl ist, zählt nicht. Das Setup-Menü zeigt die Zahl der falschen Antworten.

Beide NPCs teilen eine Laufzeitsperre gegen parallele Zahlenchaos-Formulare. Der Hinweisdialog wird ausschließlich von Zahlenchaos gesteuert. Im vorgesehenen Questablauf ist der Erstsemester-Lucas-Listener bereits vor der Ausgabe des Studentenausweises entfernt; eine questübergreifende Routing-Abfrage ist nicht nötig.

Die visuelle Entity-Property `dhsn:number_chaos_talking` pausiert nur die Idle-Animationen. Sie wird beim Laden und nach Gesprächsende zurückgesetzt und ist kein Quest-Checkpoint.

## Abschluss und einmalige ECTS

Turings dreiseitiges Abschlussgespräch verwendet weiterhin den kurzen Titel „Prof. Dr. Turing“ und den eingebauten Schließen-Knopf. Es gibt keinen zusätzlichen Abbrechen-Knopf. Die letzte Seite zeigt die gewählte Belohnung. Nur „Abschließen“ bestätigt die Übergabe. Das gemeinsame [ECTS-System](../Ects.md) begrenzt den Gesamtstand auf 180; bei 179 kann nur noch 1 ECTS gutgeschrieben werden, bei 180 keine mehr. Auch am Limit wird die Quest abgeschlossen und nicht erneut ausgezahlt.

Die Bestätigung wird vor der Auszahlung gespeichert. Zahlenchaos verwendet unverändert das gemeinsame `addEcts` wie „Auf Wohnungssuche“ und „Schaltalgebra“: Stand vorher lesen, Vergabe versuchen und danach auf eine Gutschrift oder das bereits erreichte Limit prüfen. Erst dann wird `completed: true` gesetzt. Anzeige-/Chatfehler nach einer erfolgreichen Gutschrift verhindern den Abschluss nicht. Eine ausstehende bestätigte Übergabe wird beim Welt-/Skriptstart ohne erneuten Dialog und ohne geladenen Professor versucht. Ein erfolgreicher Abschluss verhindert weitere Vergaben. Wie bei den anderen Quests sind ECTS und Abschlussflag zwei synchrone Schreibzugriffe; ein Fehler beim zweiten Schreiben kann trotz erfolgreicher Gutschrift zu einer erneuten Vergabe führen.

## Prüfungen durch den Nutzer

Agentenseitig sind ausschließlich statische Prüfungen vorgesehen. Folgende Verhaltenstests führt der Nutzer aus:

Für die Lucas-Konfiguration und den Lebenszyklus: Position mit Blickrichtung setzen, Menü erneut öffnen und Werte vergleichen. Bei Reset vor Annahme darf noch kein Lucas erscheinen; erst bei der Zusage genau einer am gespeicherten Ort mit passender Rotation und Dimension. Andere Lucas-NPCs dürfen keinen Zahlenchaos-Hinweis anzeigen und nicht entfernt werden. Bei Reload oder erneutem Weltbeitritt denselben Quest-Lucas statt eines Duplikats verwenden. Bei ungeladenem Spawn-Chunk warten und erst beim Laden spawnen. Beim richtigen Ergebnis und beim bloßen Schließen des Abschlussdialogs bleibt Lucas; erst bei erfolgreichem Abschluss verschwindet er, auch nach verzögertem Laden seines Chunks. Reset entfernt ihn und bewahrt den Spawnpunkt. Geänderte oder gelöschte Konfiguration darf einen aktiven Durchlauf nicht versetzen; geänderte Werte gelten nach Reset oder Weltbeitritt. Fehlende/ungültige Konfiguration muss einen Reset vor Änderungen am aktiven Durchlauf ablehnen; gespeicherte Abschlüsse bleiben abgeschlossen. Eine allgemeine Map-Bereinigung nur ausdrücklich und bewusst ausführen; der Spawnpunkt muss dabei erhalten bleiben.

1. Raum betreten: kein Dialog. Turing ohne Ausweis ansprechen. Der Hinweis nennt Raum 113 für Informatik und NIIA und Raum 114 für die übrigen Studiengänge. Ohne gespeicherten Studiengang verweist Turing auf Lucas. Quest-Fortschritt und Questlog bleiben unverändert. Eingebauten Schließen-Knopf, erneute Interaktion und Wiederherstellung seiner Idle-Gesten prüfen. Beim Ansprechen mit Ausweis erscheint die Einleitung und der Ausweis bleibt erhalten.
2. Einen Ausweis ohne gespeicherten Erstsemester-Abschluss im Inventar haben: Einleitung ist trotzdem verfügbar. Ein gespeicherter Abschluss ohne Ausweis im Inventar genügt dagegen nicht.
3. Vorwärts und zurück blättern, schließen und erneut ansprechen: gespeicherte Seite wiederherstellen, kein Questlog-Eintrag vor der Zusage, auch nach erneutem Weltbeitritt oder Reload. Ablehnen und erneut ansprechen: von vorn beginnen, kein Questlog-Eintrag und keine ECTS.
4. Zusagen: Erst jetzt erscheint der Questlog-Eintrag; Erklärung und danach Aufgabe öffnen sich. Welt erneut betreten und Turing ansprechen: Questlog-Eintrag, Zusage und Aufgabenseite bleiben erhalten, kein erneuter Einleitungsdialog.
5. Wiederholt schnell interagieren: höchstens ein Dialog und ein Questlog-Eintrag. Nach Gesprächsende und nach erneutem Weltbeitritt Idle-Gesten kontrollieren.
6. Während eines offenen Einleitungsschritts verlassen, Skripte neu laden oder bewusst über das Setup-Menü zurücksetzen: keine doppelten Listener und keine nachträglichen Fortschrittsänderungen durch alte Formulare.
7. Mit zunächst ungeladenem Professor die Welt betreten, danach Raum 120 aufsuchen: Interaktion bleibt verfügbar, kein weiterer Professor wird erzeugt. Bei angenommener Quest wird der eigene Lucas wiederverwendet oder nachgeladen. Normalen Todes-Respawn ebenfalls auf doppelte Dialoge und Lucas-NPCs prüfen.
8. Gemeinsamen Kompass zwischen Quests wechseln und Zahlenchaos zurücksetzen: andere Queststände und fremde NPCs bleiben erhalten; nur Quest-Lucas wird entfernt. Allgemeine Map-Bereinigung nur bewusst ausführen; sie löscht auch Fortschritt anderer Quests.
9. Bei sichtbarer Aufgabe leere Eingabe, `8.0`, `96/12`, `8 Reihen` und eine falsche ganze Zahl absenden: passende Rückmeldung, Aufgabe bleibt sichtbar, kein Lösungscheckpoint. `8`, ` 8 ` und `08` jeweils in einem frischen Durchlauf prüfen: gelöst und Abschlussgespräch, noch keine ECTS vor dessen Bestätigung.
10. Turings Dialog schließen, Lucas ansprechen und das Angebot schließen: Hinweisflag bleibt aus. Erneut ansprechen und Hinweis ausdrücklich ansehen: Flag bleibt bei weiteren Versuchen und Reload an; keine Zahl 8 im Hinweisdialog.
11. Nach regulärem Abschluss von Operation Erstsemester den Lucas-Hinweis während der angenommenen, ungelösten Zahlenchaos-Aufgabe prüfen. Vor Annahme und nach richtiger Lösung darf er nicht als Zahlenchaos-Dialog angeboten werden.
12. Während Aufgaben-, Hinweis- oder Abschlussdialog die Welt verlassen beziehungsweise über das Menü zurücksetzen: alte Formulare bleiben geschlossen, Seiten-/Hinweis-/Lösungs-/Abschlussstand passen zur Wiederaufnahme oder zum Reset. Bereits gelöste Aufgaben nach Reload nicht erneut abfragen.
13. Abschlussgespräch auf jeder Seite schließen und erneut öffnen: gespeicherte Seite, keine vorzeitigen ECTS. Letzte Seite bestätigen: ohne Hinweis und Fehler +10 ECTS, mit Lucas-Hinweis +8, mit Hinweis und 3 oder mehr falschen Zahlen +5 (unterhalb des Gesamtlimits); die letzte Seite zeigt denselben Wert. Questlog-Eintrag verschwindet.
14. Nach Abschluss wiederholt interagieren und Welt/Skripte neu laden: Quest bleibt abgeschlossen, nur kurze Bestätigung, keine weiteren ECTS. Einen zuvor gelösten Phase-2-Spielstand ebenfalls ohne Reset abschließen.
15. Am ECTS-Limit von 179 beziehungsweise 180 abschließen: Begrenzung auf 180 und trotzdem endgültiger Abschluss. ECTS und Abschlussflag mit den Inspektionsbefehlen vergleichen.
16. Eine ausstehende bestätigte Übergabe im eigenen Testaufbau prüfen: nach fehlgeschlagener Gutschrift beim nächsten Beitritt oder Ansprechen erneut versuchen; ein bereits gespeicherter Gesamtabschluss verhindert weitere Vergaben. Agentenseitig werden keine Fehler injiziert oder Verhaltenstests ausgeführt.
17. Abgeschlossene Quest ausdrücklich zurücksetzen: vorhandene ECTS und Lucas-Konfiguration bleiben erhalten, alle drei Dialogstände und die Lucas-Entity-ID werden gelöscht. Ein erneuter vollständiger Durchlauf darf die Belohnung erneut verdienen.
