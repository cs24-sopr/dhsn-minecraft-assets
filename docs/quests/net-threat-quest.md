# Quest "Gefahr aus dem Netz"

Source: [behavior_pack/scripts/quests/net-threat-quest.js](../../behavior_pack/scripts/quests/net-threat-quest.js) (flow) and [net-threat-logic.js](../../behavior_pack/scripts/quests/net-threat-logic.js) (puzzles) · Setup menu: [net-threat-quest-map-guide.md](net-threat-quest-map-guide.md) (German) · Test setup: [test-net-threat.md](../events/test-net-threat.md) (German) · Ticket: `dhsn-minecraft-assets#142` · Rooms: `project#194` (103), `project#195` (108), `project#196` (110) · Assets: `#133` (lecturer), `#135` (servers), `#136` (note), `#137` (monitor)

A quest of the study program Informatik about IT security. The lecturer Prof. Dr. Ada Lovelace (in the story team's description still "Miriam Dewehn"; renamed by decision of 30.11.2026) investigates an attack on the university portal Campus Dual. The player solves six tasks: phishing mail, old password, new password, Caesar cipher, unknown server, firewall. The Ersti-Coach Lucas comes along and gives hints.

The dialog texts come from the quest description of the story team. They are adapted to the rooms (103 → 108 → 110) and to the decisions of the plan: lecturers say "Sie", Lucas says "du", the person who fell for the mail is "der Mitarbeitende". Texts that are not in the description are marked in `TEXTS`. All chat output is **yellow**.

## Contents

- [Flow](#flow)
- [Tasks and answers](#tasks-and-answers)
- [Lucas](#lucas)
- [ECTS](#ects)
- [Retake after the quest](#retake-after-the-quest)
- [Places and setup menu](#places-and-setup-menu)
- [Servers and firewall lever](#servers-and-firewall-lever)
- [Requirement](#requirement)
- [Progress storage](#progress-storage)
- [Commands](#commands)
- [Testing](#testing)
- [Known limitations](#known-limitations)

## Flow

| Phase | Room | Player | Script |
| --- | --- | --- | --- |
| Start | 103 | comes near Lovelace (4 blocks around her place) | Checks the [requirement](#requirement). Then two pages: the incident, and the question whether the player wants to help. Declining saves nothing; she asks again next time. |
| Accepted | 103 → 108 | accepts | Lovelace explains the phishing mail and says "Treffen Sie mich dort" (room 108). Only after the button "Auf nach Raum 108!" (or closing the page) the screen fades to black and she stands at her place in 108; Lucas appears next to the player, says hello and follows. Questlog: goal 1. |
| 1 Phishing | 108 | finds the printed mail, answers at Lovelace | Right-clicking the mail block shows the mail. At Lovelace: a form with the mail and 7 check boxes. Before the mail was read, Lovelace asks to find it. |
| 2 Old password | 108 | reads the note, answers at Lovelace | Right-clicking the note shows "Portal + Raum + !" (readable from task 1 on, so one visit to the desk is enough). Text input; "1" cancels. |
| 3 New password | 108 | chooses at Lovelace | Five buttons; a wrong one is explained, then the choice again. The right one is explained on five pages. |
| 4 Caesar | 108 | types the solution | Text input. Then Lovelace explains and says she goes ahead to the server room; only after the button "Auf zum Serverraum!" (or closing the page) the screen fades to black and she stands in 110. Entering 110 before that does not start her greeting. |
| 5 Server | 110 | enters 110, reads the monitor, switches off server B | Entering 110 the first time: Lovelace explains. The monitor shows the network overview. A, C, D stay on ("Oh nein …"); B goes off. |
| 6 Firewall | 110 | finds the hidden lever | Switching the lever on counts (a real change from off to on). |
| End | 110 → 103 | reads the last pages | ECTS and "Quest abgeschlossen" in the chat. After the dialog is closed, like the other quests: the big title "Geschafft!" with "Gefahr aus dem Netz · +N ECTS" and a sound (left out when `ects.js` shows a new academic title), the questlog shows "Gefahr aus dem Netz abgeschlossen" for 10 seconds; the ECTS label above the XP bar is sent again (`refreshEctsLabel`, because the HUD misses its update while a form is open). Black screen: Lovelace is back in 103, Lucas leaves. |

- **No failure:** every answer can be repeated. The player can walk away at any time and go on later; nothing is lost (also after leaving the world).
- **Mail, note, monitor before their time:** a neutral chat line ("Ein Stapel Papier …"), so nobody can read ahead.
- **After the quest:** Lovelace says a short line; no more ECTS.

## Tasks and answers

All in [net-threat-logic.js](../../behavior_pack/scripts/quests/net-threat-logic.js), without `@minecraft/server`.

| Task | Right answer | Wrong answer |
| --- | --- | --- |
| Phishing | exactly features 1, 3, 5, 6 (sender, link, credentials via link, time pressure) | "Sie haben bereits *n* Elemente korrekt erkannt": *n* counts only the right features that are ticked (0–4). Wrongly ticked ones are not counted or named, so the number does not give the solution away. |
| Old password | `Campus108!`, `CampusDual108!` or `CD108!`, **exactly** (upper and lower case count, like a real password); spaces around are ignored | `1` cancels without counting as a mistake. |
| New password | `Nebel-Kr@nich-7!Mos@ik` (4th of 5) | own explanation for each of the other four |
| Caesar | `PHANTOM` (from `SKDQWRP`, shift 3); case and spaces do not matter | "Das ist leider noch nicht ganz korrekt …" |
| Server | server B ("PhantomWarHier: extern") | A, C, D stay on |
| Firewall | the hidden lever switched on | — |

Text changes against the description (see the plan): "drei" → "fünf" password suggestions; "Mosaik" → "Mos@ik"; "PharnomWarHier" → "PhantomWarHier"; Lucas' Caesar hint says "zurückgehen"; "Gib …" → "Geben Sie …" in Lovelace's input hint.

## Lucas

Lucas (`dhsn:ersti_coach`, the Ersti-Coach of "Operation Erstsemester"; name tag and dialog title "Lucas (mit c)"; the reconcile sets the name again, because an NPC entity sets its default name "NPC" shortly after spawning) is spawned next to the player when the quest is accepted and gets the tag `dhsn:net_threat_lucas`. He follows with the follow behavior the entity already has (`dhsn:start_following`, follows players with the tag `dhsn:lucas_follow_target`). If he is more than 20 blocks away (stuck), the script puts him next to the player. At the end, after a reset or cleanup he is removed and the follow tag is taken from the player again (only if this quest gave it; "Operation Erstsemester" uses the same tag).

Lucas carries the tag `dhsn:net_threat_lucas`. "Operation Erstsemester" uses the same entity type; since #194 it removes no other coaches, so this Lucas is left alone. It selects its own Lucas only while it runs, before this quest can start.

Right-clicking Lucas: in tasks 1, 2 and 4 the hint of the description ("Hilfestellung Lucas"); only the Caesar hint (task 4) costs ECTS (−2). In the other tasks a short line without effect.

## ECTS

**10 to 30 ECTS** (story team, `dhsn-minecraft-assets#193`, see [docs/Ects.md](../Ects.md), German): `BASE_ECTS = 10` for finishing, plus per task its maximum minus 1 per wrong answer (at most the cap) and minus the hint cost (`TASK_ECTS` in `net-threat-logic.js`):

| Task | Max | Deductions |
| --- | --- | --- |
| Phishing | 5 | −1 per wrong submit, at most −5 |
| Old password | 3 | −1 per wrong password, at most −3 ("1" cancels and does not count) |
| New password | 4 | −1 per wrong choice, at most −4 |
| Caesar | 5 | −2 for Lucas' hint; −1 per wrong answer, at most −3 |
| Server | 3 | −1 per wrong server clicked, at most −3 |
| Firewall and finishing | 10 | none |

Lucas' hints for phishing and the old password are free. Given once; `rewarded` is saved only after the ECTS count really went up, otherwise the reconcile tries again. Example: one mistake in the phishing task and Lucas' Caesar hint give 10 + 4 + 3 + 4 + 3 + 3 = **27**.

Saves rewarded under the old rules (2 per task, 6 to 12) get no ECTS afterwards: on the first read their `ectsGiven` is set to the grade of the new rules and `ectsScheme` to 2. Retakes then give the missing points of the new rules.

## Retake after the quest

After the quest, Lovelace in room 103 offers a **retake ("Nachprüfung")** of every task that gave less than its maximum (a mistake or the Caesar hint). Not in the quest description.

| Task | Retake question |
| --- | --- |
| Phishing mail | the mail and the 7 boxes, as in the task |
| Old password | text field; the note "Portal + Raum + !" is shown |
| New password | the five passwords as buttons |
| Encrypted message | text field with the encrypted message |
| Unknown connection | the network overview, servers A–D as buttons |

The firewall task cannot lose ECTS, so it has no retake.

- **Right on the first answer:** the task counts in full (`retaken`), the missing ECTS are given. After the dialog is closed: the ECTS label is sent again and the title "Bestanden!" with "Nachprüfung · +N ECTS" (the missing points of that task, up to 5) appears (left out when `ects.js` shows a new academic title).
- **Wrong:** no ECTS; the retake can be tried again any time.
- When every task counts in full, Lovelace only says "Schön, Sie wiederzusehen!".
- ECTS are never given twice: `ectsGiven` holds what was given; a retake gives the grade minus `ectsGiven`. If giving fails, the reconcile tries again.

## Places and setup menu

No coordinates in the code: everything is set with the setup menu (`/scriptevent dhsn:net_threat_setup`, compass "Quest-Setup", see [setup-menu.md](../setup-menu.md)). Step by step for the map team: [net-threat-quest-map-guide.md](net-threat-quest-map-guide.md) (German).

| Value (`dhsn:net_threat_map_layout`) | Menu button |
| --- | --- |
| tag `dhsn:net_threat_lecturer` on the NPC (not in the layout) | Raum 103: Dozentin (NPC ansehen); only `dhsn:ada_lovelace`, the asset of Lovelace (`#133`) |
| `lecturer_home`, `lecturer_office`, `lecturer_server_room` | Platz der Dozentin in 103 / 108 / 110 (position + view) |
| `mail`, `note` | Ausgedruckte E-Mail, Passwort-Zettel: **any block** the player looks at, also without collision (e.g. `dhsn:pile_of_papers_2`, `dhsn:postit`) |
| `server_room` (+ `server_room_corners`) | Raum 110: Ecke 1 / 2 (floor level; 1 below to 3 above the feet) |
| `monitor` | any block |
| `server_a` … `server_d` | the server block of that letter (`dhsn:server_a` …) |
| `lever` | a lever |

- The quest is active as soon as all 12 values are set. "Aufbau prüfen" checks the block types, that the room 110 places are inside the server room and the others outside, and that exactly one NPC carries the lecturer tag.
- **Lovelace's place:** 103 before and after the quest, 108 in tasks 1–4, 110 in tasks 5–6. She changes the room only after the button of her last page (saved as `lecturerAt`), not as soon as the task changes. A reconcile every second moves her there if she is loaded and more than 1.5 blocks away, and gives her the name "Prof. Dr. Ada Lovelace" (the asset is called "Tanaka Yasuko").
- **Start area:** 4 blocks around her place in 103, not the whole room, because room 103 is also the lamp room of "Schaltalgebra" (players there should not be greeted).

## Servers and firewall lever

Outside the quest, `server.js` (asset team) switches a server on every right-click; this stays so. **While the quest runs**, the quest cancels every click on servers A–D (both blocks of each server), so `server.js` does not switch them; in task 5 the quest switches server B off itself. `server.js` is not changed.

At the start of task 5 the quest switches all four servers on and the firewall lever off (in case someone played with them before). A reset switches server B on and the lever off.

## Requirement

Shared with other study quests in [util/student-id.js](../../behavior_pack/scripts/util/student-id.js): "Operation Erstsemester" is finished (Frau Humboldt's dialog confirmed) **and** the player carries the student ID (`dhsn:studierendenausweis`). Otherwise Lovelace says what is missing. Checking both means nobody can skip "Operation Erstsemester", and a lost student ID can later be replaced at the study office (logic still to come).

For tests, the setup menu button "Test: Operation Erstsemester überspringen" skips "Operation Erstsemester" for this world (the ID is still needed); the same button checks it again. The test setup sets it.

## Progress storage

In the world (the map), once per world (single player), see [Speicherung](../Speicherung.md) (German):

| Property | Content | Cleanup |
| --- | --- | --- |
| `dhsn:quest_net_threat` | `{ phase, mistakes, hints, readMail, readNote, greetedServerRoom, lecturerAt, rewarded, ectsGiven, ectsScheme, retaken }`; `ectsGiven` = ECTS given so far (older saves without it count the grade without retakes), `ectsScheme` = 2 for the ECTS rules of #193 (see [ECTS](#ects)), `retaken` = passed retakes; `lecturerAt` is the room Lovelace stands in (`home`, `office`, `serverRoom`); `phase` is the current task or `done`; none = not started | deleted |
| `dhsn:net_threat_map_layout` | places from the setup menu | **kept** |
| `dhsn:net_threat_requirement_override` | "Operation Erstsemester" skipped (test) | deleted |

Derived, not saved: Lovelace's place, Lucas, the questlog entry, which servers are blocked. A reconcile every 20 ticks and on world load brings them in line with the saved state, and gives pending ECTS.

Interrupted room changes are resumed: if the world is reloaded while the page with "Auf nach Raum 108!", "Auf zum Serverraum!" or the farewell is open, the task is saved but Lovelace has not moved yet. After the farewell the reconcile sends her home (Lucas leaves) as soon as no dialog is open; for the other two she shows that page again the next time she is talked to and then goes. Without a layout (e.g. after "Alles löschen") Lucas leaves as well.

## Commands

Everything is done in the setup menu (decision of the user, 30.11.2026); the quest has no commands of its own. Only two commands remain, to get there:

| Command | Effect |
| --- | --- |
| `/scriptevent dhsn:net_threat_setup` | Compass "Quest-Setup" and the setup menu of this quest. |
| `/scriptevent dhsn:quest_test_net_threat` | Test setup, see [test-net-threat.md](../events/test-net-threat.md). |

Tools in the setup menu (instead of commands):

| Button | Effect |
| --- | --- |
| Aufbau prüfen | Missing places, wrong blocks, places outside the server room, number of NPCs with the lecturer tag. |
| Quest-Stand anzeigen | Phase, mistakes, hints, mail/note read, ECTS at the end, layout, lecturer, requirement. |
| Quest-Stand zurücksetzen | Resets the progress (with confirmation): server B on, lever off, Lovelace back to 103, Lucas leaves. ECTS already given stay. |
| Test: zu einer Aufgabe springen | Jumps to a phase (1 Phishing … 6 Firewall, Abgeschlossen) for testing; mail and note count as read, Lovelace stands in the right room. |
| Test: Operation Erstsemester überspringen / wieder prüfen | Skips the requirement "Operation Erstsemester" for this world (testing) or checks it again. `dhsn:map_cleanup` deletes the skip. |
| Alles löschen | Deletes all places (with confirmation). |

## Testing

Test environment: flat world, adventure mode, cheats on, DHSN packs active, content log on. Run `/scriptevent dhsn:quest_test_net_threat`, set all places with the setup menu and run "Aufbau prüfen" (see [test-net-threat.md](../events/test-net-threat.md)). Then follow the playtest checklist in the plan (`notizen/gefahr_aus_dem_netzt/plan_gefahr_aus_dem_netz.md`, not in the repository) or the [checklist in the map guide](net-threat-quest-map-guide.md#4-testen).

Checked without the game: `node --check`, `tsc` against `@minecraft/server` 2.10.0 / `@minecraft/server-ui` 2.2.0, and logic tests with a mocked `@minecraft/server` (all answers, ECTS, the whole flow, setup menu, test setup, reset, pending ECTS, Lucas' follow tag).

## Known limitations

- **Tested in game** (30.11.2026): the whole flow, including the cancelled server clicks (`server.js` does not switch), Lucas following through doors and over stairs, the phishing form with the mail above the check boxes, the name tag „Lucas (mit c)“ and the tools in the setup menu.
- **Single player:** progress, Lovelace and Lucas exist once per world. Lucas follows the first player.
- **Lovelace not loaded:** if her place is in an unloaded area, she is moved as soon as it is loaded.
- **Placeholders:** texts not in the description (marked in `TEXTS`).
- **Lucas' entity** is shared with "Operation Erstsemester". The quest starts only after it, so the two never run at the same time.
