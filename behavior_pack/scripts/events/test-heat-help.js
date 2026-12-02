import { BlockPermutation, BlockVolume, SignSide, system } from "@minecraft/server";
import { getHeatHelpMapValues, LECTURER_ENTITY, resetHeatHelp } from "../quests/heat-help-quest.js";
import { CRACK_BLOCK } from "../toolbox.js";
import { giveSetupCompass } from "../util/setup-menu.js";

// Test setup for the quest "Hitze-Hilfe" (see quests/heat-help-quest.js), until the building team has built the
// rooms. Stand on flat ground (best: flat world, adventure mode, cheats on) with about 31 blocks free to the east and
// run
//   /scriptevent dhsn:quest_test_heat_help
// It builds, from the player towards the east (+X), a small house with three floors:
// - basement ("Keller", leak 4),
// - ground floor: "Raum 203" with Prof. Dieter (dhsn:martina_thoenert) and a ladder, "Seminargruppenraum" (leak 1),
//   "Eingang" (leak 2), "Bibliothek" (leak 5),
// - roof ("Dach", leak 3).
// Every leak is a crack (dhsn:cracks) on the north wall. Like in the real map, the test does NOT tell the quest where
// things are: the player sets Dieter, the 5 cracks and the ground floor with the setup menu (compass "Quest-Setup",
// given by this command). Once set, the cracks disappear until the quest starts.
// TODO(142): skip "Operation Erstsemester" here, like the test setup of "Gefahr aus dem Netz", when the requirement comes.
// Running the command again clears the area, rebuilds everything and resets the quest.
//
// THIS FILE IS NOT PART OF THE REAL MAP.

const TEST_COMMAND = "dhsn:quest_test_heat_help";
// The test Dieter carries this tag, so a rebuild removes the old one.
const TEST_TAG = "dhsn:heat_help_test";

const WALL = "minecraft:white_concrete";
const FLOOR = "minecraft:oak_planks";

function placeSign(dimension, location, text, direction = 8) {
    dimension.setBlockPermutation(location, BlockPermutation.resolve("minecraft:standing_sign", { ground_sign_direction: direction }));
    const sign = dimension.getBlock(location)?.getComponent("minecraft:sign");
    if (!sign) return;
    sign.setText(text, SignSide.Front);
    sign.setText(text, SignSide.Back);
    sign.setWaxed(true);
}

/** A crack on the north wall (the wall is at z - 1). */
function placeCrack(dimension, location) {
    try {
        dimension.setBlockPermutation(location, BlockPermutation.resolve(CRACK_BLOCK, { "minecraft:cardinal_direction": "north" }));
    } catch (error) {
        console.warn(`[heat-help-test] Could not place a crack: ${error}`);
    }
}

