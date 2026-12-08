// Pure rules of the quest "Hitze-Hilfe" (project#202), without @minecraft/server, so they can be tested outside the
// game: temperature steps of the thermometer, floors, the nearest open leak, the tip order and the saved state.
// The quest itself: quests/heat-help-quest.js. Documentation: docs/quests/heat-help-quest.md

/**
 * ECTS for the quest (story team, dhsn-minecraft-assets#193, docs/Ects.md): 10, -1 per leak Prof. Hadid gave a tip
 * for, at least 5.
 */
export const HEAT_HELP_MAX_ECTS = 10;
export const HEAT_HELP_MIN_ECTS = 5;

/**
 * The five leaks, in the fixed order of the tips (story team, plan E15). The index is the leak number - 1 and the
 * index in the saved state.
 */
export const LEAKS = ["seminar_group_room", "entrance", "roof", "basement", "library"];

/** One floor is 5 blocks high: 4 blocks of room, the 5th is the floor of the next storey (plan E13). */
export const FLOOR_HEIGHT = 5;

/**
 * What a leak does (02.12.2026): "warm" leaks lose heat (tilted window, heating pipes, radiator), "cold" leaks let cold
 * air in from outside (entrance door, roof). The order is the one of LEAKS.
 * @type {LeakKind[]}
 */
export const LEAK_KINDS = ["warm", "cold", "cold", "warm", "warm"];

/** Room temperature far away from every leak: a heated seminar room that is a little too cool. */
export const ROOM_CELSIUS = 19;

/**
 * Temperature steps of the thermometer, by the kind of the nearest open leak. A step applies while the distance is
 * below `below` (blocks). Realistic values for a heated building in winter (about 0 °C outside):
 * - warm: the air gets warmer towards a hot radiator or pipe (surface 50–60 °C, the air next to it about 35 °C),
 * - cold: the air gets colder towards a draught of outside air (about 5 °C right at the gap).
 * Distances are first values; adjust them in the game.
 */
export const TEMPERATURE_STEPS = {
    warm: [
        { below: 4, celsius: 35, label: "Hier entweicht Wärme!" },
        { below: 10, celsius: 28, label: "warm" },
        { below: 20, celsius: 24, label: "wärmer" },
        { below: 30, celsius: 21, label: "etwas wärmer" },
        { below: Infinity, celsius: ROOM_CELSIUS, label: "normal" },
    ],
    cold: [
        { below: 4, celsius: 5, label: "Hier zieht kalte Luft herein!" },
        { below: 10, celsius: 10, label: "kalt" },
        { below: 20, celsius: 14, label: "kühler" },
        { below: 30, celsius: 17, label: "etwas kühler" },
        { below: Infinity, celsius: ROOM_CELSIUS, label: "normal" },
    ],
};

/**
 * @typedef {{ x: number, y: number, z: number }} Vector3
 * @typedef {"warm" | "cold"} LeakKind
 * @typedef {{ location: Vector3, kind: LeakKind }} OpenLeak
 * @typedef {"open" | "silenced" | "removed"} LeakState open: steams; silenced: 1st toolbox click (no steam, still
 *     counts as open); removed: 2nd click, the crack is gone and the leak is done.
 * @typedef {object} HeatHelpState
 * @property {"started" | "done"} status No state: not started.
 * @property {LeakState[]} leaks One entry per leak, in the order of LEAKS.
 * @property {boolean} rewarded Only with "done": ECTS, certificate D and the items are handled.
 * @property {number[]} tips The leak indexes Hadid gave a tip for (each counts once, see heatHelpEcts).
 */

/**
 * @param {number} distance Blocks between the player and the nearest open leak on the same floor.
 * @param {LeakKind} [kind] The kind of that leak.
 * @returns {{ celsius: number, label: string }}
 */
export function temperatureFor(distance, kind = "warm") {
    const steps = TEMPERATURE_STEPS[kind];
    const step = steps.find((s) => distance < s.below) ?? steps[steps.length - 1];
    return { celsius: step.celsius, label: step.label };
}

/**
 * The floor of a height: 0 is the ground floor, 1 the first floor, -1 the basement.
 * @param {number} y A block height (for a player: the block of the feet).
 * @param {number} groundY The height of the floor block of the ground floor (setup menu).
 */
export function floorOf(y, groundY) {
    return Math.floor((Math.floor(y) - groundY) / FLOOR_HEIGHT);
}

