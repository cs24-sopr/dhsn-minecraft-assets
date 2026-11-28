import { BlockPermutation, BlockVolume, SignSide, system } from "@minecraft/server";
import { LECTURER_TAG, resetHousing, setHousingTestLayout } from "../quests/housing-quest.js";

// Test setup for the quest "Auf Wohnungssuche" (see quests/housing-quest.js). It stands in for seminar room 209 of
// the real map. Stand on flat ground (best: flat world, adventure mode, cheats on) with about 14 blocks free to the
// east and run
//   /scriptevent dhsn:quest_test_housing
// It builds, from the player towards the east (+X):
// - seminar room 209 with a door in the west wall and a sign next to it,
// - three desks with a pile of paper each (offers A, B, C) and a sign per desk,
// - the lecturer Prof. Dr. Martina Thönert (dhsn:martina_thoenert with the tag of the quest) at the front.
// The layout is saved in the world (see setHousingTestLayout) and takes precedence over the setup menu and LAYOUT;
// /scriptevent dhsn:quest_test_housing_clear removes it. The test layout skips the requirement "Operation
// Erstsemester", so the quest can be tried in a new world.
// Running the command again clears the area, rebuilds everything at your new position and resets the quest.
//
// THIS FILE IS NOT PART OF THE REAL MAP. In the real map the places are set with the setup menu
// (/scriptevent dhsn:housing_setup, see docs/quests/housing-quest-map-guide.md).

const TEST_COMMAND = "dhsn:quest_test_housing";

const LECTURER_ENTITY = "dhsn:martina_thoenert";
const LECTURER_NAME = "Prof. Dr. Martina Thönert";

const WALL = "minecraft:white_concrete";
const FLOOR = "minecraft:oak_planks";
const DESK = "myname:desk";
const DESK_FALLBACK = "minecraft:spruce_planks";
const PILE = "dhsn:pile_of_papers_2";

function placeSign(dimension, location, text, direction = 0) {
    dimension.setBlockPermutation(location, BlockPermutation.resolve("minecraft:standing_sign", { ground_sign_direction: direction }));
    const sign = dimension.getBlock(location)?.getComponent("minecraft:sign");
    if (!sign) return;
    sign.setText(text, SignSide.Front);
    sign.setText(text, SignSide.Back);
    sign.setWaxed(true);
}

/**
 * Places a desk. myname:desk is a multi block of two parts side by side (part 0 at `location`, part 1 one block to
 * the east); a script has to place both parts itself, otherwise only half a desk (or none) is visible.
 * Falls back to a plank block if the desk cannot be placed.
 */
function placeDesk(dimension, location) {
    const east = { x: location.x + 1, y: location.y, z: location.z };
    try {
        for (const [part, at] of [[0, location], [1, east]]) {
            dimension.setBlockPermutation(at, BlockPermutation.resolve(DESK, { "minecraft:cardinal_direction": "east", "minecraft:multi_block_part": part }));
        }
    } catch (error) {
        console.warn(`[housing-test] Could not place ${DESK}, using ${DESK_FALLBACK} instead: ${error}`);
        dimension.setBlockType(location, DESK_FALLBACK);
        dimension.setBlockType(east, DESK_FALLBACK);
    }
}

function buildScene(player) {
    const dimension = player.dimension;
    const ox = Math.floor(player.location.x);
    const oy = Math.floor(player.location.y);
    const oz = Math.floor(player.location.z);

    // A position relative to the player's block; y = 0 is the floor level the player stands on.
    const at = (dx, dy, dz) => ({ x: ox + dx, y: oy + dy, z: oz + dz });
    const fill = (from, to, type) => dimension.fillBlocks(new BlockVolume(from, to), type);

    // Clear everything above the ground: removes the scene of an earlier run at the same place.
    fill(at(-1, 0, -6), at(13, 6, 6), "minecraft:air");
    fill(at(-1, -1, -6), at(13, -1, 6), FLOOR);

    // --- The room: walls x 2..12, z -5..5, 4 blocks high, with a ceiling and lights. Inside: x 3..11, z -4..4. ---
    fill(at(2, 0, -5), at(12, 4, 5), WALL);
    fill(at(3, 0, -4), at(11, 3, 4), "minecraft:air");
    fill(at(5, 4, -2), at(5, 4, -2), "minecraft:sea_lantern");
    fill(at(5, 4, 2), at(5, 4, 2), "minecraft:sea_lantern");
    fill(at(9, 4, 0), at(9, 4, 0), "minecraft:sea_lantern");
    // The door in the west wall, 2 blocks high.
    fill(at(2, 0, 0), at(2, 1, 0), "minecraft:air");
    placeSign(dimension, at(1, 0, 1), "Seminarraum\n209", 4);
    // A blackboard at the front.
    fill(at(12, 1, -2), at(12, 2, 2), "minecraft:black_concrete");

    // --- Three desks with a pile of paper each, a sign in front of each desk. ---
    // Each desk is two blocks wide (x and x + 1); the pile lies on its western half.
    const desks = [at(4, 0, -3), at(6, 0, 3), at(8, 0, -3)];
    const piles = desks.map((desk) => ({ x: desk.x, y: desk.y + 1, z: desk.z }));
    desks.forEach((desk, index) => {
        placeDesk(dimension, desk);
        dimension.setBlockType(piles[index], PILE);
        // The sign stands on the aisle side of the desk and faces the aisle.
        const aisle = desk.z < oz ? 1 : -1;
        placeSign(dimension, { x: desk.x, y: desk.y, z: desk.z + aisle }, `Angebot ${"ABC"[index]}`, aisle > 0 ? 0 : 8);
    });

    // --- The lecturer at the front, looking at the door. A lecturer of an earlier run is replaced. ---
    for (const lecturer of dimension.getEntities({ tags: [LECTURER_TAG] })) lecturer.remove();
    const lecturer = dimension.spawnEntity(LECTURER_ENTITY, at(10.5, 0, 0.5));
    lecturer.addTag(LECTURER_TAG);
    lecturer.nameTag = LECTURER_NAME;
    try {
        lecturer.setRotation({ x: 0, y: 90 });
    } catch {
        // Only decoration.
    }

    setHousingTestLayout({
        dimension: dimension.id,
        room: { from: at(3, -1, -4), to: at(11, 3, 4) },
        piles,
        ignoreRequirement: true,
    });

    // In front of the door, looking into the room.
    player.teleport(at(0.5, 0, 0.5), { dimension, facingLocation: at(10.5, 1.6, 0.5) });
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== TEST_COMMAND) return;

    if (sourceEntity?.typeId !== "minecraft:player") {
        console.warn(`[housing-test] ${TEST_COMMAND} has to be run by a player.`);
        return;
    }

    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    buildScene(player);
    resetHousing();

    player.sendMessage("§eTest für \"Auf Wohnungssuche\" aufgebaut. Geh durch die Tür in Raum 209. Lösung: B. Zurücksetzen: /scriptevent dhsn:quest_reset_housing");
});
