# Anleitung: „Gefahr aus dem Netz“ in die echte Map einbauen

Für das Team, das die Quest in die fertige Map einbaut. Du brauchst **keine Programmierkenntnisse**: Alle Orte trägst du im Spiel mit dem **Setup-Menü** ein, es wird keine Datei bearbeitet. Du brauchst Zugriff auf die Map (Kreativ, Cheats an, die Packs aktiv).

Datei: [net-threat-setup.js](../../behavior_pack/scripts/quests/net-threat-setup.js) · Hintergrund: [net-threat-quest.md](net-threat-quest.md) (Englisch), [setup-menu.md](../setup-menu.md) (das gemeinsame Menü)

**Wichtig:** Das Menü speichert alles **in der Welt** (`dhsn:net_threat_map_layout`). Die Orte reisen also mit der Map-Datei mit und überstehen `/scriptevent dhsn:map_cleanup`. Wird die Map später durch eine neue Datei ersetzt, müssen die Orte neu gesetzt werden.

## Ablauf der Quest

| Schritt | Raum | Spieler |
| --- | --- | --- |
| 1 | 103 | Geht zu Frau Prof. Dr. Ada Lovelace. Sie erzählt vom Angriff auf Campus Dual und fragt, ob er hilft. |
| 2 | 103 → 108 | Nimmt an und drückt „Auf nach Raum 108!“. Erst dann wird der Bildschirm kurz schwarz und Lovelace steht in Raum 108. Der Ersti-Coach Lucas taucht auf und läuft mit (Rechtsklick auf ihn = Hinweis). |
| 3 | 108 | Findet die ausgedruckte E-Mail und den Zettel mit dem Passwort-Hinweis und beantwortet bei Lovelace vier Fragen: Phishing, altes Passwort, neues Passwort, Caesar. |
| 4 | 108 → 110 | Nach „Auf zum Serverraum!“ geht Lovelace in den Serverraum vor (Bildschirm schwarz). |
| 5 | 110 | Netzwerkübersicht am Monitor lesen, Server B ausschalten, den versteckten Firewall-Hebel umlegen. |
| 6 | 110 → 103 | ECTS, großer Titel „Geschafft!“, im Questlog kurz „abgeschlossen“. Lovelace steht wieder in 103, Lucas geht. |

## 1. Vorbereitung: was in der Map stehen muss

| Was | Anforderung |
| --- | --- |
| Raum 103 | Platz der Dozentin. Die Quest startet, wenn man ihr auf etwa **4 Blöcke** nahekommt (nicht schon an der Tür: in 103 steht auch die Lampe der Schaltalgebra). |
| Raum 108 | Ein Arbeitsplatz mit der **ausgedruckten E-Mail** (irgendein Block, z. B. ein Papierstapel) und einem **Zettel** (z. B. `dhsn:postit`) „unter der Tastatur“. Platz für Lovelace. |
| Serverraum 110 | Ein Raum mit **einem Stockwerk**: ein **Monitor** (z. B. `dhsn:server_monitor`), die vier **Server** `dhsn:server_a` bis `dhsn:server_d` (je zwei Blöcke hoch, am besten an), ein **Hebel** als Firewall-Schalter, **versteckt** (nicht direkt neben dem Monitor). Platz für Lovelace. |
| Dozentin | Ein NPC `dhsn:ada_lovelace` (das Asset von Lovelace, `#133`). Den Namen „Prof. Dr. Ada Lovelace“ setzt die Quest. |
| Lucas | Nichts zu tun: Die Quest holt ihn selbst dazu und schickt ihn am Ende wieder weg. |

Die Map läuft im **Abenteuermodus**, alles muss in **einer Dimension** liegen. Die Server lassen sich außerhalb der Quest weiter per Rechtsklick schalten; nur während die Quest läuft, sperrt sie sie.

## 2. Menü öffnen

```text
/scriptevent dhsn:net_threat_setup
```

Du bekommst den **Kompass „Quest-Setup“**, und das Menü öffnet sich, sobald der Chat zu ist. Rechtsklick mit dem Kompass öffnet wieder das zuletzt geöffnete Menü, **Schleichen + Rechtsklick** wählt die Quest. Jeder Klick speichert sofort; danach schließt sich das Menü, das Ergebnis steht gelb im Chat. Oben im Menü stehen die Punkte, die noch fehlen (✘), darunter die erledigten (✔). Für den nächsten Punkt den Kompass wieder benutzen.

## 3. Orte setzen

Stell dich hin, öffne das Menü, klick den Knopf. „Ansehen“ heißt: erst den Block oder NPC anschauen (höchstens 10 Blöcke entfernt), dann das Menü öffnen. „Position + Blick“ heißt: dort hinstellen, wo Lovelace stehen soll, und dorthin schauen, wohin sie schauen soll.

