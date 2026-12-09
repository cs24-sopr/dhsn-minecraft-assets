import { system, world } from '@minecraft/server'
import { isSetupCompass } from '../../util/setup-menu.js'
import { afterMapCleanup } from '../../util/storage.js'
import { hasStudentId } from '../../util/student-id.js'
import {
    offerHelpWithLunch,
    showLunchReminder,
    showMissingStudentIdDialog,
} from './dialog.js'
import { acceptIntroduction, hasAcceptedIntroduction } from './persist.js'

const COOK_TYPE = 'dhsn:cafeteria_cook'

/** @typedef {{ player: import('@minecraft/server').Player, cook: import('@minecraft/server').Entity }} Conversation */
/** @type {Conversation | undefined} */
let activeConversation

/** @param {Conversation} conversation */
function canTalk(conversation) {
    const { player, cook } = conversation
    return (
        activeConversation === conversation &&
        player.isValid &&
        cook.isValid &&
        player.dimension.id === cook.dimension.id
    )
}

/** @param {Conversation} conversation */
async function talkToCook(conversation) {
    if (!canTalk(conversation)) return
    const { player } = conversation
    if (!hasStudentId(player)) {
        await showMissingStudentIdDialog(player)
        return
    }
    if (hasAcceptedIntroduction()) {
        await showLunchReminder(player)
        return
    }
    const accepted = await offerHelpWithLunch(player)
    if (accepted && canTalk(conversation) && hasStudentId(player)) {
        acceptIntroduction()
    }
}

world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (
        event.cancel ||
        event.target.typeId !== COOK_TYPE ||
        isSetupCompass(event.itemStack)
    ) return

    event.cancel = true
    if (activeConversation) return
    const conversation = { player: event.player, cook: event.target }
    activeConversation = conversation
    system.run(() => {
        void talkToCook(conversation)
            .catch((error) => {
                console.error(`[Mensa Madness dialogue]: ${String(error)}`)
                if (activeConversation === conversation && conversation.player.isValid) {
                    conversation.player.sendMessage(
                        '§cDer Dialog mit der Mensaköchin konnte nicht fortgesetzt werden.'
                    )
                }
            })
            .finally(() => {
                if (activeConversation === conversation) activeConversation = undefined
            })
    })
})

world.afterEvents.playerLeave.subscribe(({ playerId }) => {
    if (activeConversation?.player.id === playerId) activeConversation = undefined
})

afterMapCleanup(() => {
    activeConversation = undefined
})
