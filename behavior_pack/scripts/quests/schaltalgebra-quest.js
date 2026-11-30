import { system, world } from "@minecraft/server";
import { addEcts, getEcts, MAX_ECTS } from "../ects.js";
import { createArea, isInArea, isSameBlock } from "../events/area.js";
import { questlog } from "../questlog.js";
import { keepOnCleanup, parseJson, takeOverPerPlayerValue } from "../util/storage.js";

// Quest "Schaltalgebra" (project#173):
// 1. In a lecture room there is a redstone lamp with a stone button on top. Pressing the button
//    makes the lamp light up briefly (vanilla redstone), then the player is teleported into a
//    closed puzzle room. A student ID is required.
// 2. In the puzzle room the player sets four levers of a fixed redstone circuit. The circuit is
//    built by the building team (project#174); this script does not know the logic. The puzzle is
//    solved as soon as the target lamp at the end of the room lights up.
// 3. Solved: ECTS (once), the questlog line turns green, and the lamp in the lecture room stays lit.
// 4. A return button teleports the player back at any time; the puzzle can be tried again.
//
// The game is single player: the progress is stored once per world. Steps that belong together
// (quest done, ECTS given, lamp on) are checked again regularly and completed if one of them got
// lost, e.g. because the game was closed in between or the lamp was not loaded.
// Documentation: docs/quests/schaltalgebra-quest.md

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

/**
 * @typedef {object} Layout Positions in the map. Coordinates come from the building team.
 * @property {string} dimension Dimension id, e.g. "minecraft:overworld".
 * @property {import("@minecraft/server").Vector3} startButton Stone button on the lamp in the lecture room.
 * @property {import("@minecraft/server").Vector3} startLamp Redstone lamp in the lecture room. The block below it
 *     must be free for the script (floor block): it becomes a redstone block to keep the lamp lit.
 * @property {{ location: import("@minecraft/server").Vector3, facing?: import("@minecraft/server").Vector3 }} puzzleArrival
 *     Where the player lands in the puzzle room and where they look.
 * @property {import("@minecraft/server").Vector3} returnButton Button in the puzzle room that leads back.
 * @property {{ location: import("@minecraft/server").Vector3, facing?: import("@minecraft/server").Vector3 }} returnArrival
 *     Where the player lands in the lecture room and where they look.
 * @property {import("@minecraft/server").Vector3} targetLamp Redstone lamp at the end of the puzzle room.
 * @property {import("@minecraft/server").Vector3[]} levers The four levers; they are switched off on arrival.
 * @property {{ from: import("@minecraft/server").Vector3, to: import("@minecraft/server").Vector3 }} puzzleArea The puzzle room.
 */

// The real positions in the map. In the finished map they are set in the game with the setup menu instead:
//   /scriptevent dhsn:schaltalgebra_setup   (compass "Quest-Setup", see quests/schaltalgebra-setup.js)
// Undefined until the building team has built the rooms (project#174); until then the quest only works
// with the test setup (dhsn:quest_test_schaltalgebra), which saves its own layout in the world.
// Order of precedence: test setup, then the setup menu, then this constant.
// Saving in the setup menu removes a saved test setup, so the last saved one always applies.
/** @type {Layout | undefined} */
const LAYOUT = undefined;

// Item the player needs to start the quest. Undefined switches the check off.
const REQUIRED_ITEM = "dhsn:studierendenausweis";

// ECTS for solving the puzzle (once). Placeholder until the story team decides (docs/Ects.md).
export const QUEST_ECTS = 10;

// Ticks between pressing the start button and the teleport, so the brief light is visible.
// A stone button stays pressed for 20 ticks.
const TELEPORT_DELAY = 20;

// Ticks after the levers were switched off before the target lamp is checked, so the circuit
// can settle and a lamp that was still lit from before does not count as a solution.
const SETTLE_TICKS = 10;

// How often the target lamp is checked while the player is in the puzzle room, in ticks.
const CHECK_INTERVAL = 5;