| Knopf | So geht’s |
| --- | --- |
| Raum 103: Dozentin (NPC ansehen) | Das NPC ansehen. Nur `dhsn:ada_lovelace` wird angenommen. Es bekommt den Tag `dhsn:net_threat_lecturer`, ein früheres verliert ihn. |
| Raum 103: Platz der Dozentin (Position + Blick) | Wo sie vor und nach der Quest steht. Sie geht sofort dorthin. |
| Raum 108: Platz der Dozentin (Position + Blick) | Wo sie während der Fragen steht, z. B. neben dem Arbeitsplatz. |
| Raum 108: Ausgedruckte E-Mail (ansehen) | Den Block ansehen, der die Mail ist. **Jeder Block** geht, auch einer ohne Kollision (Papierstapel). |
| Raum 108: Passwort-Zettel (ansehen) | Den Zettel ansehen. Auch hier geht jeder Block. |
| Raum 110: Ecke 1 (am Boden) | In eine Ecke des Serverraums stellen, auf dem Boden, innerhalb der Wände. |
| Raum 110: Ecke 2 (gegenüber, am Boden) | In die **gegenüberliegende** Ecke stellen. Der Bereich reicht von 1 Block unter den Füßen bis 3 darüber. Wer ihn in Aufgabe 5 betritt, wird von Lovelace angesprochen. |
| Raum 110: Platz der Dozentin (Position + Blick) | Wo sie im Serverraum steht. |
| Raum 110: Monitor (ansehen) | Den Monitor ansehen (jeder Block geht). |
| Raum 110: Server A / B / C / D (ansehen) | Jeden Server ansehen (oberer oder unterer Block). Nur der Server mit dem passenden Buchstaben wird angenommen. **B** ist der, den der Spieler ausschalten muss. |
| Raum 110: Firewall-Hebel (ansehen) | Den versteckten Hebel ansehen. |
| Aufbau prüfen | Zeigt, was fehlt, und prüft: richtige Server und Hebel an ihren Plätzen, Platz der Dozentin in 110 und alles vom Serverraum liegt im Bereich, die anderen Plätze außerhalb, genau ein NPC mit dem Tag. |
| Quest-Stand zurücksetzen | Löscht den Fortschritt: Server B an, Hebel aus, Lovelace zurück nach 103, Lucas geht. Schon vergebene ECTS bleiben. |
| Alles löschen | Löscht alle Orte (mit Rückfrage). Der Tag an Lovelace bleibt. |
| Quest-Stand anzeigen | Zeigt im Chat: Aufgabe, Fehler, Hinweise, ECTS bei Abschluss, was fehlt, Dozentin, Voraussetzung. |
| Test: zu einer Aufgabe springen | Nur zum Testen: springt zu einer Aufgabe (Mail und Zettel gelten als gelesen, Lovelace steht im passenden Raum). |
| Test: Operation Erstsemester überspringen / wieder prüfen | Nur zum Testen: Die Voraussetzung gilt für diese Quest als erfüllt (der Ausweis wird weiter geprüft). |

Sind alle 12 Werte gesetzt, ist die Quest **sofort aktiv** (oben im Menü grün).

## 4. Testen

Abenteuermodus, Content-Log an (Einstellungen → Creator). Vorher im Menü **Quest-Stand zurücksetzen** und **Aufbau prüfen**. Ein Studierendenausweis: `/give @s dhsn:studierendenausweis`. Ohne fertiges „Operation Erstsemester“ startet die Quest nicht; zum Ausprobieren im Menü **Test: Operation Erstsemester überspringen** (gilt nur für diese Quest; derselbe Knopf schaltet es zurück, `dhsn:map_cleanup` löscht es auch).

**Ohne fertige Map üben** (z. B. in einer flachen Testwelt): `/scriptevent dhsn:quest_test_net_threat` baut die drei Räume und gibt den Kompass. Die Orte setzt du dort genauso mit dem Menü. Details und Lösungen: [test-net-threat.md](../events/test-net-threat.md).

