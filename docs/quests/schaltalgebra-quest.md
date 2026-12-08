# Quest "Schaltalgebra"

Source: [behavior_pack/scripts/quests/schaltalgebra-quest.js](../../behavior_pack/scripts/quests/schaltalgebra-quest.js) · Test setup: [test-schaltalgebra.md](../events/test-schaltalgebra.md) (German) · Ticket: `project#173` · Rooms: `project#174` (building team)

In a lecture room there is a redstone lamp with a stone button on top. Pressing it lights the lamp briefly and teleports the player into a closed puzzle room. There the player sets four levers of a redstone circuit so that a lamp at the end of the room lights up. Solving the puzzle gives ECTS and keeps the lamp in the lecture room lit for good.

All texts are **placeholders** until the story team delivers the real ones. All chat output is **yellow**.

## Contents

- [Flow](#flow)
- [How the puzzle is detected](#how-the-puzzle-is-detected)
- [Configuration](#configuration)
- [Setting up the finished map (setup menu)](#setting-up-the-finished-map-setup-menu)
- [What the building team has to provide](#what-the-building-team-has-to-provide)
- [Progress storage](#progress-storage)
- [Commands](#commands)
- [Testing](#testing)
- [Known limitations](#known-limitations)

## Flow

| Step | Player | Script |
| --- | --- | --- |
| Start | presses the stone button on the lamp in the lecture room | Without the student ID (`dhsn:studierendenausweis`): only a hint in the chat. With it: after 1 s (the lamp lights briefly by itself, vanilla redstone) the screen fades and the player is teleported into the puzzle room. Only if the player really arrived (checked by position) is the quest saved as started; otherwise "Der Teleport hat nicht geklappt." After arriving, all levers are switched off (the room is loaded now). The first time, the questlog shows "Schaltalgebra – Löse das Rätsel der Schaltalgebra". |
| Puzzle | sets the four levers | Every 5 ticks while the player is in the puzzle room. After arriving, the circuit gets 10 ticks to settle; then the first check only records the lamp. **Only a change of the target lamp from off to on counts** as a solution, so a lamp still lit from before is never taken for a solution. While the puzzle room is not loaded, nothing is recorded (an unloaded lamp is not "off"). If the lamp is lit at the first check, the levers are switched off again, so the player always finds a fresh puzzle. The quest must be started. |
| Solved | sees the target lamp light up | Chat message, **ECTS** (`QUEST_ECTS`, once, via `addEcts` from [ects.js](../Ects.md)), the questlog line turns green, the lamp in the lecture room is switched on for good. |
| Return | presses the return button | Fade, teleport back into the lecture room. Possible at any time, also without solving. After solving, the questlog entry disappears. |

- **No failure:** without solving, the player simply comes back; the next visit starts again with all levers off.
- **After solving:** the teleport still works; solving again gives no more ECTS ("Das Rätsel hattest du schon gelöst.").
- **Adventure mode:** the circuit cannot be broken or changed; levers and buttons can be used.
- **Leaving the world in the puzzle room:** the player is still there after rejoining and comes back with the return button. An open questlog entry is restored.

## How the puzzle is detected

The script does **not** know the logic of the circuit. The building team builds the real redstone circuit (`project#174`, circuit plan from the story team). The puzzle counts as solved as soon as the **target lamp** is a lit redstone lamp (`minecraft:lit_redstone_lamp`). Changing the puzzle therefore needs no code change.

### Lamp in the lecture room

A redstone lamp only stays lit with power. To keep it on, the script puts a **redstone block directly below the lamp** (hidden in the floor) and remembers **where** it did so and the block that was there before; resetting the quest puts that block back at exactly that place. If the lamp is moved or the layout is deleted while the quest is done, the redstone block at the old place is removed (once that place is loaded) and the new lamp is powered. A redstone block that was already below the lamp before stays. Everything that switches this lamp goes through `setStartLamp(on)`, so a different lamp (e.g. the LED tube, see the plan) would only change this function.

Whether the lamp should be on is not saved separately: **it is on exactly when the quest is done.**

### Completion that repairs itself

Solving consists of several steps: save "done", give the ECTS, switch the lamp on. If one of them fails (e.g. the game is closed in between, or the lecture room is not loaded), a check every 2 seconds and on world load completes the missing steps:

- **ECTS:** the state stores `rewarded`. It is set only if the ECTS count really went up (or was already 180). A failed attempt is repeated; a successful one is never repeated. ECTS and `rewarded` are two writes in the same tick; only if the second write itself failed could the ECTS be given twice. This is accepted, because every guard against it could lose the ECTS instead.
- **Lamp:** the lamp follows the quest state in both directions. Done and not powered → switched on; not done (e.g. after a reset or `/scriptevent dhsn:map_cleanup`) and powered → switched off, with the original floor block back at the saved place. Lamp moved or layout deleted → old place restored first. Only while the block is loaded.

## Configuration

At the top of `schaltalgebra-quest.js`:

| Constant | Meaning |
| --- | --- |
| `LAYOUT` | All positions in the map (see below). `undefined` until the rooms exist. Usually not needed: in the finished map the positions are set with the setup menu (see [Setting up the finished map](#setting-up-the-finished-map-setup-menu)). The test setup only builds rooms; its places are set with the menu as well. |
| `REQUIRED_ITEM` | `dhsn:studierendenausweis`. `undefined` switches the check off. |
| `QUEST_ECTS` | ECTS for solving: **15**, without deductions (story team, `dhsn-minecraft-assets#193`). All quests together give at most 180 ([docs/Ects.md](../Ects.md), German). |
| `TELEPORT_DELAY` | Ticks between button and teleport (20; a stone button stays pressed for 20 ticks). |
| `CHECK_INTERVAL` | How often the target lamp is checked (5 ticks). |
| `TEXTS` | All texts. |

`LAYOUT` fields:

| Field | Position |
| --- | --- |
| `dimension` | e.g. `"minecraft:overworld"` |
| `startButton` | stone button on the lamp in the lecture room |
| `startLamp` | redstone lamp in the lecture room |
| `puzzleArrival` | `{ location, facing }`: where the player lands in the puzzle room and what they look at |
| `returnButton` | button in the puzzle room that leads back |
| `returnArrival` | `{ location, facing }`: where the player lands in the lecture room |
| `targetLamp` | redstone lamp at the end of the puzzle room |
| `levers` | the four levers |
| `puzzleArea` | `{ from, to }`: corners of the puzzle room |

## Setting up the finished map (setup menu)

In the finished map, the positions are set **in the game with the setup menu** (compass "Quest-Setup"), like for the library and "Das Erwachen". Nothing has to be written into the code. Step-by-step guide for the map team: [schaltalgebra-quest-map-guide.md](schaltalgebra-quest-map-guide.md) (German).

```text
/scriptevent dhsn:switching_algebra_setup
```

| Button | What is saved |
| --- | --- |
| Hochschulraum: Startknopf (ansehen) | the button the player looks at (only buttons are accepted) |
| Hochschulraum: Lampe (ansehen) | the redstone lamp the player looks at |
| Hochschulraum: Rückkehrpunkt (Position + Blick) | where the player lands after the return button, and the direction they look |
| Rätselraum: Ankunft (Position + Blick) | where the player lands in the puzzle room, and the direction they look |
| Rätselraum: Ecke 1 / Ecke 2 (am Boden) | the blocks the player stands in, at two opposite corners on floor level; the area reaches 1 block below the feet (floor) and 4 blocks above them |
| Rätselraum: Rückkehr-Knopf, Ziel-Lampe, Hebel 1–4 (ansehen) | the blocks the player looks at (button, redstone lamp, levers) |
| Aufbau prüfen | lists what is missing and checks the saved places: the right block types, no lever twice, everything of the puzzle room inside its area and the lecture room points outside |
| Quest-Stand zurücksetzen | like `/scriptevent dhsn:quest_reset_switching_algebra` |
| Alles löschen | deletes all values of the menu; a lit lamp in the lecture room is switched off |

- **Saved in the world** as `dhsn:schaltalgebra_map_layout`; it travels with the map file and survives `/scriptevent dhsn:map_cleanup`. As soon as all 11 values are set, the quest is active.
- **Order of precedence:** setup menu → `LAYOUT` in the code. The test setup does not save places; it builds rooms, and the places are set with the menu, like in the real map. Earlier test setups saved their own layout (`dhsn:schaltalgebra_test_layout`); it is no longer read and is removed by saving in the menu, by the test clear command and by `dhsn:map_cleanup`.
- **Moving the lamp** while the quest is done: the redstone block below the old lamp is removed and the new lamp is powered (see [Lamp in the lecture room](#lamp-in-the-lecture-room)).
- The command block commands of earlier versions (`dhsn:schaltalgebra_set`, `dhsn:schaltalgebra_layout`, `dhsn:schaltalgebra_layout_clear`) were removed. Values they saved have the same format and keep working; the menu shows them.

## What the building team has to provide

- All positions of the `LAYOUT` table, set with the setup menu (see above).
- The block **directly below the lamp** in the lecture room must be a plain floor block with no redstone around it; the script replaces it by a redstone block.
- The circuit must keep the target lamp **off when all levers are off**, because the script switches them off on every arrival.
- The puzzle room must be closed; the only way out is the return button.

## Progress storage

In the world (the map):

| Property | Content |
| --- | --- |
| `dhsn:quest_schaltalgebra` | `{ "status": "started" }` or `{ "status": "done", "rewarded": true/false }`; none = not started. **Once per world** (single player), see [Speicherung](../Speicherung.md) (German). |
| `dhsn:schaltalgebra_lamp_power` | where the script put the redstone block below the lamp and which block was there before: `{ dimension, location, base }`; only while the lamp is switched on; belongs to the map and survives `dhsn:map_cleanup` |
| `dhsn:schaltalgebra_map_layout` | positions set with the setup menu (finished map) |
| `dhsn:schaltalgebra_test_substitute` | levers and pedestal of the substitute circuit of the test setup (only while testing) |

Older versions stored the progress per player (`dhsn:quest_schaltalgebra:<player id>`) and the lamp in a separate flag (`dhsn:schaltalgebra_lamp_on`). The progress is taken over when read (a finished one is preferred); the old lamp flag is deleted on world load. `dhsn:schaltalgebra_lamp_base` (only the block type, without position) is taken over into `dhsn:schaltalgebra_lamp_power` with the position of the current lamp, if a redstone block is there.

The questlog entry is derived from the saved state and the player's position: shown while the quest is started, green while it is done and the player is in the puzzle room. So it is right after a reload, too.

## Commands

| Command | Effect |
| --- | --- |
| `/scriptevent dhsn:quest_reset_switching_algebra` | Resets the quest progress (once per world) and switches the lamp in the lecture room off. |
| `/scriptevent dhsn:quest_switching_algebra_state` | Status and lamp in the chat. |
| `/scriptevent dhsn:quest_switching_algebra_solve` | Solves the puzzle without a circuit (testing). |
| `/scriptevent dhsn:quest_test_switching_algebra` | Test setup, see [test-schaltalgebra.md](../events/test-schaltalgebra.md). |
| `/scriptevent dhsn:quest_test_switching_algebra_clear` | Switches the substitute circuit of the test setup off. The places of the setup menu stay. |
| `/scriptevent dhsn:switching_algebra_setup` | Gives the compass "Quest-Setup" and opens the setup menu of the quest (finished map). |

Until 02.12.2026 these commands had German names (`dhsn:schaltalgebra_setup`, `dhsn:quest_reset_schaltalgebra`, `dhsn:quest_schaltalgebra_state`, `dhsn:quest_schaltalgebra_solve`, `dhsn:quest_test_schaltalgebra`, `dhsn:quest_test_schaltalgebra_clear`). The old names no longer work. Saved data keeps its keys (`dhsn:quest_schaltalgebra`, `dhsn:schaltalgebra_map_layout`, …), so nothing is lost.

## Testing

Test environment: flat world, adventure mode, cheats on, DHSN packs active, content log on. Run `/scriptevent dhsn:quest_test_switching_algebra`, then set all places with the setup menu (compass, see [test-schaltalgebra.md](../events/test-schaltalgebra.md#orte-mit-dem-setup-menü-setzen)) and run "Aufbau prüfen". Then follow the playtest checklist in the plan (`notizen/schaltalgebra/plan_schaltalgebra.md`, not in the repository) or these steps:

1. Press the button on the lamp without a student ID: hint, no teleport.
2. Take the student ID from the chest in the corner of the lecture room (or `/give @s dhsn:studierendenausweis`), press again: the lamp lights briefly, fade, teleport; questlog entry.
3. Levers A–D are all off. Set a wrong combination: nothing happens.
4. Press the return button: back in the lecture room, lamp off, questlog entry still open.
5. Go back, set the test solution (shown on a sign): the target lamp lights, chat message, ECTS, questlog line green.
6. Return: the lamp in the lecture room stays lit; also after `/reload` and after reopening the world.
7. Solve again: no more ECTS.
8. `/scriptevent dhsn:quest_reset_switching_algebra`: quest open again, lamp off.

## Known limitations

- **Tested in game** (30.11.2026), including the setup menu and the test setup; before that checked with `node --check`, `tsc` and a logic test with a mocked `@minecraft/server`.
- **Very fast solution:** a player who lights the target lamp within the first ~0.5 s after arriving is taken as "lit from before" (the first check only records the lamp). Switching one lever off and on again counts then.
- **Lever reset:** the levers are switched off by script (`setPermutation`) on arrival. A lamp that stays lit from before does not count as a solution.
- **Rooms not built yet:** until `project#174` is done, the quest only works with the test setup (its places set with the setup menu).
- **Single player:** progress, lamp and puzzle room exist once per world. With several players, whoever solves the puzzle solves it for the world, and an arriving player switches the levers off for everyone.
- **Placeholders:** texts.
