import { world } from '@minecraft/server'
import { keepOnCleanup } from '../../util/storage.js'

/** @type {string} Persistent world property shared with the Lucas dialogue. */
const NAME_PROPERTY = 'dhsn:operation_freshman_name'

/** @type {string} Persistent world property containing the selected course. */
const COURSE_PROPERTY = 'dhsn:operation_freshman_course'

/** @type {string} Persistent world property containing the last dialogue result. */
const LUCAS_DIALOG_PROPERTY = 'dhsn:operation_freshman_lucas_dialog'

/** @type {string} Persistent world property containing Frau Humboldt's last dialogue result. */
const MRS_HUMBOLDT_DIALOG_PROPERTY =
    'dhsn:operation_freshman_mrs_humboldt_dialog'

/** @type {string} Persistent entity ID of the Lucas selected by the first zone entry. */
const SELECTED_LUCAS_PROPERTY = 'dhsn:operation_freshman_selected_lucas'

/** @type {string} Monotonic Lucas generation; never reset or reused by map cleanup. */
const LUCAS_GENERATION_PROPERTY = 'dhsn:operation_freshman_lucas_generation'

/** @type {string} Durable reset request and the placements still waiting for a spawn. */
const LUCAS_PENDING_SPAWNS_PROPERTY = 'dhsn:operation_freshman_lucas_pending_spawns'

keepOnCleanup(LUCAS_GENERATION_PROPERTY)

/** @type {string} Whether the personalized student ID has been delivered. */
const STUDENT_ID_DELIVERED_PROPERTY =
    'dhsn:operation_freshman_student_id_delivered'

/**
 * Reads the student-ID handoff checkpoint. False means delivery is still pending.
 * Older completed saves have no checkpoint and are treated as already delivered.
 * @returns {boolean | undefined} Delivery status, or undefined for older/unstarted saves.
 * @throws {Error} If world storage cannot be read.
 */
export function readStudentIdDelivered() {
    const value = world.getDynamicProperty(STUDENT_ID_DELIVERED_PROPERTY)
    return typeof value === 'boolean' ? value : undefined
}

/**
 * Saves the student-ID handoff status independently of dialogue confirmation.
 * @param {boolean} delivered Whether the inventory/drop delivery has succeeded.
 * @returns {void}
 * @throws {Error} If world storage cannot be written.
 */
export function writeStudentIdDelivered(delivered) {
    world.setDynamicProperty(STUDENT_ID_DELIVERED_PROPERTY, delivered)
}

/** @returns {boolean} Whether Frau Humboldt's dialogue and the student ID handoff are complete. */
export function isQuestCompleted() {
    return (
        Boolean(readMrsHumboldtDialogResult()?.confirmed) &&
        readStudentIdDelivered() !== false
    )
}

/** @type {Record<113 | 114, string>} Separate world layout properties by office. */
const MRS_HUMBOLDT_CONFIG_PROPERTIES = {
    113: 'dhsn:operation_freshman_mrs_humboldt_113_map_layout',
    114: 'dhsn:operation_freshman_mrs_humboldt_114_map_layout',
}

/** @type {string} World layout property containing all entrance zones. */
const ENTRY_ZONES_PROPERTY = 'dhsn:operation_freshman_zones_map_layout'

/** @type {string} World layout property containing all Lucas spawn placements. */
const LUCAS_PLACEMENTS_PROPERTY = 'dhsn:operation_freshman_lucas_map_layout'

/** @type {Set<string>} Map configuration keys preserved by quest progress resets. */
const SETUP_CONFIG_PROPERTIES = new Set([
    ...Object.values(MRS_HUMBOLDT_CONFIG_PROPERTIES),
    ENTRY_ZONES_PROPERTY,
    LUCAS_PLACEMENTS_PROPERTY,
])

/**
 * Saved Frau Humboldt placement for one office, including its dimension.
 * @typedef {object} MrsHumboldtPlacement
 * @property {import('@minecraft/server').Vector3} position Spawn coordinates.
 * @property {import('@minecraft/server').Vector2} rotation Spawn pitch and yaw.
 * @property {string} dimensionId Dimension containing this office.
 */

