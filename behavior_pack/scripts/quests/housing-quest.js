import { system, world } from "@minecraft/server";
import { ActionFormData, FormCancelationReason, ModalFormData } from "@minecraft/server-ui";
import { addEcts, getEcts, MAX_ECTS } from "../ects.js";
import { onBlockInteract, onEnterTerritory } from "../events/index.js";
import { createArea, isInArea } from "../events/area.js";
import { questlog } from "../questlog.js";
import { parseJson } from "../util/storage.js";
import { readMrsSommerDialogResult, readPlayerCourse } from "./operation-freshman/persist.js";

// Quest "Auf Wohnungssuche" (ticket #124), a small practical exercise of the study program Immobilienwirtschaft:
// 1. The player enters seminar room 209. The lecturer Prof. Dr. Martina Thönert speaks to them right away:
//    she explains the exercise and the customer profile of Leon Weber.
// 2. The player moves freely in the room. Right-clicking one of the three piles of paper shows one of the three
//    apartment offers. Right-clicking the lecturer offers to show the customer profile again or to answer.
//    Leaving the room ends the quest for now; it starts again when the player comes back.
// 3. The answer is typed in (letter of the apartment: A, B or C). Wrong: the lecturer asks to think again.
//    Right: she explains the solution, says goodbye, and the player gets ECTS (fewer after wrong answers).
// The game is single player: the progress is stored once per world.
// Commands: see the bottom of this file. Documentation: docs/quests/housing-quest.md
//
// The quest does not know the map yet: all places are in one LAYOUT (see CONFIGURATION). They can be set in the
// game with the setup menu (quests/housing-setup.js, /scriptevent dhsn:housing_setup), and the test setup
// (events/test-housing.js, /scriptevent dhsn:quest_test_housing) builds a small room with its own layout.

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

/**
 * @typedef {import("@minecraft/server").Vector3} Vector3
 * @typedef {{ from: Vector3, to: Vector3 }} Corners Two corner blocks of a box, in any order. Both belong to the box.
 */

/**
 * Everything the quest needs to know about the map.
 * @typedef {object} HousingLayout
 * @property {string} [dimension] Dimension id of everything below, defaults to "minecraft:overworld".
 * @property {Corners} room Seminar room 209, from the floor to the ceiling. Entering it starts the quest, leaving it ends it.
 * @property {Vector3[]} piles The three piles of paper, in the order of OFFERS: the first one shows offer A, and so on.
 * @property {boolean} [ignoreRequirement] True: the quest starts without "Operation Erstsemester". Only the test setup sets it.
 */

// The places in the real map. Undefined means "not built yet": the quest then does nothing, except in a world
// where the setup menu or the test setup saved a layout, which takes precedence (see getLayout).
// Example (all numbers are made up):
// const LAYOUT = {
//     room: { from: { x: 100, y: 64, z: 40 }, to: { x: 110, y: 68, z: 50 } },
//     piles: [{ x: 102, y: 65, z: 48 }, { x: 105, y: 65, z: 48 }, { x: 108, y: 65, z: 48 }],
// };
/** @type {HousingLayout | undefined} */
const LAYOUT = undefined;

// The lecturer. Any NPC entity that carries this tag is the lecturer, so the quest does not depend on which entity
// the build team uses (the asset is dhsn:martina_thoenert). The setup menu sets the tag, or in the world:
//   /tag @e[type=dhsn:martina_thoenert,r=5] add dhsn:housing_lecturer
export const LECTURER_TAG = "dhsn:housing_lecturer";

// The quest is available once "Operation Erstsemester" is finished (the dialog with Frau Sommer is confirmed).
// false switches the check off.
const REQUIRE_OPERATION_FRESHMAN = true;

// The block types the setup menu accepts as a pile of paper.
export const PILE_BLOCKS = ["dhsn:pile_of_papers_2", "myname:pile_of_paper", "myname:papers"];

// ECTS for solving, by the number of wrong answers before: no mistake 5, one mistake 4, then 3.
// Placeholders until the story team decides (docs/Ects.md). The last value applies to all further attempts.
const ECTS_BY_MISTAKES = [5, 4, 3];
export const QUEST_ECTS = ECTS_BY_MISTAKES[0];

