import { EasingType, EquipmentSlot, GameMode, ItemStack, MolangVariableMap, system, world } from "@minecraft/server";
import { ActionFormData, FormCancelationReason } from "@minecraft/server-ui";
import { getEcts } from "../ects.js";
import { createArea, isInArea } from "../events/area.js";
import { questlog } from "../questlog.js";
import { isSetupCompass } from "../util/setup-menu.js";
import { parseJson } from "../util/storage.js";
import { readPlayerName } from "./operation-freshman/persist.js";
import { isDeliveryMode, showDeliveryModeRequired } from "../util/delivery-mode.js";

// Quest "Das große Finale" (ticket #148), the last quest of the game. Source: the quest document
// "Quest_das_große_Finale" (story team), texts word for word where the document has them.
// 1. Unlock: as soon as the player has at least 90 ECTS, the questlog says to go to Lucas in room 403.
// 2. Decision: Lucas asks whether the player wants to finish now. "Later" changes nothing; Lucas can be asked again.
// 3. Scene change: the screen fades to black, all NPCs leave the university building and gather in front of it,
//    Lucas goes to his place in front of the crowd, the player is put on the square in front of the building
//    (looking at it), night falls, the friendly ghast Nimbus waits. A camera ride shows the scene, then the
//    player sees through their own eyes again.
// 4. Ceremony: Lucas gives his speech, the link to the DHSN Leipzig goes into the chat, the player gets the
//    doctor's hat and their certificate, the fireworks start behind the building. The quest is done; the player
//    can ride Nimbus. Afterwards Lucas offers the creative mode (optional reward of the document).
// The game is single player: the progress is stored once per world.
// Commands: see the bottom of this file. Documentation: docs/quests/finale-quest.md
//
// The quest does not know the map yet: all places are in one LAYOUT (see CONFIGURATION). They can be set in the
// game with the setup menu (quests/finale-setup.js, /scriptevent dhsn:finale_setup), and the test setup
// (events/test-finale.js, /scriptevent dhsn:quest_test_finale) builds a small campus with its own layout.

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

/**
 * @typedef {import("@minecraft/server").Vector3} Vector3
 * @typedef {{ from: Vector3, to: Vector3 }} Corners Two corner blocks of a box, in any order. Both belong to the box.
 */

/**
 * One station of the camera ride.
 * @typedef {object} CameraShot
 * @property {Vector3} location Where the camera is at the end of the shot.
 * @property {Vector3} facing The point the camera looks at.
 * @property {number} seconds How long the flight to this position takes. The first shot is always a jump.
 */

/**
 * Everything the quest needs to know about the map.
 * @typedef {object} FinaleLayout
 * @property {string} [dimension] Dimension id of everything below, defaults to "minecraft:overworld".
 * @property {Corners} building The university building, from the lowest floor to the roof. Every NPC inside it
 *     (except Lucas) joins the crowd in front of the building when the ceremony starts.
 * @property {Vector3} plaza Where the player stands during the ceremony (feet position, block).
 * @property {Vector3} plazaFacing The point the player looks at there: the building.
 * @property {Vector3} stage Where Lucas stands during his speech (feet position, block). He looks at the player.
 * @property {Corners} crowd The area in front of the building where the NPCs gather, at floor level.
 * @property {Vector3[]} fireworks Launch points of the fireworks behind the building, at least one.
 * @property {Vector3} nimbus Where the friendly ghast Nimbus waits (feet position, block). Needs about 5 x 5 x 5 free blocks.
 * @property {CameraShot[]} [cameraPath] Optional camera ride after the fade. Without it, the camera starts high
 *     above the square and flies down to the player. Either way it ends at the player's eyes.
 * @property {boolean} [ignoreRequirement] True: the quest is unlocked without 90 ECTS. Only the test setup sets it.
 */

// The places in the real map. Undefined means "not built yet": the quest then does nothing, except in a world
// where the setup menu or the test setup saved a layout, which takes precedence (see getLayout).
/** @type {FinaleLayout | undefined} */
const LAYOUT = undefined;

// Lucas. Any NPC entity that carries this tag is the Lucas of this quest (the asset is dhsn:ersti_coach, the same
// as in "Operation Erstsemester"). The setup menu sets the tag, or in the world:
//   /tag @e[type=dhsn:ersti_coach,r=5] add dhsn:finale_lucas
// "Operation Erstsemester" removes other Lucas entities than its own; it leaves the ones with this tag alone.
export const LUCAS_TAG = "dhsn:finale_lucas";
// The ghast Nimbus spawned by the quest carries this tag, so it is spawned only once.
export const NIMBUS_TAG = "dhsn:finale_nimbus";
// A Nimbus that got the vanilla event "minecraft:on_harnessed" (see harnessNimbus).
const NIMBUS_HARNESSED_TAG = "dhsn:finale_nimbus_harnessed";
// NPCs moved to the crowd carry this tag (and keep it).
export const GUEST_TAG = "dhsn:finale_guest";

// The quest is unlocked from this many ECTS on (quest document: "mindestens 90 ECTS-Punkte").
export const REQUIRED_ECTS = 90;

// The time of day after the scene change: "time set night".
const NIGHT_TIME = 13000;

// The ghast. minecraft:happy_ghast is the friendly ghast of vanilla Minecraft; it can only be ridden with a harness.
const NIMBUS_ENTITY = "minecraft:happy_ghast";
const NIMBUS_NAME = "Nimbus";
const NIMBUS_HARNESS = "minecraft:light_blue_harness";
// Nimbus stays at his place while nobody rides him: once he is unridden for this many ticks and more than
// NIMBUS_MAX_DRIFT blocks away, he is put back. Checked every NIMBUS_CHECK_INTERVAL ticks.
const NIMBUS_RETURN_DELAY = 100;
const NIMBUS_MAX_DRIFT = 1.5;
const NIMBUS_CHECK_INTERVAL = 10;

// The rewards (both assets exist already).
const HAT_ITEM = "myname:doctor_hat";
const CERTIFICATE_ITEM = "dhsn:certificate";