/**
 * One Lucas spawn placement with an identity independent of its list position.
 * The ID identifies configuration, not an entity. Spawned coaches additionally
 * carry the ownership tag `dhsn:operation_freshman_lucas`.
 * @typedef {MrsHumboldtPlacement & { id: string }} LucasPlacement
 */

/**
 * Durable reset request followed by only the still-pending spawn positions.
 * Spawned entity IDs are not stored here; entity tags identify group membership.
 * @typedef {object} LucasSpawnPlan
 * @property {number} generation Positive safe-integer generation allocated to this reset.
 * @property {LucasPlacement[]} pending Placement snapshots not yet successfully spawned.
 * @property {boolean} resetPending Whether old NPC removal and progress reset must finish first.
 */

/**
 * One entrance's independently editable corner settings, including unfinished ones.
 * @typedef {object} EntryZoneConfig
 * @property {string} [dimensionId] Dimension shared by both corners.
 * @property {import('@minecraft/server').Vector3} [a] First corner at feet level.
 * @property {import('@minecraft/server').Vector3} [b] Second corner at feet level.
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
 * Checks saved coordinates for finite numeric components.
 * @param {unknown} value Value to inspect.
 * @returns {value is import('@minecraft/server').Vector3} Whether it is a position.
 */
function isPosition(value) {
    return (
        isRecord(value) &&
        typeof value.x === 'number' &&
        Number.isFinite(value.x) &&
        typeof value.y === 'number' &&
        Number.isFinite(value.y) &&
        typeof value.z === 'number' &&
        Number.isFinite(value.z)
    )
}

/**
 * Validates a saved office placement without accessing entities or dimensions.
 * @param {unknown} value Value to inspect.
 * @returns {value is MrsHumboldtPlacement} Whether the placement is complete.
 */
function isMrsHumboldtPlacement(value) {
    return (
        isRecord(value) &&
        typeof value.dimensionId === 'string' &&
        value.dimensionId.length > 0 &&
        isPosition(value.position) &&
        isRecord(value.rotation) &&
        typeof value.rotation.x === 'number' &&
        Number.isFinite(value.rotation.x) &&
        typeof value.rotation.y === 'number' &&
        Number.isFinite(value.rotation.y)
    )
}

/**
 * Validates a complete Lucas placement and its stable configuration identity.
 * @param {unknown} value Value to inspect.
 * @returns {value is LucasPlacement} Whether the placement is complete.
 */
function isLucasPlacement(value) {
    return (
        isRecord(value) &&
        typeof value.id === 'string' &&
        /^[a-z0-9_-]+$/.test(value.id) &&
        isMrsHumboldtPlacement(value)
    )
}

/**
 * Validates a generation counter without accepting fractional or unsafe values.
 * @param {unknown} value Counter to inspect.
 * @returns {value is number} Whether this is a positive, safe integer.
 */