// How often unfinished completion steps (ECTS, lamp) are checked and repaired, in ticks.
const RECONCILE_INTERVAL = 40;

// Placeholder texts until the story team delivers the real ones. All chat output is yellow.
const TEXTS = {
    questTitle: "Schaltalgebra",
    objective: "Löse das Rätsel der Schaltalgebra",
    needsItem: "Ohne Studierendenausweis kommst du hier nicht weiter.",
    arrived: "Stell die vier Schalter so ein, dass die Lampe am Ende des Raumes leuchtet. Mit dem Knopf kommst du jederzeit zurück.",
    teleportFailed: "Der Teleport hat nicht geklappt. Versuch es noch einmal.",
    solved: "Die Lampe leuchtet! Du hast das Rätsel der Schaltalgebra gelöst.",
    solvedAgain: "Die Lampe leuchtet wieder. Das Rätsel hattest du schon gelöst.",
    reset: "Schaltalgebra wurde zurückgesetzt.",
};

// Saved in the world, once per world (single player). Older versions used
// "dhsn:quest_schaltalgebra:<player id>" and a separate lamp flag; both are taken over / removed.
const STATE_PROPERTY = "dhsn:quest_schaltalgebra";
const OLD_LAMP_PROPERTY = "dhsn:schaltalgebra_lamp_on";
// Where the script put the redstone block below the lamp, and which block was there before:
// { dimension, location, base }. Saved with the position, so the block is put back at the right place
// even after the lamp was moved or the layout deleted. Part of the map, kept by the cleanup.
const LAMP_POWER_PROPERTY = "dhsn:schaltalgebra_lamp_power";
keepOnCleanup(LAMP_POWER_PROPERTY);
// Older versions saved only the block type, without the position; taken over once (see readLampPower).
const OLD_LAMP_BASE_PROPERTY = "dhsn:schaltalgebra_lamp_base";
const TEST_LAYOUT_PROPERTY = "dhsn:schaltalgebra_test_layout";
const MAP_LAYOUT_PROPERTY = "dhsn:schaltalgebra_map_layout";

const RESET_COMMAND = "dhsn:quest_reset_schaltalgebra";
const STATE_COMMAND = "dhsn:quest_schaltalgebra_state";
const SOLVE_COMMAND = "dhsn:quest_schaltalgebra_solve";
const TEST_CLEAR_COMMAND = "dhsn:quest_test_schaltalgebra_clear";
// Values the setup menu saves (dhsn:schaltalgebra_map_layout) and their names in the menu. The layout is
// complete when all of them are set. Earlier versions set the same values with command blocks
// (dhsn:schaltalgebra_set); such values keep working.
const MAP_VALUES = {
    start_button: "Startknopf",
    start_lamp: "Lampe im Hochschulraum",
    return_arrival: "Rückkehrpunkt im Hochschulraum",
    puzzle_arrival: "Ankunft im Rätselraum",
    return_button: "Rückkehr-Knopf",
    target_lamp: "Ziel-Lampe",
    lever_1: "Hebel 1",
    lever_2: "Hebel 2",
    lever_3: "Hebel 3",
    lever_4: "Hebel 4",
    puzzle_area: "Rätselraum (Ecken)",
};

const LIT_LAMP = "minecraft:lit_redstone_lamp";
const POWER_BLOCK = "minecraft:redstone_block";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function chat(player, text) {
    player.sendMessage(`§e${text}`);
}

function readJson(id) {
    return parseJson(id, world.getDynamicProperty(id));
}

/** The layout of the test setup, otherwise the one of the setup menu, otherwise LAYOUT. */
function getLayout() {
    return /** @type {Layout | undefined} */ (readJson(TEST_LAYOUT_PROPERTY)) ?? mapLayout() ?? LAYOUT;
}

function getDimension(layout) {
    return world.getDimension(layout.dimension ?? "minecraft:overworld");
}