// Ticks between entering the room and the lecturer speaking, so the player is inside first.
const GREETING_DELAY = 15;
// How often (once per second) the greeting is tried again while another dialog of the quest is open.
const GREETING_RETRIES = 30;

// The three apartment offers, in the order of the piles. The answer is the letter.
const OFFERS = [
    { letter: "A", title: "Wohnung A – Am Stadtpark", area: "68 m²", rooms: "2", rent: "720 €", balcony: "Ja", transport: "Mittel" },
    { letter: "B", title: "Wohnung B – Im Zentrum", area: "62 m²", rooms: "2", rent: "750 €", balcony: "Nein", transport: "Sehr gut" },
    { letter: "C", title: "Wohnung C – Am Stadtrand", area: "82 m²", rooms: "3", rent: "690 €", balcony: "Ja", transport: "Schlecht" },
];
const SOLUTION = "B";

// Dialog texts word for word from the quest document (Google Doc "Quest_Auf_Wohnungssuche", "Dialoge für die
// Charaktere"); only the page breaks and the gray hints are ours. Texts that are not in the document (piles before
// and after the quest, leaving the room, unreadable answer, ...) are marked "not in the document".
// All chat output is yellow (see chat()), so chat texts should not contain color codes.
const HINT = (text) => `\n\n§7${text}§r`;
const TEXTS = {
    questTitle: "Auf Wohnungssuche",
    objective: "Hilf Leon dabei, ein passendes Zuhause zu finden (Raum 209)",
    // Not in the document: the sub-lines of the questlog.
    objOffers: (seen) => `Wohnungsangebote ansehen (${seen}/${OFFERS.length})`,
    objAnswer: "Prof. Thönert die passende Wohnung nennen",
    lecturerName: "Prof. Dr. Martina Thönert",
    // Phase 1, as pages. `ownProgram`: the player chose Immobilienwirtschaft in "Operation Erstsemester".
    intro: (ownProgram) => [
        "Na, hallo! Schön, dass Sie bei mir vorbeischauen!\n"
            + `Hier können Sie einen ersten Einblick in einen wichtigen Bereich ${ownProgram ? "Ihres Studiengangs" : "des Studiengangs Immobilienwirtschaft"} erhalten: die Immobilienvermittlung.`,
        "Dafür habe ich eine kleine praktische Übung für Sie vorbereitet:\n"
            + "Stellen Sie sich vor, Sie arbeiten in einem Immobilienunternehmen und sind dafür zuständig, passende Wohnungen für Interessenten zu finden.\n"
            + "Das klingt zunächst ganz einfach, oder? Allerdings hat jeder Kunde unterschiedliche Vorstellungen und Wünsche. "
            + "Ihre Aufgabe ist es dabei, herauszufinden, welche Immobilie am besten zu den jeweiligen Anforderungen passt.",
        "In unserem heutigen Fall geht es um einen jungen Mann namens Leon Weber. Er ist vor Kurzem beruflich in die Stadt gezogen "
            + "und sucht nun eine passende Wohnung. Nun würde ich Sie gerne bitten, ihm bei der Wohnungssuche zu helfen.\n"
            + "Leon hat mir bereits mitgeteilt, was er sich von seiner neuen Wohnung wünscht:\n\n"
            + "Er sucht eine Wohnung mit mindestens zwei Zimmern und einer Wohnfläche von mindestens 60 Quadratmetern.\n"
            + "Für die Kaltmiete möchte er höchstens 750 Euro ausgeben.\n"
            + "Außerdem ist ihm eine gute Verkehrsanbindung besonders wichtig, da er täglich zu seinem Arbeitsplatz pendeln muss.\n"
            + "Ein Balkon wäre natürlich schön, ist für ihn aber kein Muss.",
        "Im Raum habe ich drei verschiedene Wohnungsangebote für Sie ausgelegt. Schauen Sie sich die in Ruhe an und vergleichen Sie die jeweiligen Eigenschaften.\n"
            + "Überlegen Sie dabei, welche Wohnung am besten zu Leons Vorstellungen passt.\n"
            + "Wenn Sie seine Anforderungen nicht mehr im Kopf haben, können Sie jederzeit zu mir zurückkommen. Ich helfe Ihnen gerne auf die Sprünge.\n"
            + "Und nun: Viel Erfolg bei Ihrer kleinen Aufgabe!"
            + HINT("Rechtsklick auf einen Zettelhaufen zeigt ein Angebot. Wer den Raum verlässt, beendet die Übung."),
    ],
    next: "Weiter",
    understood: "Los geht's!",
    // Phase 2: talking to the lecturer again.
    menu: "Na, wobei kann ich Ihnen noch weiterhelfen?",
    menuProfile: "Bitte beschreiben Sie mir nochmal das Kundenprofil.",
    menuAnswer: "Ich habe eine Antwort.",
    menuLater: "Ich schaue mich noch um.", // not in the document: a way to close the menu
    profileAgain:
        "Sie möchten sich die Anforderungen also noch einmal ins Gedächtnis rufen? Kein Problem!\n"
        + "Leon sucht eine Wohnung mit mindestens zwei Zimmern und mindestens 60 Quadratmetern Wohnfläche.\n"
        + "Seine Kaltmiete darf maximal 750 Euro betragen.\n"
        + "Besonders wichtig ist ihm eine gute Verkehrsanbindung und ein Balkon wäre zwar schön, ist aber keine Voraussetzung.\n"
        + "Schauen Sie die Angebote also noch einmal genau an. Ich bin gespannt, für welche Wohnung Sie sich entscheiden!",
    back: "Zurück",
    // A pile of paper: the offer as in the document's table.
    offerTitle: (offer) => `Angebot ${offer.letter}`,
    offerBody: (offer) =>
        `${offer.title} (Angebot ${offer.letter}):\n\n`
        + `Wohnfläche: ${offer.area}\nZimmer: ${offer.rooms}\nKaltmiete: ${offer.rent}\n`
        + `Balkon: ${offer.balcony}\nVerkehrsanbindung: ${offer.transport}`,
    offerClose: "Weglegen",
    // Not in the document.
    pileNotYet: "Lauter Zettel mit Wohnungsangeboten. Prof. Thönert erklärt dir sicher gleich, was es damit auf sich hat.",
    pileDone: "Die Wohnungsangebote. Leon hat seine Wohnung ja schon gefunden.",
    // Phase 3: the answer.
    answerIntro:
        "Wie schön. Sie haben sich also die drei Wohnungsangebote genauer angesehen und eine Entscheidung getroffen.\n"
        + "Dann wollen wir doch einmal sehen, ob Sie die passende Wohnung für Leon gefunden haben.\n"
        + "Für welches der drei Angebote würden Sie sich entscheiden?\n\n"
        + "Wohnungsangebot A\nWohnungsangebot B\nWohnungsangebot C",
    answerIntroButton: "Antwort eingeben",
    answerTitle: "Ihre Antwort",
    answerLabel: "Bitte geben Sie den korrekten Buchstaben an (A, B oder C).",
    answerPlaceholder: "z. B. A",
    // Not in the document.
    answerUnreadable: "Das habe ich nicht verstanden. Bitte nennen Sie den Buchstaben der Wohnung (A, B oder C).",
    wrong:
        "Hmm, bist du dir da sicher? Ich glaube, du solltest dir die Anforderungen von Leon noch einmal genauer ansehen. "
        + "Nicht jede Wohnung, die auf den ersten Blick attraktiv erscheint, ist automatisch die richtige Wahl. "
        + "Überlege noch einmal, welche Eigenschaften Leon besonders wichtig sind und welche Anforderungen unbedingt erfüllt werden müssen.\n"
        + "Versuch es anschließend ruhig noch einmal!",
    wrongButton: "Ich schaue nochmal nach.",
    // The explanation, as pages.
    right: (ownProgram) => [
        "Sehr gut! Das ist tatsächlich die passende Wahl!\n"
            + "Wohnung B erfüllt alle wichtigen Anforderungen von Leon. Sie hat ausreichend Wohnfläche, zwei Zimmer und liegt mit 750 Euro genau innerhalb seines Budgets.\n"
            + "Besonders überzeugend ist allerdings die Verkehrsanbindung. Da Leon täglich zu seinem Arbeitsplatz pendeln muss, ist dieser Punkt für ihn besonders wichtig.\n"
            + "Ein Balkon wäre zwar schön gewesen, aber da es sich dabei nur um einen zusätzlichen Wunsch handelt, ist sein Fehlen kein entscheidender Nachteil.",
        "Sie sehen also: Bei der Immobilienvermittlung kommt es nicht nur darauf an, eine möglichst große oder günstige Wohnung zu finden. "
            + "Vielmehr muss man die individuellen Bedürfnisse des Kunden berücksichtigen und die verschiedenen Eigenschaften einer Immobilie gegeneinander abwägen.",
        "Das haben Sie sehr gut gemacht! Ich hoffe, Sie konnten bei dieser Übung einen guten ersten Eindruck "
            + `${ownProgram ? "in Ihren Studiengang" : "in den Studiengang Immobilienwirtschaft"} erhalten.`,
    ],
    farewellButton: "Auf Wiedersehen!",
    // Before and after the quest, and leaving the room. Not in the document.
    notYet: "Hallo! Schauen Sie gern wieder vorbei, wenn Sie sich eingeschrieben haben.",
    done: "Schön, Sie wiederzusehen! Leon hat sich übrigens schon gut in seiner neuen Wohnung eingelebt.",
    close: "Tschüss!",
    left: "Du hast den Raum verlassen. Die Übung von Prof. Thönert beginnt von vorn, wenn du wiederkommst.",
    ectsReward: (ects) => `Dafür bekommst du ${ects} ECTS.`,
    questFinished: `Quest abgeschlossen: Auf Wohnungssuche`,
    reset: "Auf Wohnungssuche wurde zurückgesetzt.",
    noLayout: "Kein Layout: Die Quest kennt die Karte noch nicht. Einrichten mit /scriptevent dhsn:housing_setup oder Testaufbau mit /scriptevent dhsn:quest_test_housing.",
};