const center = (block) => ({ x: block.x + 0.5, y: block.y + 0.5, z: block.z + 0.5 });
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * What the thermometer shows for a player position.
 * - An open leak on the player's floor: the temperature of the nearest one; warmer towards a warm leak, colder
 *   towards a cold one.
 * - Open leaks only on other floors: the direction of the nearest floor with one ("up" or "down"), with its kind.
 * - No open leak: undefined.
 * Without groundY (not set in the setup menu) all leaks count as on the player's floor.
 * @param {Vector3} position The player's position.
 * @param {OpenLeak[]} openLeaks The leaks that are not removed yet.
 * @param {number | undefined} groundY
 * @returns {{ kind: "temperature", leak: LeakKind, celsius: number, label: string, distance: number } | { kind: "direction", leak: LeakKind, direction: "up" | "down" } | undefined}
 */
export function thermometerReading(position, openLeaks, groundY) {
    if (openLeaks.length === 0) return undefined;
    const sameFloor = groundY === undefined ? openLeaks : openLeaks.filter((leak) => floorOf(leak.location.y, groundY) === floorOf(position.y, groundY));
    if (sameFloor.length > 0) {
        const nearest = sameFloor.reduce((best, leak) => (distance(position, center(leak.location)) < distance(position, center(best.location)) ? leak : best));
        const away = distance(position, center(nearest.location));
        return { kind: "temperature", leak: nearest.kind, ...temperatureFor(away, nearest.kind), distance: away };
    }
    const ground = /** @type {number} */ (groundY);
    const own = floorOf(position.y, ground);
    // The nearest floor with an open leak decides; with the same distance above and below, the nearer leak.
    const sorted = [...openLeaks].sort((a, b) => {
        const byFloor = Math.abs(floorOf(a.location.y, ground) - own) - Math.abs(floorOf(b.location.y, ground) - own);
        return byFloor !== 0 ? byFloor : distance(position, center(a.location)) - distance(position, center(b.location));
    });
    return { kind: "direction", leak: sorted[0].kind, direction: floorOf(sorted[0].location.y, ground) > own ? "up" : "down" };
}

/**
 * The text of a reading, e.g. "24 °C · wärmer" or "Kalte Luft kommt von oben".
 * @param {ReturnType<typeof thermometerReading>} reading
 * @param {{ symbol: string, up: Record<LeakKind, string>, down: Record<LeakKind, string> }} texts
 */
export function formatReading(reading, texts) {
    if (!reading) return undefined;
    if (reading.kind === "direction") return `${texts.symbol}${(reading.direction === "up" ? texts.up : texts.down)[reading.leak]}`;
    return `${texts.symbol}${reading.celsius} °C · ${reading.label}`;
}

/** @param {LeakState[]} leaks @returns {number} How many leaks are done (removed). */
export function countRemoved(leaks) {
    return leaks.filter((leak) => leak === "removed").length;
}

/**
 * The leak the tip talks about: the first one in the fixed order that is not removed (a silenced leak still counts
 * as open, plan E14/E15).
 * @param {LeakState[]} leaks
 * @returns {number} Its index, or -1 if all are removed.
 */
export function tipIndex(leaks) {
    return leaks.findIndex((leak) => leak !== "removed");
}

/**
 * The ECTS of the quest: 1 less per leak Hadid gave a tip for, never below the minimum.
 * @param {number[]} tips
 * @returns {number}
 */
export function heatHelpEcts(tips) {
    return Math.max(HEAT_HELP_MIN_ECTS, HEAT_HELP_MAX_ECTS - new Set(tips).size);
}

/**
 * Checks a saved state; anything broken counts as "not started".
 * @param {any} raw The parsed JSON.
 * @returns {HeatHelpState | undefined}
 */
export function normalizeState(raw) {
    if (!raw || typeof raw !== "object" || (raw.status !== "started" && raw.status !== "done")) return undefined;
    const leaks = LEAKS.map((_, index) => {
        const leak = Array.isArray(raw.leaks) ? raw.leaks[index] : undefined;
        return leak === "silenced" || leak === "removed" ? leak : "open";
    });
    // States from before the tips were counted have none.
    const tips = Array.isArray(raw.tips) ? [...new Set(raw.tips.filter((index) => Number.isInteger(index) && index >= 0 && index < LEAKS.length))] : [];
    return { status: raw.status, leaks: raw.status === "done" ? leaks.map(() => "removed") : leaks, rewarded: raw.status === "done" && raw.rewarded === true, tips };
}

/**
 * Which items the player gets as a replacement during the search: only the missing ones (story team: "nur fehlende").
 * @param {{ thermometer: number, toolbox: number }} counts How many the player has.
 * @returns {("thermometer" | "toolbox")[]}
 */
export function missingTools(counts) {
    const missing = [];
    if (counts.thermometer === 0) missing.push("thermometer");
    if (counts.toolbox === 0) missing.push("toolbox");
    return /** @type {("thermometer" | "toolbox")[]} */ (missing);
}