function below(location) {
    return { x: location.x, y: location.y - 1, z: location.z };
}

function hasItem(player, typeId) {
    const inventory = player.getComponent("minecraft:inventory")?.container;
    if (!inventory) return false;
    for (let slot = 0; slot < inventory.size; slot++) {
        if (inventory.getItem(slot)?.typeId === typeId) return true;
    }
    return false;
}

function isInPuzzleRoom(player, layout) {
    const area = createArea(layout.puzzleArea.from, layout.puzzleArea.to);
    return player.dimension.id === layout.dimension && isInArea(area, player.location);
}

// --------------------------------------------------
// LAYOUT FROM THE SETUP MENU (finished map)
// --------------------------------------------------

/**
 * The values saved by the setup menu (quests/schaltalgebra-setup.js) in the world:
 * { dimension, start_button, start_lamp, return_arrival: { location, facing }, puzzle_arrival: { location, facing },
 *   return_button, target_lamp, lever_1 … lever_4, puzzle_area: { from, to }, puzzle_area_corners: { a, b } }.
 * @returns {Record<string, any>}
 */
function readMapValues() {
    const values = readJson(MAP_LAYOUT_PROPERTY);
    return values && typeof values === "object" ? values : {};
}

/** @returns {string[]} Menu names of the values that are still missing. */
function missingMapValues(values) {
    return Object.keys(MAP_VALUES).filter((key) => !(key in values)).map((key) => MAP_VALUES[key]);
}

/** The layout from the setup menu values, or undefined while values are missing. */
function mapLayout() {
    const values = readMapValues();
    if (missingMapValues(values).length > 0) return undefined;
    return {
        dimension: values.dimension ?? "minecraft:overworld",
        startButton: values.start_button,
        startLamp: values.start_lamp,
        puzzleArrival: values.puzzle_arrival,
        returnButton: values.return_button,
        returnArrival: values.return_arrival,
        targetLamp: values.target_lamp,
        levers: [values.lever_1, values.lever_2, values.lever_3, values.lever_4],
        puzzleArea: values.puzzle_area,
    };
}

/** @returns {Record<string, any>} A copy of the values saved by the setup menu. */
export function getSchaltalgebraMapValues() {
    return readMapValues();
}

/** @returns {string[]} Menu names of the values the setup menu still has to set. */
export function getMissingSchaltalgebraMapValues() {
    return missingMapValues(readMapValues());
}

/**
 * Saves values of the setup menu (merged into the saved ones; undefined deletes a value). A saved test setup
 * is removed, so the menu values apply. The lamp in the lecture room follows at once (e.g. a moved lamp).
 * @param {Record<string, any>} changes
 */
export function setSchaltalgebraMapValues(changes) {
    const values = { ...readMapValues(), ...changes };
    for (const key of Object.keys(values)) if (values[key] === undefined) delete values[key];
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, Object.keys(values).length > 0 ? JSON.stringify(values) : undefined);
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, undefined);
    reconcile();
}

/** Deletes all values of the setup menu. A powered lamp of the old layout is switched off. */
export function clearSchaltalgebraMapValues() {
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, undefined);
    reconcile();
}

/** @returns {string | undefined} Where the active layout comes from, for the setup menu. */
export function getSchaltalgebraLayoutSource() {
    if (readJson(TEST_LAYOUT_PROPERTY)) return "Testaufbau";
    if (mapLayout()) return "Setup-Menü";
    return LAYOUT ? "LAYOUT im Code" : undefined;
}

/**
 * Checks the blocks at the saved places of the setup menu, for the button "Aufbau prüfen".
 * @returns {string[]} One line per problem; empty if everything fits.
 */
