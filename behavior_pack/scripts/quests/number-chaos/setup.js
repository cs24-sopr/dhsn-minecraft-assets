import { system } from '@minecraft/server'
import {
    format,
    giveSetupCompass,
    mark,
    registerSetupMenu,
    runMenu,
} from '../../util/setup-menu.js'
import { restartQuest } from './control.js'
import {
    clearSetupConfig,
    readFinalResult,
    readIntroResult,
    readLucasConfig,
    readTaskResult,
    writeLucasConfig,
} from './persist.js'

/** @type {string} Shared compass menu identifier. */
const MENU_ID = 'number_chaos'

/**
 * Keeps reset accessible even when stored progress is damaged.
 * @returns {string} Saved quest status, including final confirmation and hint usage.
 */
function describeProgress() {
    try {
        const result = readIntroResult()
        const task = readTaskResult()
        const final = readFinalResult()
        if (final?.completed) return 'Quest abgeschlossen; Belohnung verbucht.'
        if (final?.confirmed) return 'Abschluss bestätigt; Belohnungsübergabe ausstehend.'
        if (!result) return 'Noch nicht begonnen.'
        if (!result.accepted) return `Einleitung: Seite ${result.page + 1} von 3.`
        const hint = `${task?.hintUsed ? 'Hinweis genutzt.' : 'Noch kein Hinweis genutzt.'} Falsche Antworten: ${task?.mistakes ?? 0}.`
        return task?.solved
            ? `Abschlussgespräch: Seite ${(final?.page ?? 0) + 1} von 3. ${hint}`
            : `Aufgabe offen; Seite ${(task?.page ?? 0) + 1} von 2. ${hint}`
    } catch {
        return 'Ungültiger Dialogstand. Mit „Quest starten / zurücksetzen“ löschen.'
    }
}

/**
 * Saves the builder's exact position and facing direction for Lucas's spawn.
 * @param {import('@minecraft/server').Player} player Builder at the spawn position.
 * @returns {string} Confirmation displayed above the refreshed setup form.
 * @throws {Error} If capturing the placement or writing world storage fails.
 */
function setLucas(player) {
    const position = player.location
    writeLucasConfig({
        dimensionId: player.dimension.id,
        position,
        rotation: player.getRotation(),
    })
    return `Lucas: ${format(position)} und Blickrichtung gespeichert.`
}

/**
 * Clears Lucas's placement without resetting quest progress or changing NPCs.
 * @returns {string} Confirmation displayed above the refreshed setup form.
 * @throws {Error} If clearing world storage fails.
 */
function clearSetup() {
    clearSetupConfig()
    return 'Position und Blickrichtung für Lucas gelöscht.'
}

/**
 * Opens quest controls and Lucas placement settings using the shared compass.
 * Placement changes save immediately; active runs retain their starting snapshot.
 * Closing leaves quest progress unchanged. Invalid placement is displayed as unset.
 * @param {import('@minecraft/server').Player} player Builder opening the menu.
 * @returns {Promise<void>} Resolves after closing or disconnecting.
 * @throws {Error} If world storage cannot be read.
 */
export function openSetupMenu(player) {
    return runMenu(player, {
        id: MENU_ID,
        title: 'Quest-Setup: Zahlenchaos im Hörsaal',
        render: () => {
            const lucas = readLucasConfig()
            return {
                lines: [
                    'Professor Turing (dhsn:alan_turing) muss bereits in Raum 120 stehen.',
                    'Bei Annahme der Quest erscheint ein eigener Lucas am konfigurierten Spawnpunkt. Nach Abschluss verschwindet er.',
                    `Lucas-Spawnpunkt: ${lucas ? `${format(lucas.position)} (${lucas.dimensionId}); Blickrichtung: ${lucas.rotation.x} / ${lucas.rotation.y}` : 'nicht gesetzt'}`,
                    'Für Lucas am gewünschten Spawnpunkt hinstellen und in seine spätere Blickrichtung schauen. Die Einstellung wird sofort gespeichert.',
                    'Änderungen gelten nach „Quest starten / zurücksetzen“ oder erneutem Weltbeitritt. Konfiguration löschen lässt den laufenden Durchlauf bestehen.',
                    'Interaktion startet den Dialog. Für Professor Turing werden keine Positionen oder Eingänge gespeichert.',
                    describeProgress(),
                    'Start/Reset benötigt eine gültige Lucas-Position, entfernt den Quest-Lucas und löscht den Fortschritt dieser Quest. Spawnpunkt und Ausweis bleiben bestehen.',
                    'Bereits vergebene ECTS bleiben erhalten. Nach Reset kann die Belohnung erneut verdient werden.',
                ],
                entries: [
                    {
                        text: `${mark(lucas)}Lucas: Position und Blickrichtung`,
                        run: () => setLucas(player),
                    },
                    { text: 'Konfiguration löschen', run: clearSetup },
                    {
                        text: 'Quest starten / zurücksetzen',
                        run: async () => {
                            await restartQuest(player)
                            return 'close'
                        },
                    },
                    { text: 'Schließen', run: () => 'close' },
                ],
            }
        },
    })
}

registerSetupMenu({
    id: MENU_ID,
    title: 'Zahlenchaos im Hörsaal',
    open: openSetupMenu,
})

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (
        id !== 'dhsn:number_chaos_setup' ||
        sourceEntity?.typeId !== 'minecraft:player'
    ) return
    const player = /** @type {import('@minecraft/server').Player} */ (sourceEntity)
    giveSetupCompass(player)
    player.sendMessage('§eQuest-Setup: Schließe den Chat. Rechtsklick mit dem Kompass öffnet das Menü erneut.')
    void openSetupMenu(player).catch((error) => {
        console.error(`[Zahlenchaos setup]: ${String(error)}`)
    })
})
