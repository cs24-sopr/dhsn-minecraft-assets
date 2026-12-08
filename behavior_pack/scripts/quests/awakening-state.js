import { world } from "@minecraft/server";

export const STEPS = ["wake", "chest", "portal", "done"];
const STATE_PROPERTY = "dhsn:quest_awakening";

/**
 * @typedef {object} QuestState
 * @property {string} step Current quest step.
 * @property {boolean} [alarmOff] Whether the player switched the alarm off.
 */

/** @returns {QuestState | undefined} */
export function readState(playerId) {
    const raw = world.getDynamicProperty(`${STATE_PROPERTY}:${playerId}`);
    if (typeof raw !== "string") return undefined;
    try {
        const state = JSON.parse(raw);
        return state && STEPS.includes(state.step) ? state : undefined;
    } catch {
        return undefined;
    }
}

/** @param {QuestState | undefined} state */
export function writeState(playerId, state) {
    world.setDynamicProperty(`${STATE_PROPERTY}:${playerId}`, state ? JSON.stringify(state) : undefined);
}
