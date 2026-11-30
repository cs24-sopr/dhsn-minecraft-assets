import { BlockPermutation, BlockVolume, ItemStack, SignSide, system } from "@minecraft/server";
import { getNetThreatMapValues, LECTURER_ENTITY, resetNetThreat, SERVER_BLOCKS, skipNetThreatRequirement } from "../quests/net-threat-quest.js";
import { giveSetupCompass } from "../util/setup-menu.js";
import { STUDENT_ID } from "../util/student-id.js";

// Test setup for the quest "Gefahr aus dem Netz" (see quests/net-threat-quest.js), until the building team has built
// rooms 111, 108 and 110. Stand on flat ground (best: flat world, adventure mode, cheats on) with about 36 blocks free
// to the east and run
//   /scriptevent dhsn:quest_test_net_threat
// It builds, from the player towards the east (+X), three rooms with doors between them:
// - "Raum 111": the lecturer (dhsn:tanaka_yasuko) and a chest with the student ID,
// - "Raum 108": a desk with the printed mail (a pile of paper) and the note with the password hint,
// - "Raum 110": the monitor, servers A–D (all on) and a hidden firewall lever behind server D.
// Like in the real map, the test does NOT tell the quest where things are: the player sets every place and the
// lecturer with the setup menu (compass "Quest-Setup", given by this command). The requirement "Operation
// Erstsemester" is skipped for this world (the student ID is still needed; it is in the chest).
// Running the command again clears the area, rebuilds everything and resets the quest.
//
// THIS FILE IS NOT PART OF THE REAL MAP.

const TEST_COMMAND = "dhsn:quest_test_net_threat";
// The test lecturer carries this tag, so a rebuild removes the old one.
const TEST_TAG = "dhsn:net_threat_test";

const WALL = "minecraft:white_concrete";
const FLOOR = "minecraft:oak_planks";
const SERVER_FLOOR = "minecraft:polished_andesite";
const DESK = "minecraft:spruce_planks";
const MAIL = "dhsn:pile_of_papers_2";
const NOTE = "dhsn:postit";
const MONITOR = "dhsn:server_monitor";

function placeSign(dimension, location, text, direction = 0) {
    dimension.setBlockPermutation(location, BlockPermutation.resolve("minecraft:standing_sign", { ground_sign_direction: direction }));
    const sign = dimension.getBlock(location)?.getComponent("minecraft:sign");
    if (!sign) return;
    sign.setText(text, SignSide.Front);
    sign.setText(text, SignSide.Back);
    sign.setWaxed(true);
}

/** A block of the asset packs; a plain block if it cannot be placed (e.g. resource pack missing). */
function placeAsset(dimension, location, type, states = {}) {
    try {
        dimension.setBlockPermutation(location, BlockPermutation.resolve(type, states));
    } catch (error) {
        console.warn(`[net-threat-test] Could not place ${type}: ${error}`);
        dimension.setBlockType(location, "minecraft:iron_block");
    }
}

/** A server: two blocks (multi block, part 0 below, part 1 above), switched on. */
function placeServer(dimension, location, letter) {
    for (const part of [0, 1]) {
        placeAsset(dimension, { x: location.x, y: location.y + part, z: location.z }, SERVER_BLOCKS[letter], {
            "minecraft:cardinal_direction": "south",
            "minecraft:multi_block_part": part,
            "dhsn:powered": true,
        });
    }
}

