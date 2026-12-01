import { world } from '@minecraft/server'

/** @type {string} World checkpoint; deliberately removed by map cleanup. */
const INTRO_PROPERTY = 'dhsn:number_chaos_intro_dialog'

/** @type {string} Task page, hint usage, and solved checkpoint in world storage. */
const TASK_PROPERTY = 'dhsn:number_chaos_task_dialog'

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
        typeof result.solved === 'boolean'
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
    return { page: value.page, hintUsed: value.hintUsed, solved: value.solved }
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
 * Clears both phases, including hint usage; no NPCs, other quests, or rewards change.
 * The caller must stop and await the active run before a manual reset.
 * @returns {void}
 * @throws {Error} If writing world storage fails.
 */
export function resetQuestProgress() {
    world.setDynamicProperty(TASK_PROPERTY, undefined)
    world.setDynamicProperty(INTRO_PROPERTY, undefined)
}

