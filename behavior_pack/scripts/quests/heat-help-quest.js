import { BlockPermutation, ItemLockMode, ItemStack, system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { addEcts, getEcts, getTitle, MAX_ECTS, refreshEctsLabel } from "../ects.js";
import { setColdCrackCheck } from "../crack-style.js";
import { questlog } from "../questlog.js";
import { CRACK_BLOCK, isCrackSilenced, onCrackRepair, setCrackRepairPolicy, TOOLBOX_ITEM, unsilenceCrack } from "../toolbox.js";
import { isSetupCompass, showForm } from "../util/setup-menu.js";
import { checkStudentRequirement } from "../util/student-id.js";
import { parseJson } from "../util/storage.js";
import { readPlayerCourse } from "./operation-freshman/persist.js";
import { countRemoved, formatReading, heatHelpEcts, LEAK_KINDS, LEAKS, missingTools, normalizeState, thermometerReading, tipIndex } from "./heat-help-logic.js";

// Quest "Hitze-Hilfe" (project#202), study program NIIA (Nachhaltige Ingenieurwissenschaft für Immobilien und Anlagen):
// 1. Prof. Dr. Zaha Hadid (seminar room 203) is freezing: the university has energy certificate class G. A right-click
//    on her starts the dialog. At the order she gives the thermometer, the toolbox and the certificate G, and the
//    5 cracks (heat leaks) appear in the building.
// 2. With the thermometer in the hand a questlog line shows the temperature to the nearest open leak on the player's floor:
//    warmer towards the leaks that lose heat, colder towards entrance and roof, where cold air comes in. If all open
//    leaks are on other floors, only "from above" / "from below".
// 3. The toolbox seals a leak in two right-clicks (toolbox.js): 1st click no more steam, 2nd click the crack is gone,
//    the leak's text and progress +1. Only during the quest and only at its 5 leaks.
// 4. After 5/5 back to Hadid: she swaps certificate G for D, takes the thermometer and the toolbox back, ECTS.
// The game is single player: the progress is stored once per world. Rules: quests/heat-help-logic.js. Places: setup
// menu (quests/heat-help-setup.js). Documentation: docs/quests/heat-help-quest.md
//
// Requirement to start: student ID AND "Operation Erstsemester" finished (util/student-id.js). Without it Hadid only
// says TEXTS.noStudentId (also without Operation Erstsemester, plan E16).

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

/**
 * @typedef {import("@minecraft/server").Vector3} Vector3
 * @typedef {import("@minecraft/server").Player} Player
 * @typedef {import("./heat-help-logic.js").HeatHelpState} HeatHelpState
 * @typedef {{ location: Vector3, direction: string }} LeakPlace A crack block and its direction (minecraft:cardinal_direction).
 */

// Prof. Hadid: the NPC with this tag. The asset is the one of Prof. Dr. Martina Thönert / Zaha Hadid (assets#154:
// reused, final). The setup menu sets the tag; the script sets her name.
export const LECTURER_TAG = "dhsn:heat_help_lecturer";
export const LECTURER_ENTITY = "dhsn:zaha_hadid";
const LECTURER_NAME = "Prof. Dr. Zaha Hadid";

export const THERMOMETER_ITEM = "dhsn:crack_o_meter";
const CERTIFICATE_G = "dhsn:energieausweis_g";
const CERTIFICATE_D = "dhsn:energieausweis_d";

// The study program of the NIIA variants (Operation Erstsemester saves the choice).
const NIIA_COURSE = "sustainable-engineering";
const NIIA_LINK = "https://www.dhsn.de/studienangebot/detail/nachhaltige-ingenieurwissenschaft-fuer-immobilien-und-anlagen";

// Ticks between thermometer updates and between reconcile runs (cracks, Hadid's name, pending reward).
const THERMOMETER_INTERVAL = 5;
const RECONCILE_INTERVAL = 20;
// How long a big title of the quest stays on the screen: fade in 10 + stay 60 + fade out 20 ticks.
const BIG_TITLE_TICKS = 90;
// Ticks between sending the ECTS label again and our reward title (see celebrate()). The label is a hidden title; a
// visible title only a few ticks after it showed an empty box in the game (02.12.2026), so there are 2 seconds between.
const ECTS_TITLE_DELAY = 40;
// How long "Hitze-Hilfe abgeschlossen" stays in the questlog (ticks).
const COMPLETED_SHOWN = 200;

// A sign in front of the temperature. The 🌡 of the quest description does not render in Minecraft (tested in game,
// 02.12.2026), so there is none.
const THERMOMETER_SYMBOL = "";

// Hook for what follows the quest. Called once when the quest is finished.
function onQuestFinished(player) {}

// Dialog texts: notizen/hitze_hilfe/Dialoge_Hitze_Hilfe.md (story team), word for word; Hadid says "du". Texts that
// are not in the dialog file are marked. All chat output is yellow (see chat()).
export const TEXTS = {
    questTitle: "Hitze-Hilfe",
    lecturerName: LECTURER_NAME,
    next: "Weiter",
    close: "Schließen",
    // 1. Without student ID (also without Operation Erstsemester, plan E16).
    noStudentId: "*zieht den Schal enger* Hallo! Ich würde dich gern einspannen, aber erst brauchst du deinen Studierendenausweis. Den gibt's vorne im Eingangsbereich. Bis gleich, ich friere solange weiter.",
    // 2. Start.
    greeting: "Ah, gut, dass du da bist! Kurze Frage: Ist dir aufgefallen, dass hier alle mit Schal herumlaufen?",
    greetingAnswers: ["Jetzt, wo du's sagst …", "Ist das ein Dresscode?"],
    greetingReplies: ["Mir fällt es vor allem an den Füßen auf. *bibbert*", "Haha, nein. Obwohl … bei den Temperaturen hier könnten wir das glatt einführen."],
    problem: [
        "Die Heizung läuft auf Hochtouren, die Heizkosten explodieren, und trotzdem friere ich in meinem eigenen Seminarraum.",
        "Unsere eigene Hochschule ist ein Sanierungsfall. Hier, der Energieausweis: Klasse G. Schlechter geht's kaum.",
    ],
    courseNiia: "Gut, dass du bei uns in NIIA bist. Genau so etwas wirst du im Studium machen: Gebäude untersuchen und herausfinden, wo Energie verloren geht.",
    courseOther: "Ich leite den Studiengang Nachhaltige Ingenieurwissenschaft für Immobilien und Anlagen. Bei uns lernt man, Gebäude zu untersuchen und herauszufinden, wo Energie verloren geht. Willst du mal reinschnuppern?",
    courseOtherAnswers: ["Klar, warum nicht!", "Was macht man da genau?"],
    courseOtherReplies: [
        "Sehr schön! Keine Sorge, Vorwissen brauchst du keins.",
        "Kurz gesagt: Wir sorgen dafür, dass Gebäude und ihre Anlagen möglichst wenig Energie und Ressourcen verbrauchen. Beim Planen, beim Betrieb und beim Sanieren. Heute fangen wir klein an, mit einem Thermometer.",
    ],
    order: "Irgendwo entweicht die Wärme. Nimm das Thermometer: Halt es in der Hand, dann zeigt es dir, ob du dich einem Leck näherst. Mit dem Werkzeugkoffer dichtest du es ab. Fünf Lecks, schätze ich.",
    orderAnswers: ["Bin schon unterwegs!", "Hast du einen Tipp, wo ich anfangen soll?", "Vielleicht später."],
    orderReplies: [
        "Super! Komm zurück, wenn du alle fünf hast. Ich mach mir solange einen Tee.",
        "Schau dir die Fenster an. Und vergiss das Dach nicht, Wärme steigt nach oben.",
        "Kein Problem, die Sachen kannst du schon mal behalten. Ich bin hier. Frierend.",
    ],
    // 3. During the search.
    progress: (found) => `Na, wie läuft die Suche? Du hast schon ${found} von 5 Lecks gefunden. *reibt sich die Hände*`,
    // "-1 ECTS" is ours (dhsn-minecraft-assets#193): each leak Hadid gives a tip for costs 1 ECTS.
    progressAnswers: ["Ich brauche einen Tipp. (−1 ECTS)", "Ich habe Thermometer oder Koffer verloren.", "Ich such weiter."],
    // Tips in the fixed order of LEAKS (plan E15).
    tips: [
        "Schau mal im Seminargruppenraum vorbei. Da hat jemand gelüftet … und dann vergessen, wieder zuzumachen.",
        "Geh mal in den Eingangsbereich. Wer da reinkommt, bringt nicht nur gute Laune mit, sondern auch Laub.",
        "Wärme steigt nach oben. Ganz nach oben. Warst du schon auf dem Dach?",
        "Im Keller ist es verdächtig warm. Dabei braucht da unten doch niemand Wärme.",
        "In der Bibliothek ist es merkwürdig kühl. Dabei steht da ein Heizkörper … irgendwo.",
    ],
    replacementGiven: "Kein Problem, ich hab noch Ersatz im Schrank. Pass gut drauf auf, das war teurer als meine Heizkostenabrechnung.",
    replacementNone: "Hmm, ich sehe Thermometer und Koffer doch in deinem Inventar. Schau mal in deiner Hotbar nach!",
    keepSearching: "Sehr gut. Ich warte hier. Mit Schal.",
    // 4. Completion.
    completed: [
        "Alle fünf? Stark! Gib mir mal den alten Ausweis … (tauscht G gegen D) … Klasse D. Schon viel besser.",
        "Thermometer und Werkzeugkoffer nehme ich auch wieder zurück. Die braucht die nächste Person, die hier friert.",
    ],
    completedNiia: "Genau so arbeitest du in deinem Studium: erst messen und Verluste finden, dann sanieren. In der Praxisphase machst du das beim Praxispartner an echten Gebäuden.",
    completedOther: "Genau so arbeiten wir in NIIA: erst messen und Verluste finden, dann sanieren. In der Praxisphase machen unsere Studierenden das beim Praxispartner an echten Gebäuden.",
    thanks: "Danke dir! Zum ersten Mal diesen Winter könnte ich den Schal ablegen. Die ECTS hast du dir redlich verdient.",
    thanksAnswers: ["Gern geschehen!", "Wo erfahre ich mehr über NIIA?"],
    thanksReplies: ["Komm gern wieder vorbei. Ab jetzt sogar ohne Schal.", "Den Link zu unserer Studiengangsseite schicke ich dir in den Chat. Schau gern rein!"],
    niiaLink: `Studiengang NIIA: ${NIIA_LINK}`,
    // 5. After the quest.
    after: "Der neue Energieausweis hängt jetzt bei mir an der Pinnwand. Danke nochmal!",
    afterOther: "Und falls dich das Thema gepackt hat: NIIA freut sich über Verstärkung.",
    // Not in the dialog file (written by us, story team: "schreib einen"): certificate D is missing after the quest.
    certificateLost: "Dein Energieausweis ist weg? Kein Drama, ich hab vorsichtshalber eine Kopie gemacht. Das Original hängt ja bei mir an der Pinnwand.",
    // Sealing: texts of the quest description, per leak in the order of LEAKS.
    leakTexts: [
        "Abgedichtet! Kipplüften kühlt die Wand aus. Besser: kurz und kräftig stoßlüften.",
        "Abgedichtet! Neue Dichtungen kosten wenig und bringen viel.",
        "Abgedichtet! Wo Wärme durchs Dach entweicht, schmilzt der Schnee zuerst. Genau so findet man echte Lecks.",
        "Gedämmt! Die Wärme soll in die Seminarräume, nicht in den Keller.",
        "Regal verschoben! Möbel vor dem Heizkörper stauen die Wärme.",
    ],
    // Not in the description (placeholder, plan E14).
    almostSealed: "Fast dicht – noch einmal!",
    allFoundTitle: "Alle Lecks gefunden!",
    allFoundSubtitle: "Zurück zu Prof. Hadid in Raum 203",
    // Thermometer (plan E8/E13; "von oben/unten" are placeholders).
    // Placeholders (plan E13): a leak on another floor, by its kind (warm: heat escapes; cold: cold air comes in).
    thermometer: {
        symbol: THERMOMETER_SYMBOL,
        up: { warm: "Die Wärme kommt von oben", cold: "Kalte Luft kommt von oben" },
        down: { warm: "Die Wärme kommt von unten", cold: "Kalte Luft kommt von unten" },
    },
    thermometerLine: (reading) => `§bThermometer: ${reading}§r`,
    // Questlog (quest description, with "Thermometer" and "Hitze-Hilfe").
    questlogStart: "Deine Hochschule verliert Wärme. Finde mit dem Thermometer 5 Lecks und dichte sie mit dem Werkzeugkoffer ab. (0/5)",
    questlogProgress: (found) => `Du hast ${found}/5 Lecks abgedichtet. Tipp: Halte das Thermometer in der Hand und achte auf die Temperatur.`,
    questlogAllFound: "Du hast alle 5 Lecks abgedichtet! Kehre zu Prof. Hadid in Seminarraum 203 zurück.",
    questlogCompletedTitle: "Hitze-Hilfe abgeschlossen",
    questlogCompleted: (ects) => `Dein Energieausweis hat jetzt Klasse D · +${ects} ECTS`,
    // A short title like the other big titles ("Halt!", "Erstie"); the box grows with the text. Quest and ECTS go into
    // the subtitle (smaller font). Not in the description.
    ectsTitle: "Geschafft!",
    ectsSubtitle: (ects) => `Hitze-Hilfe · +${ects} ECTS`,
    questFinished: "Quest abgeschlossen: Hitze-Hilfe",
    // Not in the dialog file: the setup is not complete yet.
    notSetUp: "Hitze-Hilfe ist noch nicht eingerichtet (Setup-Menü: /scriptevent dhsn:heat_help_setup).",
};

// Saved in the world, once per world (single player), see docs/Speicherung.md.
const STATE_PROPERTY = "dhsn:quest_heat_help";
// Set by the setup menu; ends with _map_layout, so /scriptevent dhsn:map_cleanup keeps it.
const MAP_LAYOUT_PROPERTY = "dhsn:heat_help_map_layout";
// Marks the requirement "Operation Erstsemester" as fulfilled for this quest only (the test setup sets it; for
// testing in the real map: button in the setup menu). The student ID is still needed.
// /scriptevent dhsn:map_cleanup deletes it, so the handed-out map keeps the check.
const REQUIREMENT_PROPERTY = "dhsn:heat_help_requirement_override";

// Values the setup menu saves and their names in the menu. The layout is complete when all of them are set.
export const MAP_VALUES = {
    leak_1: "Leck 1 Seminargruppenraum",
    leak_2: "Leck 2 Eingangsbereich",
    leak_3: "Leck 3 Dach",
    leak_4: "Leck 4 Keller",
    leak_5: "Leck 5 Bibliothek",
    ground_y: "Erdgeschoss: Boden",
};
const LEAK_KEYS = ["leak_1", "leak_2", "leak_3", "leak_4", "leak_5"];

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function chat(target, text) {
    target.sendMessage(`§e${text}`);
}

function readJson(id) {
    return parseJson(id, world.getDynamicProperty(id));
}

const sameBlock = (a, b) => Math.floor(a.x) === Math.floor(b.x) && Math.floor(a.y) === Math.floor(b.y) && Math.floor(a.z) === Math.floor(b.z);

const isNiia = () => readPlayerCourse() === NIIA_COURSE;

// --------------------------------------------------
// LAYOUT (setup menu)
// --------------------------------------------------

/** @returns {Record<string, any>} The values saved by the setup menu (quests/heat-help-setup.js). */
function readMapValues() {
    const values = readJson(MAP_LAYOUT_PROPERTY);
    return values && typeof values === "object" ? values : {};
}

function missingMapValues(values) {
    return Object.keys(MAP_VALUES).filter((key) => values[key] === undefined).map((key) => MAP_VALUES[key]);
}

/**
 * @returns {{ dimension: string, leaks: LeakPlace[], groundY: number } | undefined} The layout, or undefined while
 *     values are missing.
 */
function getLayout() {
    const values = readMapValues();
    if (missingMapValues(values).length > 0) return undefined;
    return { dimension: values.dimension ?? "minecraft:overworld", leaks: LEAK_KEYS.map((key) => values[key]), groundY: values.ground_y };
}

function getDimension(layout) {
    return world.getDimension(layout.dimension);
}

/** @returns {Record<string, any>} A copy of the values saved by the setup menu. */
export function getHeatHelpMapValues() {
    return readMapValues();
}

/** @returns {string[]} Menu names of the values the setup menu still has to set. */
export function getMissingHeatHelpMapValues() {
    return missingMapValues(readMapValues());
}

/**
 * Saves values of the setup menu (merged into the saved ones; undefined deletes a value).
 * @param {Record<string, any>} changes
 */
export function setHeatHelpMapValues(changes) {
    const values = { ...readMapValues(), ...changes };
    for (const key of Object.keys(values)) if (values[key] === undefined) delete values[key];
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, Object.keys(values).length > 0 ? JSON.stringify(values) : undefined);
    reconcile();
}

