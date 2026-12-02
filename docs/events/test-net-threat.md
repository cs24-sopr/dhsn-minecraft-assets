# Test „Gefahr aus dem Netz“ – Aufbau für die Quest

Datei: [test-net-threat.js](../../behavior_pack/scripts/events/test-net-threat.js) · [Übersicht](../Events.md) · [Quest-Doku](../quests/net-threat-quest.md) (Englisch) · [Anleitung für das Map-Team](../quests/net-threat-quest-map-guide.md)

Ersetzt die Räume 103, 108 und 110, solange das Building-Team sie noch nicht gebaut hat (`project#194`–`#196`). **Er gehört nicht zur ausgelieferten Map.**

Der Testaufbau **baut nur die Räume**. Wo Lovelace steht, wo Mail, Zettel, Monitor, Server und Hebel sind, setzt du selbst mit dem [Setup-Menü](../setup-menu.md), genau wie in der echten Map.

## Testumgebung

- **Flache Welt**, **Abenteuermodus** (wie die Map), **Cheats an**.
- DHSN Behavior Pack und Resource Pack aktiv.
- Empfohlen: Content-Log einschalten (Einstellungen → Creator → Content-Log).

## Starten

1. Auf eine freie, ebene Stelle stellen. Nach Osten müssen ca. 37 Blöcke frei sein, nach Norden und Süden je 6.
2. Ausführen:

   ```text
   /scriptevent dhsn:quest_test_net_threat
   ```

3. Es entsteht, vom Spieler aus nach Osten (+X); alles über dem Boden wird zuerst geleert. Du stehst danach in der Tür von Raum 103.

| Was | Wo (relativ zur Startposition) | Details |
| --- | --- | --- |
| Raum 103 | x 0 bis 11 | Tür nach Westen. Schild „Raum 103 (Start)“. |
| Lovelace | x 8, Mitte | `dhsn:tanaka_yasuko` mit dem Namen „Dozentin (im Menü setzen)“, noch **ohne** Tag der Quest. |
| Kiste mit Studierendenausweis | x 2, Nordseite | Mit Schild. Wird bei jedem Aufbau neu befüllt. |
| Raum 108 | x 11 bis 23 | Tür von 103 aus. Schild „Raum 108“. |
| Arbeitsplatz | x 17 bis 19, Nordseite | Tisch aus Fichtenholz; darauf die **E-Mail** (Papierstapel `dhsn:pile_of_papers_2`, x 17) und der **Zettel** (`dhsn:postit`, x 19). |
| Serverraum 110 | x 23 bis 35 | Tür von 108 aus, Steinboden. Schild „Serverraum 110“. Innen x 24 bis 34. |
| Monitor | x 26, an der Nordwand | `dhsn:server_monitor` |
| Server A–D | x 28, 30, 32, 34, eine Reihe vor der Nordwand | je zwei Blöcke hoch, alle **an**, Schilder davor |
| Firewall-Hebel | x 34, ganz in der Nordecke **hinter Server D** | aus; von der Tür aus kaum zu sehen |

4. Du bekommst den **Kompass „Quest-Setup“**. Im Chat steht, was zu setzen ist. Sind schon Orte gespeichert, steht dort ein Hinweis: dann im Menü **Alles löschen** und neu setzen.
5. „Operation Erstsemester“ gilt in dieser Welt als erledigt (`dhsn:net_threat_requirement_override`), damit man nicht erst die ganze Quest spielen muss. Den Studierendenausweis braucht man trotzdem: Er liegt in der Kiste.

Ein erneuter Aufbau ersetzt das Test-NPC und setzt den Quest-Stand zurück. Den Tag musst du dann im Menü neu setzen („Raum 103: Dozentin (NPC ansehen)“).

## Orte mit dem Setup-Menü setzen

Rechtsklick mit dem Kompass öffnet das Menü (sonst Schleichen + Rechtsklick → „Gefahr aus dem Netz“, oder `/scriptevent dhsn:net_threat_setup`). „Ansehen“ heißt: erst anschauen, dann das Menü öffnen. „Position + Blick“: dort hinstellen, wo Lovelace stehen soll, und dorthin schauen, wohin sie schauen soll.

| Knopf im Menü | Im Testaufbau |
| --- | --- |
| Raum 103: Dozentin (NPC ansehen) | das NPC in Raum 103 |
| Raum 103: Platz der Dozentin (Position + Blick) | z. B. x 8 in der Mitte von 103, Blick zur Tür |
| Raum 108: Platz der Dozentin (Position + Blick) | z. B. x 15 in 108, Blick zum Arbeitsplatz |
| Raum 108: Ausgedruckte E-Mail (ansehen) | Papierstapel auf dem Tisch |
| Raum 108: Passwort-Zettel (ansehen) | Zettel auf dem Tisch |
| Raum 110: Ecke 1 / Ecke 2 (am Boden) | innen in zwei gegenüberliegenden Ecken (x 24 und x 34) |
| Raum 110: Platz der Dozentin (Position + Blick) | z. B. x 25 neben der Tür, Blick zu den Servern |
| Raum 110: Monitor (ansehen) | Monitor an der Nordwand |
| Raum 110: Server A–D (ansehen) | die Server hinter den Schildern |
| Raum 110: Firewall-Hebel (ansehen) | Hebel hinter Server D |

Danach **Aufbau prüfen**: Es muss „Alles gesetzt und geprüft“ erscheinen. Menü schließen, Ausweis aus der Kiste nehmen, zu Lovelace gehen.

## Befehle und Test-Knöpfe

Es gibt nur zwei Befehle, alles andere geht über das Setup-Menü:

| Befehl | Wirkung |
| --- | --- |
| `/scriptevent dhsn:quest_test_net_threat` | Baut den Testaufbau (neu) auf, gibt den Kompass, setzt den Quest-Stand zurück. Setzt keine Orte. |
| `/scriptevent dhsn:net_threat_setup` | Kompass und Setup-Menü. |

| Knopf im Menü | Wirkung |
| --- | --- |
| Quest-Stand anzeigen | Stand im Chat (Aufgabe, Fehler, Hinweise, ECTS bei Abschluss). |
| Quest-Stand zurücksetzen | Server B an, Hebel aus, Lovelace in 103, Lucas geht. |
| Test: zu einer Aufgabe springen | Springt zu einer der sechs Aufgaben oder zu „Abgeschlossen“. |
| Test: Operation Erstsemester überspringen / wieder prüfen | Schaltet die Voraussetzung für diese Welt aus bzw. wieder ein. |

## Lösungen zum Testen

| Aufgabe | Lösung |
| --- | --- |
| Phishing | Merkmale 1, 3, 5, 6 ankreuzen |
| Altes Passwort | `Campus108!` (auch `CampusDual108!`, `CD108!`; Groß-/Kleinschreibung zählt) |
| Neues Passwort | `Nebel-Kr@nich-7!Mos@ik` |
| Caesar | `Phantom` |
| Server | Server B ausschalten |
| Firewall | Hebel hinter Server D umlegen |

## Ablauf und Checkliste

Der Ablauf steht in der [Quest-Doku](../quests/net-threat-quest.md#flow) (Englisch), die Checkliste zum Abhaken im [Map-Guide](../quests/net-threat-quest-map-guide.md#4-testen).
