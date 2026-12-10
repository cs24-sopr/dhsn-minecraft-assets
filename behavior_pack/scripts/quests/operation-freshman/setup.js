import { system } from '@minecraft/server'
import { ActionFormData } from '@minecraft/server-ui'
import {
    feetBlock,
    format,
    giveSetupCompass,
    mark,
    registerSetupMenu,
    runMenu,
    showForm,
} from '../../util/setup-menu.js'
import * as Persist from './persist.js'
import { restartConfiguredQuest } from './control.js'

/** @type {string} Shared compass menu identifier. */
const MENU_ID = 'operation_freshman'

/** @type {string} Script event opening the interface for the issuing player. */
const SETUP_COMMAND = 'dhsn:operation_freshman_setup'

/**
 * Adds a saved empty entrance, exposing two corner buttons on the next refresh.
 * @returns {string} Confirmation displayed above the refreshed setup form.
 * @throws {Error} If reading or writing world storage fails.
 */
function addEntry() {
    const entries = Persist.readEntryZones()
    entries.push({})
    Persist.writeEntryZones(entries)
    return `Eingang ${entries.length} hinzugefügt. Bitte beide Ecken setzen.`
}

/**
 * Describes saved corners, including missing positions, for menus and removal.
 * @param {Persist.EntryZoneConfig} entry Entrance settings to describe.
 * @param {number} index Zero-based index in the saved list.
 * @returns {string} Human-readable entrance details.
 */
function describeEntry(entry, index) {
    const first = entry.a ? format(entry.a) : 'nicht gesetzt'
    const second = entry.b ? format(entry.b) : 'nicht gesetzt'
    return `Eingang ${index + 1}: Ecke 1: ${first}; Ecke 2: ${second} (${entry.dimensionId ?? 'keine Dimension'})`
}

/**
 * Saves the builder's feet block for one corner and retains the other corner.
 * Both corners must be in the same dimension. A changed list requires reopening
 * the menu instead of applying an outdated button to another entrance.
 * @param {import('@minecraft/server').Player} player Builder standing at the corner.
 * @param {Persist.EntryZoneConfig[]} snapshot Settings shown by the current form.
 * @param {number} index Entrance index in that snapshot.
 * @param {'a' | 'b'} corner Corner to replace independently.
 * @returns {string} Confirmation or a notice explaining why nothing changed.
 * @throws {Error} If reading or writing world storage fails.
 */
function setEntryCorner(player, snapshot, index, corner) {
    const entries = Persist.readEntryZones()
    if (JSON.stringify(entries) !== JSON.stringify(snapshot)) {
        return 'Die Eingänge wurden geändert. Bitte erneut auswählen.'
    }
    const entry = entries[index]
    const otherCorner = corner === 'a' ? entry.b : entry.a
    if (otherCorner && entry.dimensionId !== player.dimension.id) {
        return 'Beide Ecken müssen in derselben Dimension liegen.'
    }
    const position = feetBlock(player)
    entries[index] = {
        ...entry,
        dimensionId: player.dimension.id,
        [corner]: position,
    }
    Persist.writeEntryZones(entries)
    return `Eingang ${index + 1}, Ecke ${corner === 'a' ? 1 : 2}: ${format(position)} gespeichert.`
}

/**
 * Lists saved entrances and removes the selected entrance, then refreshes the list.
 * Back or cancellation returns to the setup form. A changed stored list causes a
 * refresh instead of applying a stale selection to another entrance.
 * @param {import('@minecraft/server').Player} player Builder removing entrances.
 * @returns {Promise<string | undefined>} Last removal notice, if any.
 * @throws {Error} If reading or writing saved zones fails.
 */
async function removeEntries(player) {
    let note
    for (;;) {
        const snapshot = Persist.readEntryZones()
        const body =
            snapshot.length === 0
                ? 'Keine Eingänge vorhanden.'
                : 'Wähle einen Eingang, um ihn zu löschen.'
        const form = new ActionFormData()
            .title('Eingänge entfernen')
            .body(note ? `${note}\n\n${body}` : body)

        for (const [index, entry] of snapshot.entries()) {
            form.button(describeEntry(entry, index))
        }
        form.button('Zurück')

        const response = await showForm(player, form)
        const selected = response && snapshot[response.selection]
        if (!selected) return note

        if (
            JSON.stringify(Persist.readEntryZones()) !==
            JSON.stringify(snapshot)
        ) {
            note = 'Die Eingänge wurden geändert. Bitte erneut auswählen.'
            continue
        }
        const index = snapshot.indexOf(selected)
        snapshot.splice(index, 1)
        Persist.writeEntryZones(snapshot)
        note = `Eingang ${index + 1} gelöscht.`
    }
}

/**
 * Describes one saved Lucas placement, including an invalid or missing slot.
 * @param {Persist.LucasPlacement | null} placement Saved placement, if valid.
 * @param {number} index Zero-based index in the saved list.
 * @returns {string} Human-readable placement details.
 */