export function checkSchaltalgebraMapValues() {
    const values = readMapValues();
    const dimension = world.getDimension(values.dimension ?? "minecraft:overworld");
    const problems = [];
    const typeAt = (location) => {
        try {
            return dimension.getBlock(location)?.typeId;
        } catch {
            return undefined;
        }
    };
    const expect = (key, accepts, what) => {
        if (!values[key]) return;
        const type = typeAt(values[key]);
        if (type === undefined) problems.push(`${MAP_VALUES[key]}: nicht geladen, bitte näher hingehen.`);
        else if (!accepts(type)) problems.push(`${MAP_VALUES[key]}: dort ist ${type}, erwartet: ${what}.`);
    };
    const isLamp = (t) => t === "minecraft:redstone_lamp" || t === LIT_LAMP;
    expect("start_button", (t) => t.includes("button"), "Knopf");
    expect("start_lamp", isLamp, "Redstone-Lampe");
    expect("return_button", (t) => t.includes("button"), "Knopf");
    expect("target_lamp", isLamp, "Redstone-Lampe");
    for (const key of ["lever_1", "lever_2", "lever_3", "lever_4"]) expect(key, (t) => t === "minecraft:lever", "Hebel");

    const levers = ["lever_1", "lever_2", "lever_3", "lever_4"].filter((key) => values[key]).map((key) => values[key]);
    if (new Set(levers.map((l) => `${l.x} ${l.y} ${l.z}`)).size < levers.length) problems.push("Zwei Hebel haben dieselbe Position.");

    if (values.puzzle_area) {
        const area = createArea(values.puzzle_area.from, values.puzzle_area.to);
        const inside = (key) => values[key] && isInArea(area, values[key].location ?? values[key]);
        for (const key of ["puzzle_arrival", "return_button", "target_lamp", "lever_1", "lever_2", "lever_3", "lever_4"]) {
            if (values[key] && !inside(key)) problems.push(`${MAP_VALUES[key]} liegt nicht im Rätselraum.`);
        }
        for (const key of ["return_arrival", "start_button"]) {
            if (inside(key)) problems.push(`${MAP_VALUES[key]} liegt im Rätselraum, gehört aber in den Hochschulraum.`);
        }
    }
    return problems;
}

// --------------------------------------------------
// STATE (once per world)
// --------------------------------------------------

/**
 * @typedef {object} QuestState
 * @property {"started" | "done"} status
 * @property {boolean} [rewarded] Only with "done": whether the ECTS were given. Missing ECTS are given later.
 */

/** @returns {QuestState | undefined} */
function readState() {
    // Older per-player progress: take over a finished one if there is one.
    const raw = takeOverPerPlayerValue(STATE_PROPERTY, (values) => values.find((v) => typeof v === "string" && v.includes('"done"')) ?? values[0]);
    const state = parseJson(STATE_PROPERTY, raw);
    if (!state || (state.status !== "started" && state.status !== "done")) return undefined;
    // Done states of older versions had no "rewarded"; their ECTS were given right away.
    if (state.status === "done" && state.rewarded === undefined) state.rewarded = true;
    return state;
}

/** @param {QuestState | undefined} state */
function writeState(state) {
    world.setDynamicProperty(STATE_PROPERTY, state ? JSON.stringify(state) : undefined);
}

// --------------------------------------------------
// LAMP IN THE LECTURE ROOM
// --------------------------------------------------

/**
 * @typedef {object} LampPower Where the script put the redstone block below the lamp.
 * @property {string} dimension
 * @property {import("@minecraft/server").Vector3} location The block below the lamp.
 * @property {string} base The block that was there before (put back when switching off).
 */

/** The place below the lamp of the current layout, or undefined without layout. */
function lampPowerPlace() {
    const layout = getLayout();
    if (!layout) return undefined;
    return { dimension: layout.dimension ?? "minecraft:overworld", location: below(layout.startLamp) };
}

function isSamePlace(a, b) {
    return a.dimension === b.dimension && isSameBlock(a.location, b.location);
}

/** @returns {import("@minecraft/server").Block | undefined} The block, undefined if it is not loaded. */
function blockAt(place) {
    try {
        return world.getDimension(place.dimension).getBlock(place.location);
    } catch {
        return undefined;
    }
}