// After the quest, Lucas offers the creative mode (optional reward of the quest document).
// "ask": Lucas asks once after the fireworks and offers it again on every click; "never": no creative mode.
const CREATIVE_MODE = "ask";

// The fireworks: how many rockets, and how many ticks between two launches.
const FIREWORK_ROCKETS = 26;
const FIREWORK_INTERVAL = 12;
// Particle of the explosion, defined in resource_pack/particles/firework_burst.json; colored with variable.color.
const FIREWORK_PARTICLE = "dhsn:firework_burst";
const FIREWORK_COLORS = [
    { red: 1, green: 0.25, blue: 0.25 },
    { red: 1, green: 0.8, blue: 0.2 },
    { red: 0.3, green: 1, blue: 0.4 },
    { red: 0.3, green: 0.6, blue: 1 },
    { red: 0.9, green: 0.4, blue: 1 },
    { red: 1, green: 1, blue: 1 },
];

// Timing of the scene change, in ticks: fade to black, black, back.
const FADE = { in: 20, hold: 40, out: 20 };
// Default camera ride (no cameraPath): seconds of the flight from above the square down to the player.
const DEFAULT_RIDE_SECONDS = 5;
// The NPCs stand this many blocks apart in the crowd.
const CROWD_SPACING = 2;

// Dialog texts word for word from the quest document ("3. Dialog mit Lucas", "2. Questlog-Einträge & Ziele");
// only the page breaks are ours. Texts that are not in the document are marked "not in the document".
// All chat output is yellow (see chat()), so chat texts should not contain color codes.
const LINK = "https://www.dhsn.de/leipzig/";
const TEXTS = {
    lucasName: "Lucas (mit c)",
    // Questlog, by state. The objective is the line in the questlog; the description goes into the chat once.
    unlocked: {
        title: "Das große Finale – Bereit für den Abschluss?",
        description:
            "Herzlichen Glückwunsch! Du hast mindestens 90 ECTS-Punkte gesammelt und damit alle Voraussetzungen für deinen Abschluss erfüllt. "
            + "Begib dich in den Dozentenraum (Raum 403) und sprich mit Lucas, wenn du bereit bist, dein Studium feierlich zu beenden.",
        objective: "Sprich mit Lucas im Dozentenraum (Raum 403).",
    },
    ceremony: {
        title: "Das große Finale – Die Abschlussfeier",
        description: "Es ist so weit! Versammle dich vor dem Hochschulgebäude, nimm deine Auszeichnungen von Lucas entgegen und feiere deinen erfolgreichen Abschluss.",
        objective: "Höre dir Lucas’ Abschlussworte vor der Hochschule an.",
    },
    done: {
        title: "Das große Finale (Abgeschlossen)",
        description:
            "Du hast dein Studium an der Dualen Hochschule Sachsen in Leipzig erfolgreich abgeschlossen! Mit Zeugnis und Doktorhut im Gepäck "
            + `kannst du nun auf dem freundlichen Ghast die Welt aus der Luft erkunden. Weitere Infos zum echten Studium findest du unter ${LINK}.`,
        objective: "Steig auf Nimbus und erkunde die Welt aus der Luft.", // not in the document
    },
    // Scene 1: room 403, the decision.
    decision:
        "Hallo! Ich habe schon gesehen, wie fleißig du hier auf dem Campus unterwegs warst – du hast mittlerweile genug ECTS-Punkte für deinen Abschluss gesammelt.\n\n"
        + "Wenn du möchtest, können wir jetzt die offizielle Abschlusszeremonie einleiten. Bedenke aber: Sobald wir starten, schließen wir das Kapitel im Hochschulgebäude ab "
        + "und du kannst danach keine weiteren Aufgaben mehr im Inneren erledigen. Möchtest du das Ende jetzt einleiten oder dir vorher noch etwas Zeit nehmen, um dich auf dem Campus umzusehen?",
    decisionStart: "Ich bin bereit – lass uns den Abschluss feiern!",
    decisionLater: "Ich möchte mich vorher noch ein bisschen umsehen.",
    start: "Wunderbar! Dann folge mir nach draußen vor das Gebäude – alle warten schon auf dich!",
    startButton: "Los geht's!", // not in the document
    later: "Gar kein Problem, lass dir ruhig Zeit! Wenn du soweit bist, findest du mich hier in Raum 403.",
    laterButton: "Bis später!", // not in the document
    // Scene 2: in front of the university, the speech, as pages.
    speech: [
        "Herzlich willkommen vor unserer Studienakademie! Im Namen des gesamten Teams gratuliere ich dir herzlich zu deinem erfolgreichen Abschluss hier bei uns.",
        "Du hast einen tollen Einblick in den Studienalltag an der Dualen Hochschule Sachsen in Leipzig bekommen. Falls du Lust hast, das Ganze auch im echten Leben zu erleben, "
            + "findest du alle Infos zu Studiengängen, Bewerbung und Praxispartnern auf unserer Website: dhsn.de/leipzig. Ich habe dir den Link zusätzlich direkt in den Chat gestellt.",
        "Hier sind dein offizielles Zeugnis und natürlich der verdiente Doktorhut. Und jetzt: Bühne frei für dein Abschlussfeuerwerk – "
            + "und schau danach unbedingt bei Nimbus vorbei, er wartet schon auf einen Rundflug mit dir!",
    ],
    next: "Weiter",
    speechEnd: "Danke, Lucas!", // not in the document
    // Not in the document: shown instead of the scene change while the Delivery-Modus is off (util/delivery-mode.js).
    deliveryModeRequired:
        "Jetzt würde die letzte Phase der Quest beginnen: Der Bildschirm blendet ab, du wirst vor die Hochschule teleportiert, "
        + "alle NPCs verlassen das Gebäude und versammeln sich dort, es wird Nacht, Lucas hält seine Rede, das Feuerwerk startet und Nimbus erscheint.\n\n"
        + "Das verändert die Welt dauerhaft und passiert deshalb nur im Delivery-Modus. Die Quest bleibt freigeschaltet: Sprich Lucas danach einfach wieder an.",
    chatLink: `[DHSN Leipzig] Alle Infos rund ums Studium findest du hier: ${LINK}`,
    // Not in the document.
    notYet: (ects) => `Hallo! Schön, dich zu sehen. Für deinen Abschluss brauchst du mindestens ${REQUIRED_ECTS} ECTS-Punkte, du hast ${ects}. Komm wieder, wenn du so weit bist!`,
    close: "Tschüss!",
    afterwards: "Herzlichen Glückwunsch nochmal zu deinem Abschluss! Nimbus wartet vor der Hochschule auf dich.",
    creativeOn: "In den Kreativmodus wechseln",
    creativeOff: "Zurück in den Abenteuermodus",
    fireworksAgain: "Noch ein Feuerwerk, bitte!",
    creativeAsk: "Übrigens: Jetzt, wo du fertig bist, darfst du die Welt frei gestalten. Möchtest du in den Kreativmodus wechseln? Du kannst mich später jederzeit wieder fragen.",
    creativeYes: "Ja, Kreativmodus!",
    creativeNo: "Nein, ich fliege lieber mit Nimbus.",
    creativeEnabled: "Kreativmodus an. Zurück in den Abenteuermodus: Lucas ansprechen.",
    adventureEnabled: "Abenteuermodus an.",
    rewardsReceived: "Du hast den Doktorhut und dein Zeugnis bekommen.",
    certificateName: (name) => `Zeugnis von ${name}`,
    // The ECTS line only with a real count (the test setup skips the 90 ECTS).
    certificateLore: (ects) => ["Duale Hochschule Sachsen", "Studienakademie Leipzig", ...(ects >= REQUIRED_ECTS ? [`Abschluss mit ${ects} ECTS`] : [])],
    nimbusHarness: "Nimbus hat noch kein Geschirr. Leg ihm das Geschirr aus deinem Inventar an (Rechtsklick), dann kannst du aufsteigen.",
    questFinished: "Quest abgeschlossen: Das große Finale",
    reset: "Das große Finale wurde zurückgesetzt.",
    noLayout: "Kein Layout: Die Quest kennt die Karte noch nicht. Einrichten mit /scriptevent dhsn:finale_setup oder Testaufbau mit /scriptevent dhsn:quest_test_finale.",
};

