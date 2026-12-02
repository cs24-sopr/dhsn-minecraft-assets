# Quest "Das große Finale"

Source: [behavior_pack/scripts/quests/finale-quest.js](../../behavior_pack/scripts/quests/finale-quest.js) · Wiring in short: [finale-quest-wiring.md](finale-quest-wiring.md) (German) · Setup menu: [finale-quest-map-guide.md](finale-quest-map-guide.md) (German) · Test setup: [test-finale.md](../events/test-finale.md) (German) · Ticket: `#148` · Quest document: "Quest_das_große_Finale" (PDF of the story team)

The last quest of the game. With at least 90 ECTS the player may finish their studies: Lucas in the lecturers' room (room 403) asks whether they are ready, then the whole university gathers in front of the building at night. Lucas gives a speech, hands over the doctor's hat and the certificate, fireworks rise behind the building and the friendly ghast Nimbus waits for a ride.

The dialog and questlog texts are taken word for word from the quest document; only the page breaks, the button labels after Lucas' answers and a few lines the document does not have (marked in `TEXTS`) are ours. All chat output is **yellow**.

## Flow

| Phase | Player | Script |
| --- | --- | --- |
| 1. Unlock | reaches 90 ECTS | Checked every 2 seconds (needs a layout). The step is `unlocked`, the questlog shows "Das große Finale – Bereit für den Abschluss?" with "Sprich mit Lucas im Dozentenraum (Raum 403).", the description goes into the chat once. |
| 2. Decision | right-clicks Lucas (the NPC with the tag `dhsn:finale_lucas`) | "Hallo! Ich habe schon gesehen …" with two answers. **"Ich möchte mich vorher noch ein bisschen umsehen."**: Lucas says he waits in room 403, nothing changes, he can be asked again any time. **"Ich bin bereit – lass uns den Abschluss feiern!"**: Lucas' answer, then the step is `ceremony`. Before 90 ECTS Lucas only says how many are missing. |
| 3. Scene change | watches | Only with the **Delivery-Modus** on ([delivery-mode.md](../delivery-mode.md), German); while it is off, a window explains that the final stage would start now and names `/scriptevent dhsn:delivery_mode`, and the step stays `unlocked`. Movement locked, HUD hidden, the screen fades to black (1 s). Behind the black screen: the player is put on the square in front of the building, looking at it; the time is set to night (`time set night`, 13000); every NPC inside the building box (family `npc`, except Lucas) is teleported to the crowd area in front of the building, looking at Lucas, and gets the tag `dhsn:finale_guest`; Lucas goes to his place for the speech, looking at the player; Nimbus (`minecraft:happy_ghast`, name "Nimbus", with a harness) is spawned once. The questlog shows "Das große Finale – Die Abschlussfeier". |
| Cutscene | watches | The screen fades in and the camera flies: by default from 14 blocks behind and 12 blocks above the player down to the player's eyes (5 s); with camera points from the setup menu, through those points and then to the player's eyes. Then camera, movement and HUD are back. |
| 4. Ceremony | reads three pages | The link `[DHSN Leipzig] Alle Infos rund ums Studium findest du hier: https://www.dhsn.de/leipzig/` goes into the chat, Lucas gives his speech. Closing the speech early does not stop the ceremony. |
| End | gets the rewards | The doctor's hat (`myname:doctor_hat`) goes on the head (into the inventory if the head is not free), the certificate (`dhsn:certificate`) named "Zeugnis von &lt;Name&gt;" (the name from "Operation Erstsemester", else the account name) with lore into the inventory. "Quest abgeschlossen", the "Abgeschlossen" description in the chat, the questlog shows "Das große Finale (Abgeschlossen)". The fireworks start: 26 rockets from the launch points (about 15 s), each with a colored burst and sounds. The step is `done`. |
| Creative mode | answers | After the fireworks Lucas asks once whether the player wants to switch to creative mode (optional reward of the document). Every later click on Lucas offers creative / adventure mode and another firework. |

- **No failure**, as in the document.
- **Leaving the world during the ceremony**: on the next join camera, movement and HUD are reset. Without the scene change done yet, the whole scene change runs again; after it, only the speech is repeated. The rewards are given once: the step is `done` before they are given.
- **Nimbus** is spawned as an adult (`spawnEvent: "minecraft:spawn_adult"`) and made rideable with the vanilla event `minecraft:on_harnessed` (the harness put on by `replaceitem` alone is only visual). **He stays at his place** while nobody rides him: 5 seconds after the last rider got off he is put back on his spot if he drifted more than 1.5 blocks and gets the vanilla event `minecraft:become_immobile`; when a player gets on, `minecraft:become_mobile` (`NIMBUS_RETURN_DELAY`, `NIMBUS_MAX_DRIFT`). A Nimbus spawned before this change is fixed the same way when his area is loaded.
- **NPCs that were not loaded** during the scene change (far parts of the building) join the crowd as soon as their chunk is loaded.
- **Side quests**: `isFinaleStarted()` is exported for other quests, so they can refuse to start after the end began (quest document: "Offene Nebenquests sind nach Einleitung des Endes nicht mehr annehmbar"). No quest uses it yet.
- **Operation Erstsemester** removes every `dhsn:ersti_coach` except its own Lucas. It now ignores coaches with the tag `dhsn:finale_lucas` (and never picks one as its own), so a second Lucas in room 403 is safe. The same entity can also do both jobs.

## Configuration

At the top of `finale-quest.js`:

| Constant | Meaning |
| --- | --- |
| `LAYOUT` | The places in the real map (see below). `undefined`; usually not needed, the setup menu saves the places in the world. |
| `LUCAS_TAG` | `dhsn:finale_lucas`. Every NPC with this tag is Lucas of this quest (asset `dhsn:ersti_coach`). Set by the setup menu, or `/tag @e[type=dhsn:ersti_coach,r=5] add dhsn:finale_lucas`. |
| `REQUIRED_ECTS` | 90. The test setup skips it. |
| `NIGHT_TIME` | 13000 (= `time set night`). |
| `NIMBUS_ENTITY`, `NIMBUS_NAME`, `NIMBUS_HARNESS` | `minecraft:happy_ghast`, "Nimbus", `minecraft:light_blue_harness`. If the harness cannot be put on by command, the player gets it with a chat hint. |
| `HAT_ITEM`, `CERTIFICATE_ITEM` | `myname:doctor_hat`, `dhsn:certificate`. |
| `CREATIVE_MODE` | `"ask"` (default) or `"never"`. |
| `FIREWORK_ROCKETS`, `FIREWORK_INTERVAL`, `FIREWORK_COLORS` | 26 rockets, 12 ticks apart (the last ones faster), six colors. The burst is the particle `dhsn:firework_burst` ([resource_pack/particles/firework_burst.json](../../resource_pack/particles/firework_burst.json)), colored with `variable.color`; the rocket itself is a vanilla `minecraft:fireworks_rocket`. |
| `FADE`, `DEFAULT_RIDE_SECONDS`, `CROWD_SPACING` | Fade 20/40/20 ticks, default camera flight 5 s, NPCs 2 blocks apart. |
| `TEXTS` | All texts. |

`LAYOUT` fields:

| Field | Meaning |
| --- | --- |
| `dimension` | Optional, defaults to `"minecraft:overworld"`. |
| `building` | `{ from, to }`: the university building, all floors. NPCs inside move to the crowd. |
| `plaza`, `plazaFacing` | Where the player stands during the ceremony and the point they look at (the building). |
| `stage` | Lucas' place for the speech. |
| `crowd` | `{ from, to }` at floor level: where the NPCs stand, on a 2-block grid, nearest to Lucas first. |
| `fireworks` | Launch points behind the building, at least one. |
| `nimbus` | Nimbus' place (needs about 5 × 5 × 5 free blocks). |
| `cameraPath` | Optional: `[{ location, facing, seconds }]`; the first point is a jump. |
| `ignoreRequirement` | Optional, only set by the test setup. |

Which layout applies: the **test setup**, otherwise the **setup menu**, otherwise `LAYOUT`. Saving in the setup menu deletes the test layout.

## Progress storage

Once per world (single player), see [Speicherung.md](../Speicherung.md):

| Key | Content | `dhsn:map_cleanup` |
| --- | --- | --- |
| `dhsn:quest_finale` | `{ step: "unlocked" \| "ceremony" \| "done", scene, creativeAsked }` | deleted |
| `dhsn:finale_map_layout` | Places from the setup menu | **kept** |
| `dhsn:finale_test_layout` | Layout of the test setup | deleted |

Moved NPCs, Nimbus, the items and the time of day are part of the world, not of the progress: a reset does not undo them.

## Commands

All need cheats and have to be run by a player.

| Command | Effect |
| --- | --- |
| `/scriptevent dhsn:finale_setup` | Setup menu (compass "Quest-Setup"), see [map guide](finale-quest-map-guide.md). |
| `/scriptevent dhsn:quest_test_finale` | Builds the test campus and resets the quest, see [test-finale.md](../events/test-finale.md). |
| `/scriptevent dhsn:quest_test_finale_clear` | Deletes the test layout. |
| `/scriptevent dhsn:quest_reset_finale` | Deletes the progress and gives camera and movement back. |
| `/scriptevent dhsn:quest_finale_state` | Step, ECTS, layout source, loaded Lucas / crowd / Nimbus. |
| `/scriptevent dhsn:finale_fireworks` | Plays the fireworks of the active layout. |
| `/scriptevent dhsn:delivery_mode` | Switches the Delivery-Modus on after a warning (type `I understand the consequences of this action`); `… off` switches it off. Needed for the scene change and the test setup. |
| `/scriptevent dhsn:ects_set 90` | (ECTS system) Reaches the requirement in a real world. |

## Testing

1. Flat world (a test world, never the main world), adventure mode, cheats on, both packs active. `/scriptevent dhsn:delivery_mode` and type the sentence; the red "Delivery-Modus aus" line in the questlog disappears. Then `/scriptevent dhsn:quest_test_finale`. You stand in the hall in front of room 403, it is day.
2. After about 2 seconds: questlog "Das große Finale – Bereit für den Abschluss?", description in the chat.
3. Right-click Lucas, choose "Ich möchte mich vorher noch ein bisschen umsehen.": Lucas' answer, nothing else happens. Right-click him again.
4. Choose "Ich bin bereit …", then "Los geht's!": fade to black, you are in front of the building at night, the NPCs of the hall stand in the crowd, Lucas on the gold podium, Nimbus to the north; the camera flies down to you.
5. Speech (three pages), link in the chat. Then hat on the head, certificate in the inventory, fireworks behind the building with sounds.
6. After the fireworks: Lucas asks about creative mode. "Ja": creative. Right-click Lucas: back to adventure, or another firework.
7. Right-click Nimbus with an empty hand: you ride him.
8. In a world without the test setup: the questlog stays empty until `/scriptevent dhsn:ects_set 90`; before that Lucas says how many ECTS are missing.