/** Deletes all values of the setup menu. Cracks hidden by the quest stay away; the tag on Hadid stays. */
export function clearHeatHelpMapValues() {
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, undefined);
    reconcile();
}

/**
 * Checks the saved places, for the button "Aufbau prüfen" of the setup menu.
 * @returns {string[]} One line per problem; empty if everything fits.
 */
export function checkHeatHelpMapValues() {
    const values = readMapValues();
    const problems = [];
    let dimension;
    try {
        dimension = world.getDimension(values.dimension ?? "minecraft:overworld");
    } catch {
        return ["Unbekannte Dimension."];
    }
    const seen = [];
    for (const key of LEAK_KEYS) {
        const leak = values[key];
        if (!leak) continue;
        if (seen.some((other) => sameBlock(other, leak.location))) problems.push(`${MAP_VALUES[key]}: derselbe Block wie ein anderes Leck.`);
        seen.push(leak.location);
        try {
            const block = dimension.getBlock(leak.location);
            // Before the start the quest hides the crack: then the place is air.
            if (!block) problems.push(`${MAP_VALUES[key]}: nicht geladen, bitte näher hingehen.`);
            else if (block.typeId !== CRACK_BLOCK && block.typeId !== "minecraft:air") problems.push(`${MAP_VALUES[key]}: dort ist ${block.typeId}, erwartet: ${CRACK_BLOCK} (oder Luft, solange die Quest nicht läuft).`);
        } catch {
            problems.push(`${MAP_VALUES[key]}: nicht geladen, bitte näher hingehen.`);
        }
        if (typeof values.ground_y === "number" && key === "leak_4" && leak.location.y >= values.ground_y) problems.push(`${MAP_VALUES[key]} liegt nicht unter dem Erdgeschoss-Boden (Keller?).`);
    }
    const lecturers = findLecturers();
    if (lecturers.length === 0) problems.push("Keine Prof. Hadid: im Menü „Prof. Hadid (NPC ansehen)“ setzen.");
    if (lecturers.length > 1) problems.push(`${lecturers.length} NPCs tragen den Tag von Prof. Hadid; es darf nur einer sein.`);
    return problems;
}