// Saved in the world, once per world (single player), see docs/Speicherung.md.
const STATE_PROPERTY = "dhsn:quest_housing";
const TEST_LAYOUT_PROPERTY = "dhsn:housing_test_layout";
// Set by the setup menu; ends with _map_layout, so /scriptevent dhsn:map_cleanup keeps it.
const MAP_LAYOUT_PROPERTY = "dhsn:housing_map_layout";

const RESET_COMMAND = "dhsn:quest_reset_housing";
const STATE_COMMAND = "dhsn:quest_housing_state";
const TEST_CLEAR_COMMAND = "dhsn:quest_test_housing_clear";
// Marks the requirement "Operation Erstsemester" as fulfilled for this quest only (for testing in the real map);
// "off" undoes it. Saved in the world; /scriptevent dhsn:map_cleanup deletes it, so the handed-out map keeps the check.
const REQUIREMENT_COMMAND = "dhsn:quest_housing_requirement";
const REQUIREMENT_PROPERTY = "dhsn:housing_requirement_override";

// Hook for what follows the quest. Called once when the quest is finished.
function onQuestFinished(player) {}

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

// All chat output of the quest is yellow.
function chat(target, text) {
    target.sendMessage(`§e${text}`);
}

function readJson(id) {
    return parseJson(id, world.getDynamicProperty(id));
}

