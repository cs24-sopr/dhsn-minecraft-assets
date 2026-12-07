import { readMrsHumboldtDialogResult } from "../quests/operation-freshman/persist.js";

// The common requirement of the study quests: the player has finished "Operation Erstsemester" (the dialog with
// Frau Humboldt is confirmed) AND carries the student ID. Checking both means nobody can skip "Operation
// Erstsemester" with a student ID from somewhere else, and a player who lost the ID can be sent to the study office
// for a new one (that logic comes later; see the texts below).
// Used by "Gefahr aus dem Netz" and "Hitze-Hilfe"; the library, Schaltalgebra and "Auf Wohnungssuche" still check on their own.

export const STUDENT_ID = "dhsn:studierendenausweis";

export const STUDENT_ID_TEXTS = {
    noOperationFreshman: "Melde dich zuerst bei der Studienorganisation an: Der Ersti-Coach Lucas zeigt dir den Weg.",
    noStudentId: "Du hast deinen Studierendenausweis nicht dabei. Hol ihn dir (oder einen neuen) bei der Studienorganisation.",
};

/** True if "Operation Erstsemester" is finished. A broken saved value counts as "not finished". */
export function hasFinishedOperationFreshman() {
    try {
        return readMrsHumboldtDialogResult()?.confirmed === true;
    } catch {
        return false;
    }
}

/**
 * True if the player carries the student ID somewhere in the inventory.
 * @param {import("@minecraft/server").Player} player
 */
export function hasStudentId(player) {
    const container = player.getComponent("minecraft:inventory")?.container;
    if (!container) return false;
    for (let slot = 0; slot < container.size; slot++) {
        if (container.getItem(slot)?.typeId === STUDENT_ID) return true;
    }
    return false;
}

/**
 * @param {import("@minecraft/server").Player} player
 * @param {{ skipOperationFreshman?: boolean }} [options] skipOperationFreshman: for tests only.
 * @returns {{ ok: boolean, reason?: "noOperationFreshman" | "noStudentId", text?: string }} ok false: `reason` and the
 *     `text` for the player.
 */
export function checkStudentRequirement(player, options = {}) {
    if (!options.skipOperationFreshman && !hasFinishedOperationFreshman()) {
        return { ok: false, reason: "noOperationFreshman", text: STUDENT_ID_TEXTS.noOperationFreshman };
    }
    if (!hasStudentId(player)) return { ok: false, reason: "noStudentId", text: STUDENT_ID_TEXTS.noStudentId };
    return { ok: true };
}
