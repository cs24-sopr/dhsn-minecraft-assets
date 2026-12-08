import { world } from '@minecraft/server'

/** @type {string} World checkpoint; deliberately removed by map cleanup. */
const INTRO_PROPERTY = 'dhsn:number_chaos_intro_dialog'

/** @type {string} Task page, hint usage, and solved checkpoint in world storage. */
const TASK_PROPERTY = 'dhsn:number_chaos_task_dialog'

/** @type {string} Final dialogue and completion checkpoint. */
const FINAL_PROPERTY = 'dhsn:number_chaos_final_dialog'

/** @type {string} Lucas placement; preserved by quest reset and general map cleanup. */
const LUCAS_CONFIG_PROPERTY = 'dhsn:number_chaos_lucas_map_layout'

/** @type {string} Quest-owned Lucas identity, cleared with progress rather than map settings. */
const LUCAS_ENTITY_PROPERTY = 'dhsn:number_chaos_lucas_entity'

/**
 * Saved Lucas placement, separate from quest progress and copied for each active run.
 * @typedef {object} LucasPlacement
 * @property {import('@minecraft/server').Vector3} position Exact spawn coordinates.
 * @property {import('@minecraft/server').Vector2} rotation Spawn pitch and yaw.
 * @property {string} dimensionId Dimension containing the spawn position.
 */

/**
 * Checks whether a value is a non-array object.
 * @param {unknown} value Value to inspect.
 * @returns {value is Record<string, unknown>} Whether properties can be inspected.
 */