/** True if the player chose Immobilienwirtschaft in "Operation Erstsemester". */
function isOwnProgram() {
    try {
        return readPlayerCourse() === "real-estate-finance";
    } catch {
        return false;
    }
}

function hasRequirement(layout) {
    if (!REQUIRE_OPERATION_FRESHMAN || layout.ignoreRequirement) return true;
    if (world.getDynamicProperty(REQUIREMENT_PROPERTY) === true) return true;
    try {
        return readMrsSommerDialogResult()?.confirmed === true;
    } catch {
        return false;
    }
}

function isInRoom(player, layout) {
    const area = createArea(layout.room.from, layout.room.to);
    return player.dimension.id === (layout.dimension ?? "minecraft:overworld") && isInArea(area, player.location);
}

/**
 * Reads the answer: "b", "B", "Wohnung B", "Angebot B" all mean offer B. Numbers are not accepted.
 * @returns {string | undefined} The letter of the offer, or undefined if the input is not an offer.
 */
export function parseAnswer(text) {
    const value = String(text ?? "").trim().toUpperCase().replace(/^(WOHNUNG|ANGEBOT)\s*/, "").replace(/[.)]$/, "");
    return OFFERS.find((offer) => offer.letter === value)?.letter;
}

function ectsFor(mistakes) {
    return ECTS_BY_MISTAKES[Math.min(mistakes, ECTS_BY_MISTAKES.length - 1)];
}

