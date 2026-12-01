import { system } from '@minecraft/server'
import {
    giveSetupCompass,
    registerSetupMenu,
    runMenu,
} from '../../util/setup-menu.js'
import { restartQuest } from './control.js'
import { readIntroResult } from './persist.js'

/** @type {string} Shared compass menu identifier. */
const MENU_ID = 'number_chaos'

/**
 * Keeps reset accessible even when stored progress is damaged.
 * @returns {string} Saved phase 1 status for the setup interface.
 */
function describeProgress() {
    try {
        const result = readIntroResult()
        if (!result) return 'Noch nicht begonnen.'
        return result.accepted
            ? 'Hilfe zugesagt; Phase 1 abgeschlossen.'
            : `Einleitung: Seite ${result.page + 1} von 3.`
    } catch {
        return 'Ungültiger Dialogstand. Mit „Quest starten / zurücksetzen“ löschen.'
    }
}

/**
 * Opens phase 1 controls using the shared compass and menu error handling.
 * Brenner is an existing map NPC; no positions or zones are configured here.
 * @param {import('@minecraft/server').Player} player Builder opening the menu.
 * @returns {Promise<void>} Resolves after closing or disconnecting.
 */
export function openSetupMenu(player) {
    return runMenu(player, {
        id: MENU_ID,
        title: 'Quest-Setup: Zahlenchaos im Hörsaal',
        render: () => ({
            lines: [
                'Professor Brenner (dhsn:prof_dr_brenner) muss bereits in Raum 120 stehen.',
                'Interaktion startet den Dialog. Es werden keine Positionen oder Eingänge gespeichert.',
                describeProgress(),
                'Start/Reset löscht nur den Fortschritt dieser Quest. Voraussetzungen bleiben bestehen.',
            ],
            entries: [
                {
                    text: 'Quest starten / zurücksetzen',
                    run: async () => {
                        await restartQuest(player)
                        return 'close'
                    },
                },
                { text: 'Schließen', run: () => 'close' },
            ],
        }),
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
