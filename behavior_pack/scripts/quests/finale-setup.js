import { system } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { LOOK_RANGE, boxOf, confirm, feetBlock, format, giveSetupCompass, lookPoint, mark, registerSetupMenu, runMenu, showForm, vec } from "../util/setup-menu.js";
import { createArea, isInArea } from "../events/area.js";
import {
    LUCAS_TAG,
    clearFinaleMapValues,
    getFinaleLayout,
    getFinaleLayoutSource,
    getFinaleMapValues,
    missingMapValues,
    playFireworks,
    previewCamera,
    resetFinale,
    setFinaleMapValues,
} from "./finale-quest.js";

// Setup menu for the quest "Das große Finale": the building, the square in front of it, Lucas, the crowd, the
// fireworks, Nimbus and an optional camera ride of the real map are entered in the game instead of in the code,
// like the setup menus of the other quests.
//   /scriptevent dhsn:finale_setup   opens the menu and gives the compass "Quest-Setup"; right-clicking the
//                                    compass opens the menu opened last, sneaking + right-click offers all quests.
// The values are saved in the world (dhsn:finale_map_layout, see setFinaleMapValues in the quest); when everything
// required is set, the layout is active right away. Lucas is a tag on the NPC, not part of the layout.
// The general parts (compass, forms, positions, boxes) are shared: util/setup-menu.js.
// Documentation: docs/quests/finale-quest-map-guide.md

const SETUP_COMMAND = "dhsn:finale_setup";

// The building from two corner blocks: from 1 block below the lower corner up to 3 blocks above the upper one.
// The corners are where the player stands, so for the upper corner stand (or fly) on the top floor.
const BUILDING_HEIGHT = { below: 1, above: 3 };
// The crowd area: corners on the floor, the NPCs stand on the lower one's height.
const CROWD_HEIGHT = { below: 0, above: 0 };
// The default flight time to a camera point, in seconds.
const CAMERA_SECONDS = 3;
// At most this many fireworks launch points and camera points.
const MAX_POINTS = 8;

function setBuildingCorner(player, corner) {
    const corners = { ...getFinaleMapValues().building_corners, [corner]: feetBlock(player) };
    setFinaleMapValues({ dimension: player.dimension.id, building_corners: corners, building: boxOf(corners, BUILDING_HEIGHT) });
    return `Gebäude: Ecke ${corner === "a" ? 1 : 2} gesetzt: ${format(corners[corner])}`;
}

function setCrowdCorner(player, corner) {
    const corners = { ...getFinaleMapValues().crowd_corners, [corner]: feetBlock(player) };
    setFinaleMapValues({ dimension: player.dimension.id, crowd_corners: corners, crowd: boxOf(corners, CROWD_HEIGHT) });
    return `Publikum: Ecke ${corner === "a" ? 1 : 2} gesetzt: ${format(corners[corner])}`;
}

function setPlaza(player) {
    const plaza = feetBlock(player);
    setFinaleMapValues({ dimension: player.dimension.id, plaza, plazaFacing: lookPoint(player) });
    return `Vorplatz gesetzt: ${format(plaza)}, Blick gespeichert.`;
}

function setSpot(player, key, label) {
    const spot = feetBlock(player);
    setFinaleMapValues({ dimension: player.dimension.id, [key]: spot });
    return `${label} gesetzt: ${format(spot)}`;
}

function addFirework(player) {
    const fireworks = [...(getFinaleMapValues().fireworks ?? [])];
    if (fireworks.length >= MAX_POINTS) return `Schon ${MAX_POINTS} Feuerwerk-Punkte. Erst löschen, dann neu setzen.`;
    fireworks.push(feetBlock(player));
    setFinaleMapValues({ dimension: player.dimension.id, fireworks });
    return `Feuerwerk-Punkt ${fireworks.length} gesetzt: ${format(feetBlock(player))}`;
}

function addCameraPoint(player) {
    const cameraPath = [...(getFinaleMapValues().cameraPath ?? [])];
    if (cameraPath.length >= MAX_POINTS) return `Schon ${MAX_POINTS} Kamerapunkte. Erst löschen, dann neu setzen.`;
    // The camera point is the player's eyes; the first one is a jump, the others a flight.
    cameraPath.push({ location: vec(player.getHeadLocation()), facing: lookPoint(player), seconds: cameraPath.length === 0 ? 0 : CAMERA_SECONDS });
    setFinaleMapValues({ dimension: player.dimension.id, cameraPath });
    return `Kamerapunkt ${cameraPath.length} gesetzt (Flug ${cameraPath.length === 1 ? "startet hier" : `${CAMERA_SECONDS} s`}).`;
}