/**
 * The saved redstone block below the lamp. Takes over the value of older versions (only the block
 * type): it belonged to the lamp of the current layout, if a redstone block is there.
 * @returns {LampPower | undefined}
 */
function readLampPower() {
    const saved = readJson(LAMP_POWER_PROPERTY);
    if (saved) return saved;

    const oldBase = world.getDynamicProperty(OLD_LAMP_BASE_PROPERTY);
    if (typeof oldBase !== "string") return undefined;
    const place = lampPowerPlace();
    const block = place && blockAt(place);
    if (!block) return undefined; // Not loaded yet: try again later.
    world.setDynamicProperty(OLD_LAMP_BASE_PROPERTY, undefined);
    if (block.typeId !== POWER_BLOCK) return undefined;
    const power = { ...place, base: oldBase };
    world.setDynamicProperty(LAMP_POWER_PROPERTY, JSON.stringify(power));
    return power;
}

/**
 * Puts the saved block back where the script placed the redstone block, and forgets the place.
 * Only a redstone block is replaced; if something else is there now (e.g. the test setup was rebuilt),
 * nothing is changed.
 * @returns {boolean} false if the place is not loaded (try again later).
 */
function restoreLampPower(power) {
    const block = blockAt(power);
    if (!block) return false;
    try {
        if (block.typeId === POWER_BLOCK && power.base !== POWER_BLOCK) block.setType(power.base);
    } catch (error) {
        console.warn(`[schaltalgebra] Could not switch the lamp off: ${error}`);
        return false;
    }
    world.setDynamicProperty(LAMP_POWER_PROPERTY, undefined);
    return true;
}

/**
 * Switches the lamp in the lecture room on or off for good. On: a redstone block below the lamp
 * powers it; the place and the block that was there before are saved. Off: that block comes back at
 * the saved place. Whether the lamp should be on is not saved separately: it is on exactly when the
 * quest is done (see reconcile).
 * If the lamp was moved or the layout deleted, the redstone block at the old place is removed first.
 * A redstone block that was there before the script (base = redstone block) stays.
 * Everything that switches the lamp goes through here, so a different lamp (e.g. the LED tube,
 * see the plan) would only change this function.
 * @returns {boolean} Whether the lamp is now in the wanted state (false if not loaded).
 */
function setStartLamp(on) {
    const power = readLampPower();
    const place = on ? lampPowerPlace() : undefined;

    // Off, or the lamp is somewhere else now: put the old block back first.
    if (power && !(place && isSamePlace(power, place))) {
        if (!restoreLampPower(power)) return false;
    }
    // Off, or done but without layout: nothing to switch on.
    if (!on || !place) return true;

    const block = blockAt(place);
    if (!block) return false;
    try {
        if (block.typeId !== POWER_BLOCK) {
            world.setDynamicProperty(LAMP_POWER_PROPERTY, JSON.stringify({ ...place, base: block.typeId }));
            block.setType(POWER_BLOCK);
        } else if (!readJson(LAMP_POWER_PROPERTY)) {
            // A redstone block was already there: remember it as the original block, so it stays.
            world.setDynamicProperty(LAMP_POWER_PROPERTY, JSON.stringify({ ...place, base: POWER_BLOCK }));
        }
        return true;
    } catch (error) {
        console.warn(`[schaltalgebra] Could not switch the lamp on: ${error}`);
        return false;
    }
}

/**
 * Whether the lamp is switched as the quest state wants it.
 * @returns {boolean | undefined} undefined if the place to check is not loaded.
 */
function isLampAsWanted(on) {
    const power = readLampPower();
    const place = lampPowerPlace();
    if (!on) return power === undefined;
    if (!place) return power === undefined;
    if (!power || !isSamePlace(power, place)) return false;
    const block = blockAt(place);
    return block ? block.typeId === POWER_BLOCK : undefined;
}

