import { LocationInUnloadedChunkError, world } from '@minecraft/server'
import { readLucasId, writeLucasId } from './persist.js'

/** @type {string} Existing map NPC; interaction provides the actual entity. */
export const PROFESSOR_TYPE = 'dhsn:alan_turing'

/** @type {string} Visual entity property, never used as quest progress. */
const TALKING_PROPERTY = 'dhsn:number_chaos_talking'

/** @type {string} Coach type shared with other quests; ownership requires the tag below. */
const LUCAS_TYPE = 'dhsn:ersti_coach'

/** @type {string} Persistent entity ownership marker; never added to other quests' coaches. */
const LUCAS_TAG = 'dhsn:number_chaos_lucas'

/**
 * Identifies only Lucas entities created for Zahlenchaos.
 * @param {import('@minecraft/server').Entity} entity Candidate coach.
 * @returns {boolean} Whether the valid entity has the quest's type and ownership tag.
 * @throws {Error} If the entity tag cannot be read.
 */
export function isQuestLucas(entity) {
    return entity.isValid && entity.typeId === LUCAS_TYPE && entity.hasTag(LUCAS_TAG)
}

/**
 * Removes loaded quest-owned coaches while leaving every untagged Lucas untouched.
 * Unloaded entities are checked by the quest's entity-load listener later.
 * @param {string} [keepId] Active Lucas to preserve when removing stale duplicates.
 * @returns {void}
 * @throws {Error} If querying or removing an entity fails; earlier removals may have succeeded.
 */
export function removeQuestLucases(keepId) {
    for (const dimensionId of ['overworld', 'nether', 'the_end']) {
        const coaches = world.getDimension(dimensionId).getEntities({
            type: LUCAS_TYPE,
            tags: [LUCAS_TAG],
        })
        for (const coach of coaches) {
            if (coach.id !== keepId) coach.remove()
        }
    }
}

/**
 * Reuses the saved quest-owned Lucas or spawns one when the placement's chunk is loaded.
 * Applies this run's placement once when called; the caller retains the returned entity.
 * Records ownership before returning and removes a new entity if configuration fails.
 * @param {import('./persist.js').LucasPlacement} placement Validated snapshot for this run.
 * @returns {import('@minecraft/server').Entity | undefined} Ready coach, or undefined while unloaded.
 * @throws {Error} If storage, querying, spawning, or placement fails outside an unloaded chunk.
 */
export function spawnQuestLucas(placement) {
    const savedId = readLucasId()
    const saved = savedId ? world.getEntity(savedId) : undefined
    const existing = saved && isQuestLucas(saved) ? saved : undefined
    const dimension = world.getDimension(placement.dimensionId)
    const { position, rotation } = placement
    // Like Frau Humboldt's setup, defer spawning until the configured chunk is available.
    try {
        if (
            !dimension.getBlock({
                x: Math.floor(position.x),
                y: Math.floor(position.y),
                z: Math.floor(position.z),
            })
        ) return undefined
    } catch (error) {
        if (error instanceof LocationInUnloadedChunkError) return undefined
        throw error
    }
    const lucas = existing ?? dimension.spawnEntity(LUCAS_TYPE, position)
    try {
        if (!existing && !lucas.addTag(LUCAS_TAG)) {
            throw new Error('Lucas konnte nicht für Zahlenchaos markiert werden.')
        }
        lucas.nameTag = 'Lucas (mit c)'
        lucas.teleport(position, { dimension, rotation })
        writeLucasId(lucas.id)
        removeQuestLucases(lucas.id)
        return lucas
    } catch (error) {
        if (!existing && lucas.isValid) lucas.remove()
        throw error
    }
}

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
 * @param {import('@minecraft/server').Entity} professor Existing Turing NPC.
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