// --------------------------------------------------
// LAYOUT
// --------------------------------------------------

/**
 * The values saved by the setup menu (quests/housing-setup.js):
 * { dimension, room: { from, to }, room_corners: { a, b }, piles: [Vector3 | null, ...] }.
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
    return { dimension: values.dimension, room: values.room, piles: values.piles };
}

/**
 * The names of everything the setup menu has not set yet (the lecturer is not part of it, it is a tag).
 * @param {Record<string, any>} values
 */
export function missingMapValues(values) {
    const list = [];
    if (!values.room_corners?.a) list.push("Raum Ecke 1");
    if (!values.room_corners?.b) list.push("Raum Ecke 2");
    OFFERS.forEach((offer, index) => {
        if (!values.piles?.[index]) list.push(`Zettelhaufen ${offer.letter}`);
    });
    return list;
}

/**
 * The layout of the quest: the test setup, otherwise the one of the setup menu, otherwise LAYOUT.
 * The setup menu removes the test layout when it saves, so the last saved one applies.
 * @returns {HousingLayout | undefined}
 */
function getLayout() {
    return readJson(TEST_LAYOUT_PROPERTY) ?? mapLayout() ?? LAYOUT;
}

/** Where the active layout comes from, for the state command and the setup menu. */
export function getHousingLayoutSource() {
    if (readJson(TEST_LAYOUT_PROPERTY)) return "Testaufbau";
    if (mapLayout()) return "Setup-Menü";
    return LAYOUT ? "LAYOUT im Code" : undefined;
}

/** @returns {Record<string, any>} A copy of the values saved by the setup menu. */
export function getHousingMapValues() {
    return readMapValues();
}

/**
 * Saves values of the setup menu (merged into the saved ones; undefined deletes a value). A saved test layout is
 * removed, so the menu values apply.
 * @param {Record<string, any>} changes
 */
export function setHousingMapValues(changes) {
    const values = { ...readMapValues(), ...changes };
    for (const key of Object.keys(values)) if (values[key] === undefined) delete values[key];
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, Object.keys(values).length > 0 ? JSON.stringify(values) : undefined);
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, undefined);
    applyLayout();
}

/** Deletes all values of the setup menu. */
export function clearHousingMapValues() {
    world.setDynamicProperty(MAP_LAYOUT_PROPERTY, undefined);
    applyLayout();
}

/**
 * Saves the layout of the test setup (events/test-housing.js). It takes precedence over the setup menu and LAYOUT.
 * @param {HousingLayout} layout
 */
export function setHousingTestLayout(layout) {
    world.setDynamicProperty(TEST_LAYOUT_PROPERTY, JSON.stringify(layout));
    applyLayout();
}

// --------------------------------------------------
// QUEST STATE (once per world)
// --------------------------------------------------

/**
 * @typedef {object} QuestState
 * @property {"intro" | "explore" | "done"} step intro: the lecturer explains (again, if the dialog was closed early);
 *     explore: the player looks at the offers and may answer; done: solved.
 * @property {string[]} seen Letters of the offers the player has looked at.
 * @property {number} mistakes Wrong answers so far.
 * @property {boolean} [rewarded] Only with "done": the ECTS were given.
 */

const STEPS = ["intro", "explore", "done"];

/** @returns {QuestState | undefined} */
function readState() {
    const state = readJson(STATE_PROPERTY);
    if (!state || typeof state !== "object" || !STEPS.includes(state.step)) return undefined;
    return { seen: [], mistakes: 0, ...state };
}

/** @param {QuestState | undefined} state */
function writeState(state) {
    world.setDynamicProperty(STATE_PROPERTY, state ? JSON.stringify(state) : undefined);
}

// --------------------------------------------------
// QUESTLOG
// --------------------------------------------------

/** @type {any} The entry of this quest in the shared questlog, if shown. */
let questlogEntry;

function updateQuestlog() {
    const state = readState();
    if (!state || state.step === "done") {
        if (questlogEntry) questlog.removeEntry(questlogEntry);
        questlogEntry = undefined;
        return;
    }

    const done = (text) => `§a${text}§r`;
    const seen = state.seen.length;
    const offers = TEXTS.objOffers(seen);
    const lines = [TEXTS.objective];
    if (state.step === "explore") lines.push(seen >= OFFERS.length ? done(offers) : offers, TEXTS.objAnswer);

    if (questlogEntry) {
        questlogEntry.lines = lines;
    } else {
        questlogEntry = questlog.createEntry({ title: TEXTS.questTitle, lines, order: 4 });
    }
}