// Saved in the world, once per world (single player), see docs/Speicherung.md.
const STATE_PROPERTY = "dhsn:quest_finale";
const TEST_LAYOUT_PROPERTY = "dhsn:finale_test_layout";
// Set by the setup menu; ends with _map_layout, so /scriptevent dhsn:map_cleanup keeps it.
const MAP_LAYOUT_PROPERTY = "dhsn:finale_map_layout";

const RESET_COMMAND = "dhsn:quest_reset_finale";
const STATE_COMMAND = "dhsn:quest_finale_state";
const TEST_CLEAR_COMMAND = "dhsn:quest_test_finale_clear";
const FIREWORKS_COMMAND = "dhsn:finale_fireworks";

// How often the unlock (90 ECTS) is checked, in ticks.
const UNLOCK_CHECK_INTERVAL = 40;

// Hook for what follows the quest. Called once when the quest is finished.
function onQuestFinished(player) {}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

// All chat output of the quest is yellow.
function chat(target, text) {
    try {
        target.sendMessage(`§e${text}`);
    } catch {
        // The player left in the meantime.
    }
}

function readJson(id) {
    return parseJson(id, world.getDynamicProperty(id));
}

/** Runs a command for an entity; ignores errors, e.g. because the player left in the meantime. */
function runCommand(entity, command) {
    try {
        return entity.runCommand(command);
    } catch {
        return undefined;
    }
}

function dimensionOf(layout) {
    return world.getDimension(layout.dimension ?? "minecraft:overworld");
}

const center = (v) => ({ x: Math.floor(v.x) + 0.5, y: Math.floor(v.y), z: Math.floor(v.z) + 0.5 });
const add = (v, x, y, z) => ({ x: v.x + x, y: v.y + y, z: v.z + z });

function boxCenter(box) {
    return { x: (box.from.x + box.to.x) / 2 + 0.5, y: (box.from.y + box.to.y) / 2, z: (box.from.z + box.to.z) / 2 + 0.5 };
}

function isInBox(box, location) {
    return isInArea(createArea(box.from, box.to), location);
}

function findPlayer(playerId) {
    return world.getAllPlayers().find((player) => player.id === playerId);
}

function hasRequirement(player, layout) {
    return layout.ignoreRequirement === true || getEcts(player) >= REQUIRED_ECTS;
}

// --------------------------------------------------
// LAYOUT
// --------------------------------------------------

/**
 * The values saved by the setup menu (quests/finale-setup.js):
 * { dimension, building, building_corners, plaza, plazaFacing, stage, crowd, crowd_corners, fireworks, nimbus, cameraPath }.
 * @returns {Record<string, any>}
 */
function readMapValues() {
    const values = readJson(MAP_LAYOUT_PROPERTY);
    return values && typeof values === "object" ? values : {};
}

/** The layout from the setup menu values, or undefined while something is missing. */
function mapLayout() {
    const values = readMapValues();
    if (missingMapValues(values).length > 0) return undefined;
    const { dimension, building, plaza, plazaFacing, stage, crowd, fireworks, nimbus, cameraPath } = values;
    return { dimension, building, plaza, plazaFacing, stage, crowd, fireworks, nimbus, cameraPath };
}

/**
 * The names of everything the setup menu has not set yet (Lucas is not part of it, he is a tag; the camera ride is optional).
 * @param {Record<string, any>} values
 */