function isRecord(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Validates Lucas's placement without accessing entities or dimensions.
 * @param {unknown} value Candidate placement.
 * @returns {value is LucasPlacement} Whether all saved fields are valid.
 */
function isLucasPlacement(value) {
    return (
        isRecord(value) &&
        typeof value.dimensionId === 'string' &&
        value.dimensionId.length > 0 &&
        isRecord(value.position) &&
        typeof value.position.x === 'number' &&
        Number.isFinite(value.position.x) &&
        typeof value.position.y === 'number' &&
        Number.isFinite(value.position.y) &&
        typeof value.position.z === 'number' &&
        Number.isFinite(value.position.z) &&
        isRecord(value.rotation) &&
        typeof value.rotation.x === 'number' &&
        Number.isFinite(value.rotation.x) &&
        typeof value.rotation.y === 'number' &&
        Number.isFinite(value.rotation.y)
    )
}

/**
 * Reads Lucas's saved setup; malformed values are shown as unset without overwriting them.
 * @returns {LucasPlacement | undefined} Valid placement, or undefined if absent or invalid.
 * @throws {Error} If world storage cannot be read.
 */
export function readLucasConfig() {
    const raw = world.getDynamicProperty(LUCAS_CONFIG_PROPERTY)
    if (typeof raw !== 'string') return undefined
    let value
    try {
        value = JSON.parse(raw)
    } catch {
        return undefined
    }
    return isLucasPlacement(value) ? value : undefined
}

/**
 * Saves Lucas's placement immediately without changing quest progress or existing NPCs.
 * @param {LucasPlacement} placement Exact position, rotation, and dimension to save.
 * @returns {void}
 * @throws {Error} If the placement is invalid or writing world storage fails.
 */
export function writeLucasConfig(placement) {
    if (!isLucasPlacement(placement)) {
        throw new Error('Ungültige Position für Lucas.')
    }
    world.setDynamicProperty(LUCAS_CONFIG_PROPERTY, JSON.stringify(placement))
}

/**
 * Deletes only Lucas's saved placement, preserving quest progress and existing NPCs.
 * @returns {void}
 * @throws {Error} If clearing world storage fails.
 */
export function clearSetupConfig() {
    world.setDynamicProperty(LUCAS_CONFIG_PROPERTY, undefined)
}

/**
 * Reads the quest-owned entity identity, including while its chunk is unloaded.
 * @returns {string | undefined} Saved Lucas ID, if one has been spawned.
 * @throws {Error} If world storage fails or the saved identity is malformed.
 */
export function readLucasId() {
    const value = world.getDynamicProperty(LUCAS_ENTITY_PROPERTY)
    if (value === undefined) return undefined
    if (typeof value !== 'string' || value.length === 0) {
        throw new Error('Ungültige gespeicherte Lucas-Identität für Zahlenchaos.')
    }
    return value
}

/**
 * Records or clears the quest-owned Lucas without changing placement or dialogue progress.
 * @param {string | undefined} entityId Spawned entity ID, or undefined after removal.
 * @returns {void}
 * @throws {Error} If the identity is invalid or writing world storage fails.
 */
export function writeLucasId(entityId) {
    if (entityId !== undefined && (typeof entityId !== 'string' || entityId.length === 0)) {
        throw new Error('Ungültige Lucas-Identität für Zahlenchaos.')
    }
    world.setDynamicProperty(LUCAS_ENTITY_PROPERTY, entityId)
}

/**
 * Phase 1 checkpoint, shared by the single-player world.
 * @typedef {object} IntroResult
 * @property {number} page Introduction page, from zero to two.
 * @property {boolean} accepted Whether phase 2 may begin.
 */

/**
 * Reads validated progress without overwriting damaged saves or replaying acceptance.
 * @returns {IntroResult | undefined} Saved checkpoint, or undefined before starting.
 * @throws {Error} If world storage fails or the saved checkpoint is malformed.
 */
export function readIntroResult() {
    const raw = world.getDynamicProperty(INTRO_PROPERTY)
    if (raw === undefined) return undefined
    const value = typeof raw === 'string' ? JSON.parse(raw) : undefined
    if (
        !value ||
        !Number.isInteger(value.page) ||
        value.page < 0 ||
        value.page > 2 ||
        typeof value.accepted !== 'boolean'
    ) {
        throw new Error('Ungültiger Dialogstand für Zahlenchaos im Hörsaal.')
    }
    return { page: value.page, accepted: value.accepted }
}

/**
 * Saves a validated introduction checkpoint once per world, without a player ID.
 * @param {IntroResult} result Page and acceptance to save.
 * @returns {void}
 * @throws {Error} If the checkpoint is invalid or writing world storage fails.
 */
export function writeIntroResult(result) {
    if (
        !Number.isInteger(result.page) ||
        result.page < 0 ||
        result.page > 2 ||
        typeof result.accepted !== 'boolean'
    ) {
        throw new Error('Ungültiger Dialogstand für Zahlenchaos im Hörsaal.')
    }
    world.setDynamicProperty(INTRO_PROPERTY, JSON.stringify(result))
}

/**
 * Phase 2 checkpoint; acceptance remains in the separate introduction checkpoint.
 * @typedef {object} TaskResult
 * @property {number} page Explanation (zero) or problem and answer input (one).
 * @property {boolean} hintUsed Whether Lucas's hint was explicitly requested.
 * @property {boolean} solved Whether a correct answer was submitted.
 * @property {number} [mistakes] Submitted wrong numbers (ECTS deduction); missing in older saves, read as zero.
 */

/**
 * Validates task checkpoints before reading or writing them.
 * @param {unknown} value Candidate checkpoint.
 * @returns {value is TaskResult} Whether all saved fields have supported values.
 */
function isTaskResult(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const result = /** @type {Record<string, unknown>} */ (value)
    return (
        (result.page === 0 || result.page === 1) &&
        typeof result.hintUsed === 'boolean' &&
        typeof result.solved === 'boolean' &&
        (result.mistakes === undefined ||
            (Number.isInteger(result.mistakes) && Number(result.mistakes) >= 0))
    )
}

/**
 * Reads task progress without resetting damaged saves or losing hint usage.
 * An absent value also supports worlds that previously completed only phase 1.
 * @returns {TaskResult | undefined} Validated task progress, if any.
 * @throws {Error} If world storage fails or the checkpoint is malformed.
 */
export function readTaskResult() {
    const raw = world.getDynamicProperty(TASK_PROPERTY)
    if (raw === undefined) return undefined
    const value = typeof raw === 'string' ? JSON.parse(raw) : undefined
    if (!isTaskResult(value)) {
        throw new Error('Ungültiger Aufgabenstand für Zahlenchaos im Hörsaal.')
    }
    return {
        page: value.page,
        hintUsed: value.hintUsed,
        solved: value.solved,
        mistakes: value.mistakes ?? 0,
    }
}

/**
 * Saves the page and durable hint/solution flags once per world.
 * @param {TaskResult} result Task checkpoint to save.
 * @returns {void}
 * @throws {Error} If validation or writing world storage fails.
 */
export function writeTaskResult(result) {
    if (!isTaskResult(result)) {
        throw new Error('Ungültiger Aufgabenstand für Zahlenchaos im Hörsaal.')
    }
    world.setDynamicProperty(TASK_PROPERTY, JSON.stringify(result))
}

/**
 * Phase 3 checkpoint. Confirmation is saved before awarding the ECTS reward.
 * @typedef {object} FinalResult
 * @property {number} page Final dialogue page, from zero to two.
 * @property {boolean} confirmed Whether the last page was explicitly confirmed.
 * @property {boolean} completed Whether reward delivery and quest completion finished.
 */

/**
 * Validates final progress without accepting inconsistent completion flags.
 * @param {unknown} value Candidate checkpoint.
 * @returns {value is FinalResult} Whether all fields and their relationships are valid.
 */
function isFinalResult(value) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        return false
    }
    const result = /** @type {Record<string, unknown>} */ (value)
    return (
        typeof result.page === 'number' &&
        Number.isInteger(result.page) &&
        result.page >= 0 &&
        result.page <= 2 &&
        typeof result.confirmed === 'boolean' &&
        typeof result.completed === 'boolean' &&
        (!result.confirmed || result.page === 2) &&
        (!result.completed || result.confirmed)
    )
}