/** @returns {boolean | undefined} Whether the lamp of the current layout is powered; undefined if not loaded. */
function isStartLampOn() {
    const place = lampPowerPlace();
    const block = place && blockAt(place);
    return block ? block.typeId === POWER_BLOCK : undefined;
}

// --------------------------------------------------
// QUESTLOG
// --------------------------------------------------

/** @type {any} The entry of this quest in the shared questlog, if shown. */
let questlogEntry;

/**
 * Shown while the quest is started, and green while the quest is done and the player is still in
 * the puzzle room. Derived from the saved state and the player's position, so it is right after
 * a reload as well.
 */
function updateQuestlog(player) {
    const state = readState();
    const layout = getLayout();
    const inRoom = layout ? isInPuzzleRoom(player, layout) : false;
    const show = state?.status === "started" || (state?.status === "done" && inRoom);

    if (!show) {
        if (questlogEntry) questlog.removeEntry(questlogEntry);
        questlogEntry = undefined;
        return;
    }

    const lines = [state?.status === "done" ? `§a${TEXTS.objective}§r` : TEXTS.objective];
    if (questlogEntry) {
        questlogEntry.lines = lines;
    } else {
        questlogEntry = questlog.createEntry({ title: TEXTS.questTitle, lines, order: 3 });
    }
}

// --------------------------------------------------
// COMPLETION (with repair of lost steps)
// --------------------------------------------------

/**
 * Gives the ECTS once. "rewarded" is only saved if the ECTS count really went up (or was already
 * full), so a failed attempt is repeated later and a successful one is never repeated.
 * ECTS and "rewarded" are two writes. Both run in the same tick, so a reload cannot come in between;
 * only a failing second write could give the ECTS twice. That is accepted (review Paul, P2): every
 * guard against it could lose the ECTS instead.
 */
function giveReward(player) {
    const state = readState();
    if (state?.status !== "done" || state.rewarded) return;

    const before = getEcts(player);
    try {
        addEcts(player, QUEST_ECTS);
    } catch (error) {
        console.warn(`[schaltalgebra] Could not give the ECTS: ${error}`);
    }
    if (getEcts(player) > before || before >= MAX_ECTS) writeState({ status: "done", rewarded: true });
}

/**
 * Completes steps that should have happened but are missing (ECTS, lamp on), and keeps the lamp in
 * the lecture room equal to the quest state: on exactly when the quest is done. So the lamp also
 * goes off again after the progress was deleted (reset, /scriptevent dhsn:map_cleanup).
 */
function reconcile() {
    const state = readState();
    const done = state?.status === "done";

    const player = world.getAllPlayers()[0];
    if (done && player && !state.rewarded) giveReward(player);

    // false = wrong (switch), undefined = not loaded (later), true = fine.
    if (isLampAsWanted(done) === false) setStartLamp(done);
}

/** @param {{ force?: boolean }} [options] force: solve without a started quest (test command). */
function solve(player, options = {}) {
    const state = readState();
    if (state?.status === "done") {
        chat(player, TEXTS.solvedAgain);
        return;
    }
    if (state?.status !== "started" && !options.force) return;

    // First the state, so nothing is lost; ECTS and lamp follow and are repaired by reconcile if needed.
    writeState({ status: "done", rewarded: false });
    chat(player, TEXTS.solved);
    giveReward(player);
    setStartLamp(true);
    updateQuestlog(player);
}

// --------------------------------------------------
// TELEPORTS AND ARRIVAL
// --------------------------------------------------

// Whether a teleport is under way; further button presses are ignored meanwhile.
let teleporting = false;
// Tick from which the target lamp may count as a solution; undefined = not armed.
/** @type {number | undefined} */
let armedFrom;

/**
 * Fades the screen out and back in and teleports the player while it is black.
 * @returns {Promise<boolean>} Whether the player arrived at the target.
 */