// --------------------------------------------------
// DIALOGS
// --------------------------------------------------

/** Players with an open dialog of this quest; a second click does not open a second one. */
const playersInDialog = new Set();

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

/** A page of the lecturer with one button. Resolves to true if the button was pressed (not closed). */
async function lecturerPage(player, body, button) {
    const response = await showForm(player, new ActionFormData().title(TEXTS.lecturerName).body(body).button(button));
    return response?.selection === 0;
}

/** Runs a dialog, unless the player is already in one of this quest. */
async function inDialog(player, run) {
    if (playersInDialog.has(player.id)) return;
    playersInDialog.add(player.id);
    try {
        await run();
    } finally {
        playersInDialog.delete(player.id);
    }
}

/**
 * Phase 1: greeting, exercise and customer profile. Afterwards the player may look around and answer.
 * Closing the dialog early keeps the step "intro"; clicking the lecturer shows it again.
 */
async function introduce(player) {
    const intro = TEXTS.intro(isOwnProgram());
    const pages = intro.map((body, index) => [body, index === intro.length - 1 ? TEXTS.understood : TEXTS.next]);
    for (const [body, button] of pages) {
        if (!(await lecturerPage(player, body, button))) return;
        // The player may have left the room or the progress may have been reset meanwhile.
        if (readState()?.step !== "intro") return;
    }
    const state = readState();
    if (state?.step !== "intro") return;
    state.step = "explore";
    writeState(state);
    updateQuestlog();
}

/** Phase 2: the lecturer again. Profile once more, or the answer. */
async function lecturerMenu(player) {
    for (;;) {
        const form = new ActionFormData().title(TEXTS.lecturerName).body(TEXTS.menu).button(TEXTS.menuProfile).button(TEXTS.menuAnswer).button(TEXTS.menuLater);
        const response = await showForm(player, form);
        if (!response || response.selection === 2) return;
        if (readState()?.step !== "explore") return;

        if (response.selection === 0) {
            if (!(await lecturerPage(player, TEXTS.profileAgain, TEXTS.back))) return;
            continue;
        }
        // An answer was given (right or wrong) or the input was closed: the menu ends.
        if (await askAnswer(player)) return;
    }
}

/**
 * Phase 3: the input field. Returns false only if the player closed it, so the menu shows again.
 * @returns {Promise<boolean>}
 */
async function askAnswer(player) {
    if (!(await lecturerPage(player, TEXTS.answerIntro, TEXTS.answerIntroButton))) return false;
    const modal = new ModalFormData().title(TEXTS.answerTitle).textField(TEXTS.answerLabel, TEXTS.answerPlaceholder);
    const response = await showForm(player, modal);
    if (!response) return false;

    const state = readState();
    if (state?.step !== "explore") return true;

    const answer = parseAnswer(response.formValues?.[0]);
    if (!answer) {
        await lecturerPage(player, TEXTS.answerUnreadable, TEXTS.back);
        return false;
    }
    if (answer !== SOLUTION) {
        state.mistakes += 1;
        writeState(state);
        await lecturerPage(player, TEXTS.wrong, TEXTS.wrongButton);
        return true;
    }

    // Right. First the state, so nothing is lost; the ECTS follow.
    const ects = ectsFor(state.mistakes);
    writeState({ ...state, step: "done", rewarded: false });
    updateQuestlog();
    const explanation = TEXTS.right(isOwnProgram());
    for (const [index, body] of explanation.entries()) {
        if (!(await lecturerPage(player, body, index === explanation.length - 1 ? TEXTS.farewellButton : TEXTS.next))) break;
    }
    finish(player, ects);
    return true;
}

/**
 * Gives the ECTS once, then announces the end of the quest.
 * "rewarded" is saved only after the ECTS count in the world really went up (or was already full), so a reward that
 * failed (e.g. the player left during the last pages) stays pending and is given later: on the next join or the next
 * click on the lecturer. The ECTS are saved in the world, so a successful credit is seen by the check and never repeated.
 * Chat, action bar and the hook come after the credit and cannot stop it.
 */