// --------------------------------------------------
// STATE
// --------------------------------------------------

/** @returns {HeatHelpState | undefined} */
function readState() {
    return normalizeState(readJson(STATE_PROPERTY));
}

function requirementOverridden() {
    return world.getDynamicProperty(REQUIREMENT_PROPERTY) === true;
}

/** @param {HeatHelpState | undefined} state */
function writeState(state) {
    world.setDynamicProperty(STATE_PROPERTY, state ? JSON.stringify(state) : undefined);
}

const isRunning = (state) => state?.status === "started";

/** The index of the quest leak at this block, or -1. */
function leakIndexAt(layout, dimensionId, location) {
    if (!layout || dimensionId !== layout.dimension) return -1;
    return layout.leaks.findIndex((leak) => sameBlock(leak.location, location));
}

// --------------------------------------------------
// INVENTORY
// --------------------------------------------------

function inventory(player) {
    return player.getComponent("minecraft:inventory")?.container;
}

/** How many items of this type the player has in the inventory. */
function countItem(player, typeId) {
    const container = inventory(player);
    if (!container) return 0;
    let count = 0;
    for (let slot = 0; slot < container.size; slot++) {
        const item = container.getItem(slot);
        if (item?.typeId === typeId) count += item.amount;
    }
    return count;
}

