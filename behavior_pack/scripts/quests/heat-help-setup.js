import { system } from "@minecraft/server";
import { CRACK_BLOCK } from "../toolbox.js";
import { confirm, feetBlock, format, giveSetupCompass, LOOK_RANGE, lookedBlock, mark, registerSetupMenu, runMenu } from "../util/setup-menu.js";
import {
    LECTURER_ENTITY,
    LECTURER_TAG,
    checkHeatHelpMapValues,
    clearHeatHelpMapValues,
    describeHeatHelpState,
    getHeatHelpMapValues,
    getMissingHeatHelpMapValues,
    MAP_VALUES,
    resetHeatHelp,
    setHeatHelpMapValues,
    skipHeatHelpToLastLeak,
} from "./heat-help-quest.js";

// Setup menu for the quest "Hitze-Hilfe": the 5 leaks, the ground floor and Prof. Dieter are entered in the game
// instead of in the code, like the setup menus of the other quests.
//   /scriptevent dhsn:heat_help_setup   opens the menu and gives the compass "Quest-Setup"; right-clicking the compass
//                                       opens the menu opened last, sneaking + right-click offers all quests.
// The values are saved in the world (dhsn:heat_help_map_layout, see setHeatHelpMapValues in the quest); Dieter is a
// tag on the NPC. The quest has no other commands: state, reset and the test shortcut are buttons of this menu.
// TODO(142): button "Test: Operation Erstsemester überspringen / wieder prüfen" together with the requirement.
// Documentation: docs/quests/heat-help-quest-map-guide.md

const SETUP_COMMAND = "dhsn:heat_help_setup";
const MENU_ID = "heat_help";

/** Leak n: the crack the player looks at, with its direction. The quest hides it until the quest starts. */
function setLeak(player, n) {
    const key = `leak_${n}`;
    const result = lookedBlock(player, (typeId) => typeId === CRACK_BLOCK, `Riss (${CRACK_BLOCK})`, { includePassableBlocks: true });
    if (result.error || !result.location) return `${MAP_VALUES[key]} nicht gesetzt. ${result.error}`;
    let direction;
    try {
        direction = player.dimension.getBlock(result.location)?.permutation.getState("minecraft:cardinal_direction");
    } catch {
        direction = undefined;
    }
    setHeatHelpMapValues({ dimension: player.dimension.id, [key]: { location: result.location, direction } });
    return `${MAP_VALUES[key]} gesetzt: ${format(result.location)}${direction ? ` (Richtung ${direction})` : ""}. Der Riss ist bis zum Start der Quest ausgeblendet.`;
}

/** The floor block of the ground floor: the block below the player's feet (plan E13). */
function setGround(player) {
    const y = feetBlock(player).y - 1;
    setHeatHelpMapValues({ dimension: player.dimension.id, ground_y: y });
    return `Erdgeschoss-Boden gesetzt: Höhe ${y}. Eine Etage ist 5 Blöcke hoch.`;
}

function lecturers(player) {
    try {
        return player.dimension.getEntities({ tags: [LECTURER_TAG] });
    } catch {
        return [];
    }
}

/** Tags the NPC the player looks at as Prof. Dieter. An earlier one loses the tag. */
function setLecturer(player) {
    // The same look-up as in housing-setup.js. TODO(142): use lookedEntity from util/setup-menu.js.
    const hit = player.getEntitiesFromViewDirection({ maxDistance: LOOK_RANGE }).find((h) => h.entity.id !== player.id);
    if (!hit) return `Prof. Dieter nicht gesetzt. Kein NPC im Blick (max. ${LOOK_RANGE} Blöcke). Das Menü merkt sich die Blickrichtung beim Öffnen.`;
    if (hit.entity.typeId !== LECTURER_ENTITY) return `Prof. Dieter nicht gesetzt. Du schaust auf ${hit.entity.typeId}, erwartet: ${LECTURER_ENTITY}.`;
    for (const old of lecturers(player)) if (old.id !== hit.entity.id) old.removeTag(LECTURER_TAG);
    hit.entity.addTag(LECTURER_TAG);
    hit.entity.nameTag = "Prof. Dr. Ingolf Dieter";
    return "Prof. Dieter gesetzt.";
}