function describeLucas(placement, index) {
    if (!placement) return `Lucas ${index + 1}: nicht gesetzt`
    return `Lucas ${index + 1}: ${format(placement.position)} (${placement.dimensionId}); Blickrichtung: ${placement.rotation.x}, ${placement.rotation.y}`
}

/**
 * Captures a placement and retains its ID when an existing placement is updated.
 * New IDs are independent of numbering so removing another slot does not change them.
 * @param {import('@minecraft/server').Player} player Builder at the spawn position.
 * @param {Array<Persist.LucasPlacement | null>} placements Current saved list.
 * @param {string} [previousId] Identity of the placement being replaced.
 * @returns {Persist.LucasPlacement} Exact position, rotation, dimension, and stable ID.
 * @throws {Error} If the player's position, rotation, or dimension cannot be read.
 */
function captureLucasPlacement(player, placements, previousId) {
    let id = previousId
    if (!id) {
        do {
            id = `lucas-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
        } while (placements.some((placement) => placement?.id === id))
    }
    return {
        id,
        position: player.location,
        rotation: player.getRotation(),
        dimensionId: player.dimension.id,
    }
}

/**
 * Adds a Lucas placement at the builder's exact position and facing direction.
 * This only saves configuration; it does not spawn or tag an entity.
 * @param {import('@minecraft/server').Player} player Builder at the spawn position.
 * @returns {string} Confirmation displayed above the refreshed setup form.
 * @throws {Error} If capturing the placement or accessing world storage fails.
 */
function addLucas(player) {
    const placements = Persist.readLucasPlacements()
    placements.push(captureLucasPlacement(player, placements))
    Persist.writeLucasPlacements(placements)
    return `Lucas ${placements.length}: Position und Blickrichtung gespeichert.`
}

/**
 * Replaces a placement from the current form while retaining its stable ID.
 * A changed list requires refreshing instead of applying an outdated button.
 * @param {import('@minecraft/server').Player} player Builder at the new spawn position.
 * @param {Array<Persist.LucasPlacement | null>} snapshot List shown by the form.
 * @param {number} index Placement index in that snapshot.
 * @returns {string} Confirmation or a notice explaining why nothing changed.
 * @throws {Error} If capturing the placement or accessing world storage fails.
 */
function setLucasPlacement(player, snapshot, index) {
    const placements = Persist.readLucasPlacements()
    if (JSON.stringify(placements) !== JSON.stringify(snapshot)) {
        return 'Die Lucas-Platzierungen wurden geändert. Bitte erneut auswählen.'
    }
    placements[index] = captureLucasPlacement(
        player,
        placements,
        placements[index]?.id
    )
    Persist.writeLucasPlacements(placements)
    return `Lucas ${index + 1}: Position und Blickrichtung gespeichert.`
}

/**
 * Removes selected Lucas placements without affecting entities or quest progress.
 * Back or cancellation returns to setup. Changed lists invalidate old selections.
 * @param {import('@minecraft/server').Player} player Builder removing placements.
 * @returns {Promise<string | undefined>} Last removal notice, if any.
 * @throws {Error} If reading or writing world storage fails.
 */
async function removeLucasPlacements(player) {
    let note
    for (;;) {
        const snapshot = Persist.readLucasPlacements()
        const body =
            snapshot.length === 0
                ? 'Keine Lucas-Platzierungen vorhanden.'
                : 'Wähle eine Lucas-Platzierung, um sie zu löschen.'
        const form = new ActionFormData()
            .title('Lucas-Platzierungen entfernen')
            .body(note ? `${note}\n\n${body}` : body)

        for (const [index, placement] of snapshot.entries()) {
            form.button(describeLucas(placement, index))
        }
        form.button('Zurück')

        const response = await showForm(player, form)
        const index = response?.selection
        if (index === undefined || index >= snapshot.length) return note

        if (
            JSON.stringify(Persist.readLucasPlacements()) !==
            JSON.stringify(snapshot)
        ) {
            note = 'Die Lucas-Platzierungen wurden geändert. Bitte erneut auswählen.'
            continue
        }
        snapshot.splice(index, 1)
        Persist.writeLucasPlacements(snapshot)
        note = `Lucas-Platzierung ${index + 1} gelöscht.`
    }
}

/**
 * Clears saved office placements, Lucas placements, and all entrance corners.
 * Quest progress and the running quest's configuration are separate from these settings.
 * @returns {string} Confirmation displayed above the refreshed setup form.
 * @throws {Error} If clearing world storage fails.
 */
function clearSetup() {
    Persist.clearSetupConfig()
    return 'Alle Eingänge sowie Positionen für Frau Humboldt und Lucas gelöscht.'
}

/**
 * Saves the builder's exact position and facing direction for one office.
 * @param {import('@minecraft/server').Player} player Builder at the spawn position.
 * @param {113 | 114} room Office to configure independently.
 * @returns {string} Confirmation displayed above the refreshed form.
 * @throws {Error} If capturing the placement or writing world storage fails.
 */
function setMrsHumboldt(player, room) {
    const position = player.location
    Persist.writeMrsHumboldtConfig(room, {
        dimensionId: player.dimension.id,
        position,
        rotation: player.getRotation(),
    })
    return `Frau Humboldt, Raum ${room}: ${format(position)} gespeichert.`
}

/**
 * Restarts the quest from the saved setup and closes the configuration menu.
 * Invalid setup leaves the menu open through the shared menu error handling.
 * @param {import('@minecraft/server').Player} player Builder starting the quest.
 * @returns {Promise<string>} Menu close signal after the new run is ready.
 * @throws {Error} If setup validation, cleanup, or resetting progress fails.
 */
async function startQuest(player) {
    await restartConfiguredQuest(player)
    return 'close'
}

/**
 * Opens the Operation Erstsemester setup interface and refreshes it after actions.
 * Closing or cancelling the form ends the menu without changing quest progress.
 * Entrance settings and NPC placements are read from world storage on each refresh.
 * Start/reset replaces this quest's Lucas group using the saved placements.
 * @param {import('@minecraft/server').Player} player Builder opening the form.
 * @returns {Promise<void>} Resolves when the form closes or the player leaves.
 * Invalid saved configuration is displayed as unset and can be replaced or deleted.
 * @throws {Error} If world storage cannot be read.
 */
export function openSetupMenu(player) {
    return runMenu(player, {
        id: MENU_ID,
        title: 'Quest-Setup: Operation Erstsemester',
        render: () => {
            const entries = Persist.readEntryZones()
            const humboldt113 = Persist.readMrsHumboldtConfig(113)
            const humboldt114 = Persist.readMrsHumboldtConfig(114)
            const lucasPlacements = Persist.readLucasPlacements()
            return {
                lines: [
                    'Einstellungen werden sofort gespeichert. „Quest starten / zurücksetzen“ setzt den Quest-Fortschritt zurück.',
                    `Frau Humboldt, Raum 113: ${humboldt113 ? `${format(humboldt113.position)} (${humboldt113.dimensionId})` : 'nicht gesetzt'}`,
                    `Frau Humboldt, Raum 114: ${humboldt114 ? `${format(humboldt114.position)} (${humboldt114.dimensionId})` : 'nicht gesetzt'}`,
                    `Lucas-Platzierungen: ${lucasPlacements.length}`,
                    ...lucasPlacements.map(describeLucas),
                    'Start/Reset ersetzt alle Lucas dieser Quest an den gespeicherten Positionen. Ungeladene Positionen werden später bestückt.',
                    `Eingänge: ${entries.length}`,
                    ...entries.map(describeEntry),
                    'Für jede Ecke: am Boden hinstellen, Menü öffnen und den passenden Knopf wählen. Höhe: 3 Blöcke bei gleicher Bodenhöhe.',
                ],
                entries: [
                    {
                        text: `${mark(humboldt113)}Frau Humboldt: Raum 113 (Position und Blickrichtung)`,
                        run: () => setMrsHumboldt(player, 113),
                    },
                    {
                        text: `${mark(humboldt114)}Frau Humboldt: Raum 114 (Position und Blickrichtung)`,
                        run: () => setMrsHumboldt(player, 114),
                    },
                    { text: 'Lucas hinzufügen', run: () => addLucas(player) },
                    ...lucasPlacements.map((placement, index) => ({
                        text: `${mark(placement)}Lucas ${index + 1}: Position und Blickrichtung`,
                        run: () =>
                            setLucasPlacement(player, lucasPlacements, index),
                    })),
                    {
                        text: 'Lucas-Platzierungen entfernen',
                        run: () => removeLucasPlacements(player),
                    },
                    { text: 'Eingang hinzufügen', run: addEntry },
                    ...entries.flatMap((entry, index) => [
                        {
                            text: `${mark(entry.a)}Eingang ${index + 1}: Ecke 1 (am Boden)`,
                            run: () =>
                                setEntryCorner(player, entries, index, 'a'),
                        },
                        {
                            text: `${mark(entry.b)}Eingang ${index + 1}: Ecke 2 (gegenüber, am Boden)`,
                            run: () =>
                                setEntryCorner(player, entries, index, 'b'),
                        },
                    ]),
                    {
                        text: 'Eingänge entfernen',
                        run: () => removeEntries(player),
                    },
                    { text: 'Konfiguration löschen', run: clearSetup },
                    {
                        text: 'Quest starten / zurücksetzen',
                        run: () => startQuest(player),
                    },
                    { text: 'Schließen', run: () => 'close' },
                ],
            }
        },
    })
}

registerSetupMenu({
    id: MENU_ID,
    title: 'Operation Erstsemester',
    open: openSetupMenu,
})

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_COMMAND || sourceEntity?.typeId !== 'minecraft:player')
        return

    const player = /** @type {import('@minecraft/server').Player} */ (
        sourceEntity
    )
    giveSetupCompass(player)
    player.sendMessage(
        '§eQuest-Setup: Das Menü öffnet sich, sobald der Chat zu ist. Rechtsklick mit dem Kompass öffnet es erneut.'
    )
    void openSetupMenu(player)
})