/** Removes every item of these types from the inventory (also locked ones and several copies). */
function removeItems(player, typeIds) {
    const container = inventory(player);
    if (!container) return;
    for (let slot = 0; slot < container.size; slot++) {
        const item = container.getItem(slot);
        if (item && typeIds.includes(item.typeId)) container.setItem(slot, undefined);
    }
}

/**
 * Gives one item; thermometer and toolbox stay in the inventory (cannot be dropped, plan E11). With a full inventory
 * the item drops at the player's feet.
 */
function giveItem(player, typeId, locked = false) {
    const item = new ItemStack(typeId, 1);
    if (locked) item.lockMode = ItemLockMode.inventory;
    const rest = inventory(player)?.addItem(item);
    if (rest) player.dimension.spawnItem(rest, player.location);
}

function giveTools(player, which) {
    if (which.includes("thermometer")) giveItem(player, THERMOMETER_ITEM, true);
    if (which.includes("toolbox")) giveItem(player, TOOLBOX_ITEM, true);
}

function holds(player, typeId) {
    try {
        return inventory(player)?.getItem(player.selectedSlotIndex)?.typeId === typeId;
    } catch {
        return false;
    }
}

// --------------------------------------------------
// THERMOMETER
// --------------------------------------------------

/** @type {string | undefined} The current thermometer reading, shown as a line in the questlog (plan E4, 02.12.2026). */
let thermometerText;