function teleportWithFade(player, target, layout) {
    try {
        player.camera.fade({ fadeColor: { red: 0, green: 0, blue: 0 }, fadeTime: { fadeInTime: 0.3, holdTime: 0.4, fadeOutTime: 0.3 } });
    } catch {
        // Fading is only decoration.
    }
    return new Promise((resolve) => {
        system.runTimeout(() => {
            try {
                /** @type {import("@minecraft/server").TeleportOptions} */
                const options = { dimension: getDimension(layout) };
                if (target.facing) options.facingLocation = target.facing;
                player.teleport(target.location, options);
                const { x, y, z } = player.location;
                const distance = Math.hypot(x - target.location.x, y - target.location.y, z - target.location.z);
                resolve(distance < 3);
            } catch (error) {
                console.warn(`[schaltalgebra] Teleport failed: ${error}`);
                resolve(false);
            }
        }, 8);
    });
}

/**
 * Called when the player is in the puzzle room (after the teleport, or after joining there):
 * switches the levers off now that the room is loaded, and only checks the target lamp after the
 * circuit had time to settle.
 */
/** Switches all levers of the puzzle off (levers that are not loaded are skipped). */
function switchLeversOff(layout) {
    const dimension = getDimension(layout);
    for (const location of layout.levers) {
        try {
            const block = dimension.getBlock(location);
            if (block?.typeId === "minecraft:lever") block.setPermutation(block.permutation.withState("open_bit", false));
        } catch {
            // Lever not loaded or missing.
        }
    }
}

function arrive(layout) {
    switchLeversOff(layout);
    armedFrom = system.currentTick + SETTLE_TICKS;
    // The first check after settling only records whether the lamp is lit; only a change from off
    // to on counts. So a lamp that is still lit from before (e.g. the levers could not be switched
    // off) is not taken for a solution.
    baselinePending = true;
}

function enterPuzzleRoom(player, layout) {
    if (REQUIRED_ITEM && !hasItem(player, REQUIRED_ITEM)) {
        chat(player, TEXTS.needsItem);
        return;
    }

    teleporting = true;
    // Wait until the brief light of the lamp was visible, then teleport.
    system.runTimeout(async () => {
        const arrived = await teleportWithFade(player, layout.puzzleArrival, layout);
        teleporting = false;
        if (!arrived) {
            chat(player, TEXTS.teleportFailed);
            return;
        }
        if (!readState()) writeState({ status: "started" });
        arrive(layout);
        wasInRoom = true;
        updateQuestlog(player);
        chat(player, TEXTS.arrived);
    }, TELEPORT_DELAY);
}

async function leavePuzzleRoom(player, layout) {
    teleporting = true;
    armedFrom = undefined;
    await teleportWithFade(player, layout.returnArrival, layout);
    teleporting = false;
    wasInRoom = false;
    updateQuestlog(player);
}

world.afterEvents.buttonPush.subscribe(({ block, source }) => {
    if (source?.typeId !== "minecraft:player" || teleporting) return;
    const player = /** @type {import("@minecraft/server").Player} */ (source);

    const layout = getLayout();
    if (!layout || block.dimension.id !== layout.dimension) return;

    if (isSameBlock(layout.startButton, block.location)) enterPuzzleRoom(player, layout);
    else if (isSameBlock(layout.returnButton, block.location)) leavePuzzleRoom(player, layout);
});

// --------------------------------------------------
// PUZZLE DETECTION
// --------------------------------------------------

// Whether the target lamp was lit at the last check: only a change from off to on counts.
let lampWasLit = false;
// Whether the next check after arriving only records the lamp state (see arrive).
let baselinePending = false;
// Whether the player was in the puzzle room at the last check, to notice joining inside or leaving.
let wasInRoom = false;

