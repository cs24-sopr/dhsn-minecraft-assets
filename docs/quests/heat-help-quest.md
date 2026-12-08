# Quest "Hitze-Hilfe"

File: [heat-help-quest.js](../../behavior_pack/scripts/quests/heat-help-quest.js) · rules: [heat-help-logic.js](../../behavior_pack/scripts/quests/heat-help-logic.js) · setup menu: [heat-help-setup.js](../../behavior_pack/scripts/quests/heat-help-setup.js) · ticket: `project#202` (study program NIIA, story team) · toolbox: `project#189`, see [toolbox.md](../toolbox.md)

Prof. Dr. Zaha Hadid in seminar room 203 is freezing: the university has energy certificate class G. The player finds 5 heat leaks with a thermometer and seals them with a toolbox. Back at Hadid, the certificate G is swapped for class D and the player gets **10 ECTS**, 1 less for each leak Hadid gave a tip for (at least 5, see [ECTS](../Ects.md)).

**Requirement:** the player carries the student ID and has finished *Operation Erstsemester* (`util/student-id.js`, like "Gefahr aus dem Netz"). Otherwise Hadid only says that the student ID is needed first (one text for both cases, plan E16), and nothing is saved. For testing, *Operation Erstsemester* can be skipped (setup menu or test setup); the student ID is still checked.

## Flow

| Phase | Player | What happens | Questlog |
| --- | --- | --- | --- |
| Requirement missing | Right-click on Hadid | "*zieht den Schal enger* … erst brauchst du deinen Studierendenausweis …", one page. Nothing saved. | |
| Start | Right-click on Hadid | Greeting (2 answers), problem, study program (NIIA: one page; otherwise a question with 2 answers), order. **At the order** Hadid gives certificate G, the thermometer and the toolbox, and the 5 cracks appear. The quest has started with every answer, also "Vielleicht später.". Closing the dialog before the order saves nothing. | "Deine Hochschule verliert Wärme. … (0/5)" |
| Search | Thermometer in the selected slot | A line in the questlog shows the temperature to the nearest open leak **on the player's floor**, e.g. "Thermometer: 24 °C · wärmer". Towards a **warm** leak (heat escapes) it gets warmer, towards a **cold** leak (entrance, roof: cold air comes in) colder; far away 19 °C. If all open leaks are on other floors: "Die Wärme kommt von oben / unten" or "Kalte Luft kommt von oben / unten". The line disappears when the thermometer is put away. | "Thermometer: …" (only with the thermometer in the hand) |
| Sealing, 1st click | Right-click on a leak with the toolbox | Anvil sound, the crack stops steaming, "Fast dicht – noch einmal!" in the chat. No progress yet. | |
| Sealing, 2nd click | Right-click again | The crack disappears, the leak's text with "(x/5)" in the chat. **Progress +1.** | "Du hast x/5 Lecks abgedichtet. …" |
| 5/5 | Last leak | Title "Alle Lecks gefunden!", subtitle "Zurück zu Prof. Hadid in Raum 203". | "Du hast alle 5 Lecks abgedichtet! …" |
| Hadid during the search | Right-click | "Du hast schon x von 5 Lecks gefunden." Tip "Ich brauche einen Tipp. (−1 ECTS)" (first open leak in a fixed order; each leak a tip was given for costs 1 ECTS once, asking again about the same leak costs nothing), replacement (only missing items), keep searching. | |
| Completion | Right-click at 5/5 | Certificate G, thermometer and toolbox are taken (also extra copies), certificate D and 5–10 ECTS (see `heatHelpEcts`) with title and sound. Texts by study program; other programs get the button "Wo erfahre ich mehr über NIIA?" with the link in the chat. | "Hitze-Hilfe abgeschlossen · … +N ECTS" for 10 s, then gone |
| After | Right-click | Pinboard text (+ a sentence for other programs). Certificate D missing: Hadid gives a new one. | |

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
- **Entrance and roof are cold leaks:** cold air comes in, so their cracks show **snowflakes** instead of steam (`setColdCrackCheck` in [crack-style.js](../../behavior_pack/scripts/crack-style.js), used by `cracks.js`), and the thermometer gets colder towards them.

## Configuration

In `heat-help-quest.js` and `heat-help-logic.js`:

