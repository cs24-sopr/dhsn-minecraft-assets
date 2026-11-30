import { system, world } from "@minecraft/server";
import { ActionFormData } from "@minecraft/server-ui";
import { boxOf, confirm, feetBlock, format, giveSetupCompass, lookedBlock, lookedEntity, lookPoint, mark, registerSetupMenu, runMenu, showForm, vec } from "../util/setup-menu.js";
import {
    LECTURER_ENTITY,
    LECTURER_TAG,
    SERVER_BLOCKS,
    NET_THREAT_PHASES,
    checkNetThreatMapValues,
    clearNetThreatMapValues,
    describeNetThreatState,
    getMissingNetThreatMapValues,
    getNetThreatMapValues,
    getNetThreatPhase,
    isNetThreatRequirementSkipped,
    resetNetThreat,
    setNetThreatMapValues,
    setNetThreatRequirementSkipped,
    skipNetThreatTo,
} from "./net-threat-quest.js";

// Setup menu for the quest "Gefahr aus dem Netz": the places in rooms 111, 108 and 110 and the lecturer are entered in
// the game instead of in the code, like the setup menus of the other quests.
//   /scriptevent dhsn:net_threat_setup   opens the menu and gives the compass "Quest-Setup"; right-clicking the
//                                        compass opens the menu opened last, sneaking + right-click offers all quests.
// The values are saved in the world (dhsn:net_threat_map_layout, see setNetThreatMapValues in the quest); the lecturer
// is a tag on the NPC. The quest has no other commands: state, reset, jumping to a task and skipping the requirement
// "Operation Erstsemester" (for tests) are buttons of this menu. The general parts (compass, forms, positions, boxes) are shared: util/setup-menu.js.
// Documentation: docs/quests/net-threat-quest-map-guide.md

const SETUP_COMMAND = "dhsn:net_threat_setup";

// The server room from two corner blocks at floor level: 1 block below the feet (the floor) and 3 above them.
const ROOM_HEIGHT = { below: 1, above: 3 };

const anyBlock = (typeId) => typeId !== "minecraft:air";

/** A block the player looks at; blocks without collision (papers, notes) count too. */
function setBlock(player, key, accepts, what, label) {
    const result = lookedBlock(player, accepts, what, { includePassableBlocks: true });
    if (result.error) return `${label} nicht gesetzt. ${result.error}`;
    setNetThreatMapValues({ dimension: player.dimension.id, [key]: result.location });
    return `${label} gesetzt: ${format(result.location)}`;
}

/** Where Lovelace stands: the position of the player and the point they look at. */
function setPlace(player, key, label) {
    const value = { location: vec(player.location), facing: lookPoint(player) };
    setNetThreatMapValues({ dimension: player.dimension.id, [key]: value });
    return `${label} gesetzt: ${format(value.location)} (Blickrichtung gespeichert)`;
}

/** One corner of the server room: the block the player stands in. The room is rebuilt when both are set. */
function setCorner(player, corner) {
    const corners = { ...getNetThreatMapValues().server_room_corners, [corner]: feetBlock(player) };
    setNetThreatMapValues({ dimension: player.dimension.id, server_room_corners: corners, server_room: boxOf(corners, ROOM_HEIGHT) });
    return `Serverraum 110: Ecke ${corner === "a" ? 1 : 2} gesetzt: ${format(corners[corner])}`;
}

function lecturers() {
    try {
        return world.getDimension("minecraft:overworld").getEntities({ tags: [LECTURER_TAG] });
    } catch {
        return [];
    }
}