| # | Prüfen | Erwartung |
| --- | --- | --- |
| 1 | Zu Lovelace ohne Ausweis (bzw. ohne „Operation Erstsemester“) | Nur ein Hinweis, keine Quest. |
| 2 | In 103 am anderen Ende des Raums | Lovelace spricht nicht (erst in ihrer Nähe). |
| 3 | Ablehnen, später wieder hingehen | Sie fragt erneut. |
| 4 | Annehmen | Lovelace bleibt in 103, bis „Auf nach Raum 108!“ gedrückt ist. Dann Bildschirm kurz schwarz, Lovelace in 108, Lucas taucht auf und läuft mit (auch durch Türen und über Treppen). Questlog mit Ziel 1. |
| 5 | Lovelace ansprechen, bevor Mail bzw. Zettel gelesen sind | Sie bittet, erst zu suchen. |
| 6 | Mail lesen, falsche Merkmale | „Sie haben bereits *n* Elemente korrekt erkannt“; *n* = richtig angekreuzte. |
| 7 | Rechtsklick auf Lucas | Hinweis zur aktuellen Aufgabe. Nur der Hinweis zur Caesar-Aufgabe kostet ECTS (−2). |
| 8 | Passwort falsch geschrieben (`campus108!`), dann `1`, dann richtig | Falsch, Abbruch ohne Fehler, richtig. |
| 9 | Neues Passwort: falsche Wahl, dann richtige | Erklärung, nochmal; dann lange Erklärung. |
| 10 | Caesar falsch, dann richtig | Lovelace bleibt in 108, bis „Auf zum Serverraum!“ gedrückt ist; dann Bildschirm schwarz, Lovelace in 110. |
| 11 | Server vor Aufgabe 5 anklicken | Gesperrt, Hinweis. |
| 12 | 110 betreten | Lovelace erklärt die Aufgabe. |
| 13 | Monitor, Server A, dann B | Übersicht; A bleibt an („Oh nein …“); B geht aus. |
| 14 | Firewall-Hebel umlegen | Abschluss, ECTS (10 bis 30, fehlerfrei 30). Nach dem Schließen des Dialogs: Titel „Geschafft!“ mit „Gefahr aus dem Netz · +N ECTS“, im Questlog 10 s „Gefahr aus dem Netz abgeschlossen“, dann weg; das ECTS-Label über der XP-Leiste stimmt. Lovelace wieder in 103, Lucas weg. |
| 15 | Danach Server anklicken | Sie lassen sich wieder frei schalten. |
| 15a | Mit einem Fehler (z. B. bei der Phishing-Mail) abgeschlossen: Lovelace in 103 ansprechen | Angebot „Nachprüfung: Phishing-Mail (+1 ECTS)“ (je Fehler 1, bis zu 5). Falsch: keine ECTS, später nochmal. Richtig: die fehlenden ECTS, nach dem Schließen Titel „Bestanden!“. Danach kein Angebot mehr für diese Aufgabe. |
| 16 | Mittendrin Welt verlassen und neu betreten | Stand bleibt, Lovelace und Lucas am richtigen Ort. |

Alles Weitere geht über das Menü, die Quest hat keine eigenen Befehle: **Quest-Stand anzeigen**, **Quest-Stand zurücksetzen**, **Test: zu einer Aufgabe springen**.

## 5. Testaufbau nicht mitliefern

Der Befehl `dhsn:quest_test_net_threat` **baut Test-Räume** und überschreibt dabei alle Blöcke an der Stelle, an der man steht. In der echten Map darf er nie laufen. Lösch dafür `behavior_pack/scripts/events/test-net-threat.js` und die Import-Zeile dazu in `behavior_pack/scripts/main.js`.

Das Setup-Menü darf bleiben. Du kannst `quests/net-threat-setup.js` samt Import auch löschen, wenn alles fertig ist; die gespeicherten Orte gelten weiter.

## 6. Map sauber ausliefern

1. Stand zurücksetzen: im Menü **Quest-Stand zurücksetzen** (Server B an, Hebel aus, Lovelace in 103, Lucas weg).
2. Alles andere Gespeicherte (Fortschritt, Testdaten, übersprungene Voraussetzung) löschen, die Orte aus dem Menü bleiben: `/scriptevent dhsn:map_cleanup confirm`.
3. Prüfen: `/scriptevent dhsn:progress` zeigt `dhsn:net_threat_map_layout`; das Menü zeigt kein ✘.
4. Welt neu betreten. Wenn möglich: frische Kopie der Map als neuer Spieler öffnen und die Quest einmal durchspielen.

## 7. Wenn etwas nicht klappt

Content-Log einschalten, dort stehen Skriptfehler.

| Problem | Ursache |
| --- | --- |
| Lovelace spricht nicht | Layout unvollständig (Menü zeigt ✘), kein NPC mit Tag, oder man ist nicht nah genug an ihrem Platz in 103. „Aufbau prüfen“. |
| Lovelace heißt „Tanaka Yasuko“ / steht am falschen Ort | Sie hat den Tag nicht, oder ihr Platz ist nicht geladen. Im Menü „Raum 103: Dozentin (NPC ansehen)“; sie geht hin, sobald der Bereich geladen ist. |
| Server B geht nicht aus / A geht aus | Server falsch gesetzt (Buchstabe), oder die Sperre greift im Spiel nicht. „Aufbau prüfen“; sonst dem Coding-Team melden. |
| Lucas bleibt hängen | Ist er mehr als 20 Blöcke weg, setzt ihn die Quest neben den Spieler. |
| Hebel zählt nicht | Er war schon an: einmal aus- und wieder einschalten. |
| Gelbe Meldung „Fehler bei „…““ im Chat | Ein Knopf im Menü ist fehlgeschlagen, z. B. weil der Block zu weit weg war. Näher hingehen und erneut klicken. |

## 8. Was noch Platzhalter ist

Nicht deine Aufgabe, aber gut zu wissen:

- **ECTS:** 10 bis 30 (Grundwert 10, dazu Phishing 5, altes Passwort 3, neues Passwort 4, Caesar 5, Server 3; −1 je Fehler, Lucas' Caesar-Hinweis −2; siehe [Ects.md](../Ects.md)). Fehlende ECTS kann man nach der Quest per Nachprüfung bei Lovelace holen.
- **Texte**, die nicht in der Quest-Beschreibung stehen (z. B. Lucas’ Begrüßung).