function finish(player, ects) {
    const state = readState();
    if (state?.step !== "done" || state.rewarded) return;
    if (!player.isValid) return; // Left the world: given on the next join.

    const before = getEcts(player);
    try {
        addEcts(player, ects);
    } catch (error) {
        // addEcts saves the ECTS before it writes to the chat, so a failing message does not mean a failed credit.
        console.warn(`[housing] addEcts failed: ${error}`);
    }
    if (!(getEcts(player) > before || before >= MAX_ECTS)) {
        console.warn("[housing] The ECTS were not credited; trying again on the next join or click on the lecturer.");
        return;
    }
    writeState({ ...state, rewarded: true });

    try {
        chat(player, TEXTS.questFinished);
        chat(player, TEXTS.ectsReward(ects));
        // The document wants the ECTS on the screen.
        player.onScreenDisplay.setActionBar(`+${ects} ECTS`);
    } catch {
        // The player left in the meantime; the ECTS are already given.
    }
    try {
        onQuestFinished(player);
    } catch (error) {
        console.warn(`[housing] onQuestFinished failed: ${error}`);
    }
}

function talkToLecturer(player) {
    return inDialog(player, async () => {
        const layout = getLayout();
        if (!layout) return;
        const state = readState();

        if (state?.step === "done") {
            // Solved, but the ECTS were not given yet (e.g. the player left during the last pages).
            if (!state.rewarded) finish(player, ectsFor(state.mistakes));
            await lecturerPage(player, TEXTS.done, TEXTS.close);
        } else if (!hasRequirement(layout)) {
            await lecturerPage(player, TEXTS.notYet, TEXTS.close);
        } else if (state?.step === "explore") {
            await lecturerMenu(player);
        } else if (isInRoom(player, layout)) {
            // Not started (e.g. after a reset inside the room) or the explanation was closed early.
            if (!state) startQuest();
            await introduce(player);
        }
    });
}

function readOffer(player, index) {
    const offer = OFFERS[index];
    if (!offer) return;
    const state = readState();
    if (!state) {
        chat(player, TEXTS.pileNotYet);
        return;
    }
    if (state.step === "done") {
        chat(player, TEXTS.pileDone);
        return;
    }
    if (state.step === "intro") {
        // The offers open only after the introduction. A click on a pile before that starts (or repeats) it.
        greet(player);
        return;
    }
    if (!state.seen.includes(offer.letter)) {
        state.seen.push(offer.letter);
        writeState(state);
        updateQuestlog();
    }
    inDialog(player, () => showForm(player, new ActionFormData().title(TEXTS.offerTitle(offer)).body(TEXTS.offerBody(offer)).button(TEXTS.offerClose)));
}

// --------------------------------------------------
// ENTERING AND LEAVING THE ROOM
// --------------------------------------------------

function startQuest() {
    writeState({ step: "intro", seen: [], mistakes: 0 });
    updateQuestlog();
}

function enterRoom(player, layout) {
    const state = readState();
    if (state?.step === "done" || !hasRequirement(layout)) return;
    // A started quest goes on, e.g. after joining the world inside the room.
    if (state) {
        updateQuestlog();
        if (state.step === "explore") return;
    } else {
        startQuest();
    }
    // The lecturer speaks to the player as soon as they are inside.
    system.runTimeout(() => greet(player), GREETING_DELAY);
}

/**
 * The lecturer starts the introduction, as long as the step is "intro" and the player is in the room. If another
 * dialog of this quest is open, it tries again after it closed (for up to GREETING_RETRIES seconds).
 */
function greet(player, attempt = 0) {
    const layout = getLayout();
    if (!layout || !player.isValid || readState()?.step !== "intro" || !isInRoom(player, layout)) return;
    if (playersInDialog.has(player.id)) {
        if (attempt < GREETING_RETRIES) system.runTimeout(() => greet(player, attempt + 1), 20);
        return;
    }
    inDialog(player, () => introduce(player));
}

function leaveRoom(player) {
    const state = readState();
    if (!state || state.step === "done") return;
    writeState(undefined);
    updateQuestlog();
    chat(player, TEXTS.left);
}

// --------------------------------------------------
// LISTENERS
// --------------------------------------------------

