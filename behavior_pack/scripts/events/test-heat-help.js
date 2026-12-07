import { BlockPermutation, BlockVolume, ItemStack, SignSide, system } from "@minecraft/server";
import { getHeatHelpMapValues, LECTURER_ENTITY, resetHeatHelp, setHeatHelpRequirementSkipped } from "../quests/heat-help-quest.js";
import { CRACK_BLOCK } from "../toolbox.js";
import { giveSetupCompass } from "../util/setup-menu.js";
import { hasStudentId, STUDENT_ID } from "../util/student-id.js";

// Test setup for the quest "Hitze-Hilfe" (see quests/heat-help-quest.js), until the building team has built the
// rooms. Stand on flat ground (best: flat world, adventure mode, cheats on) with about 31 blocks free to the east and
// run
//   /scriptevent dhsn:quest_test_heat_help
// It builds, from the player towards the east (+X), a small house with three floors:
// - basement ("Keller", leak 4),
// - ground floor: "Raum 203" with Prof. Hadid (dhsn:zaha_hadid) and a ladder, "Seminargruppenraum" (leak 1),
//   "Eingang" (leak 2), "Bibliothek" (leak 5),
// - roof ("Dach", leak 3).
// Every leak is a crack (dhsn:cracks) on the north wall. Like in the real map, the test does NOT tell the quest where
// things are: the player sets Hadid, the 5 cracks and the ground floor with the setup menu (compass "Quest-Setup",
// given by this command). Once set, the cracks disappear until the quest starts.
// The requirement "Operation Erstsemester" is skipped for this world, like in the test setup of "Gefahr aus dem Netz";
// the student ID is still needed, so the command gives one if the player has none.
// Running the command again clears the area, rebuilds everything and resets the quest.
//
// THIS FILE IS NOT PART OF THE REAL MAP.

const TEST_COMMAND = "dhsn:quest_test_heat_help";
// The test Hadid carries this tag, so a rebuild removes the old one.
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

// The house reaches from 7 blocks below the player's feet (basement floor) to 9 blocks above (roof).
const BELOW = 7;
const ABOVE = 9;

/**
 * Builds the house. In a flat world the ground is only 4 blocks above the bottom of the world, so the house is
 * raised until the basement fits.
 * @returns {number} How many blocks the house was raised.
 */
function buildScene(player) {
    const dimension = player.dimension;
    const ox = Math.floor(player.location.x);
    const feet = Math.floor(player.location.y);
    const { min, max } = dimension.heightRange;
    const oy = Math.min(Math.max(feet, min + BELOW), max - ABOVE - 1);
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
    placeSign(dimension, at(1, 0, 4), "Raum 203\n(Prof. Hadid)");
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

    // Torches on the floor of every room (basement, ground floor, roof), so the rooms are not dark.
    const torch = BlockPermutation.resolve("minecraft:torch", { torch_facing_direction: "top" });
    for (const y of [-5, 0, 5]) {
        for (const x of [4, 13, 20, 27]) {
            for (const z of [-3, 3]) {
                try {
                    dimension.setBlockPermutation(at(x, y, z), torch);
                } catch (error) {
                    console.warn(`[heat-help-test] Could not place a torch: ${error}`);
                }
            }
        }
    }

    // The 5 leaks: cracks on the north walls. The roof crack gets a small wall of its own.
    dimension.setBlockType(at(15, 5, -6), WALL);
    placeCrack(dimension, at(12, 1, -5)); // 1 Seminargruppenraum
    placeCrack(dimension, at(19, 1, -5)); // 2 Eingang
    placeCrack(dimension, at(15, 5, -5)); // 3 Dach
    placeCrack(dimension, at(20, -4, -5)); // 4 Keller
    placeCrack(dimension, at(26, 1, -5)); // 5 Bibliothek

    // Prof. Hadid in room 203.
    for (const entity of dimension.getEntities({ tags: [TEST_TAG] })) entity.remove();
    try {
        const lecturer = dimension.spawnEntity(LECTURER_ENTITY, at(6.5, 0, 0.5));
        lecturer.addTag(TEST_TAG);
        lecturer.nameTag = "Prof. Hadid (im Menü setzen)";
    } catch (error) {
        console.warn(`[heat-help-test] Could not spawn Prof. Hadid: ${error}`);
    }

    // In the entrance of room 203, looking at Hadid. The same block as before, so running the command again builds at
    // the same place.
    player.teleport(at(0.5, 0, 0.5), { dimension, facingLocation: at(6.5, 1.6, 0.5) });
    return oy - feet;
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== TEST_COMMAND) return;
    if (sourceEntity?.typeId !== "minecraft:player") {
        console.warn(`[heat-help-test] ${TEST_COMMAND} has to be run by a player.`);
        return;
    }
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    const say = (text) => player.sendMessage(`§e${text}`);
    let raised;
    try {
        resetHeatHelp();
        raised = buildScene(player);
        setHeatHelpRequirementSkipped(true);
        if (!hasStudentId(player)) player.getComponent("minecraft:inventory")?.container?.addItem(new ItemStack(STUDENT_ID));
        giveSetupCompass(player);
    } catch (error) {
        console.warn(`[heat-help-test] Building the test setup failed: ${error}`);
        say(`Testaufbau fehlgeschlagen: ${error}`);
        return;
    }

    if (raised > 0) say(`Der Aufbau steht ${raised} Blöcke höher als du, damit der Keller in die Welt passt. Du wurdest hineingestellt.`);
    say("Test für „Hitze-Hilfe“ aufgebaut: Keller, Erdgeschoss (Raum 203, Seminargruppenraum, Eingang, Bibliothek) und Dach, Leiter in Raum 203. Die Orte setzt du selbst mit dem Setup-Menü:");
    say(" 1. Kompass „Quest-Setup“: Rechtsklick (oder Schleichen + Rechtsklick → „Hitze-Hilfe“). Nach jedem Knopf schließt sich das Menü.");
    say(" 2. Prof. Hadid ansehen; auf den Boden im Erdgeschoss stellen → „Erdgeschoss: Boden“.");
    say(" 3. Jeden Riss ansehen und sein Leck setzen (Schilder zeigen die Nummer). Danach ist er bis zum Start ausgeblendet.");
    say(" 4. „Aufbau prüfen“, Kompass weglegen, Prof. Hadid ansprechen. „Operation Erstsemester“ ist für diesen Test übersprungen, den Studierendenausweis hast du im Inventar.");
    say(" Neu starten: im Menü „Quest-Stand zurücksetzen“.");
    if (Object.keys(getHeatHelpMapValues()).length > 0) {
        say("Achtung: Es sind schon Orte gespeichert (z. B. von einem früheren Aufbau). Im Menü „Alles löschen“ und neu setzen.");
    }
});