async function clearList(player, key, what) {
    if (!(await confirm(player, `${what} löschen?`, `Alle ${what} werden gelöscht.`, "Ja, löschen"))) return "Nichts gelöscht.";
    setFinaleMapValues({ [key]: undefined });
    return `${what} gelöscht.`;
}

function lucases(player) {
    try {
        return player.dimension.getEntities({ tags: [LUCAS_TAG] });
    } catch {
        return [];
    }
}

/** Tags the NPC the player looks at as Lucas. An earlier Lucas loses the tag. */
function setLucas(player) {
    const hit = player.getEntitiesFromViewDirection({ maxDistance: LOOK_RANGE }).find((h) => h.entity.id !== player.id);
    if (!hit) return `Kein NPC im Blick (max. ${LOOK_RANGE} Blöcke). Das Menü merkt sich die Blickrichtung beim Öffnen.`;
    for (const old of lucases(player)) old.removeTag(LUCAS_TAG);
    hit.entity.addTag(LUCAS_TAG);
    return `Lucas gesetzt: ${hit.entity.nameTag || hit.entity.typeId}`;
}

/** Warnings about values that are set but will not work well. */
function warnings(values) {
    const list = [];
    if (values.building && values.plaza && isInArea(createArea(values.building.from, values.building.to), values.plaza)) {
        list.push("Der Vorplatz liegt im Gebäude-Bereich.");
    }
    if (values.building && values.crowd && isInArea(createArea(values.building.from, values.building.to), values.crowd.from)) {
        list.push("Das Publikum steht im Gebäude-Bereich.");
    }
    return list;
}

async function resetProgress(player) {
    if (!(await confirm(player, "Quest-Stand zurücksetzen?", "Der Fortschritt von „Das große Finale“ wird gelöscht. Verschobene NPCs, Nimbus und Items bleiben.", "Ja, zurücksetzen"))) {
        return "Nichts zurückgesetzt.";
    }
    resetFinale();
    return "Quest-Stand zurückgesetzt.";
}

async function clearAll(player) {
    if (!(await confirm(player, "Alles löschen?", "Alle Orte von „Das große Finale“ werden gelöscht. Der Tag an Lucas bleibt.", "Ja, löschen"))) return "Nichts gelöscht.";
    clearFinaleMapValues();
    return "Alles gelöscht.";
}

/** A sub-menu for a list of points (fireworks, camera). */
async function listMenu(player, { title, info, add, addText, clearKey, clearText, test, testText }) {
    let note;
    for (;;) {
        const form = new ActionFormData().title(title).body(note ? `§e${note}§r\n\n${info()}` : info());
        const actions = [add, () => clearList(player, clearKey, clearText), test, () => "back"];
        form.button(addText).button(`${clearText} löschen`).button(testText).button("Zurück");
        const response = await showForm(player, form);
        if (!response || response.selection === undefined) return undefined;
        const result = await actions[response.selection]();
        if (result === "back") return undefined;
        note = result;
    }
}

function fireworksMenu(player) {
    return listMenu(player, {
        title: "Feuerwerk",
        info: () => {
            const points = getFinaleMapValues().fireworks ?? [];
            return `Abschusspunkte hinter dem Gebäude, an jedem Punkt hinstellen und hinzufügen (1 bis ${MAX_POINTS}). Die Raketen steigen etwa 20 bis 28 Blöcke hoch.\n\n`
                + (points.length === 0 ? "§cNoch keiner gesetzt.§r" : points.map((p, i) => `${i + 1}: ${format(p)}`).join("\n"));
        },
        add: () => addFirework(player),
        addText: "Abschusspunkt hier hinzufügen",
        clearKey: "fireworks",
        clearText: "Feuerwerk-Punkte",
        test: () => {
            const layout = getFinaleLayout();
            if (!layout) return "Erst alles setzen: Das Feuerwerk braucht ein aktives Layout.";
            playFireworks(layout);
            return "Feuerwerk läuft (ca. 15 s).";
        },
        testText: "Feuerwerk testen",
    });
}