/**
 * Reads the thermometer while the quest runs and the player holds it in the selected slot; otherwise no line. Shown in
 * the questlog and not as a title: the title channel also carries the ECTS label (ects.js, hud_screen.json), and the
 * action bar belongs to the questlog.
 */
function updateThermometer() {
    let text;
    const state = readState();
    const layout = getLayout();
    const player = world.getAllPlayers()[0];
    try {
        if (isRunning(state) && layout && player && player.dimension.id === layout.dimension && holds(player, THERMOMETER_ITEM)) {
            const open = layout.leaks.flatMap((leak, index) => (state.leaks[index] === "removed" ? [] : [{ location: leak.location, kind: LEAK_KINDS[index] }]));
            text = formatReading(thermometerReading(player.location, open, layout.groundY), TEXTS.thermometer);
        }
    } catch {
        // The player may be leaving.
    }
    if (text === thermometerText) return;
    thermometerText = text;
    updateQuestlog();
}

// --------------------------------------------------
// QUESTLOG
// --------------------------------------------------

/** @type {any} The entry of this quest in the shared questlog, if shown. */
let questlogEntry;
// Until this tick "Hitze-Hilfe abgeschlossen" stays in the questlog.
let completedShownUntil = 0;

function updateQuestlog() {
    const state = readState();
    let title = TEXTS.questTitle;
    let lines;
    if (isRunning(state)) {
        const found = countRemoved(state.leaks);
        lines = [found === 0 ? TEXTS.questlogStart : found < LEAKS.length ? TEXTS.questlogProgress(found) : TEXTS.questlogAllFound];
        if (thermometerText) lines.push(TEXTS.thermometerLine(thermometerText));
    } else if (state?.status === "done" && system.currentTick < completedShownUntil) {
        title = TEXTS.questlogCompletedTitle;
        lines = [TEXTS.questlogCompleted(heatHelpEcts(state.tips))];
    }
    if (!lines) {
        if (questlogEntry) questlog.removeEntry(questlogEntry);
        questlogEntry = undefined;
        return;
    }
    if (!questlogEntry) {
        questlogEntry = questlog.createEntry({ title, lines, order: 6 });
        return;
    }
    if (questlogEntry.title !== title) questlogEntry.title = title;
    if (questlogEntry.lines.join("\n") !== lines.join("\n")) questlogEntry.lines = lines;
}

// --------------------------------------------------
// WORLD (cracks, Hadid, pending reward)
// --------------------------------------------------

function findLecturers() {
    const found = new Map();
    for (const id of ["minecraft:overworld", "minecraft:nether", "minecraft:the_end"]) {
        try {
            for (const entity of world.getDimension(id).getEntities({ tags: [LECTURER_TAG] })) found.set(entity.id, entity);
        } catch {
            // Dimension not available.
        }
    }
    return [...found.values()];
}

/**
 * A crack of the quest stands in the world exactly while the quest runs and the leak is not removed: hidden before the
 * start and after the end (plan F12). Only air is replaced by a crack, nothing else (plan E1). Unloaded places are
 * done by a later run.
 * @param {{ dimension: string, leaks: (LeakPlace | undefined)[] }} layout Leaks not set yet are undefined.
 * @param {HeatHelpState | undefined} state
 */
function placeCracks(layout, state) {
    const dimension = getDimension(layout);
    layout.leaks.forEach((leak, index) => {
        if (!leak) return; // not set in the setup menu yet
        try {
            const block = dimension.getBlock(leak.location);
            if (!block) return;
            const wanted = isRunning(state) && state.leaks[index] !== "removed";
            if (wanted && block.typeId === "minecraft:air") {
                block.setPermutation(resolveCrack(leak));
                if (state.leaks[index] === "open") unsilenceCrack(layout.dimension, leak.location);
            } else if (!wanted && block.typeId === CRACK_BLOCK) {
                block.setType("minecraft:air");
                unsilenceCrack(layout.dimension, leak.location);
            } else if (wanted && block.typeId === CRACK_BLOCK && state.leaks[index] === "open" && isCrackSilenced(block)) {
                // Sealed in an earlier run (e.g. before a reset while the chunk was not loaded): open again.
                unsilenceCrack(layout.dimension, leak.location);
            }
        } catch (error) {
            console.warn(`[heat-help] Could not update leak ${index + 1}: ${error}`);
        }
    });
}