function buildScene(player) {
    const dimension = player.dimension;
    const ox = Math.floor(player.location.x);
    const oy = Math.floor(player.location.y);
    const oz = Math.floor(player.location.z);
    const at = (dx, dy, dz) => ({ x: ox + dx, y: oy + dy, z: oz + dz });
    const fill = (from, to, type) => dimension.fillBlocks(new BlockVolume(from, to), type);

    // Clear everything above the ground and lay the floor.
    fill(at(-1, 0, -6), at(36, 5, 6), "minecraft:air");
    fill(at(-1, -1, -6), at(36, -1, 6), FLOOR);

    // Three rooms side by side, walls 4 high, inside z -4..4: 111 (x 0..10), 108 (x 12..22), 110 (x 24..35).
    const room = (x1, x2, label, signX) => {
        fill(at(x1, 0, -5), at(x2, 3, 5), WALL);
        fill(at(x1 + 1, 0, -4), at(x2 - 1, 3, 4), "minecraft:air");
        placeSign(dimension, at(signX, 0, 4), label, 8);
    };
    room(0, 11, "Raum 111\n(Start)", 2);
    room(11, 23, "Raum 108", 13);
    room(23, 35, "Serverraum\n110", 25);
    fill(at(24, -1, -4), at(34, -1, 4), SERVER_FLOOR);
    // Doors: into 111 from the west, 111 → 108, 108 → 110.
    for (const x of [0, 11, 23]) fill(at(x, 0, 0), at(x, 1, 0), "minecraft:air");

    // Room 111: chest with the student ID, the lecturer at the front.
    const chest = at(2, 0, -3);
    dimension.setBlockType(chest, "minecraft:chest");
    try {
        dimension.getBlock(chest)?.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack(STUDENT_ID, 1));
    } catch (error) {
        console.warn(`[net-threat-test] Could not fill the chest: ${error}`);
    }
    placeSign(dimension, at(3, 0, -3), "Studierenden-\nausweis");
    for (const entity of dimension.getEntities({ tags: [TEST_TAG] })) entity.remove();
    try {
        const lecturer = dimension.spawnEntity(LECTURER_ENTITY, at(8.5, 0, 0.5));
        lecturer.addTag(TEST_TAG);
        lecturer.nameTag = "Dozentin (im Menü setzen)";
    } catch (error) {
        console.warn(`[net-threat-test] Could not spawn the lecturer: ${error}`);
    }

    // Room 108: a desk with the printed mail and the note "under the keyboard".
    fill(at(17, 0, -3), at(19, 0, -3), DESK);
    placeAsset(dimension, at(17, 1, -3), MAIL);
    placeAsset(dimension, at(19, 1, -3), NOTE);
    placeSign(dimension, at(18, 0, -2), "Arbeitsplatz", 8);

    // Room 110: monitor on the wall side, servers A–D in a row, the firewall lever hidden behind server D.
    placeAsset(dimension, at(26, 0, -4), MONITOR, { "minecraft:cardinal_direction": "south" });
    ["A", "B", "C", "D"].forEach((letter, index) => {
        const location = at(28 + index * 2, 0, -3);
        placeServer(dimension, location, letter);
        placeSign(dimension, at(28 + index * 2, 0, -2), `Server ${letter}`, 8);
    });
    // The lever stands on the floor in the corner behind server D (x 34, z -4): hard to see from the door.
    dimension.setBlockPermutation(at(34, 0, -4), BlockPermutation.resolve("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }));

    // In the door of room 111, looking in. The same block as before, so running the command again builds at the same place.
    player.teleport(at(0.5, 0, 0.5), { dimension, facingLocation: at(8.5, 1.6, 0.5) });
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== TEST_COMMAND) return;
    if (sourceEntity?.typeId !== "minecraft:player") {
        console.warn(`[net-threat-test] ${TEST_COMMAND} has to be run by a player.`);
        return;
    }
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    buildScene(player);
    resetNetThreat();
    skipNetThreatRequirement();
    giveSetupCompass(player);

    const say = (text) => player.sendMessage(`§e${text}`);
    say("Test für „Gefahr aus dem Netz“ aufgebaut: Raum 111 (Start), 108 (Arbeitsplatz), 110 (Server). Die Orte setzt du selbst mit dem Setup-Menü:");
    say(" 1. Kompass „Quest-Setup“: Rechtsklick (oder Schleichen + Rechtsklick → „Gefahr aus dem Netz“).");
    say(" 2. Lovelace ansehen; in 111, 108 und 110 je ihren Platz (hinstellen, Blick zur Tür); in 108 E-Mail (Papierstapel) und Zettel ansehen.");
    say(" 3. In 110: Ecke 1 und 2 innen in gegenüberliegenden Ecken, Monitor, Server A–D, Hebel hinter Server D.");
    say(" 4. „Aufbau prüfen“, Menü schließen, Ausweis aus der Kiste nehmen, zu Lovelace in Raum 111 gehen.");
    say(" „Operation Erstsemester“ gilt in dieser Welt als erledigt. Neu starten: /scriptevent dhsn:quest_reset_net_threat");
    if (Object.keys(getNetThreatMapValues()).length > 0) {
        say("Achtung: Es sind schon Orte gespeichert (z. B. von einem früheren Aufbau). Im Menü „Alles löschen“ und neu setzen.");
    }
});