/**
 * Reads the final page and reward/completion checkpoint, including pending delivery.
 * Missing progress supports worlds that previously ended after solving phase 2.
 * @returns {FinalResult | undefined} Validated final progress, if any.
 * @throws {Error} If storage fails or final progress is malformed.
 */
export function readFinalResult() {
    const raw = world.getDynamicProperty(FINAL_PROPERTY)
    if (raw === undefined) return undefined
    const value = typeof raw === 'string' ? JSON.parse(raw) : undefined
    if (!isFinalResult(value)) {
        throw new Error('Ungültiger Abschlussstand für Zahlenchaos im Hörsaal.')
    }
    return { page: value.page, confirmed: value.confirmed, completed: value.completed }
}

/**
 * Saves final navigation, confirmation, or completion before another async boundary.
 * @param {FinalResult} result Final dialogue/completion checkpoint.
 * @returns {void}
 * @throws {Error} If validation or storage fails.
 */
export function writeFinalResult(result) {
    if (!isFinalResult(result)) {
        throw new Error('Ungültiger Abschlussstand für Zahlenchaos im Hörsaal.')
    }
    world.setDynamicProperty(FINAL_PROPERTY, JSON.stringify(result))
}

/**
 * Clears quest phases and Lucas's identity, preserving placement and already awarded ECTS.
 * The caller removes loaded quest-owned NPCs; unloaded ones are cleaned up on load.
 * The caller must stop and await the active run before a manual reset.
 * @returns {void}
 * @throws {Error} If writing world storage fails.
 */
export function resetQuestProgress() {
    writeLucasId(undefined)
    world.setDynamicProperty(FINAL_PROPERTY, undefined)
    world.setDynamicProperty(TASK_PROPERTY, undefined)
    world.setDynamicProperty(INTRO_PROPERTY, undefined)
}