/** The crack block of a leak, with its saved direction. */
function resolveCrack(leak) {
    return BlockPermutation.resolve(CRACK_BLOCK, leak.direction ? { "minecraft:cardinal_direction": leak.direction } : {});
}

/**
 * Brings the world in line with the saved state: cracks, Hadid's name, the questlog and a pending reward. Called
 * regularly and after every change, so nothing is lost if a step was interrupted (unloaded area, /reload).
 */
function reconcile() {
    try {
        const state = readState();
        updateQuestlog();
        for (const lecturer of findLecturers()) {
            // An NPC sets its default name shortly after spawning; set Hadid's name again whenever it differs.
            if (lecturer.nameTag !== LECTURER_NAME) lecturer.nameTag = LECTURER_NAME;
        }
        // Also with an incomplete layout: every crack set in the menu is hidden right away until the quest starts.
        const values = readMapValues();
        const leaks = LEAK_KEYS.map((key) => values[key]);
        if (leaks.some(Boolean)) placeCracks({ dimension: values.dimension ?? "minecraft:overworld", leaks }, state);
        const player = world.getAllPlayers()[0];
        if (state?.status === "done" && !state.rewarded && player) finish(player);
    } catch (error) {
        console.warn(`[heat-help] Reconcile failed: ${error}`);
    }
}

// --------------------------------------------------
// TOOLBOX
// --------------------------------------------------

// The toolbox only works during the quest and only at its open leaks (plan E12, F13).
setCrackRepairPolicy(({ block }) => {
    const state = readState();
    if (!isRunning(state)) return false;
    const index = leakIndexAt(getLayout(), block.dimension.id, block.location);
    return index >= 0 && state.leaks[index] !== "removed";
});

// Entrance and roof let cold air in: their cracks show snowflakes instead of steam (crack-style.js, cracks.js).
setColdCrackCheck(({ dimensionId, location }) => {
    const index = leakIndexAt(getLayout(), dimensionId, location);
    return index >= 0 && LEAK_KINDS[index] === "cold";
});

onCrackRepair(({ player, dimensionId, location, step }) => {
    const state = readState();
    const index = leakIndexAt(getLayout(), dimensionId, location);
    if (!isRunning(state) || index < 0 || state.leaks[index] === "removed") return;
    state.leaks[index] = step === "removed" ? "removed" : "silenced";
    writeState(state);
    updateQuestlog();
    if (step !== "removed") {
        chat(player, TEXTS.almostSealed);
        return;
    }
    const found = countRemoved(state.leaks);
    chat(player, `${TEXTS.leakTexts[index]} (${found}/5)`);
    if (found < LEAKS.length) return;
    player.onScreenDisplay.setTitle(TEXTS.allFoundTitle, { subtitle: TEXTS.allFoundSubtitle, fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20 });
    refreshEctsLabel(player, BIG_TITLE_TICKS + 5); // a big title can hide the ECTS label, see ects.js
    try {
        player.dimension.playSound("random.levelup", player.location);
    } catch {
        // Only decoration.
    }
});

// --------------------------------------------------
// DIALOGS
// --------------------------------------------------

/** Players with an open dialog of this quest; a second click does not open a second one. */
const playersInDialog = new Set();

async function inDialog(player, run) {
    if (playersInDialog.has(player.id)) return;
    playersInDialog.add(player.id);
    try {
        await run();
    } finally {
        playersInDialog.delete(player.id);
        // Only the call that held the dialog gets here: now the HUD sees the ECTS label and the reward title.
        if (pendingCelebration && player.isValid) celebrate(player);
    }
}

/** A page of Hadid with one button. Resolves to true if the button was pressed (not closed). */
async function page(player, body, button = TEXTS.next) {
    const response = await showForm(player, new ActionFormData().title(TEXTS.lecturerName).body(body).button(button));
    return response?.selection === 0;
}

/** A page of Hadid with answers. Resolves to the index of the answer, or undefined if closed. */
async function choice(player, body, answers) {
    const form = new ActionFormData().title(TEXTS.lecturerName).body(body);
    for (const answer of answers) form.button(answer);
    const response = await showForm(player, form);
    return response?.selection;
}

/**
 * Forgets the toolbox's "sealed" flag of every configured leak, also of cracks in chunks that are not loaded (a reset
 * must not leave a crack sealed for the next run).
 */
function unsilenceAllLeaks() {
    const values = readMapValues();
    const dimension = values.dimension ?? "minecraft:overworld";
    for (const key of LEAK_KEYS) if (values[key]?.location) unsilenceCrack(dimension, values[key].location);
}

/** Starts the quest: state, items, cracks (at the order, before the player answers). */
function startQuest(player) {
    unsilenceAllLeaks();
    writeState({ status: "started", leaks: LEAKS.map(() => "open"), rewarded: false, tips: [] });
    giveItem(player, CERTIFICATE_G);
    giveTools(player, ["thermometer", "toolbox"]);
    reconcile();
}

