# Quest "Hitze-Hilfe"

File: [heat-help-quest.js](../../behavior_pack/scripts/quests/heat-help-quest.js) · rules: [heat-help-logic.js](../../behavior_pack/scripts/quests/heat-help-logic.js) · setup menu: [heat-help-setup.js](../../behavior_pack/scripts/quests/heat-help-setup.js) · ticket: `project#202` (study program NIIA, story team) · toolbox: `project#189`, see [toolbox.md](../toolbox.md)

Prof. Dr. Ingolf Dieter in seminar room 203 is freezing: the university has energy certificate class G. The player finds 5 heat leaks with a thermometer and seals them with a toolbox. Back at Dieter, the certificate G is swapped for class D and the player gets **20 ECTS**.

> **Requirement not yet checked.** The rule "student ID and *Operation Erstsemester* finished" (`util/student-id.js`) comes with PR 142 ("Gefahr aus dem Netz"). Until it is merged into `main`, everybody can start the quest. The places are marked `TODO(142)` in the code; the dialog "Ohne Studierendenausweis" is already in `TEXTS`.

## Flow

| Phase | Player | What happens | Questlog |
| --- | --- | --- | --- |
| Start | Right-click on Dieter | Greeting (2 answers), problem, study program (NIIA: one page; otherwise a question with 2 answers), order. **At the order** Dieter gives certificate G, the thermometer and the toolbox, and the 5 cracks appear. The quest has started with every answer, also "Vielleicht später.". Closing the dialog before the order saves nothing. | "Deine Hochschule verliert Wärme. … (0/5)" |
| Search | Thermometer in the selected slot | A subtitle below the crosshair shows the temperature to the nearest open leak **on the player's floor**: the closer, the warmer. If all open leaks are on other floors: only "Die Wärme kommt von oben / unten". | |
| Sealing, 1st click | Right-click on a leak with the toolbox | Anvil sound, the crack stops steaming, subtitle "Fast dicht – noch einmal!". No progress yet. | |
| Sealing, 2nd click | Right-click again | The crack disappears, the leak's text in the chat, subtitle "Abgedichtet! (x/5)". **Progress +1.** | "Du hast x/5 Lecks abgedichtet. …" |
| 5/5 | Last leak | Title "Alle Lecks gefunden!", subtitle "Zurück zu Prof. Dieter in Raum 203". | "Du hast alle 5 Lecks abgedichtet! …" |
| Dieter during the search | Right-click | "Du hast schon x von 5 Lecks gefunden." Tip (first open leak in a fixed order), replacement (only missing items), keep searching. | |
| Completion | Right-click at 5/5 | Certificate G, thermometer and toolbox are taken (also extra copies), certificate D and 20 ECTS with title and sound. Texts by study program; other programs get the button "Wo erfahre ich mehr über NIIA?" with the link in the chat. | "Hitze-Hilfe abgeschlossen · … +20 ECTS" for 10 s, then gone |
| After | Right-click | Pinboard text (+ a sentence for other programs). Certificate D missing: Dieter gives a new one. | |

Clicks that do nothing: the toolbox on another block, on a crack that is no leak, on a removed leak, outside the quest; a crack without the toolbox in the selected slot.

### Leaks

| # | Place | Text at the 2nd click | Tip |
| --- | --- | --- | --- |
| 1 | Seminargruppenraum | Abgedichtet! Kipplüften kühlt die Wand aus. … | gelüftet und vergessen, wieder zuzumachen |
| 2 | Eingangsbereich | Abgedichtet! Neue Dichtungen kosten wenig und bringen viel. | Laub im Eingangsbereich |
| 3 | Dach | Abgedichtet! Wo Wärme durchs Dach entweicht, … | Wärme steigt nach oben |
| 4 | Keller | Gedämmt! Die Wärme soll in die Seminarräume, … | Keller verdächtig warm |
| 5 | Bibliothek | Regal verschoben! Möbel vor dem Heizkörper stauen die Wärme. | Heizkörper in der Bibliothek |

The tip always names the **first leak in this order that is not removed**; a sealed but not yet removed leak still counts as open (also for the thermometer).

### Cracks

The cracks (`dhsn:cracks`) are the leaks. The building team places them; the setup menu saves their position and direction. The quest keeps the world in line with the state:

- A crack stands **exactly while the quest runs and its leak is not removed**. Before the start and after the end the quest removes it (air); at the start it puts it back with its direction.
- The quest only puts a crack where there is **air**. Any other block stays (nothing else in the shared building is changed).
- Places that are not loaded are handled as soon as they are loaded (every second).

## Configuration

In `heat-help-quest.js` and `heat-help-logic.js`:

| Setting | Value | Meaning |
| --- | --- | --- |
| `HEAT_HELP_ECTS` | 20 | ECTS for the quest (story team) |
| `TEMPERATURE_STEPS` | < 4 blocks: 45 °C · 4–10: 35 °C · 10–20: 25 °C · 20–30: 18 °C · from 30: 12 °C | first values, adjust in the game |
| `FLOOR_HEIGHT` | 5 | one floor: 4 blocks of room + 1 floor block |
| `THERMOMETER_SYMBOL` | `"🌡 "` | set `""` if Minecraft shows a box |
| `THERMOMETER_INTERVAL`, `THERMOMETER_STAY` | 5, 8 ticks | update rate and duration of the subtitle |
| `LECTURER_ENTITY` | `dhsn:martina_thoenert` | Dieter reuses the asset of Prof. Dr. Martina Thönert / Zaha Hadid (`dhsn-minecraft-assets#154`) |
| `TEXTS` | | all texts; dialogs word for word from the story team's dialog file |

