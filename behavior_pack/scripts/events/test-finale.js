import { BlockPermutation, BlockVolume, GameMode, SignSide, system, world } from "@minecraft/server";
import { LUCAS_TAG, NIMBUS_TAG, resetFinale, setFinaleTestLayout } from "../quests/finale-quest.js";
import { isDeliveryMode, showDeliveryModeRequired } from "../util/delivery-mode.js";

// Test setup for the quest "Das große Finale" (see quests/finale-quest.js). It stands in for the university building,
// room 403 and the square in front of the building of the real map. Stand on flat ground (best: flat world,
// adventure mode, cheats on) with about 40 blocks free to the east and 13 to the north and south, and run
//   /scriptevent dhsn:quest_test_finale
// It builds, from the player towards the east (+X):
// - the square in front of the building: the player's place, Lucas' place for the speech, the crowd area (south)
//   and Nimbus' place (north),
// - the university building with lit windows, a hall with several NPCs and room 403 (Dozentenraum) with Lucas,
// - three fireworks launch points behind the building.
// The player is put into the hall in front of room 403, the time is set to day and the game mode to adventure, so the
// night, the creative mode and everything else of the quest can be seen. The test layout skips the 90 ECTS, so the
// quest is unlocked a moment later.
// The layout is saved in the world (see setFinaleTestLayout) and takes precedence over the setup menu and LAYOUT;
// /scriptevent dhsn:quest_test_finale_clear removes it.
// Running the command again clears the area, removes the NPCs and Nimbus of the last run, rebuilds everything at
// your new position and resets the quest.
//
// THIS FILE IS NOT PART OF THE REAL MAP. In the real map the places are set with the setup menu
// (/scriptevent dhsn:finale_setup, see docs/quests/finale-quest-map-guide.md).

const TEST_COMMAND = "dhsn:quest_test_finale";
// NPCs spawned by the test carry this tag, so the next run removes them (also after they moved to the crowd).
const TEST_NPC_TAG = "dhsn:finale_test_npc";

const LUCAS_ENTITY = "dhsn:ersti_coach";
const LUCAS_NAME = "Lucas";
// Some NPCs of the university that stand in the building and join the crowd.
const NPCS = [
    { type: "dhsn:martina_thoenert", at: [16, -5] },
    { type: "dhsn:professor_tieserg", at: [19, -3] },
    { type: "dhsn:sabine_graser", at: [25, -5] },
    { type: "dhsn:cafeteria_cook", at: [28, -3] },
    { type: "dhsn:prof_dr_brenner", at: [17, 5] },
    { type: "dhsn:tanaka_yasuko", at: [20, -6] },
    { type: "myname:adrian_breun", at: [27, -6] },
];

const GROUND = "minecraft:grass_block";
const PLAZA = "minecraft:polished_andesite";
const WALL = "minecraft:brick_block"; // Bedrock id of bricks
const INNER_WALL = "minecraft:white_concrete";
const FLOOR = "minecraft:oak_planks";
const LIGHT = "minecraft:sea_lantern";
const WINDOW = "minecraft:glowstone";

function placeSign(dimension, location, text, direction = 0) {
    dimension.setBlockPermutation(location, BlockPermutation.resolve("minecraft:standing_sign", { ground_sign_direction: direction }));
    const sign = dimension.getBlock(location)?.getComponent("minecraft:sign");
    if (!sign) return;
    sign.setText(text, SignSide.Front);
    sign.setText(text, SignSide.Back);
    sign.setWaxed(true);
}

/** Removes the NPCs, Lucas and Nimbus of an earlier run. */
function removeOldEntities(dimension) {
    for (const tag of [TEST_NPC_TAG, NIMBUS_TAG]) {
        for (const entity of dimension.getEntities({ tags: [tag] })) {
            try {
                entity.remove();
            } catch {
                // Already gone.
            }
        }
    }
}

function spawnNpc(dimension, type, location, facing) {
    try {
        const npc = dimension.spawnEntity(type, location);
        npc.addTag(TEST_NPC_TAG);
        npc.teleport(location, { facingLocation: facing });
        return npc;
    } catch (error) {
        console.warn(`[finale-test] Could not spawn ${type}: ${error}`);
        return undefined;
    }
}