function cameraMenu(player) {
    return listMenu(player, {
        title: "Kamerafahrt (optional)",
        info: () => {
            const path = getFinaleMapValues().cameraPath ?? [];
            return "Nach dem Abblenden fliegt die Kamera über diese Punkte und endet in den Augen des Spielers. Ohne Punkte: automatisch, von hoch über dem Vorplatz hinunter zum Spieler.\n"
                + `Hinstellen (oder fliegen), in die gewünschte Richtung schauen, Punkt hinzufügen. Ab dem 2. Punkt dauert jeder Flug ${CAMERA_SECONDS} s.\n\n`
                + (path.length === 0 ? "§7Automatische Kamerafahrt.§r" : path.map((s, i) => `${i + 1}: ${format(s.location)}`).join("\n"));
        },
        add: () => addCameraPoint(player),
        addText: "Kamerapunkt hier hinzufügen",
        clearKey: "cameraPath",
        clearText: "Kamerapunkte",
        test: () => previewCamera(player),
        testText: "Kamerafahrt ansehen",
    });
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {string} [note]
 */
function openMenu(player, note) {
    return runMenu(player, {
        id: "finale",
        title: "Quest-Setup: Das große Finale",
        note,
        render: () => {
            const values = getFinaleMapValues();
            const todo = missingMapValues(values);
            const count = lucases(player).length;

            const lines = [
                todo.length === 0 ? "§aAlles gesetzt: das Layout ist aktiv.§r" : `§7Es fehlt noch: ${todo.join(", ")}§r`,
                `§7Aktives Layout: ${getFinaleLayoutSource() ?? "keines"}. Lucas: ${count === 0 ? "keiner" : count === 1 ? "gesetzt" : `${count} NPCs mit Tag`}.§r`,
                ...warnings(values).map((text) => `§c${text}§r`),
            ];
            const fireworks = values.fireworks?.length ?? 0;
            const camera = values.cameraPath?.length ?? 0;
            const entries = [
                { text: `${mark(count > 0)}Lucas in Raum 403 (NPC ansehen)`, run: () => setLucas(player) },
                { text: `${mark(values.building_corners?.a)}Gebäude: Ecke 1 (unten)`, run: () => setBuildingCorner(player, "a") },
                { text: `${mark(values.building_corners?.b)}Gebäude: Ecke 2 (gegenüber, oberstes Stockwerk)`, run: () => setBuildingCorner(player, "b") },
                { text: `${mark(values.plaza)}Vorplatz: Spieler (hinstellen, zum Gebäude schauen)`, run: () => setPlaza(player) },
                { text: `${mark(values.stage)}Vorplatz: Lucas bei der Rede (hinstellen)`, run: () => setSpot(player, "stage", "Lucas' Platz") },
                { text: `${mark(values.crowd_corners?.a)}Publikum: Ecke 1 (am Boden)`, run: () => setCrowdCorner(player, "a") },
                { text: `${mark(values.crowd_corners?.b)}Publikum: Ecke 2 (gegenüber, am Boden)`, run: () => setCrowdCorner(player, "b") },
                { text: `${mark(values.nimbus)}Nimbus, der Ghast (hinstellen)`, run: () => setSpot(player, "nimbus", "Nimbus") },
                { text: `${mark(fireworks > 0)}Feuerwerk … (${fireworks} Punkte)`, run: () => fireworksMenu(player) },
                { text: `${mark(true)}Kamerafahrt … (${camera > 0 ? `${camera} Punkte` : "automatisch"})`, run: () => cameraMenu(player) },
                { text: "Quest-Stand zurücksetzen", run: () => resetProgress(player) },
                { text: "Alles löschen", run: () => clearAll(player) },
                { text: "Schließen", run: () => "close" },
            ];
            return { lines, entries };
        },
    });
}

registerSetupMenu({ id: "finale", title: "Das große Finale", open: (player) => openMenu(player) });

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    giveSetupCompass(player);
    player.sendMessage("§eQuest-Setup: Rechtsklick mit dem Kompass öffnet das Menü. Es öffnet sich gleich, sobald der Chat zu ist.");
    openMenu(player);
});