| Setting | Value | Meaning |
| --- | --- | --- |
| `HEAT_HELP_MAX_ECTS`, `HEAT_HELP_MIN_ECTS` | 10, 5 | ECTS for the quest (story team, `dhsn-minecraft-assets#193`): `heatHelpEcts(tips)` = 10 − leaks with a tip, at least 5 |
| `LEAK_KINDS` | seminar group room, basement, library: `warm`; entrance, roof: `cold` | warm: heat escapes; cold: cold air comes in |
| `TEMPERATURE_STEPS` | **warm:** < 4 blocks 35 °C · 4–10: 28 °C · 10–20: 24 °C · 20–30: 21 °C · from 30: 19 °C<br>**cold:** < 4 blocks 5 °C · 4–10: 10 °C · 10–20: 14 °C · 20–30: 17 °C · from 30: 19 °C | realistic for a heated building in winter (about 0 °C outside): air next to a hot radiator about 35 °C, a draught of outside air about 5 °C, the room 19 °C (`ROOM_CELSIUS`). Distances are first values, adjust in the game. |
| `FLOOR_HEIGHT` | 5 | one floor: 4 blocks of room + 1 floor block |
| `THERMOMETER_SYMBOL` | `""` | sign in front of the temperature; the 🌡 of the quest description does not render in Minecraft |
| `THERMOMETER_INTERVAL` | 5 ticks | how often the reading is taken; the questlog itself is sent to the screen once per second |
| `LECTURER_ENTITY` | `dhsn:zaha_hadid` | the asset of Prof. Dr. Martina Thönert, who is renamed Prof. Dr. Zaha Hadid (`dhsn-minecraft-assets#154`); a separate NPC from the lecturer of "Auf Wohnungssuche" |
| `TEXTS` | | all texts; dialogs word for word from the story team's dialog file |

Floor of a height: `floor((y − ground floor block) / 5)`; 0 = ground floor, −1 = basement. The ground floor block is set in the setup menu.

## Setup menu

`/scriptevent dhsn:heat_help_setup` gives the compass "Quest-Setup" and opens the menu. Step by step (German): [heat-help-quest-map-guide.md](heat-help-quest-map-guide.md).

| Button | Saves |
| --- | --- |
| Raum 203: Prof. Hadid (NPC ansehen) | tag `dhsn:heat_help_lecturer` on the NPC (`dhsn:zaha_hadid`); the script sets the name "Prof. Dr. Zaha Hadid" |
| Leck 1 … 5 (Riss ansehen) | position and direction of the crack |
| Erdgeschoss: Boden (draufstellen) | height of the ground floor block |
| Aufbau prüfen | missing values, block at every leak (crack, or air while the quest does not run), basement below the ground floor, exactly one Hadid |
| Quest-Stand anzeigen | status, tips (and the resulting ECTS), leaks, requirement (checked or skipped), study program |
| Quest-Stand zurücksetzen | state deleted, cracks gone until the next start; ECTS and items stay |
| Test: alle Lecks bis auf eins abdichten | starts the quest if needed (with items), leaks 1–4 removed |
| Test: Operation Erstsemester überspringen / wieder prüfen | `dhsn:heat_help_requirement_override`; the student ID is still checked |
| Alles löschen | all places |

The quest is active when all 5 leaks and the ground floor are set.

## Progress storage

Saved in the world, once per world (single player), see [Speicherung.md](../Speicherung.md).

| Key | Content | `dhsn:map_cleanup` |
| --- | --- | --- |
| `dhsn:quest_heat_help` | `{ status: "started" \| "done", leaks: ["open" \| "silenced" \| "removed" × 5], rewarded }`; none = not started | deleted |
| `dhsn:heat_help_map_layout` | places of the setup menu: `leak_1` … `leak_5` (`{ location, direction }`), `ground_y`, `dimension` | **kept** |
| `dhsn:heat_help_requirement_override` | `true` = *Operation Erstsemester* skipped for this quest (testing) | deleted |
| `dhsn:silenced_cracks` | sealed cracks of the toolbox ([toolbox.md](../toolbox.md)) | deleted |

- Leaving the world keeps everything; the reconcile (every second) puts the cracks, Hadid's name, the questlog and a pending reward right.
- `rewarded` is saved only after the ECTS were credited; a failed reward is given later, never twice. The items are swapped together with the reward.
- Missing thermometer or toolbox are given only on request at Hadid, not automatically. They are locked in the inventory (cannot be dropped).

