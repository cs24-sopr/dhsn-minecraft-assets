import {
    CommandPermissionLevel,
    CustomCommandStatus,
    system,
    world,
} from '@minecraft/server'
import { initializeQuest } from './quest.js'

/**
 * Registers the operator-only command for restarting Zahlenchaos im Hörsaal.
 * @param {import('@minecraft/server').StartupEvent} event Command registry access.
 * @returns {void}
 */
export function registerDebugCommands(event) {
    event.customCommandRegistry.registerCommand(
        {
            name: 'dhsn:quest_number_chaos_start',
            description:
                'Setzt Zahlenchaos im Hörsaal zurück und startet die Quest neu.',
            permissionLevel: CommandPermissionLevel.GameDirectors,
        },
        (origin) => {
            const player = origin.sourceEntity
            if (!player || player.typeId !== 'minecraft:player') {
                return {
                    status: CustomCommandStatus.Failure,
                    message: 'Diesen Befehl bitte als Spieler ausführen.',
                }
            }
            system.run(() => {
                void startQuest(
                    /** @type {import('@minecraft/server').Player} */ (player)
                )
            })
            return {
                status: CustomCommandStatus.Success,
                message: 'Neustart von Zahlenchaos im Hörsaal eingeplant.',
            }
        }
    )
}

/**
 * Clears this quest's world progress and calls its initialization stub.
 * @param {import('@minecraft/server').Player} player Operator starting the quest.
 * @returns {Promise<void>} Resolves after initialization or a reported failure.
 */
async function startQuest(player) {
    try {
        if (!player.isValid) return

        resetPersist()
        await initializeQuest()
        player.sendMessage(
            'Zahlenchaos im Hörsaal: Fortschritt zurückgesetzt. Der Queststart ist bisher ein Platzhalter.'
        )
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        console.error(`[Zahlenchaos im Hörsaal]: ${message}`)
        if (player.isValid) {
            player.sendMessage(`Quest-Neustart fehlgeschlagen: ${message}`)
        }
    }
}

/**
 * Clears only Zahlenchaos im Hörsaal progress from world dynamic properties.
 * Future persistence helpers must use the same quest-specific prefix.
 * @returns {void}
 * @throws {Error} If reading or clearing world storage fails.
 */
export function resetPersist() {
    for (const propertyId of world.getDynamicPropertyIds()) {
        if (propertyId.startsWith('dhsn:number_chaos_')) {
            world.setDynamicProperty(propertyId, undefined)
        }
    }
}
