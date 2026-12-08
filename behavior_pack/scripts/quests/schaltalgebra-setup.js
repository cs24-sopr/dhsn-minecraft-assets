import { system } from "@minecraft/server";
import { boxOf, confirm, feetBlock, format, giveSetupCompass, lookedBlock, lookPoint, mark, registerSetupMenu, runMenu, vec } from "../util/setup-menu.js";
import {
    checkSchaltalgebraMapValues,
    clearSchaltalgebraMapValues,
    getMissingSchaltalgebraMapValues,
    getSchaltalgebraLayoutSource,
    getSchaltalgebraMapValues,
    resetSchaltalgebraQuest,
    setSchaltalgebraMapValues,
} from "./schaltalgebra-quest.js";

// Setup menu for the quest "Schaltalgebra": the places of the real map (lecture room and puzzle room) are
// entered in the game instead of in the code, like the setup menus of the library and "Das Erwachen".
//   /scriptevent dhsn:switching_algebra_setup   opens the menu and gives the compass "Quest-Setup"; right-clicking
//                                           the compass opens the menu opened last, sneaking + right-click
//                                           offers all quests.
// The values are saved in the world (dhsn:schaltalgebra_map_layout, see setSchaltalgebraMapValues in the quest).
// The general parts (compass, forms, positions, boxes) are shared: util/setup-menu.js.
// Documentation: docs/quests/schaltalgebra-quest-map-guide.md

const SETUP_COMMAND = "dhsn:switching_algebra_setup";

// The puzzle room from two corner blocks at floor level: 1 block below the feet (the floor) and 4 blocks
// above them, so jumping does not count as leaving.
const AREA_HEIGHT = { below: 1, above: 4 };

const isButton = (typeId) => typeId.includes("button");
const isLamp = (typeId) => typeId === "minecraft:redstone_lamp" || typeId === "minecraft:lit_redstone_lamp";
const isLever = (typeId) => typeId === "minecraft:lever";

/**
 * A block the player looks at. Buttons and levers have no collision, so the look-up includes such blocks
 * (dhsn-minecraft-assets#206: the menu looked through the button).
 */
function setBlock(player, key, accepts, what, label) {
    const result = lookedBlock(player, accepts, what, { includePassableBlocks: true });
    if (result.error) return `${label} nicht gesetzt. ${result.error}`;
    setSchaltalgebraMapValues({ dimension: player.dimension.id, [key]: result.location });
    return `${label} gesetzt: ${format(result.location)}`;
}

/** Where the player lands after a teleport: the position of the player and the point they look at. */
function setArrival(player, key, label) {
    const value = { location: vec(player.location), facing: lookPoint(player) };
    setSchaltalgebraMapValues({ dimension: player.dimension.id, [key]: value });
    return `${label} gesetzt: ${format(value.location)} (Blickrichtung gespeichert)`;
}

/** One corner of the puzzle room: the block the player stands in. The area is rebuilt when both are set. */
function setCorner(player, corner) {
    const values = getSchaltalgebraMapValues();
    const corners = { ...values.puzzle_area_corners, [corner]: feetBlock(player) };
    setSchaltalgebraMapValues({
        dimension: player.dimension.id,
        puzzle_area_corners: corners,
        puzzle_area: boxOf(corners, AREA_HEIGHT),
    });
    return `Rätselraum: Ecke ${corner === "a" ? 1 : 2} gesetzt: ${format(corners[corner])}`;
}

function checkSetup() {
    const missing = getMissingSchaltalgebraMapValues();
    const problems = checkSchaltalgebraMapValues();
    const lines = [];
    if (missing.length > 0) lines.push(`§cEs fehlt noch: ${missing.join(", ")}§r`);
    for (const problem of problems) lines.push(`§c${problem}§r`);
    return lines.length > 0 ? lines.join("\n") : "§aAlles gesetzt und geprüft: Knöpfe, Lampen und Hebel stehen an ihren Plätzen.§r";
}

