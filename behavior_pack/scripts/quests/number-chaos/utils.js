/** @type {string} Existing map NPC; interaction provides the actual entity. */
export const PROFESSOR_TYPE = 'dhsn:prof_dr_brenner'

/** @type {string} Visual entity property, never used as quest progress. */
const TALKING_PROPERTY = 'dhsn:number_chaos_talking'

/**
 * Checks the inventory without consuming or modifying the student ID.
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @returns {boolean} Whether a student ID is present in any inventory slot.
 * @throws {Error} If inventory access fails.
 */
export function hasStudentId(player) {
    const container = player.getComponent('minecraft:inventory')?.container
    if (!container) return false
    for (let slot = 0; slot < container.size; slot++) {
        if (container.getItem(slot)?.typeId === 'dhsn:studierendenausweis') {
            return true
        }
    }
    return false
}

/**
 * Restores idle animation after cleanup or loading an NPC saved during dialogue.
 * @param {import('@minecraft/server').Entity} professor Existing Brenner NPC.
 * @returns {void} Invalid or unrelated entities are ignored.
 * @throws {Error} If the visual property cannot be restored.
 */
export function restoreProfessorIdle(professor) {
    if (professor.isValid && professor.typeId === PROFESSOR_TYPE) {
        professor.setProperty(TALKING_PROPERTY, false)
    }
}

/**
 * Pauses idle gestures and faces the player without moving or spawning the NPC.
 * The original rotation and idle animation are restored even after cancellation.
 * @template T
 * @param {import('@minecraft/server').Player} player Interacting player.
 * @param {import('@minecraft/server').Entity} professor Interacted NPC.
 * @param {() => Promise<T>} action Dialogue scoped to this orientation.
 * @returns {Promise<T>} Result of the dialogue.
 * @throws {Error} If a participant is invalid, orientation fails, or dialogue fails.
 */
export async function withProfessorFacingPlayer(player, professor, action) {
    const rotation = professor.getRotation()
    try {
        professor.setProperty(TALKING_PROPERTY, true)
        const from = professor.getHeadLocation()
        const to = player.getHeadLocation()
        const dx = to.x - from.x
        const dy = to.y - from.y
        const dz = to.z - from.z
        const horizontal = Math.hypot(dx, dz)
        professor.setRotation({
            x: (-Math.atan2(dy, horizontal) * 180) / Math.PI,
            y:
                horizontal < 0.0001
                    ? rotation.y
                    : (-Math.atan2(dx, dz) * 180) / Math.PI,
        })
        return await action()
    } finally {
        if (professor.isValid) {
            try {
                professor.setRotation(rotation)
            } finally {
                restoreProfessorIdle(professor)
            }
        }
    }
}
