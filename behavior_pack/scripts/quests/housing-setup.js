import { system } from "@minecraft/server";
import { LOOK_RANGE, boxOf, confirm, feetBlock, format, giveSetupCompass, lookedBlock, mark, registerSetupMenu, runMenu } from "../util/setup-menu.js";
import {
    LECTURER_TAG,
    PILE_BLOCKS,
    clearHousingMapValues,
    getHousingLayoutSource,
    getHousingMapValues,
    missingMapValues,
    resetHousing,
    setHousingMapValues,
} from "./housing-quest.js";

// Setup menu for the quest "Auf Wohnungssuche": seminar room 209, the three piles of paper and the lecturer of the
// real map are entered in the game instead of in the code, like the setup menu of "Das Erwachen".
//   /scriptevent dhsn:housing_setup   opens the menu and gives the compass "Quest-Setup"; right-clicking the
//                                     compass opens the menu opened last, sneaking + right-click offers all quests.
// The values are saved in the world (dhsn:housing_map_layout, see setHousingMapValues in the quest); when the room
// and all piles are set, the layout is active right away. The lecturer is a tag on the NPC, not part of the layout.
// The general parts (compass, forms, positions, boxes) are shared: util/setup-menu.js.
// Documentation: docs/quests/housing-quest-map-guide.md

const SETUP_COMMAND = "dhsn:housing_setup";

// The room from two corner blocks at floor level: 1 block below the feet (the floor) and 3 above them (up to the
// ceiling of a normal room). Entering the box starts the quest, leaving it ends the quest.
const ROOM_HEIGHT = { below: 1, above: 3 };

const LETTERS = ["A", "B", "C"];

/** One corner of the room: the block the player stands in. The room is rebuilt when both are set. */
function setCorner(player, corner) {
    const corners = { ...getHousingMapValues().room_corners, [corner]: feetBlock(player) };
    setHousingMapValues({ dimension: player.dimension.id, room_corners: corners, room: boxOf(corners, ROOM_HEIGHT) });
    return `Raum 209: Ecke ${corner === "a" ? 1 : 2} gesetzt: ${format(corners[corner])}`;
}

/** The pile of paper the player looks at, for offer `index`. */
function setPile(player, index) {
    const label = `Zettelhaufen ${LETTERS[index]}`;
    const result = lookedBlock(player, (typeId) => PILE_BLOCKS.includes(typeId), "Zettelhaufen", { includePassableBlocks: true });
    if (result.error) return `${label} nicht gesetzt. ${result.error}`;

    const values = getHousingMapValues();
    const piles = [0, 1, 2].map((i) => values.piles?.[i] ?? null);
    const twice = piles.findIndex((pile, i) => i !== index && pile && format(pile) === format(result.location));
    if (twice >= 0) return `${label} nicht gesetzt: Das ist schon Zettelhaufen ${LETTERS[twice]}.`;

    piles[index] = result.location;
    setHousingMapValues({ dimension: player.dimension.id, piles });
    return `${label} gesetzt: ${format(result.location)}`;
}

function lecturers(player) {
    try {
        return player.dimension.getEntities({ tags: [LECTURER_TAG] });
    } catch {
        return [];
    }
}

/** Tags the NPC the player looks at as the lecturer. An earlier lecturer loses the tag. */
function setLecturer(player) {
    const hit = player.getEntitiesFromViewDirection({ maxDistance: LOOK_RANGE }).find((h) => h.entity.id !== player.id);
    if (!hit) return `Kein NPC im Blick (max. ${LOOK_RANGE} Blöcke). Das Menü merkt sich die Blickrichtung beim Öffnen.`;
    for (const old of lecturers(player)) old.removeTag(LECTURER_TAG);
    hit.entity.addTag(LECTURER_TAG);
    return `Dozentin gesetzt: ${hit.entity.nameTag || hit.entity.typeId}`;
}

async function resetProgress(player) {
    if (!(await confirm(player, "Quest-Stand zurücksetzen?", "Der Fortschritt von „Auf Wohnungssuche“ wird gelöscht. Schon vergebene ECTS bleiben.", "Ja, zurücksetzen"))) {
        return "Nichts zurückgesetzt.";
    }
    resetHousing();
    return "Quest-Stand zurückgesetzt. Raum 209 verlassen und wieder betreten startet die Quest.";
}

async function clearAll(player) {
    if (!(await confirm(player, "Alles löschen?", "Raum und Zettelhaufen von „Auf Wohnungssuche“ werden gelöscht. Der Tag an der Dozentin bleibt.", "Ja, löschen"))) return "Nichts gelöscht.";
    clearHousingMapValues();
    return "Alles gelöscht.";
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {string} [note]
 */
function openMenu(player, note) {
    return runMenu(player, {
        id: "housing",
        title: "Quest-Setup: Auf Wohnungssuche",
        note,
        render: () => {
            const values = getHousingMapValues();
            const todo = missingMapValues(values);
            const count = lecturers(player).length;

            const lines = [
                todo.length === 0 ? "§aAlles gesetzt: das Layout ist aktiv.§r" : `§7Es fehlt noch: ${todo.join(", ")}§r`,
                `§7Aktives Layout: ${getHousingLayoutSource() ?? "keines"}. Dozentin: ${count === 0 ? "keine" : count === 1 ? "gesetzt" : `${count} NPCs mit Tag`}.§r`,
            ];
            const entries = [
                { text: `${mark(values.room_corners?.a)}Raum 209: Ecke 1 (am Boden)`, run: () => setCorner(player, "a") },
                { text: `${mark(values.room_corners?.b)}Raum 209: Ecke 2 (gegenüber, am Boden)`, run: () => setCorner(player, "b") },
                ...LETTERS.map((letter, index) => ({
                    text: `${mark(values.piles?.[index])}Zettelhaufen ${letter} (ansehen)`,
                    run: () => setPile(player, index),
                })),
                { text: `${mark(count > 0)}Dozentin (NPC ansehen)`, run: () => setLecturer(player) },
                { text: "Quest-Stand zurücksetzen", run: () => resetProgress(player) },
                { text: "Alles löschen", run: () => clearAll(player) },
                { text: "Schließen", run: () => "close" },
            ];
            return { lines, entries };
        },
    });
}

registerSetupMenu({ id: "housing", title: "Auf Wohnungssuche", open: (player) => openMenu(player) });

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    giveSetupCompass(player);
    player.sendMessage("§eQuest-Setup: Rechtsklick mit dem Kompass öffnet das Menü. Es öffnet sich gleich, sobald der Chat zu ist.");
    openMenu(player);
});
