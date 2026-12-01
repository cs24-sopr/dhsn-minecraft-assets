import { world } from '@minecraft/server'

/** @type {string} World checkpoint; deliberately removed by map cleanup. */
const INTRO_PROPERTY = 'dhsn:number_chaos_intro_dialog'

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
 * Clears only this phase's progress; no NPCs, other quests, or rewards are changed.
 * The caller must stop and await the active run before a manual reset.
 * @returns {void}
 * @throws {Error} If writing world storage fails.
 */
export function resetQuestProgress() {
    world.setDynamicProperty(INTRO_PROPERTY, undefined)
}