// The listeners depend on the layout, so they are registered again whenever the layout changes.
let stopListeners = [];

function applyLayout() {
    for (const stop of stopListeners) stop();
    stopListeners = [];

    const layout = getLayout();
    if (!layout) return;

    const dimension = layout.dimension ?? "minecraft:overworld";
    stopListeners = [
        onEnterTerritory({ ...layout.room, dimension, onLeave: ({ player }) => leaveRoom(player) }, ({ player }) => enterRoom(player, layout)),
        ...layout.piles.map((location, index) => onBlockInteract({ location, dimension, cancel: true }, ({ player }) => readOffer(player, index))),
    ];
}

// The lecturer is an NPC entity; cancel its default NPC screen and show our dialog instead.
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (!event.target.hasTag(LECTURER_TAG)) return;

    event.cancel = true;
    const player = event.player;
    system.run(() => talkToLecturer(player));
});

world.afterEvents.worldLoad.subscribe(() => applyLayout());

world.afterEvents.playerSpawn.subscribe(({ player, initialSpawn }) => {
    if (!initialSpawn) return;
    // Joined outside the room with a started quest (e.g. the room was changed meanwhile): it ends, like leaving.
    // Inside the room, entering it again (first check of the room) goes on with the quest.
    system.runTimeout(() => {
        const layout = getLayout();
        const state = readState();
        // Solved, but the ECTS are still pending (e.g. the player left during the last pages).
        if (state?.step === "done" && !state.rewarded && player.isValid) finish(player, ectsFor(state.mistakes));
        if (!state || state.step === "done") return;
        if (!layout || !isInRoom(player, layout)) {
            writeState(undefined);
            updateQuestlog();
        }
    }, 20);
});

// --------------------------------------------------
// COMMANDS
// --------------------------------------------------

/** Throws away the progress (the ECTS already given stay). */
export function resetHousing() {
    writeState(undefined);
    updateQuestlog();
}

system.afterEvents.scriptEventReceive.subscribe(({ id, message, sourceEntity }) => {
    if (![RESET_COMMAND, STATE_COMMAND, TEST_CLEAR_COMMAND, REQUIREMENT_COMMAND].includes(id)) return;
    if (sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);

    switch (id) {
        case RESET_COMMAND:
            resetHousing();
            chat(player, TEXTS.reset);
            break;
        case STATE_COMMAND: {
            const state = readState();
            const layout = getLayout();
            chat(player, state ? `Auf Wohnungssuche: ${state.step}, angesehen: ${state.seen.join(", ") || "nichts"}, Fehler: ${state.mistakes}${state.step === "done" ? (state.rewarded ? ", ECTS vergeben" : ", ECTS ausstehend") : ""}` : "Auf Wohnungssuche: nicht begonnen");
            chat(player, layout ? `Layout (${getHousingLayoutSource()}): Raum ${JSON.stringify(layout.room)}` : TEXTS.noLayout);
            if (layout) chat(player, `Voraussetzung Operation Erstsemester: ${hasRequirement(layout) ? "erfüllt" : "fehlt"}`);
            break;
        }
        case TEST_CLEAR_COMMAND:
            world.setDynamicProperty(TEST_LAYOUT_PROPERTY, undefined);
            applyLayout();
            chat(player, "Layout des Testaufbaus gelöscht. Es gelten wieder die Werte des Setup-Menüs oder LAYOUT aus dem Code.");
            break;
        case REQUIREMENT_COMMAND: {
            // /scriptevent dhsn:quest_housing_requirement [off]
            if (message.trim() === "off") {
                world.setDynamicProperty(REQUIREMENT_PROPERTY, undefined);
                chat(player, "Voraussetzung „Operation Erstsemester“ für Auf Wohnungssuche wird wieder geprüft.");
                break;
            }
            world.setDynamicProperty(REQUIREMENT_PROPERTY, true);
            chat(player, "Voraussetzung „Operation Erstsemester“ für Auf Wohnungssuche gilt als erfüllt. Rückgängig: /scriptevent dhsn:quest_housing_requirement off");
            // Already in the room: start right away instead of walking out and in again.
            const layout = getLayout();
            if (layout && isInRoom(player, layout) && !readState()) enterRoom(player, layout);
            break;
        }
    }
});