/** Tags the NPC the player looks at as Lovelace. An earlier one loses the tag. */
function setLecturer(player) {
    const result = lookedEntity(player, (typeId) => typeId === LECTURER_ENTITY, `Dozentin (${LECTURER_ENTITY})`);
    if (!result.entity) return `Dozentin nicht gesetzt. ${result.error}`;
    for (const old of lecturers()) if (old.id !== result.entity.id) old.removeTag(LECTURER_TAG);
    result.entity.addTag(LECTURER_TAG);
    result.entity.nameTag = "Prof. Dr. Ada Lovelace";
    return "Dozentin gesetzt. Sie geht zu ihrem Platz in Raum 111, sobald der gesetzt ist.";
}

function checkSetup() {
    const missing = getMissingNetThreatMapValues();
    const problems = checkNetThreatMapValues();
    const lines = [];
    if (missing.length > 0) lines.push(`§cEs fehlt noch: ${missing.join(", ")}§r`);
    for (const problem of problems) lines.push(`§c${problem}§r`);
    return lines.length > 0 ? lines.join("\n") : "§aAlles gesetzt und geprüft: Dozentin, Räume, Server und Hebel stehen an ihren Plätzen.§r";
}

async function resetProgress(player) {
    if (!(await confirm(player, "Quest-Stand zurücksetzen?", "Der Fortschritt von „Gefahr aus dem Netz“ wird gelöscht: Server B an, Firewall-Hebel aus, Lovelace zurück in Raum 111, Lucas geht. Schon vergebene ECTS bleiben.", "Ja, zurücksetzen"))) {
        return "Nichts zurückgesetzt.";
    }
    resetNetThreat();
    return "Quest-Stand zurückgesetzt.";
}

// The phases for "Zu einer Aufgabe springen", with their names in the menu.
const PHASE_NAMES = {
    phishing: "1 Phishing-Mail",
    oldPassword: "2 Altes Passwort",
    newPassword: "3 Neues Passwort",
    caesar: "4 Caesar",
    server: "5 Server",
    firewall: "6 Firewall",
    done: "Abgeschlossen",
};

/** Jumps to a task, for testing (mail and note count as read). */
async function jumpToPhase(player) {
    const current = getNetThreatPhase();
    const form = new ActionFormData()
        .title("Zu einer Aufgabe springen")
        .body("Nur zum Testen: Der Stand springt auf die gewählte Aufgabe, Mail und Zettel gelten als gelesen, die Dozentin steht im passenden Raum.");
    for (const phase of NET_THREAT_PHASES) form.button(`${PHASE_NAMES[phase] ?? phase}${phase === current ? " §7(jetzt)§r" : ""}`);
    form.button("Abbrechen");
    const response = await showForm(player, form);
    const phase = NET_THREAT_PHASES[response?.selection ?? -1];
    if (!phase) return "Nichts geändert.";
    skipNetThreatTo(phase);
    return `Gefahr aus dem Netz: jetzt bei „${PHASE_NAMES[phase] ?? phase}“.`;
}

/** Skips "Operation Erstsemester" for this quest (testing) or checks it again. */
function toggleRequirement() {
    const skip = !isNetThreatRequirementSkipped();
    setNetThreatRequirementSkipped(skip);
    return skip
        ? "„Operation Erstsemester“ gilt für diese Quest als erledigt (nur zum Testen; der Ausweis wird weiter geprüft). /scriptevent dhsn:map_cleanup setzt es zurück."
        : "„Operation Erstsemester“ wird wieder geprüft.";
}