export function missingMapValues(values) {
    const list = [];
    if (!values.building_corners?.a) list.push("Gebäude Ecke 1");
    if (!values.building_corners?.b) list.push("Gebäude Ecke 2");
    if (!values.plaza || !values.plazaFacing) list.push("Vorplatz");
    if (!values.stage) list.push("Lucas' Platz");
    if (!values.crowd_corners?.a) list.push("Publikum Ecke 1");
    if (!values.crowd_corners?.b) list.push("Publikum Ecke 2");
    if (!(values.fireworks?.length > 0)) list.push("Feuerwerk");
    if (!values.nimbus) list.push("Nimbus");
    return list;
}

/**
 * The layout of the quest: the test setup, otherwise the one of the setup menu, otherwise LAYOUT.
 * The setup menu removes the test layout when it saves, so the last saved one applies.
 * @returns {FinaleLayout | undefined}
 */
export function getFinaleLayout() {
    return readJson(TEST_LAYOUT_PROPERTY) ?? mapLayout() ?? LAYOUT;
}
const getLayout = getFinaleLayout;

/** Where the active layout comes from, for the state command and the setup menu. */
export function getFinaleLayoutSource() {
    if (readJson(TEST_LAYOUT_PROPERTY)) return "Testaufbau";
    if (mapLayout()) return "Setup-Menü";
    return LAYOUT ? "LAYOUT im Code" : undefined;
}

/** @returns {Record<string, any>} A copy of the values saved by the setup menu. */
export function getFinaleMapValues() {
    return readMapValues();
}

/**
 * Saves values of the setup menu (merged into the saved ones; undefined deletes a value). A saved test layout is
 * removed, so the menu values apply.
 * @param {Record<string, any>} changes
 */
export function setFinaleMapValues(changes) {
    const values = { ...readMapValues(), ...changes };
    for (const key of Object.keys(values)) if (values[key] === undefined) delete values[key];
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, Object.keys(values).length > 0 ? JSON.stringify(values) : undefined);
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, undefined);
}

/** Deletes all values of the setup menu. */
export function clearFinaleMapValues() {
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, undefined);
}

/**
 * Saves the layout of the test setup (events/test-finale.js). It takes precedence over the setup menu and LAYOUT.
 * @param {FinaleLayout | undefined} layout
 */
export function setFinaleTestLayout(layout) {
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, layout ? JSON.stringify(layout) : undefined);
}

// --------------------------------------------------
// QUEST STATE (once per world)
// --------------------------------------------------

/**
 * @typedef {object} QuestState
 * @property {"unlocked" | "ceremony" | "done"} step unlocked: 90 ECTS reached, Lucas waits in room 403;
 *     ceremony: the player said yes, the scene change and the speech are running; done: finished.
 * @property {boolean} [scene] Only with "ceremony": the scene change is done (the player is in front of the building).
 * @property {boolean} [creativeAsked] Only with "done": Lucas has asked about the creative mode.
 */

const STEPS = ["unlocked", "ceremony", "done"];

/** @returns {QuestState | undefined} */
function readState() {
    const state = readJson(STATE_PROPERTY);
    if (!state || typeof state !== "object" || !STEPS.includes(state.step)) return undefined;
    return state;
}

/** @param {QuestState | undefined} state */
function writeState(state) {
    world.setDynamicProperty(STATE_PROPERTY, state ? JSON.stringify(state) : undefined);
    updateQuestlog();
}

/**
 * True once the player started the end (said yes to Lucas). Other quests can use it: after that, side quests inside
 * the building should not be available any more (quest document, "Auswirkungen auf … andere Quests").
 */
export function isFinaleStarted() {
    const step = readState()?.step;
    return step === "ceremony" || step === "done";
}

// --------------------------------------------------
// QUESTLOG
// --------------------------------------------------

/** @type {any} The entry of this quest in the shared questlog, if shown. */
let questlogEntry;

function updateQuestlog() {
    const state = readState();
    if (!state) {
        if (questlogEntry) questlog.removeEntry(questlogEntry);
        questlogEntry = undefined;
        return;
    }
    const texts = TEXTS[state.step];
    const lines = [state.step === "done" ? `§a${texts.objective}§r` : texts.objective];
    if (questlogEntry) {
        questlogEntry.title = texts.title;
        questlogEntry.lines = lines;
    } else {
        questlogEntry = questlog.createEntry({ title: texts.title, lines, order: 5 });
    }
}

/** Unlocks the quest (questlog and description in the chat) if the player has enough ECTS. */
function checkUnlock(player) {
    if (readState()) return;
    const layout = getLayout();
    if (!layout || !hasRequirement(player, layout)) return;
    writeState({ step: "unlocked" });
    chat(player, `${TEXTS.unlocked.title}: ${TEXTS.unlocked.description}`);
    try {
        player.playSound("random.levelup");
    } catch {
        // Only decoration.
    }
}

// --------------------------------------------------
// DIALOGS
// --------------------------------------------------

/** Players with an open dialog or a running ceremony of this quest; a second click does nothing. */
const busy = new Set();

/**
 * Shows a form and retries while the player still has another screen open, e.g. right after the interaction.
 * @returns {Promise<any>} The response, or undefined if the player closed it or left.
 */
async function showForm(player, form) {
    for (let attempt = 0; attempt < 20; attempt++) {
        let response;
        try {
            response = await form.show(player);
        } catch {
            return undefined; // The player left.
        }
        if (response.canceled && response.cancelationReason === FormCancelationReason.UserBusy) {
            await system.waitTicks(5);
            continue;
        }
        return response.canceled ? undefined : response;
    }
    return undefined;
}

/** A page of Lucas with buttons. Resolves to the index of the pressed button, undefined if closed. */
async function lucasPage(player, body, ...buttons) {
    const form = new ActionFormData().title(TEXTS.lucasName).body(body);
    for (const button of buttons) form.button(button);
    return (await showForm(player, form))?.selection;
}

/** Runs `run` unless the player is already busy with this quest. */
async function exclusive(player, run) {
    if (busy.has(player.id)) return;
    busy.add(player.id);
    try {
        await run();
    } finally {
        busy.delete(player.id);
    }
}