function checkSetup() {
    const missing = getMissingHeatHelpMapValues();
    const problems = checkHeatHelpMapValues();
    const lines = [];
    if (missing.length > 0) lines.push(`§cEs fehlt noch: ${missing.join(", ")}§r`);
    for (const problem of problems) lines.push(`§c${problem}§r`);
    return lines.length > 0 ? lines.join("\n") : "§aAlles gesetzt und geprüft: Prof. Dieter, 5 Lecks und Erdgeschoss.§r";
}

async function resetProgress(player) {
    const body = "Der Fortschritt von „Hitze-Hilfe“ wird gelöscht: Die Risse verschwinden bis zum nächsten Start. Schon vergebene ECTS und Items im Inventar bleiben.";
    if (!(await confirm(player, "Quest-Stand zurücksetzen?", body, "Ja, zurücksetzen"))) return "Nichts zurückgesetzt.";
    resetHeatHelp();
    return "Quest-Stand zurückgesetzt.";
}

function skipToLastLeak(player) {
    skipHeatHelpToLastLeak(player);
    return "Hitze-Hilfe läuft, 4/5: nur noch Leck 5 (Bibliothek) ist offen. Thermometer und Koffer sind im Inventar, falls sie fehlten.";
}

async function clearAll(player) {
    if (!(await confirm(player, "Alles löschen?", "Alle gesetzten Orte von „Hitze-Hilfe“ werden gelöscht. Ausgeblendete Risse bleiben weg; der Tag an Prof. Dieter bleibt.", "Ja, löschen"))) return "Nichts gelöscht.";
    clearHeatHelpMapValues();
    return "Alles gelöscht.";
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {string} [note]
 */
function openMenu(player, note) {
    return runMenu(player, {
        id: MENU_ID,
        title: "Quest-Setup: Hitze-Hilfe",
        note,
        render: () => {
            const values = getHeatHelpMapValues();
            const missing = getMissingHeatHelpMapValues();
            const count = lecturers(player).length;
            const lines = [
                missing.length === 0 ? "§aAlles gesetzt: die Quest ist aktiv.§r" : `§7Es fehlt noch: ${missing.join(", ")}§r`,
                `§7Prof. Dieter: ${count === 0 ? "keiner" : count === 1 ? "gesetzt" : `${count} NPCs mit Tag`}. „Ansehen“: erst anschauen, dann das Menü öffnen.§r`,
                "§7Risse: erst setzen, dann ansehen. Bis zum Start der Quest blendet die Quest sie aus.§r",
            ];
            const leak = (n) => ({ text: `${mark(values[`leak_${n}`])}${MAP_VALUES[`leak_${n}`]} (Riss ansehen)`, run: () => setLeak(player, n) });
            const entries = [
                { text: `${mark(count === 1)}Raum 203: Prof. Dieter (NPC ansehen)`, run: () => setLecturer(player) },
                leak(1),
                leak(2),
                leak(3),
                leak(4),
                leak(5),
                { text: `${mark(values.ground_y !== undefined)}Erdgeschoss: Boden (draufstellen)`, run: () => setGround(player) },
                { text: "Aufbau prüfen", run: () => checkSetup() },
                { text: "Quest-Stand anzeigen", run: () => describeHeatHelpState() },
                { text: "Quest-Stand zurücksetzen", run: () => resetProgress(player) },
                { text: "Test: alle Lecks bis auf eins abdichten", run: () => skipToLastLeak(player) },
                { text: "Alles löschen", run: () => clearAll(player) },
                { text: "Schließen", run: () => "close" },
            ];
            return { lines, entries };
        },
    });
}

registerSetupMenu({ id: MENU_ID, title: "Hitze-Hilfe", open: (player) => openMenu(player) });

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    giveSetupCompass(player);
    player.sendMessage("§eQuest-Setup: Rechtsklick mit dem Kompass öffnet das Menü. Es öffnet sich gleich, sobald der Chat zu ist.");
    openMenu(player);
});