function buildScene(player) {
    const dimension = player.dimension;
    const ox = Math.floor(player.location.x);
    const oy = Math.floor(player.location.y);
    const oz = Math.floor(player.location.z);
    const at = (dx, dy, dz) => ({ x: ox + dx, y: oy + dy, z: oz + dz });
    const fill = (from, to, type) => dimension.fillBlocks(new BlockVolume(from, to), type);

    // Floors (ground floor block at y -1, one floor = 5 blocks): basement -6 (room -5..-2), ground floor -1 (room
    // 0..3), roof 4 (open above).
    fill(at(-1, -7, -6), at(30, 4, 6), WALL);
    fill(at(0, -5, -5), at(29, -2, 5), "minecraft:air");
    fill(at(0, 0, -5), at(29, 3, 5), "minecraft:air");
    fill(at(-1, 5, -6), at(30, 9, 6), "minecraft:air");
    fill(at(0, -1, -5), at(29, -1, 5), FLOOR);
    fill(at(0, -6, -5), at(29, -6, 5), FLOOR);
    // Entrance from the west into "Raum 203".
    fill(at(-1, 0, 0), at(-1, 1, 0), "minecraft:air");

    // Ground floor: partitions with doors; rooms 203 (x 0..8), Seminargruppenraum (10..15), Eingang (17..22),
    // Bibliothek (24..29).
    for (const x of [9, 16, 23]) {
        fill(at(x, 0, -5), at(x, 3, 5), WALL);
        fill(at(x, 0, 0), at(x, 1, 0), "minecraft:air");
    }
    placeSign(dimension, at(1, 0, 4), "Raum 203\n(Prof. Dieter)");
    placeSign(dimension, at(10, 0, 4), "Seminar-\ngruppenraum\n(Leck 1)");
    placeSign(dimension, at(17, 0, 4), "Eingang\n(Leck 2)");
    placeSign(dimension, at(24, 0, 4), "Bibliothek\n(Leck 5)");
    placeSign(dimension, at(3, -5, 4), "Keller\n(Leck 4)");
    placeSign(dimension, at(3, 5, 4), "Dach\n(Leck 3)");

    // A ladder in room 203 from the basement to the roof, on the north wall (holes in both floors).
    const ladder = BlockPermutation.resolve("minecraft:ladder", { facing_direction: 3 });
    dimension.setBlockType(at(1, 5, -6), WALL);
    for (let y = -5; y <= 5; y++) {
        try {
            dimension.setBlockPermutation(at(1, y, -5), ladder);
        } catch (error) {
            console.warn(`[heat-help-test] Could not place the ladder: ${error}`);
        }
    }

    // The 5 leaks: cracks on the north walls. The roof crack gets a small wall of its own.
    dimension.setBlockType(at(15, 5, -6), WALL);
    placeCrack(dimension, at(12, 1, -5)); // 1 Seminargruppenraum
    placeCrack(dimension, at(19, 1, -5)); // 2 Eingang
    placeCrack(dimension, at(15, 5, -5)); // 3 Dach
    placeCrack(dimension, at(20, -4, -5)); // 4 Keller
    placeCrack(dimension, at(26, 1, -5)); // 5 Bibliothek

    // Prof. Dieter in room 203.
    for (const entity of dimension.getEntities({ tags: [TEST_TAG] })) entity.remove();
    try {
        const dieter = dimension.spawnEntity(LECTURER_ENTITY, at(6.5, 0, 0.5));
        dieter.addTag(TEST_TAG);
        dieter.nameTag = "Prof. Dieter (im Menü setzen)";
    } catch (error) {
        console.warn(`[heat-help-test] Could not spawn Prof. Dieter: ${error}`);
    }

    // In the entrance of room 203, looking at Dieter. The same block as before, so running the command again builds at
    // the same place.
    player.teleport(at(0.5, 0, 0.5), { dimension, facingLocation: at(6.5, 1.6, 0.5) });
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== TEST_COMMAND) return;
    if (sourceEntity?.typeId !== "minecraft:player") {
        console.warn(`[heat-help-test] ${TEST_COMMAND} has to be run by a player.`);
        return;
    }
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    resetHeatHelp();
    buildScene(player);
    giveSetupCompass(player);

    const say = (text) => player.sendMessage(`§e${text}`);
    say("Test für „Hitze-Hilfe“ aufgebaut: Keller, Erdgeschoss (Raum 203, Seminargruppenraum, Eingang, Bibliothek) und Dach, Leiter in Raum 203. Die Orte setzt du selbst mit dem Setup-Menü:");
    say(" 1. Kompass „Quest-Setup“: Rechtsklick in die Luft (oder Schleichen + Rechtsklick → „Hitze-Hilfe“).");
    say(" 2. Prof. Dieter ansehen; auf den Boden im Erdgeschoss stellen → „Erdgeschoss: Boden“.");
    say(" 3. Jeden Riss ansehen und sein Leck setzen (Schilder zeigen die Nummer). Danach ist er bis zum Start ausgeblendet.");
    say(" 4. „Aufbau prüfen“, Menü schließen, Prof. Dieter ansprechen.");
    say(" Neu starten: im Menü „Quest-Stand zurücksetzen“.");
    if (Object.keys(getHeatHelpMapValues()).length > 0) {
        say("Achtung: Es sind schon Orte gespeichert (z. B. von einem früheren Aufbau). Im Menü „Alles löschen“ und neu setzen.");
    }
});