function isLucasGeneration(value) {
    return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

/**
 * Validates a pending reset/spawn plan without discarding damaged progress.
 * @param {unknown} value Saved plan to inspect.
 * @returns {value is LucasSpawnPlan} Whether all pending placements and the generation are valid.
 */
function isLucasSpawnPlan(value) {
    if (
        !isRecord(value) ||
        !isLucasGeneration(value.generation) ||
        typeof value.resetPending !== 'boolean' ||
        !Array.isArray(value.pending) ||
        !value.pending.every(isLucasPlacement)
    ) {
        return false
    }
    const ids = value.pending.map((placement) => placement.id)
    return new Set(ids).size === ids.length
}

/**
 * Reads the current group generation; zero means no generation has been started.
 * Map cleanup preserves this value so an old entity can never match a reused counter.
 * @returns {number} Positive generation, or zero when absent.
 * @throws {Error} If storage fails or the saved counter is invalid.
 */
export function readLucasGeneration() {
    const value = world.getDynamicProperty(LUCAS_GENERATION_PROPERTY)
    if (value === undefined) return 0
    if (!isLucasGeneration(value)) {
        throw new Error('Ungültiger gespeicherter Lucas-Generationszähler.')
    }
    return value
}

/**
 * Advances the counter by exactly one; repeated reset recovery checks it first.
 * @param {number} generation Next positive, safe-integer generation.
 * @returns {void}
 * @throws {Error} If the generation is invalid, skips a value, or storage fails.
 */
export function writeLucasGeneration(generation) {
    if (
        !isLucasGeneration(generation) ||
        generation !== readLucasGeneration() + 1
    ) {
        throw new Error('Lucas-Generation muss um genau eins erhöht werden.')
    }
    world.setDynamicProperty(LUCAS_GENERATION_PROPERTY, generation)
}

/**
 * Reads a pending reset/spawn plan, preserving deferred positions across reloads.
 * Invalid progress throws; it is never treated as an empty spawn queue.
 * @returns {LucasSpawnPlan | undefined} Saved plan, or undefined when absent or cleared by map cleanup.
 * @throws {Error} If storage, JSON, or the saved plan is invalid.
 */
export function readLucasSpawnPlan() {
    const raw = world.getDynamicProperty(LUCAS_PENDING_SPAWNS_PROPERTY)
    if (raw === undefined) return undefined
    if (typeof raw !== 'string') {
        throw new Error(
            'Ungültiger Lucas-Spawnplan. Bitte die Quest zurücksetzen.'
        )
    }
    const value = JSON.parse(raw)
    if (!isLucasSpawnPlan(value)) {
        throw new Error(
            'Ungültiger Lucas-Spawnplan. Bitte die Quest zurücksetzen.'
        )
    }
    return value
}

/**
 * Saves a reset request or remaining placements separately from builder configuration.
 * @param {LucasSpawnPlan} plan Generation, pending positions, and reset checkpoint.
 * @returns {void}
 * @throws {Error} If the plan is invalid or world storage cannot be written.
 */
export function writeLucasSpawnPlan(plan) {
    if (!isLucasSpawnPlan(plan)) {
        throw new Error('Ungültiger Lucas-Spawnplan.')
    }
    world.setDynamicProperty(LUCAS_PENDING_SPAWNS_PROPERTY, JSON.stringify(plan))
}

/**
 * Validates a saved entrance volume with ordered, inclusive corners.
 * @param {unknown} value Value to inspect.
 * @returns {value is import('./quest.js').QuestZone} Whether the zone is complete.
 */
function isEntryZone(value) {
    return (
        isRecord(value) &&
        typeof value.dimensionId === 'string' &&
        value.dimensionId.length > 0 &&
        isPosition(value.from) &&
        isPosition(value.to) &&
        value.from.x <= value.to.x &&
        value.from.y <= value.to.y &&
        value.from.z <= value.to.z
    )
}

/**
 * Validates an entrance's optional corners and their shared dimension.
 * @param {unknown} value Value to inspect.
 * @returns {value is EntryZoneConfig} Whether it is a valid partial setup.
 */
function isEntryZoneConfig(value) {
    if (!isRecord(value) || 'from' in value || 'to' in value) return false
    if (value.a !== undefined && !isPosition(value.a)) return false
    if (value.b !== undefined && !isPosition(value.b)) return false
    const hasDimension =
        typeof value.dimensionId === 'string' && value.dimensionId.length > 0
    if (value.a !== undefined || value.b !== undefined) return hasDimension
    return value.dimensionId === undefined || hasDimension
}

/**
 * Reads setup JSON, treating malformed JSON or a wrong storage type as unset.
 * Invalid saved data is not overwritten by reading it. Storage access failures
 * still propagate instead of being mistaken for missing configuration.
 * @param {string} propertyId World property to read.
 * @returns {unknown} Parsed value, or undefined when absent or malformed.
 * @throws {Error} If world storage cannot be read.
 */
function readSetupValue(propertyId) {
    const value = world.getDynamicProperty(propertyId)
    if (typeof value !== 'string') return undefined
    try {
        return JSON.parse(value)
    } catch {
        return undefined
    }
}

/**
 * Identifies map settings that a quest progress reset must preserve.
 * @param {string} propertyId World property name.
 * @returns {boolean} Whether the property belongs to the saved setup.
 */
export function isSetupConfigProperty(propertyId) {
    return SETUP_CONFIG_PROPERTIES.has(propertyId)
}

/**
 * Reads the independently saved Frau Humboldt placement for one office.
 * @param {113 | 114} room Office to read.
 * @returns {MrsHumboldtPlacement | undefined} Saved placement, or undefined if absent or invalid.
 * @throws {Error} If the room is unsupported or world storage cannot be read.
 */
export function readMrsHumboldtConfig(room) {
    const propertyId = MRS_HUMBOLDT_CONFIG_PROPERTIES[room]
    if (!propertyId) throw new RangeError('Ungültiger Raum für Frau Humboldt.')
    const value = readSetupValue(propertyId)
    return isMrsHumboldtPlacement(value) ? value : undefined
}

/**
 * Stores Frau Humboldt's placement without changing the other office or quest progress.
 * @param {113 | 114} room Office to configure.
 * @param {MrsHumboldtPlacement} placement Position, rotation, and dimension to save.
 * @returns {void}
 * @throws {Error} If the room or placement is invalid, or writing storage fails.
 */
export function writeMrsHumboldtConfig(room, placement) {
    const propertyId = MRS_HUMBOLDT_CONFIG_PROPERTIES[room]
    if (!propertyId) throw new RangeError('Ungültiger Raum für Frau Humboldt.')
    if (!isMrsHumboldtPlacement(placement)) {
        throw new Error('Ungültige Position für Frau Humboldt.')
    }
    world.setDynamicProperty(propertyId, JSON.stringify(placement))
}

/**
 * Reads Lucas placements without spawning or changing any entities.
 * Missing or malformed lists count as empty. Invalid entries and repeated IDs
 * remain as unset slots for editing or removal. Reading never writes storage.
 * @returns {Array<LucasPlacement | null>} Placements, with null for unset slots.
 * @throws {Error} If world storage cannot be read.
 */
export function readLucasPlacements() {
    const value = readSetupValue(LUCAS_PLACEMENTS_PROPERTY)
    if (!Array.isArray(value)) return []
    const ids = new Set()
    return value.map((placement) => {
        if (!isLucasPlacement(placement) || ids.has(placement.id)) return null
        ids.add(placement.id)
        return placement
    })
}

/**
 * Replaces saved Lucas placements without changing quest progress or entities.
 * Null slots keep unset entries editable until the builder replaces or removes them.
 * @param {Array<LucasPlacement | null>} placements Complete placements or unset slots.
 * @returns {void}
 * @throws {Error} If placements or IDs are invalid, or writing storage fails.
 */
export function writeLucasPlacements(placements) {
    if (
        !Array.isArray(placements) ||
        !placements.every(
            (placement) => placement === null || isLucasPlacement(placement)
        )
    ) {
        throw new Error('Ungültige Lucas-Platzierungen.')
    }
    const ids = placements
        .filter((placement) => placement !== null)
        .map((placement) => placement.id)
    if (new Set(ids).size !== ids.length) {
        throw new Error('Lucas-Platzierungen benötigen eindeutige IDs.')
    }
    world.setDynamicProperty(
        LUCAS_PLACEMENTS_PROPERTY,
        JSON.stringify(placements)
    )
}

/**
 * Reads entrance corner settings, including unfinished entrances.
 * Earlier completed volumes are converted to corners without changing their bounds.
 * An invalid list counts as empty. Invalid entries remain as unset entrance slots;
 * valid corners of partial entries are retained when their dimension is present.
 * @returns {EntryZoneConfig[]} Saved settings with invalid fields treated as unset.
 * @throws {Error} If world storage cannot be read.
 */
export function readEntryZones() {
    const value = readSetupValue(ENTRY_ZONES_PROPERTY)
    if (!Array.isArray(value)) return []
    return value.map((entry) => {
        if (isEntryZoneConfig(entry)) return entry
        if (isEntryZone(entry) && entry.to.y - entry.from.y >= 2) {
            return {
                dimensionId: entry.dimensionId,
                a: entry.from,
                b: { ...entry.to, y: entry.to.y - 2 },
            }
        }
        return readPartialEntryZone(entry)
    })
}

/**
 * Recovers valid modern corner fields without trusting invalid or legacy entries.
 * Corners without a valid dimension are unset together because their world
 * location cannot be established. The saved entrance slot is kept for editing.
 * @param {unknown} value Saved entrance value to inspect.
 * @returns {EntryZoneConfig} Recoverable fields, or an empty entrance.
 */
function readPartialEntryZone(value) {
    if (!isRecord(value) || 'from' in value || 'to' in value) return {}
    if (
        typeof value.dimensionId !== 'string' ||
        value.dimensionId.length === 0
    ) {
        return {}
    }
    /** @type {EntryZoneConfig} */
    const entry = { dimensionId: value.dimensionId }
    if (isPosition(value.a)) entry.a = value.a
    if (isPosition(value.b)) entry.b = value.b
    return entry
}

/**
 * Replaces entrance corner settings without changing office placements or progress.
 * @param {EntryZoneConfig[]} zones Entrance list, including unfinished setups.
 * @returns {void}
 * @throws {Error} If zones are invalid or writing storage fails.
 */
export function writeEntryZones(zones) {
    if (!Array.isArray(zones) || !zones.every(isEntryZoneConfig)) {
        throw new Error('Ungültige Eingangsbereiche.')
    }
    world.setDynamicProperty(ENTRY_ZONES_PROPERTY, JSON.stringify(zones))
}

/**
 * Deletes office placements, Lucas placements, and entrances, preserving progress.
 * @returns {void}
 * @throws {Error} If clearing storage fails; earlier deletions may have succeeded.
 */
export function clearSetupConfig() {
    for (const propertyId of SETUP_CONFIG_PROPERTIES) {
        world.setDynamicProperty(propertyId, undefined)
    }
}

/**
 * Clears quest progress while preserving map settings, the counter, and the reset/spawn plan.
 * The caller must stop the active quest before resetting its saved checkpoints.
 * @returns {void}
 * @throws {Error} If reading or clearing world storage fails.
 */
export function resetQuestProgress() {
    for (const propertyId of world.getDynamicPropertyIds()) {
        if (
            propertyId.startsWith('dhsn:operation_freshman_') &&
            !isSetupConfigProperty(propertyId) &&
            propertyId !== LUCAS_GENERATION_PROPERTY &&
            propertyId !== LUCAS_PENDING_SPAWNS_PROPERTY
        ) {
            world.setDynamicProperty(propertyId, undefined)
        }
    }
}

/**
 * Reads the selected Lucas identity, including while his chunk is unloaded.
 * @returns {string | undefined} Selected entity ID, if an entrance was claimed.
 */
export function readSelectedLucasId() {
    const value = world.getDynamicProperty(SELECTED_LUCAS_PROPERTY)
    return typeof value === 'string' ? value : undefined
}

/**
 * Persists the selected Lucas for later interactions; the remaining coaches stay.
 * @param {string} entityId Selected Lucas entity ID.
 * @returns {void}
 * @throws {Error} If writing world storage fails.
 */
export function writeSelectedLucasId(entityId) {
    world.setDynamicProperty(SELECTED_LUCAS_PROPERTY, entityId)
}

/**
 * Supported course identifiers for Operation Erstsemester.
 * @typedef {'controlling-and-finance' | 'real-estate-finance' | 'computer-science' | 'sustainable-engineering' | 'tax-consulting-and-auditing'} PlayerCourse
 */

/** @type {Set<string>} Allowed values for the persistent course property. */
const PLAYER_COURSES = new Set([
    'controlling-and-finance',
    'real-estate-finance',
    'computer-science',
    'sustainable-engineering',
    'tax-consulting-and-auditing',
])

/**
 * Checks whether a value is one of the supported course identifiers.
 * @param {unknown} value Value to inspect.
 * @returns {value is PlayerCourse} Whether the value is a supported course.
 */
function isPlayerCourse(value) {
    return typeof value === 'string' && PLAYER_COURSES.has(value)
}

/**
 * Stores the preferred name in the world's persistent dynamic properties.
 * Replaces any previously stored name and preserves the supplied string.
 * @param {string} name Preferred name to persist.
 * @returns {void}
 * @throws {Error} If the storage operation fails.
 */
export function writePlayerName(name) {
    world.setDynamicProperty(NAME_PROPERTY, name)
}

/**
 * Reads the preferred name from the world's persistent dynamic properties.
 * @returns {string | undefined} Stored name, or undefined if no string is stored.
 * @throws {Error} If the storage operation fails.
 */
export function readPlayerName() {
    const name = world.getDynamicProperty(NAME_PROPERTY)
    return typeof name === 'string' ? name : undefined
}

/**
 * Stores the selected course in the world's persistent dynamic properties.
 * Replaces any previously stored course.
 * @param {PlayerCourse} course Supported course identifier to persist.
 * @returns {void}
 * @throws {RangeError} If the course is not one of the five supported choices.
 * @throws {Error} If the storage operation fails.
 */
export function writePlayerCourse(course) {
    if (!isPlayerCourse(course)) {
        throw new RangeError('Ungültiger Studiengang.')
    }
    world.setDynamicProperty(COURSE_PROPERTY, course)
}

/**
 * Reads the selected course from the world's persistent dynamic properties.
 * @returns {PlayerCourse | undefined} Stored course, or undefined if missing or unsupported.
 * @throws {Error} If the storage operation fails.
 */
export function readPlayerCourse() {
    const course = world.getDynamicProperty(COURSE_PROPERTY)
    return isPlayerCourse(course) ? course : undefined
}

/**
 * Reads the world's last Lucas dialogue result.
 * @returns {import('./dialog.js').LucasDialogResult | undefined} Saved result, if present.
 * @throws {Error} If reading or parsing the saved result fails.
 */
export function readLucasDialogResult() {
    const value = world.getDynamicProperty(LUCAS_DIALOG_PROPERTY)
    if (typeof value !== 'string') return undefined
    return JSON.parse(value)
}

/**
 * Stores the last page and completion status in the world.
 * @param {import('./dialog.js').LucasDialogResult} result Result to persist.
 * @returns {void}
 * @throws {Error} If writing the saved result fails.
 */
export function writeLucasDialogResult(result) {
    world.setDynamicProperty(LUCAS_DIALOG_PROPERTY, JSON.stringify(result))
}

/**
 * Reads the world's last Frau Humboldt dialogue result.
 * @returns {import('./dialog.js').MrsHumboldtDialogResult | undefined} Saved result, if present.
 * @throws {Error} If reading or parsing the saved result fails.
 */
export function readMrsHumboldtDialogResult() {
    const value = world.getDynamicProperty(MRS_HUMBOLDT_DIALOG_PROPERTY)
    if (typeof value !== 'string') return undefined
    return JSON.parse(value)
}

/**
 * Stores Frau Humboldt's last page and completion status in the world.
 * @param {import('./dialog.js').MrsHumboldtDialogResult} result Result to persist.
 * @returns {void}
 * @throws {Error} If writing the saved result fails.
 */
export function writeMrsHumboldtDialogResult(result) {
    world.setDynamicProperty(
        MRS_HUMBOLDT_DIALOG_PROPERTY,
        JSON.stringify(result)
    )
}