/** Hadid before the quest: greeting, problem, study program, order. Closing before the order saves nothing. */
async function offerQuest(player) {
    if (!checkStudentRequirement(player, { skipOperationFreshman: requirementOverridden() }).ok) {
        await page(player, TEXTS.noStudentId, TEXTS.close);
        return;
    }
    const greeting = await choice(player, TEXTS.greeting, TEXTS.greetingAnswers);
    if (greeting === undefined || !(await page(player, TEXTS.greetingReplies[greeting]))) return;
    for (const text of TEXTS.problem) if (!(await page(player, text))) return;
    if (isNiia()) {
        if (!(await page(player, TEXTS.courseNiia))) return;
    } else {
        const answer = await choice(player, TEXTS.courseOther, TEXTS.courseOtherAnswers);
        if (answer === undefined || !(await page(player, TEXTS.courseOtherReplies[answer]))) return;
    }
    if (readState()) return; // Started meanwhile (e.g. setup menu).
    startQuest(player);
    const answer = await choice(player, TEXTS.order, TEXTS.orderAnswers);
    if (answer !== undefined) await page(player, TEXTS.orderReplies[answer], TEXTS.close);
}

/** Hadid during the search: tip, replacement, keep searching. */
async function duringSearch(player, state) {
    const answer = await choice(player, TEXTS.progress(countRemoved(state.leaks)), TEXTS.progressAnswers);
    if (answer === 0) {
        const now = readState();
        const index = tipIndex(now?.leaks ?? state.leaks);
        if (index < 0) return;
        // Counted per leak: asking again about the same leak costs nothing more.
        if (isRunning(now) && !now.tips.includes(index)) writeState({ ...now, tips: [...now.tips, index] });
        await page(player, TEXTS.tips[index], TEXTS.close);
    } else if (answer === 1) {
        const missing = missingTools({ thermometer: countItem(player, THERMOMETER_ITEM), toolbox: countItem(player, TOOLBOX_ITEM) });
        if (missing.length > 0 && isRunning(readState())) giveTools(player, missing);
        await page(player, missing.length > 0 ? TEXTS.replacementGiven : TEXTS.replacementNone, TEXTS.close);
    } else if (answer === 2) {
        await page(player, TEXTS.keepSearching, TEXTS.close);
    }
}

/** Hadid at 5/5: swap, reward, texts. */
async function complete(player) {
    const state = readState();
    if (!isRunning(state) || countRemoved(state.leaks) < LEAKS.length) return;
    writeState({ ...state, status: "done", rewarded: false });
    finish(player);
    const niia = isNiia();
    for (const text of TEXTS.completed) if (!(await page(player, text))) return;
    if (!(await page(player, niia ? TEXTS.completedNiia : TEXTS.completedOther))) return;
    const answers = niia ? TEXTS.thanksAnswers.slice(0, 1) : TEXTS.thanksAnswers;
    const answer = await choice(player, TEXTS.thanks, answers);
    if (answer === undefined) return;
    if (answer === 1) chat(player, TEXTS.niiaLink);
    await page(player, TEXTS.thanksReplies[answer], TEXTS.close);
}

/** Hadid after the quest; a missing certificate D is replaced (plan F11). */
async function afterQuest(player) {
    const lines = [];
    if (countItem(player, CERTIFICATE_D) === 0) {
        giveItem(player, CERTIFICATE_D);
        lines.push(TEXTS.certificateLost);
    }
    lines.push(TEXTS.after);
    if (!isNiia()) lines.push(TEXTS.afterOther);
    await page(player, lines.join("\n\n"), TEXTS.close);
}

function talkToLecturer(player) {
    return inDialog(player, async () => {
        if (!getLayout()) {
            chat(player, TEXTS.notSetUp);
            return;
        }
        const state = readState();
        if (!state) await offerQuest(player);
        else if (state.status === "done") {
            if (!state.rewarded) finish(player);
            await afterQuest(player);
        } else if (countRemoved(state.leaks) < LEAKS.length) await duringSearch(player, state);
        else await complete(player);
    });
}

/** @type {{ newAcademicTitle: boolean, ects: number } | undefined} Set by finish(), shown by celebrate() once no dialog is open. */
let pendingCelebration;

/**
 * The screen part of the reward, after Hadid's dialog is closed. ECTS and items are given at the start of the
 * completion dialog (finish), but the ECTS label above the XP bar is only updated by a hidden 1-tick title (ects.js):
 * while a form is open, the HUD misses it and the label disappears (seen in the game, 02.12.2026). So: send the label
 * again, then our big title "Geschafft!" (subtitle "Hitze-Hilfe · +10 ECTS") with sound, then the label once more
 * (a big title can hide it as well). With a new academic title, ects.js has shown its own title already; then ours is
 * left out.
 * @param {Player} player
 */
function celebrate(player) {
    const pending = pendingCelebration;
    if (!pending) return;
    pendingCelebration = undefined;
    refreshEctsLabel(player, 2);
    system.runTimeout(() => {
        try {
            if (!pending.newAcademicTitle) player.onScreenDisplay.setTitle(TEXTS.ectsTitle, { subtitle: TEXTS.ectsSubtitle(pending.ects), fadeInDuration: 10, stayDuration: 60, fadeOutDuration: 20 });
            player.dimension.playSound("random.levelup", player.location);
        } catch {
            // The player left.
        }
        refreshEctsLabel(player, BIG_TITLE_TICKS + 5);
    }, ECTS_TITLE_DELAY);
}

/**
 * Swaps the items and gives the ECTS, once. "rewarded" is saved only after the ECTS really went up (or were full
 * already), so a reward that failed stays pending and is given by the next reconcile.
 */