async function resetProgress(player) {
    if (!(await confirm(player, "Quest-Stand zurücksetzen?", "Der Fortschritt der Schaltalgebra wird gelöscht, die Lampe im Hochschulraum geht aus.", "Ja, zurücksetzen"))) {
        return "Nichts zurückgesetzt.";
    }
    resetSchaltalgebraQuest(player);
    return "Quest-Stand zurückgesetzt.";
}

async function clearAll(player) {
    if (!(await confirm(player, "Alles löschen?", "Alle gesetzten Orte der Schaltalgebra werden gelöscht.", "Ja, löschen"))) return "Nichts gelöscht.";
    clearSchaltalgebraMapValues();
    return "Alles gelöscht.";
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {string} [note]
 */
function openMenu(player, note) {
    return runMenu(player, {
        id: "schaltalgebra",
        title: "Quest-Setup: Schaltalgebra",
        note,
        render: () => {
            const values = getSchaltalgebraMapValues();
            const corners = values.puzzle_area_corners ?? {};
            const missing = getMissingSchaltalgebraMapValues();

            const lines = [
                missing.length === 0 ? "§aAlles gesetzt: die Quest ist aktiv.§r" : `§7Es fehlt noch: ${missing.join(", ")}§r`,
                `§7Aktive Quelle: ${getSchaltalgebraLayoutSource() ?? "keine"}. „Ansehen“: erst den Block anschauen, dann das Menü öffnen.§r`,
            ];
            const lever = (n) => ({
                text: `${mark(values[`lever_${n}`])}Rätselraum: Hebel ${n} (ansehen)`,
                run: () => setBlock(player, `lever_${n}`, isLever, "Hebel", `Hebel ${n}`),
            });
            const entries = [
                { text: `${mark(values.start_button)}Hochschulraum: Startknopf (ansehen)`, run: () => setBlock(player, "start_button", isButton, "Knopf", "Startknopf") },
                { text: `${mark(values.start_lamp)}Hochschulraum: Lampe (ansehen)`, run: () => setBlock(player, "start_lamp", isLamp, "Redstone-Lampe", "Lampe im Hochschulraum") },
                { text: `${mark(values.return_arrival)}Hochschulraum: Rückkehrpunkt (Position + Blick)`, run: () => setArrival(player, "return_arrival", "Rückkehrpunkt im Hochschulraum") },
                { text: `${mark(values.puzzle_arrival)}Rätselraum: Ankunft (Position + Blick)`, run: () => setArrival(player, "puzzle_arrival", "Ankunft im Rätselraum") },
                { text: `${mark(corners.a)}Rätselraum: Ecke 1 (am Boden)`, run: () => setCorner(player, "a") },
                { text: `${mark(corners.b)}Rätselraum: Ecke 2 (gegenüber, am Boden)`, run: () => setCorner(player, "b") },
                { text: `${mark(values.return_button)}Rätselraum: Rückkehr-Knopf (ansehen)`, run: () => setBlock(player, "return_button", isButton, "Knopf", "Rückkehr-Knopf") },
                { text: `${mark(values.target_lamp)}Rätselraum: Ziel-Lampe (ansehen)`, run: () => setBlock(player, "target_lamp", isLamp, "Redstone-Lampe", "Ziel-Lampe") },
                lever(1),
                lever(2),
                lever(3),
                lever(4),
                { text: "Aufbau prüfen", run: () => checkSetup() },
                { text: "Quest-Stand zurücksetzen", run: () => resetProgress(player) },
                { text: "Alles löschen", run: () => clearAll(player) },
                { text: "Schließen", run: () => "close" },
            ];
            return { lines, entries };
        },
    });
}

registerSetupMenu({ id: "schaltalgebra", title: "Schaltalgebra", open: (player) => openMenu(player) });

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    giveSetupCompass(player);
    player.sendMessage("§eQuest-Setup: Rechtsklick mit dem Kompass öffnet das Menü. Es öffnet sich gleich, sobald der Chat zu ist.");
    openMenu(player);
});