system.runInterval(() => {
    const layout = getLayout();
    const player = world.getAllPlayers()[0];
    if (!layout || !player || teleporting) return;

    const inRoom = isInPuzzleRoom(player, layout);
    if (inRoom !== wasInRoom) {
        wasInRoom = inRoom;
        // E.g. joined the world inside the puzzle room: switch the levers off and settle, like on arrival.
        if (inRoom && armedFrom === undefined) arrive(layout);
        if (!inRoom) armedFrom = undefined;
        updateQuestlog(player);
    }
    if (!inRoom || armedFrom === undefined || system.currentTick < armedFrom) return;

    let lit;
    try {
        const block = getDimension(layout).getBlock(layout.targetLamp);
        // Not loaded: unknown, not "off". Otherwise a lamp that is lit when the room loads would count
        // as a change from off to on (review Paul, P1).
        if (!block) return;
        lit = block.typeId === LIT_LAMP;
    } catch {
        return; // Puzzle room not loaded.
    }
    if (baselinePending) {
        // Only now the room is surely loaded. A lamp lit from before (reset, cleanup, test, or the
        // levers could not be switched off on arrival) does not count; the levers are switched off
        // again so the player finds a fresh puzzle.
        // Known limit (review Paul, P1): a player who lights the lamp within the first ~0.5 s after
        // arriving is taken as "lit from before"; switching one lever off and on again counts then.
        baselinePending = false;
        lampWasLit = lit;
        if (lit) switchLeversOff(layout);
        return;
    }
    if (lit && !lampWasLit) solve(player);
    lampWasLit = lit;
}, CHECK_INTERVAL);

// Repair lost completion steps regularly.
system.runInterval(reconcile, RECONCILE_INTERVAL);

// --------------------------------------------------
// WORLD LOAD, JOIN, COMMANDS
// --------------------------------------------------

world.afterEvents.worldLoad.subscribe(() => {
    // The lamp flag of older versions is no longer needed; the lamp follows the quest state.
    // (The old lamp base without position is taken over in readLampPower.)
    world.setDynamicProperty(OLD_LAMP_PROPERTY, undefined);
    reconcile();
});

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) return;
    // Let the detection loop look at the position fresh (joined inside the room -> arrive again).
    wasInRoom = false;
    armedFrom = undefined;
    updateQuestlog(player);
});

/**
 * Resets the quest progress (also used by the setup menu) and switches the lamp in the lecture room off.
 * @param {import("@minecraft/server").Player} player
 */
export function resetSchaltalgebraQuest(player) {
    writeState(undefined);
    setStartLamp(false);
    updateQuestlog(player);
    chat(player, TEXTS.reset);
}

/**
 * Saves the layout of the test setup in the world; it takes precedence over the setup menu values and LAYOUT.
 * @param {Layout} layout
 */
export function setSchaltalgebraTestLayout(layout) {
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, JSON.stringify(layout));
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (![RESET_COMMAND, STATE_COMMAND, SOLVE_COMMAND, TEST_CLEAR_COMMAND].includes(id)) return;
    if (sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);

    switch (id) {
        case RESET_COMMAND:
            resetSchaltalgebraQuest(player);
            break;
        case STATE_COMMAND: {
            const state = readState();
            const status = state ? `${state.status}${state.status === "done" ? (state.rewarded ? ", ECTS vergeben" : ", ECTS ausstehend") : ""}` : "nicht begonnen";
            const lamp = isStartLampOn();
            chat(player, `Schaltalgebra: ${status}, Lampe im Hochschulraum: ${lamp === undefined ? "nicht geladen" : lamp ? "an" : "aus"}`);
            chat(player, `Layout: ${getSchaltalgebraLayoutSource() ?? "fehlt (Testaufbau, Setup-Menü /scriptevent dhsn:schaltalgebra_setup oder LAYOUT im Code)"}`);
            break;
        }
        case SOLVE_COMMAND:
            solve(player, { force: true });
            break;
        case TEST_CLEAR_COMMAND:
            world.setDynamicProperty(TEST_LAYOUT_PROPERTY, undefined);
            chat(player, "Test-Layout der Schaltalgebra gelöscht. Es gelten wieder die Werte aus dem Setup-Menü oder LAYOUT aus dem Code.");
            break;
    }
});