Floor of a height: `floor((y − ground floor block) / 5)`; 0 = ground floor, −1 = basement. The ground floor block is set in the setup menu.

## Setup menu

`/scriptevent dhsn:heat_help_setup` gives the compass "Quest-Setup" and opens the menu. Step by step (German): [heat-help-quest-map-guide.md](heat-help-quest-map-guide.md).

| Button | Saves |
| --- | --- |
| Raum 203: Prof. Dieter (NPC ansehen) | tag `dhsn:heat_help_lecturer` on the NPC (`dhsn:martina_thoenert`); the script sets the name "Prof. Dr. Ingolf Dieter" |
| Leck 1 … 5 (Riss ansehen) | position and direction of the crack |
| Erdgeschoss: Boden (draufstellen) | height of the ground floor block |
| Aufbau prüfen | missing values, block at every leak (crack, or air while the quest does not run), basement below the ground floor, exactly one Dieter |
| Quest-Stand anzeigen | status, leaks, study program |
| Quest-Stand zurücksetzen | state deleted, cracks gone until the next start; ECTS and items stay |
| Test: alle Lecks bis auf eins abdichten | starts the quest if needed (with items), leaks 1–4 removed |
| Alles löschen | all places |

The quest is active when all 5 leaks and the ground floor are set.

## Progress storage

Saved in the world, once per world (single player), see [Speicherung.md](../Speicherung.md).

| Key | Content | `dhsn:map_cleanup` |
| --- | --- | --- |
| `dhsn:quest_heat_help` | `{ status: "started" \| "done", leaks: ["open" \| "silenced" \| "removed" × 5], rewarded }`; none = not started | deleted |
| `dhsn:heat_help_map_layout` | places of the setup menu: `leak_1` … `leak_5` (`{ location, direction }`), `ground_y`, `dimension` | **kept** |
| `dhsn:silenced_cracks` | sealed cracks of the toolbox ([toolbox.md](../toolbox.md)) | deleted |

- Leaving the world keeps everything; the reconcile (every second) puts the cracks, Dieter's name, the questlog and a pending reward right.
- `rewarded` is saved only after the ECTS were credited; a failed reward is given later, never twice. The items are swapped together with the reward.
- Missing thermometer or toolbox are given only on request at Dieter, not automatically. They are locked in the inventory (cannot be dropped).

## Toolbox

The quest sets the rule of the toolbox (`setCrackRepairPolicy`): it works **only while the quest runs and only at its open leaks**. Without the quest it repairs no crack. The progress counts at the 2nd click (`onCrackRepair`, step `removed`).

## Commands

None besides the setup menu (`/scriptevent dhsn:heat_help_setup`) and the test setup (`/scriptevent dhsn:quest_test_heat_help`, see [test-heat-help.md](../events/test-heat-help.md)). State, reset and the test shortcut are buttons of the setup menu.

## Testing

Test environment: flat world, adventure mode, cheats on, DHSN packs active, content log on. `/scriptevent dhsn:quest_test_heat_help`, then set Dieter, the 5 cracks and the ground floor with the menu (details: [test-heat-help.md](../events/test-heat-help.md)).

1. Talk to Dieter, close before the order: nothing saved, no items.
2. Talk again until the order, choose "Vielleicht später.": certificate G, thermometer and toolbox in the inventory; the cracks appear and steam; questlog (0/5).
3. Thermometer in the hand: next to a crack 45 °C, farther away colder; in the basement or on the roof without a leak of that floor: "von oben" / "von unten". Thermometer away: no subtitle.
4. Toolbox on a crack: anvil, no steam, "Fast dicht – noch einmal!"; again: crack gone, text, "Abgedichtet! (1/5)". Third click: nothing.
5. Dieter: the tip names the first open leak. Thermometer and toolbox cannot be dropped; remove the thermometer with `/clear @s dhsn:crack_o_meter`, then "verloren" at Dieter: only the thermometer comes back.
6. All 5 leaks: title "Alle Lecks gefunden!". Dieter: swap, 20 ECTS with title and sound; for another study program the NIIA link in the chat.
7. `/clear @s dhsn:energieausweis_d`, talk to Dieter: a new certificate D.
8. Setup menu "Quest-Stand zurücksetzen": cracks gone, quest can start again.

Checked without the game: `node --check`, `tsc`, logic tests (35 checks) and a flow test with a rebuilt `@minecraft/server` (67 checks: setup menu, start and abort, both study programs, thermometer, toolbox, tip, replacement, completion with a failed reward, lost certificate D, reset, unloaded places, `dhsn:map_cleanup`, test setup).

## Limits

- **Requirement** comes with PR 142 (see above).
- **Subtitle:** the thermometer uses a title with a single space and the temperature as subtitle. A big title of another quest at the same moment replaces it for a short time.
- **Distances** of the temperature steps are first values.
- A crack moved in the setup menu while the quest runs leaves the old crack standing; set leaks before handing out the map.