/** Phase 2: Lucas asks whether the player wants to finish now. */
async function decision(player) {
    const choice = await lucasPage(player, TEXTS.decision, TEXTS.decisionStart, TEXTS.decisionLater);
    if (choice === 1) {
        await lucasPage(player, TEXTS.later, TEXTS.laterButton);
        return;
    }
    if (choice !== 0 || readState()?.step !== "unlocked") return;
    await lucasPage(player, TEXTS.start, TEXTS.startButton);
    if (readState()?.step !== "unlocked") return;
    // The scene change moves the NPCs for good: only in a world with the Delivery-Modus (never the main world).
    if (!isDeliveryMode()) {
        await showDeliveryModeRequired(player, TEXTS.deliveryModeRequired);
        return;
    }
    writeState({ step: "ceremony", scene: false });
    chat(player, `${TEXTS.ceremony.title}: ${TEXTS.ceremony.description}`);
    await ceremony(player);
}

/** After the quest: creative mode on or off, more fireworks. */
async function afterwardsMenu(player) {
    const creative = isCreative(player);
    const buttons = [TEXTS.fireworksAgain, TEXTS.close];
    if (CREATIVE_MODE !== "never") buttons.unshift(creative ? TEXTS.creativeOff : TEXTS.creativeOn);
    const choice = await lucasPage(player, TEXTS.afterwards, ...buttons);
    if (choice === undefined) return;
    const action = buttons[choice];
    if (action === TEXTS.creativeOn) setCreative(player, true);
    else if (action === TEXTS.creativeOff) setCreative(player, false);
    else if (action === TEXTS.fireworksAgain) playFireworks(getLayout());
}

function talkToLucas(player) {
    return exclusive(player, async () => {
        const layout = getLayout();
        if (!layout) {
            chat(player, TEXTS.noLayout);
            return;
        }
        checkUnlock(player);
        const state = readState();
        if (!state) {
            await lucasPage(player, TEXTS.notYet(getEcts(player)), TEXTS.close);
        } else if (state.step === "unlocked") {
            await decision(player);
        } else if (state.step === "ceremony") {
            // Joined again or clicked Lucas during the ceremony: go on where it stopped.
            await ceremony(player);
        } else {
            await afterwardsMenu(player);
        }
    });
}

// --------------------------------------------------
// PHASE 3: SCENE CHANGE AND CAMERA RIDE
// --------------------------------------------------

function fadeScreen(player, fade) {
    try {
        player.camera.fade({
            fadeColor: { red: 0, green: 0, blue: 0 },
            fadeTime: { fadeInTime: fade.in / 20, holdTime: fade.hold / 20, fadeOutTime: fade.out / 20 },
        });
    } catch {
        // The player may have left in the meantime.
    }
}

function lockPlayer(player) {
    runCommand(player, "inputpermission set @s movement disabled");
    runCommand(player, "hud @s hide all");
}

/** Camera, movement and HUD back to normal. Safe to call at any time. */
function restorePlayer(player) {
    try {
        player.camera.clear();
    } catch {
        // The player may have left in the meantime.
    }
    runCommand(player, "inputpermission set @s movement enabled");
    runCommand(player, "hud @s reset all");
}

/** The player's eyes on the square. */
function plazaEye(layout) {
    return add(center(layout.plaza), 0, 1.62, 0);
}

/**
 * The camera ride: the shots of the layout, or a default flight from high above the square down to the player.
 * The last shot always ends at the player's eyes, so switching back to the player's view is seamless.
 * @param {FinaleLayout} layout
 * @returns {CameraShot[]}
 */
export function cameraShots(layout) {
    const eye = plazaEye(layout);
    const last = { location: eye, facing: layout.plazaFacing, seconds: 3 };
    if (layout.cameraPath?.length > 0) return [...layout.cameraPath, last];

    // Behind the player, high above the crowd, looking at the building.
    const dx = layout.plazaFacing.x - eye.x;
    const dz = layout.plazaFacing.z - eye.z;
    const length = Math.hypot(dx, dz) || 1;
    const start = { x: eye.x - (dx / length) * 14, y: eye.y + 12, z: eye.z - (dz / length) * 14 };
    return [
        { location: start, facing: boxCenter(layout.building), seconds: 0 },
        { ...last, seconds: DEFAULT_RIDE_SECONDS },
    ];
}

function setCamera(player, shot, first) {
    const options = { location: shot.location, facingLocation: shot.facing };
    if (!first && shot.seconds > 0) options.easeOptions = { easeTime: shot.seconds, easeType: EasingType.InOutSine };
    player.camera.setCamera("minecraft:free", options);
}

/**
 * Plays the camera ride. The first shot has to be set already (behind the black screen).
 * @returns {Promise<void>} Resolves when the ride is over.
 */
async function flyCamera(player, shots) {
    for (const shot of shots.slice(1)) {
        if (!player.isValid) return;
        setCamera(player, shot, false);
        await system.waitTicks(Math.max(2, Math.round(shot.seconds * 20)));
    }
    await system.waitTicks(5);
}

/** Positions for the crowd: a grid with CROWD_SPACING in the crowd area, nearest to Lucas first. */
export function crowdSpots(layout) {
    const area = createArea(layout.crowd.from, layout.crowd.to);
    const spots = [];
    for (let x = area.min.x; x <= area.max.x; x += CROWD_SPACING) {
        for (let z = area.min.z; z <= area.max.z; z += CROWD_SPACING) spots.push({ x: x + 0.5, y: area.min.y, z: z + 0.5 });
    }
    const d = (v) => (v.x - layout.stage.x) ** 2 + (v.z - layout.stage.z) ** 2;
    return spots.sort((a, b) => d(a) - d(b));
}

/** True if the entity is an NPC of the building that should join the crowd. */
function isBuildingNpc(entity, layout) {
    try {
        if (entity.typeId === "minecraft:player" || entity.hasTag(LUCAS_TAG) || entity.hasTag(NIMBUS_TAG)) return false;
        if (entity.dimension.id !== (layout.dimension ?? "minecraft:overworld")) return false;
        return entity.matches({ families: ["npc"] }) && isInBox(layout.building, entity.location);
    } catch {
        return false;
    }
}