function buildScene(player) {
    const dimension = player.dimension;
    const ox = Math.floor(player.location.x);
    const oy = Math.floor(player.location.y);
    const oz = Math.floor(player.location.z);

    // A position relative to the player's block; y = 0 is the floor level the player stands on.
    const at = (dx, dy, dz) => ({ x: ox + dx, y: oy + dy, z: oz + dz });
    // A block that cannot be placed (e.g. a wrong id) is reported in the content log and replaced by stone, so one
    // bad block does not stop the rest of the scene from being built.
    const fill = (from, to, type) => {
        try {
            dimension.fillBlocks(new BlockVolume(from, to), type);
        } catch (error) {
            console.warn(`[finale-test] Could not fill ${type}: ${error}`);
            if (type !== "minecraft:stone") fill(from, to, "minecraft:stone");
        }
    };

    removeOldEntities(dimension);

    // Clear everything above the ground: removes the scene of an earlier run at the same place.
    fill(at(-4, 0, -13), at(38, 12, 13), "minecraft:air");
    fill(at(-4, -1, -13), at(38, -1, 13), GROUND);
    // The square in front of the building.
    fill(at(-2, -1, -11), at(13, -1, 11), PLAZA);

    // --- The building: walls x 14..30, z -8..8, 5 blocks high, flat roof with lights. Inside: x 15..29, z -7..7. ---
    fill(at(14, -1, -8), at(30, -1, 8), FLOOR);
    fill(at(14, 0, -8), at(30, 5, 8), WALL);
    fill(at(15, 0, -7), at(29, 4, 7), "minecraft:air");
    for (const [x, z] of [[18, -4], [18, 4], [26, -4], [26, 4], [22, 0]]) fill(at(x, 5, z), at(x, 5, z), LIGHT);
    // Lit windows in the front wall, so the building shines at night.
    for (const z of [-6, -3, 3, 6]) fill(at(14, 2, z), at(14, 3, z), WINDOW);
    // The entrance in the front (west) wall, 2 blocks wide and high, with a sign.
    fill(at(14, 0, -1), at(14, 1, 0), "minecraft:air");
    placeSign(dimension, at(13, 0, 2), "Duale Hochschule\nSachsen\nStudienakademie\nLeipzig", 4);

    // --- Room 403 (Dozentenraum) in the south-east corner: inside x 23..29, z 2..7, door in its west wall. ---
    fill(at(22, 0, 1), at(22, 4, 7), INNER_WALL);
    fill(at(22, 0, 1), at(29, 4, 1), INNER_WALL);
    fill(at(22, 0, 4), at(22, 1, 4), "minecraft:air");
    placeSign(dimension, at(21, 0, 5), "Raum 403\nDozentenraum", 4);
    fill(at(28, 0, 6), at(29, 0, 6), "minecraft:spruce_planks"); // a desk

    // --- Fireworks launch points behind the building, marked with a block. ---
    const fireworks = [at(34, 0, -6), at(34, 0, 0), at(34, 0, 6)];
    for (const point of fireworks) fill({ ...point, y: point.y - 1 }, { ...point, y: point.y - 1 }, "minecraft:polished_blackstone");

    // --- Lucas in room 403, looking at the door. ---
    const lucasAt = at(27.5, 0, 4.5);
    const lucas = spawnNpc(dimension, LUCAS_ENTITY, lucasAt, at(22, 1.6, 4.5));
    if (lucas) {
        lucas.addTag(LUCAS_TAG);
        lucas.nameTag = LUCAS_NAME;
    }

    // --- Some NPCs in the building. ---
    for (const npc of NPCS) spawnNpc(dimension, npc.type, at(npc.at[0] + 0.5, 0, npc.at[1] + 0.5), at(22, 1.6, 0.5));

    // A podium for Lucas' speech.
    fill(at(10, -1, -1), at(11, -1, 1), "minecraft:gold_block");

    setFinaleTestLayout({
        dimension: dimension.id,
        building: { from: at(14, -1, -8), to: at(30, 6, 8) },
        plaza: at(6, 0, 0),
        plazaFacing: at(22, 2, 0),
        stage: at(10, 0, 0),
        crowd: { from: at(1, 0, 3), to: at(9, 0, 8) },
        fireworks,
        nimbus: at(5, 0, -8),
        ignoreRequirement: true,
    });

    // In the hall in front of room 403, looking at Lucas.
    player.teleport(at(19.5, 0, 4.5), { dimension, facingLocation: at(27.5, 1.6, 4.5) });
}

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== TEST_COMMAND) return;

    if (sourceEntity?.typeId !== "minecraft:player") {
        console.warn(`[finale-test] ${TEST_COMMAND} has to be run by a player.`);
        return;
    }

    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    // The test setup overwrites blocks around the player and the quest moves NPCs: only with the Delivery-Modus.
    if (!isDeliveryMode()) {
        showDeliveryModeRequired(
            player,
            "Der Testaufbau würde jetzt ab deiner Position ca. 40 × 27 Blöcke überschreiben, und die Finale-Quest darin verändert die Welt dauerhaft.",
        );
        return;
    }
    buildScene(player);
    resetFinale();
    // Day and adventure mode, so the night and the creative mode of the quest can be seen.
    try {
        world.setTimeOfDay(1000);
        player.setGameMode(GameMode.Adventure);
    } catch {
        player.runCommand("time set day");
        player.runCommand("gamemode adventure @s");
    }
    try {
        player.camera.clear();
        player.runCommand("inputpermission set @s movement enabled");
        player.runCommand("hud @s reset all");
    } catch {
        // Only a cleanup after an interrupted earlier run.
    }

    player.sendMessage(
        "§eTest für \"Das große Finale\" aufgebaut. Die Quest wird gleich freigeschaltet (ohne 90 ECTS). Geh in Raum 403 und sprich Lucas an. "
            + "Zurücksetzen: /scriptevent dhsn:quest_test_finale (alles neu) oder /scriptevent dhsn:quest_reset_finale (nur der Quest-Stand)",
    );
});