function finish(player) {
    const state = readState();
    if (state?.status !== "done" || state.rewarded || !player.isValid) return;
    const before = getEcts(player);
    const ects = heatHelpEcts(state.tips);
    try {
        addEcts(player, ects);
    } catch (error) {
        console.warn(`[heat-help] addEcts failed: ${error}`);
    }
    if (!(getEcts(player) > before || before >= MAX_ECTS)) {
        console.warn("[heat-help] The ECTS were not credited; trying again later.");
        return;
    }
    writeState({ ...state, rewarded: true });
    try {
        removeItems(player, [CERTIFICATE_G, THERMOMETER_ITEM, TOOLBOX_ITEM]);
        if (countItem(player, CERTIFICATE_D) === 0) giveItem(player, CERTIFICATE_D);
    } catch (error) {
        console.warn(`[heat-help] Could not swap the items: ${error}`);
    }
    completedShownUntil = system.currentTick + COMPLETED_SHOWN;
    system.runTimeout(() => updateQuestlog(), COMPLETED_SHOWN + 1);
    reconcile();
    try {
        chat(player, TEXTS.questFinished);
    } catch {
        // The player left.
    }
    // The screen part comes when no dialog of the quest is open (see celebrate).
    pendingCelebration = { newAcademicTitle: getTitle(before) !== getTitle(getEcts(player)), ects };
    if (!playersInDialog.has(player.id)) celebrate(player);
    try {
        onQuestFinished(player);
    } catch (error) {
        console.warn(`[heat-help] onQuestFinished failed: ${error}`);
    }
}

// --------------------------------------------------
// EVENTS
// --------------------------------------------------

world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (!event.target.hasTag(LECTURER_TAG) || isSetupCompass(event.itemStack)) return;
    event.cancel = true;
    const player = event.player;
    system.run(() => talkToLecturer(player));
});

world.afterEvents.worldLoad.subscribe(() => reconcile());
system.runInterval(() => reconcile(), RECONCILE_INTERVAL);
system.runInterval(() => updateThermometer(), THERMOMETER_INTERVAL);

// --------------------------------------------------
// TOOLS FOR THE SETUP MENU (no commands)
// --------------------------------------------------

/** Throws away the progress (ECTS already given stay): the cracks disappear until the quest starts again. Items stay. */
export function resetHeatHelp() {
    writeState(undefined);
    completedShownUntil = 0;
    pendingCelebration = undefined;
    unsilenceAllLeaks();
    reconcile();
}

/** @returns {string} The state of the quest as text, for the button "Quest-Stand anzeigen". */
export function describeHeatHelpState() {
    const state = readState();
    const names = ["Seminargruppenraum", "Eingang", "Dach", "Keller", "Bibliothek"];
    const lines = [
        state
            ? `Hitze-Hilfe: ${state.status === "done" ? `abgeschlossen, ${state.rewarded ? "ECTS vergeben" : "ECTS ausstehend"}` : `läuft, ${countRemoved(state.leaks)}/5`}. Tipps: ${state.tips.length} (${heatHelpEcts(state.tips)} ECTS). Lecks: ${state.leaks.map((leak, i) => `${names[i]} ${leak === "open" ? "offen" : leak === "silenced" ? "still" : "weg"}`).join(", ")}`
            : "Hitze-Hilfe: nicht begonnen",
    ];
    const missing = getMissingHeatHelpMapValues();
    lines.push(missing.length === 0 ? "Layout vollständig." : `Es fehlt: ${missing.join(", ")}`);
    lines.push(`Voraussetzung Operation Erstsemester: ${requirementOverridden() ? "übersprungen (Test)" : "wird geprüft"}.`);
    lines.push(`Prof. Hadid: ${findLecturers().length} NPC mit Tag. Studiengang: ${readPlayerCourse() ?? "keiner"} (${isNiia() ? "NIIA-Texte" : "Texte für andere Studiengänge"}).`);
    return lines.join("\n");
}

/**
 * For testing the end: starts the quest if needed (with the items), marks leaks 1–4 as removed and the library leak as
 * open (its crack comes back if it was removed).
 * @param {Player} player
 */
export function skipHeatHelpToLastLeak(player) {
    const state = readState();
    if (state?.status === "done") resetHeatHelp();
    if (!isRunning(readState())) startQuest(player);
    const now = /** @type {HeatHelpState} */ (readState());
    // Leaks 1–4 removed; the last one open again (also if it was removed or sealed before), so exactly one is left.
    writeState({ ...now, leaks: now.leaks.map((_, index) => (index < LEAKS.length - 1 ? "removed" : "open")) });
    const values = readMapValues();
    const last = values[LEAK_KEYS[LEAK_KEYS.length - 1]];
    if (last?.location) unsilenceCrack(values.dimension ?? "minecraft:overworld", last.location);
    reconcile();
}

/** @returns {boolean} Whether "Operation Erstsemester" is skipped for this quest (testing). */
export function isHeatHelpRequirementSkipped() {
    return requirementOverridden();
}

/**
 * Skips "Operation Erstsemester" for this quest (testing; the student ID is still needed) or checks it again.
 * Saved in the world; /scriptevent dhsn:map_cleanup deletes it, so the handed-out map keeps the check.
 * @param {boolean} skipped
 */
export function setHeatHelpRequirementSkipped(skipped) {
    world.setDynamicProperty(REQUIREMENT_PROPERTY, skipped ? true : undefined);
}