/** Number of NPCs already in the crowd, so the next one gets a free spot. Not saved: only for the layout of the crowd. */
let guestCount = 0;

function moveToCrowd(entity, layout, spots) {
    const spot = spots[guestCount % spots.length];
    const round = Math.floor(guestCount / spots.length);
    guestCount += 1;
    // More NPCs than spots: the next round stands half a spacing beside.
    const location = round > 0 ? add(spot, (round % 2) * (CROWD_SPACING / 2), 0, Math.ceil(round / 2) * 0.5) : spot;
    entity.teleport(location, { dimension: dimensionOf(layout), facingLocation: add(center(layout.stage), 0, 1.6, 0) });
    entity.addTag(GUEST_TAG);
}

/** All NPCs leave the building and gather in front of it. Lucas goes to his place. */
function gatherNpcs(layout) {
    const dimension = dimensionOf(layout);
    const spots = crowdSpots(layout);
    guestCount = dimension.getEntities({ tags: [GUEST_TAG] }).length;
    for (const entity of dimension.getEntities({ families: ["npc"] })) {
        if (!isBuildingNpc(entity, layout)) continue;
        try {
            moveToCrowd(entity, layout, spots);
        } catch (error) {
            console.warn(`[finale] Could not move ${entity.typeId} to the crowd: ${error}`);
        }
    }
    for (const lucas of dimension.getEntities({ tags: [LUCAS_TAG] })) {
        try {
            lucas.teleport(center(layout.stage), { dimension, facingLocation: plazaEye(layout) });
        } catch (error) {
            console.warn(`[finale] Could not move Lucas: ${error}`);
        }
    }
}

/**
 * Spawns Nimbus with a harness, unless he is there already.
 * @returns {boolean} False if the harness could not be put on.
 */
function spawnNimbus(layout) {
    const dimension = dimensionOf(layout);
    if (dimension.getEntities({ tags: [NIMBUS_TAG] }).length > 0) return true;
    // Always an adult: the vanilla spawn event makes 5 % of the happy ghasts a baby (ghastling), which cannot be ridden.
    const nimbus = dimension.spawnEntity(NIMBUS_ENTITY, center(layout.nimbus), { spawnEvent: "minecraft:spawn_adult" });
    nimbus.addTag(NIMBUS_TAG);
    nimbus.nameTag = NIMBUS_NAME;
    const result = runCommand(nimbus, `replaceitem entity @s slot.armor.body 0 ${NIMBUS_HARNESS}`);
    harnessNimbus(nimbus);
    return (result?.successCount ?? 0) > 0;
}

/** Behind the black screen: player, NPCs, Lucas, Nimbus, night. */
async function changeScene(player, layout) {
    const dimension = dimensionOf(layout);
    player.teleport(center(layout.plaza), { dimension, facingLocation: layout.plazaFacing });
    try {
        world.setTimeOfDay(NIGHT_TIME);
    } catch {
        runCommand(player, "time set night");
    }
    // Give the chunks around the square a moment to load before the NPCs arrive.
    await system.waitTicks(8);
    gatherNpcs(layout);
    let harnessed = true;
    try {
        harnessed = spawnNimbus(layout);
    } catch (error) {
        console.warn(`[finale] Could not spawn Nimbus: ${error}`);
    }
    if (!harnessed) {
        // The harness could not be put on by command: the player gets it and puts it on Nimbus.
        giveItem(player, new ItemStack(NIMBUS_HARNESS, 1));
        chat(player, TEXTS.nimbusHarness);
    }
}

/**
 * Phases 3 and 4. Fade, scene change and camera ride run only once (state.scene); after that, a new call (joining
 * again, clicking Lucas) only repeats the speech.
 */
async function ceremony(player) {
    const layout = getLayout();
    if (!layout) return;
    let state = readState();
    if (state?.step !== "ceremony") return;

    if (!state.scene && !isDeliveryMode()) {
        // The mode was switched off after the player said yes: back to the decision.
        writeState({ step: "unlocked" });
        await showDeliveryModeRequired(player, TEXTS.deliveryModeRequired);
        return;
    }
    if (!state.scene) {
        lockPlayer(player);
        try {
            fadeScreen(player, FADE);
            await system.waitTicks(FADE.in + 2);
            if (!player.isValid) return;
            const shots = cameraShots(layout);
            setCamera(player, shots[0], true);
            await changeScene(player, layout);
            state = readState();
            if (state?.step !== "ceremony") return;
            writeState({ ...state, scene: true });
            // Wait until the screen fades back in; the camera ride starts with it.
            await system.waitTicks(Math.max(1, FADE.hold - 10));
            await flyCamera(player, shots);
        } finally {
            if (player.isValid) restorePlayer(player);
        }
    }
    if (!player.isValid) return;
    await speech(player);
}

/** A camera ride only, for the setup menu: what the player will see after the fade. */
export async function previewCamera(player) {
    const layout = getLayout();
    if (!layout) return TEXTS.noLayout;
    if (busy.has(player.id)) return "Läuft schon.";
    busy.add(player.id);
    lockPlayer(player);
    try {
        const shots = cameraShots(layout);
        setCamera(player, shots[0], true);
        await system.waitTicks(5);
        await flyCamera(player, shots);
    } finally {
        busy.delete(player.id);
        if (player.isValid) restorePlayer(player);
    }
    return "Kamerafahrt gezeigt.";
}

// --------------------------------------------------
// PHASE 4: SPEECH, REWARDS, FIREWORKS
// --------------------------------------------------

async function speech(player) {
    chat(player, TEXTS.chatLink);
    for (const [index, body] of TEXTS.speech.entries()) {
        const last = index === TEXTS.speech.length - 1;
        // Closing the speech early does not stop the ceremony: the rewards and the fireworks follow anyway.
        if ((await lucasPage(player, body, last ? TEXTS.speechEnd : TEXTS.next)) === undefined) break;
        if (readState()?.step !== "ceremony") return;
    }
    finish(player);
}