## Toolbox

The quest sets the rule of the toolbox (`setCrackRepairPolicy`): it works **only while the quest runs and only at its open leaks**. Without the quest it repairs no crack. The progress counts at the 2nd click (`onCrackRepair`, step `removed`).

## Commands

None besides the setup menu (`/scriptevent dhsn:heat_help_setup`) and the test setup (`/scriptevent dhsn:quest_test_heat_help`, see [test-heat-help.md](../events/test-heat-help.md)). State, reset, the test shortcut and skipping the requirement are buttons of the setup menu.

## Testing

Test environment: flat world, adventure mode, cheats on, DHSN packs active, content log on. `/scriptevent dhsn:quest_test_heat_help`, then set Hadid, the 5 cracks and the ground floor with the menu (details: [test-heat-help.md](../events/test-heat-help.md)).

1. Setup menu "Test: Operation Erstsemester wieder prüfen" (the test setup skips it), talk to Hadid: only the text about the student ID, nothing saved. Skip it again; without a student ID (`/clear @s dhsn:studierendenausweis`) the same text; with the ID the quest starts.
2. Talk to Hadid, close before the order: nothing saved, no items.
3. Talk again until the order, choose "Vielleicht später.": certificate G, thermometer and toolbox in the inventory; the cracks appear and steam; questlog (0/5).
4. Thermometer in the hand: next to the seminar group room crack 35 °C, farther away cooler down to 19 °C; next to the entrance or roof crack 5 °C, farther away warmer up to 19 °C; on a floor without an open leak: "von oben" / "von unten". Thermometer away: the line disappears.
5. Toolbox on a crack: anvil, no steam, "Fast dicht – noch einmal!" in the chat; again: crack gone, text with (1/5) in the chat. Third click: nothing.
6. Hadid: the tip names the first open leak; "Quest-Stand anzeigen" shows 1 tip. Asking again before sealing that leak keeps 1 tip. Thermometer and toolbox cannot be dropped; remove the thermometer with `/clear @s dhsn:crack_o_meter`, then "verloren" at Hadid: only the thermometer comes back.
7. All 5 leaks: title "Alle Lecks gefunden!". Hadid: swap, ECTS with title and sound (10 without tips, 1 less per leak with a tip); for another study program the NIIA link in the chat.
8. `/clear @s dhsn:energieausweis_d`, talk to Hadid: a new certificate D.
9. Setup menu "Quest-Stand zurücksetzen": cracks gone, quest can start again.

Checked without the game: `node --check`, `tsc`, logic tests (38 checks, including the ECTS per tip) and a flow test with a rebuilt `@minecraft/server` (84 checks: setup menu, requirement (student ID, Operation Erstsemester, skipping it for tests), warm and cold leaks with snowflakes, start and abort, both study programs, thermometer, toolbox, tip (counted once per leak, ECTS 9 after one tip), replacement, completion with a failed reward, completion with the dialog kept open, lost certificate D, reset, unloaded places, `dhsn:map_cleanup`, test setup).

## Limits

- **Requirement** only at the start: a player who loses the student ID during the quest keeps going.
- **Thermometer display:** a line in the questlog, not a title: the title channel also carries the ECTS label above the XP bar (`ects.js`, `hud_screen.json`), and the action bar shows the questlog. The questlog is refreshed once per second, so the reading can lag behind by up to a second. A first version used a subtitle; it showed an empty dark box above the crosshair.
- **ECTS label above the XP bar:** ECTS and items are given at the start of the completion dialog, so nothing is lost when the dialog is closed early. While a form is open the HUD misses the hidden label update of `ects.js` (seen in the game). So the screen part comes **after Hadid's dialog is closed**: the label is sent again (`refreshEctsLabel`), 2 seconds later the short title "Geschafft!" with the subtitle "Hitze-Hilfe · +N ECTS" and a sound (short like the other big titles, e.g. "Halt!"; the box grows with the text) (left out when `ects.js` shows a new academic title), and after the title the label once more. After "Alle Lecks gefunden!" the label is sent again as well.
- **Distances** of the temperature steps are first values.
- A crack moved in the setup menu while the quest runs leaves the old crack standing; set leaks before handing out the map.
