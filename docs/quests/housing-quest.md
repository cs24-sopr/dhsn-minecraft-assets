# Quest "Auf Wohnungssuche"

Source: [behavior_pack/scripts/quests/housing-quest.js](../../behavior_pack/scripts/quests/housing-quest.js) · Setup menu: [housing-quest-map-guide.md](housing-quest-map-guide.md) (German) · Test setup: [test-housing.md](../events/test-housing.md) (German) · Ticket: `#124` · Quest document: Google Doc "Quest_Auf_Wohnungssuche"

A small practical exercise of the study program Immobilienwirtschaft in seminar room 209. The lecturer Prof. Dr. Zaha Hadid describes a customer, Leon Weber; the player reads three apartment offers on piles of paper and names the one that fits Leon best.

The dialog texts are taken word for word from the quest document; only the page breaks, gray hints and a few lines the document does not have (marked in `TEXTS`) are ours. The wrong-answer hint keeps the document's "du", everything else the lecturer says uses "Sie". All chat output is **yellow**.

## Flow

| Step | Player | Script |
| --- | --- | --- |
| Enter | walks into seminar room 209 | Only once "Operation Erstsemester" is finished (Frau Humboldt's dialog is confirmed). The quest starts (step `intro`), the questlog shows "Auf Wohnungssuche: Hilf Leon dabei, ein passendes Zuhause zu finden (Raum 209)", and after 15 ticks the lecturer speaks. |
| Introduction | reads four pages | Greeting and exercise (adapted when the player chose Immobilienwirtschaft in "Operation Erstsemester"), the customer profile, the task. After the last page the step is `explore`. Closing the dialog early keeps `intro`; a click on the lecturer shows it again. |
| Offers | right-clicks a pile of paper | Shows offer A, B or C (living space, rooms, cold rent, balcony, transport). The questlog counts the offers seen ("Wohnungsangebote ansehen (2/3)"). Seeing them is not required to answer. The offers open only after the introduction (step `explore`); a click on a pile before that only gives a chat hint, so no offer can block the greeting. |
| Lecturer | right-clicks the lecturer | "Na, wobei kann ich Ihnen noch weiterhelfen?": show the customer profile again, give an answer, or keep looking. |
| Answer | reads the question, then types the letter | `A`/`B`/`C` (any case), also "Wohnung B" or "Angebot B". Numbers are not accepted. Unreadable: asked again. Wrong: "Hmm, bist du dir da sicher? …", the mistake is counted, the player keeps looking. |
| Solved | answers `B` | The lecturer explains the solution on three pages and says goodbye; ECTS in the chat and the action bar (fewer after mistakes, see below), "Quest abgeschlossen" in the chat, the questlog entry disappears. |
| Leave | walks out of the room before solving | The progress is deleted ("Die Übung … beginnt von vorn, wenn du wiederkommst."). Entering again starts from the introduction; mistakes count from zero again. |

- **No failure**: any number of answers is possible.
- **After solving**: the lecturer only says a short line, the piles say that Leon already found his apartment. Entering the room does nothing.
- **Leaving the world inside the room**: the quest goes on after joining. Joining outside the room with an unfinished quest deletes the progress, like leaving.
- **ECTS are never lost**: the state is `done` before the last pages, but `rewarded` is saved only after the ECTS count in the world went up. If the player left during the last pages (or the credit failed), the ECTS stay pending and are given on the next join or click on the lecturer. Chat and action bar come after the credit, so a failing message cannot stop it, and a credit that worked is never repeated.

### The offers

| | A: Am Stadtpark | B: Im Zentrum | C: Am Stadtrand |
| --- | --- | --- | --- |
| Wohnfläche | 68 m² | 62 m² | 82 m² |
| Zimmer | 2 | 2 | 3 |
| Kaltmiete | 720 € | 750 € | 690 € |
| Balkon | Ja | Nein | Ja |
| Verkehrsanbindung | Mittel | Sehr gut | Schlecht |

Leon wants at least 2 rooms and 60 m², at most 750 € cold rent, good transport (he commutes daily); a balcony is nice to have. Only **B** fits.

## Configuration

At the top of `housing-quest.js`:

| Constant | Meaning |
| --- | --- |
| `LAYOUT` | The places in the real map (see below). `undefined` until the room exists. Usually not needed: the setup menu saves the places in the world. |
| `LECTURER_TAG` | `dhsn:housing_lecturer`. Every NPC with this tag is the lecturer (the asset is `dhsn:zaha_hadid`). Set by the setup menu, or `/tag @e[type=dhsn:zaha_hadid,r=5] add dhsn:housing_lecturer`. |
| `REQUIRE_OPERATION_FRESHMAN` | `true`: the quest needs "Operation Erstsemester" to be finished. The test setup skips it. |
| `PILE_BLOCKS` | Block types the setup menu accepts as a pile of paper (`dhsn:pile_of_papers_2`, `myname:pile_of_paper`, `myname:papers`). |
| `ECTS_MAX`, `ECTS_MIN`, `ECTS_NOT_ALL_SEEN`, `ECTS_MISTAKE_CAP` | ECTS for solving (story team, `dhsn-minecraft-assets#193`, see [docs/Ects.md](../Ects.md), German): 10, −5 if not all three offers were looked at, −1 per wrong answer (at most −2), at least 5 (`ectsFor`). Leaving the room before solving resets mistakes and seen offers (unchanged). |
| `OFFERS`, `SOLUTION` | The three offers in the order of the piles, and the right letter. |
| `TEXTS` | All texts. |

`LAYOUT` fields:

| Field | Meaning |
| --- | --- |
| `dimension` | Optional, defaults to `"minecraft:overworld"`. |
| `room` | `{ from, to }`: seminar room 209 from the floor to the ceiling. Entering starts the quest, leaving ends it. |
| `piles` | The three piles of paper: the first shows offer A, the second B, the third C. |
| `ignoreRequirement` | Optional, only set by the test setup. |

Which layout applies: the **test setup**, otherwise the **setup menu**, otherwise `LAYOUT`. Saving in the setup menu deletes the test layout, so the last saved one applies.

## Progress storage

Once per world (single player), see [Speicherung.md](../Speicherung.md):

| Key | Content | `dhsn:map_cleanup` |
| --- | --- | --- |
| `dhsn:quest_housing` | `{ step: "intro" \| "explore" \| "done", seen: ["A", …], mistakes, rewarded }` | deleted |
| `dhsn:housing_map_layout` | Places from the setup menu | **kept** |
| `dhsn:housing_test_layout` | Layout of the test setup | deleted |

## Commands

All need cheats and have to be run by a player.

| Command | Effect |
| --- | --- |
| `/scriptevent dhsn:housing_setup` | Setup menu (compass "Quest-Setup"), see [map guide](housing-quest-map-guide.md). |
| `/scriptevent dhsn:quest_test_housing` | Builds the test room and resets the quest, see [test-housing.md](../events/test-housing.md). |
| `/scriptevent dhsn:quest_test_housing_clear` | Deletes the test layout. |
| `/scriptevent dhsn:quest_reset_housing` | Deletes the progress (ECTS already given stay). |
| `/scriptevent dhsn:quest_housing_state` | Step, offers seen, mistakes, layout source, requirement. |
| `/scriptevent dhsn:quest_housing_requirement` | Counts "Operation Erstsemester" as finished for this quest only, to test in the real map (starts the quest right away if you are in the room). `… off` undoes it. Saved in `dhsn:housing_requirement_override`, deleted by `dhsn:map_cleanup`. Operation Erstsemester itself is not changed. |

## Testing

1. Flat world, adventure mode, cheats on, both packs active. `/scriptevent dhsn:quest_test_housing`.
2. Walk through the door: the lecturer greets you, four pages. Questlog entry appears.
3. Close the dialog on the first page, click the lecturer: the introduction starts again.
4. Click the three piles: offers A, B, C; the questlog counts 1/3 … 3/3 (green).
5. Click the lecturer, "Bitte beschreiben Sie mir nochmal das Kundenprofil.": the profile, then the menu again.
6. "Ich habe eine Antwort.", type `x`: asked again. Type `A`: "Hmm, bist du dir da sicher?". `/scriptevent dhsn:quest_housing_state` shows one mistake.
7. Walk out of the room: chat message, questlog entry gone, state "nicht begonnen". Walk in again: introduction from the start.
8. Answer `B` (or `b`, `Wohnung B`): explanation, goodbye, "Quest abgeschlossen", 10 ECTS after looking at all three offers without mistakes (9 after one mistake, 8 after more); 5 if not all offers were looked at (also with mistakes).
9. Click the lecturer and a pile again: short lines only, no ECTS.
10. In a world without the test setup and without a finished "Operation Erstsemester": entering the room does nothing, the lecturer says to come back later.