function giveItem(player, item) {
    const leftover = player.getComponent("minecraft:inventory")?.container?.addItem(item);
    if (leftover) player.dimension.spawnItem(leftover, player.location);
}

/** The doctor's hat goes on the head if it is free, otherwise into the inventory. */
function giveHat(player) {
    const hat = new ItemStack(HAT_ITEM, 1);
    try {
        const equippable = player.getComponent("minecraft:equippable");
        if (equippable && !equippable.getEquipment(EquipmentSlot.Head)) {
            equippable.setEquipment(EquipmentSlot.Head, hat);
            return;
        }
    } catch {
        // Falls back to the inventory.
    }
    giveItem(player, hat);
}

function giveCertificate(player) {
    const certificate = new ItemStack(CERTIFICATE_ITEM, 1);
    let name;
    try {
        name = readPlayerName();
    } catch {
        // Operation Erstsemester not played: the name of the player account.
    }
    certificate.nameTag = TEXTS.certificateName(name || player.name);
    try {
        certificate.setLore(TEXTS.certificateLore(getEcts(player)));
    } catch {
        // Only decoration.
    }
    giveItem(player, certificate);
}

/** The end: rewards, fireworks, questlog. Runs once; the state is saved first, so nothing is given twice. */
function finish(player) {
    const state = readState();
    if (state?.step !== "ceremony" || !player.isValid) return;
    writeState({ step: "done" });

    try {
        giveCertificate(player);
        giveHat(player);
        chat(player, TEXTS.rewardsReceived);
    } catch (error) {
        console.warn(`[finale] Could not give the rewards: ${error}`);
    }
    chat(player, TEXTS.questFinished);
    chat(player, `${TEXTS.done.title}: ${TEXTS.done.description}`);
    const duration = playFireworks(getLayout());
    if (CREATIVE_MODE === "ask") system.runTimeout(() => askCreative(player.id), duration + 40);
    try {
        onQuestFinished(player);
    } catch (error) {
        console.warn(`[finale] onQuestFinished failed: ${error}`);
    }
}

function launchRocket(dimension, point, color) {
    const base = add(center(point), 0, 0.5, 0);
    try {
        dimension.spawnEntity("minecraft:fireworks_rocket", base);
    } catch {
        // Only decoration: the explosion follows anyway.
    }
    try {
        dimension.playSound("firework.launch", base, { volume: 4 });
    } catch {
        // The chunk is not loaded.
    }
    const height = 18 + Math.random() * 10;
    const burst = add(base, (Math.random() - 0.5) * 8, height, (Math.random() - 0.5) * 8);
    system.runTimeout(() => {
        try {
            const variables = new MolangVariableMap();
            variables.setColorRGB("variable.color", color);
            dimension.spawnParticle(FIREWORK_PARTICLE, burst, variables);
            dimension.playSound(Math.random() < 0.5 ? "firework.large_blast" : "firework.blast", burst, { volume: 8 });
        } catch {
            // The chunk is not loaded.
        }
    }, 24 + Math.floor(Math.random() * 8));
    system.runTimeout(() => {
        try {
            dimension.playSound("firework.twinkle", burst, { volume: 6 });
        } catch {
            // Only decoration.
        }
    }, 44);
}

/**
 * The fireworks behind the building: FIREWORK_ROCKETS rockets from the launch points of the layout, one after the
 * other, in changing colors.
 * @param {FinaleLayout | undefined} layout
 * @returns {number} How many ticks the fireworks take.
 */
export function playFireworks(layout) {
    if (!layout?.fireworks?.length) return 0;
    const dimension = dimensionOf(layout);
    for (let i = 0; i < FIREWORK_ROCKETS; i++) {
        const point = layout.fireworks[i % layout.fireworks.length];
        const color = FIREWORK_COLORS[i % FIREWORK_COLORS.length];
        // Some rockets go up together, for a bigger finale at the end.
        const delay = 1 + i * FIREWORK_INTERVAL - (i >= FIREWORK_ROCKETS - 6 ? (i - (FIREWORK_ROCKETS - 6)) * 8 : 0) + Math.floor(Math.random() * 5);
        system.runTimeout(() => launchRocket(dimension, point, color), delay);
    }
    return FIREWORK_ROCKETS * FIREWORK_INTERVAL;
}

// --------------------------------------------------
// CREATIVE MODE
// --------------------------------------------------

function isCreative(player) {
    try {
        return String(player.getGameMode()).toLowerCase() === "creative";
    } catch {
        return false;
    }
}

function setCreative(player, on) {
    try {
        player.setGameMode(on ? GameMode.Creative : GameMode.Adventure);
    } catch {
        runCommand(player, `gamemode ${on ? "creative" : "adventure"} @s`);
    }
    chat(player, on ? TEXTS.creativeEnabled : TEXTS.adventureEnabled);
}

/** Once after the fireworks: Lucas asks about the creative mode. */
function askCreative(playerId) {
    const player = findPlayer(playerId);
    const state = readState();
    if (!player || state?.step !== "done" || state.creativeAsked) return;
    writeState({ ...state, creativeAsked: true });
    exclusive(player, async () => {
        const choice = await lucasPage(player, TEXTS.creativeAsk, TEXTS.creativeYes, TEXTS.creativeNo);
        if (choice === 0) setCreative(player, true);
    });
}

// --------------------------------------------------
// LISTENERS
// --------------------------------------------------

// Lucas is an NPC entity; cancel its default NPC screen and show our dialog instead.
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (!event.target.hasTag(LUCAS_TAG)) return;
    if (isSetupCompass(event.itemStack)) return; // the click belongs to the setup menu
    event.cancel = true;
    const player = event.player;
    system.run(() => talkToLucas(player));
});

// An NPC of the building that was not loaded during the scene change joins the crowd as soon as it is loaded.
world.afterEvents.entityLoad.subscribe(({ entity }) => {
    try {
        const state = readState();
        // Only after the scene change: before it, gatherNpcs moves everyone.
        if (!(state?.step === "done" || (state?.step === "ceremony" && state.scene))) return;
        const layout = getLayout();
        if (!layout || !isBuildingNpc(entity, layout)) return;
        moveToCrowd(entity, layout, crowdSpots(layout));
    } catch (error) {
        console.warn(`[finale] Could not move a loaded NPC: ${error}`);
    }
});