async function clearAll(player) {
    if (!(await confirm(player, "Alles löschen?", "Alle gesetzten Orte von „Gefahr aus dem Netz“ werden gelöscht. Der Tag an der Dozentin bleibt.", "Ja, löschen"))) return "Nichts gelöscht.";
    clearNetThreatMapValues();
    return "Alles gelöscht.";
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {string} [note]
 */
function openMenu(player, note) {
    return runMenu(player, {
        id: "net_threat",
        title: "Quest-Setup: Gefahr aus dem Netz",
        note,
        render: () => {
            const values = getNetThreatMapValues();
            const corners = values.server_room_corners ?? {};
            const missing = getMissingNetThreatMapValues();
            const count = lecturers().length;

            const lines = [
                missing.length === 0 ? "§aAlles gesetzt: die Quest ist aktiv.§r" : `§7Es fehlt noch: ${missing.join(", ")}§r`,
                `§7Dozentin: ${count === 0 ? "keine" : count === 1 ? "gesetzt" : `${count} NPCs mit Tag`}. „Ansehen“: erst anschauen, dann das Menü öffnen.§r`,
            ];
            const server = (letter) => ({
                text: `${mark(values[`server_${letter.toLowerCase()}`])}Raum 110: Server ${letter} (ansehen)`,
                run: () => setBlock(player, `server_${letter.toLowerCase()}`, (typeId) => typeId === SERVER_BLOCKS[letter], SERVER_BLOCKS[letter], `Server ${letter}`),
            });
            const entries = [
                { text: `${mark(count === 1)}Raum 111: Dozentin (NPC ansehen)`, run: () => setLecturer(player) },
                { text: `${mark(values.lecturer_home)}Raum 111: Platz der Dozentin (Position + Blick)`, run: () => setPlace(player, "lecturer_home", "Platz der Dozentin in Raum 111") },
                { text: `${mark(values.lecturer_office)}Raum 108: Platz der Dozentin (Position + Blick)`, run: () => setPlace(player, "lecturer_office", "Platz der Dozentin in Raum 108") },
                { text: `${mark(values.mail)}Raum 108: Ausgedruckte E-Mail (ansehen)`, run: () => setBlock(player, "mail", anyBlock, "ein Block", "Ausgedruckte E-Mail") },
                { text: `${mark(values.note)}Raum 108: Passwort-Zettel (ansehen)`, run: () => setBlock(player, "note", anyBlock, "ein Block", "Passwort-Zettel") },
                { text: `${mark(corners.a)}Raum 110: Ecke 1 (am Boden)`, run: () => setCorner(player, "a") },
                { text: `${mark(corners.b)}Raum 110: Ecke 2 (gegenüber, am Boden)`, run: () => setCorner(player, "b") },
                { text: `${mark(values.lecturer_server_room)}Raum 110: Platz der Dozentin (Position + Blick)`, run: () => setPlace(player, "lecturer_server_room", "Platz der Dozentin in Raum 110") },
                { text: `${mark(values.monitor)}Raum 110: Monitor (ansehen)`, run: () => setBlock(player, "monitor", anyBlock, "ein Block", "Monitor") },
                server("A"),
                server("B"),
                server("C"),
                server("D"),
                { text: `${mark(values.lever)}Raum 110: Firewall-Hebel (ansehen)`, run: () => setBlock(player, "lever", (typeId) => typeId === "minecraft:lever", "Hebel", "Firewall-Hebel") },
                { text: "Aufbau prüfen", run: () => checkSetup() },
                { text: "Quest-Stand anzeigen", run: () => describeNetThreatState() },
                { text: "Quest-Stand zurücksetzen", run: () => resetProgress(player) },
                { text: "Test: zu einer Aufgabe springen", run: () => jumpToPhase(player) },
                { text: `Test: Operation Erstsemester ${isNetThreatRequirementSkipped() ? "wieder prüfen" : "überspringen"}`, run: () => toggleRequirement() },
                { text: "Alles löschen", run: () => clearAll(player) },
                { text: "Schließen", run: () => "close" },
            ];
            return { lines, entries };
        },
    });
}

registerSetupMenu({ id: "net_threat", title: "Gefahr aus dem Netz", open: (player) => openMenu(player) });

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== "minecraft:player") return;
    const player = /** @type {import("@minecraft/server").Player} */ (sourceEntity);
    giveSetupCompass(player);
    player.sendMessage("§eQuest-Setup: Rechtsklick mit dem Kompass öffnet das Menü. Es öffnet sich gleich, sobald der Chat zu ist.");
    openMenu(player);
});