/**
 * Makes Nimbus rideable. The harness in the body slot (replaceitem) is only what is seen: a happy ghast becomes
 * rideable through its event "minecraft:on_harnessed", which normally runs when a player puts a harness on it.
 * The tag marks a Nimbus that had the event, so also a Nimbus spawned by an older version gets it once.
 */
function harnessNimbus(nimbus) {
    if (nimbus.hasTag(NIMBUS_HARNESSED_TAG)) return;
    nimbus.triggerEvent("minecraft:on_harnessed");
    nimbus.addTag(NIMBUS_HARNESSED_TAG);
}

/** Ticks since each Nimbus was last ridden, by entity id. */
const nimbusUnridden = new Map();

/** Keeps Nimbus at his place while nobody rides him (a happy ghast wanders around on its own). */
function keepNimbusHome() {
    const layout = getLayout();
    if (!layout?.nimbus) return;
    const home = center(layout.nimbus);
    for (const nimbus of dimensionOf(layout).getEntities({ tags: [NIMBUS_TAG] })) {
        try {
            harnessNimbus(nimbus);
            const riders = nimbus.getComponent("minecraft:rideable")?.getRiders() ?? [];
            if (riders.length > 0) {
                // Ridden: he has to be able to fly (see below).
                if (nimbusUnridden.get(nimbus.id) !== 0) nimbus.triggerEvent("minecraft:become_mobile");
                nimbusUnridden.set(nimbus.id, 0);
                continue;
            }
            const idle = (nimbusUnridden.get(nimbus.id) ?? NIMBUS_RETURN_DELAY) + NIMBUS_CHECK_INTERVAL;
            nimbusUnridden.set(nimbus.id, idle);
            // Right after a ride, give the player time to get off and away before he flies back.
            if (idle < NIMBUS_RETURN_DELAY) continue;
            const { x, y, z } = nimbus.location;
            if (Math.hypot(x - home.x, y - home.y, z - home.z) > NIMBUS_MAX_DRIFT) nimbus.teleport(home, { dimension: dimensionOf(layout) });
            nimbus.clearVelocity();
            // Vanilla event of the happy ghast: movement and flying speed 0, so he floats still at his place until
            // the next rider gets on (then become_mobile, above).
            if (idle === NIMBUS_RETURN_DELAY || idle === NIMBUS_RETURN_DELAY + NIMBUS_CHECK_INTERVAL) nimbus.triggerEvent("minecraft:become_immobile");
        } catch {
            // Unloaded or removed in the meantime.
        }
    }
}

system.runInterval(keepNimbusHome, NIMBUS_CHECK_INTERVAL);

// The unlock: checked regularly, because ECTS come from many quests and commands.
system.runInterval(() => {
    for (const player of world.getAllPlayers()) {
        try {
            checkUnlock(player);
        } catch {
            // The player may be leaving.
        }
    }
}, UNLOCK_CHECK_INTERVAL);

world.afterEvents.worldLoad.subscribe(() => updateQuestlog());

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) return;
    system.runTimeout(() => {
        if (!player.isValid) return;
        updateQuestlog();
        const state = readState();
        if (state?.step !== "ceremony") return;
        // Left during the ceremony: camera and movement back, then go on where it stopped.
        restorePlayer(player);
        exclusive(player, () => ceremony(player));
    }, 40);
});

// --------------------------------------------------
// COMMANDS
// --------------------------------------------------

/** Throws away the progress. Moved NPCs, Nimbus, items and the time of day stay as they are. */
export function resetFinale() {
    writeState(undefined);
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (![RESET_COMMAND, STATE_COMMAND, TEST_CLEAR_COMMAND, FIREWORKS_COMMAND].includes(id)) return;
    if (sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);

    switch (id) {
        case RESET_COMMAND:
            resetFinale();
            restorePlayer(player);
            chat(player, TEXTS.reset);
            break;
        case STATE_COMMAND: {
            const state = readState();
            const layout = getLayout();
            chat(player, `Das große Finale: ${state ? `${state.step}${state.step === "ceremony" ? (state.scene ? ", vor der Hochschule" : ", Szenenwechsel ausstehend") : ""}` : "nicht freigeschaltet"}`);
            chat(player, `Delivery-Modus: ${isDeliveryMode() ? "an" : "aus (die Feier mit Szenenwechsel ist gesperrt)"}`);
            chat(player, `ECTS: ${getEcts(player)}/${REQUIRED_ECTS} nötig${layout?.ignoreRequirement ? " (im Testaufbau nicht nötig)" : ""}`);
            if (!layout) {
                chat(player, TEXTS.noLayout);
                break;
            }
            const dimension = dimensionOf(layout);
            chat(player, `Layout (${getFinaleLayoutSource()}): Gebäude ${JSON.stringify(layout.building)}, ${layout.fireworks.length} Feuerwerk-Punkte, Kamera: ${layout.cameraPath?.length ? `${layout.cameraPath.length} Punkte` : "automatisch"}`);
            chat(player, `Lucas: ${dimension.getEntities({ tags: [LUCAS_TAG] }).length} geladen, Publikum: ${dimension.getEntities({ tags: [GUEST_TAG] }).length}, Nimbus: ${dimension.getEntities({ tags: [NIMBUS_TAG] }).length}`);
            break;
        }
        case TEST_CLEAR_COMMAND:
            setFinaleTestLayout(undefined);
            chat(player, "Layout des Testaufbaus gelöscht. Es gelten wieder die Werte des Setup-Menüs oder LAYOUT aus dem Code.");
            break;
        case FIREWORKS_COMMAND: {
            const layout = getLayout();
            if (!layout) chat(player, TEXTS.noLayout);
            else playFireworks(layout);
            break;
        }
    }
});
