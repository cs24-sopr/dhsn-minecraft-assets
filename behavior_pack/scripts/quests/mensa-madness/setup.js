import { system } from '@minecraft/server'
import {
    confirm,
    format,
    giveSetupCompass,
    lookedBlock,
    mark,
    registerSetupMenu,
    runMenu,
} from '../../util/setup-menu.js'
import {
    getStationBlock,
    readBarrelOptions,
    sameLocation,
    STATIONS,
} from './kitchen.js'
import { clearLayout, readLayout, writeLayout } from './persist.js'
import { resetMensaMadness } from './quest.js'

const MENU_ID = 'mensa_madness'
const SETUP_EVENT = 'dhsn:mensa_madness_setup'

function describeLocation(location) {
    return location
        ? `${format(location.position)} (${location.dimensionId})`
        : 'nicht gesetzt'
}

function setStation(role, target, dimensionId) {
    const station = STATIONS[role]
    if (!target.location) return target.error
    const location = { position: target.location, dimensionId }
    getStationBlock(role, location)

    const layout = readLayout()
    const otherRole = Object.keys(STATIONS).find(
        (key) => key !== role && sameLocation(location, layout.stations[key])
    )
    if (otherRole)
        return `Dieser Block ist bereits als „${STATIONS[otherRole].label}“ gesetzt.`
    layout.stations[role] = location
    writeLayout(layout)
    return `${station.label} gesetzt bei ${describeLocation(location)}.`
}

function checkSetup() {
    const { stations } = readLayout()
    const problems = []

    for (const role of Object.keys(STATIONS)) {
        try {
            const block = getStationBlock(role, stations[role])
            if (
                role === 'hopper' &&
                block.above()?.typeId !== 'minecraft:cauldron'
            ) {
                problems.push(
                    'Über dem Trichter muss direkt ein Kessel stehen.'
                )
            }
            if (role === 'ingredientBarrel' || role === 'fuelBarrel') {
                readBarrelOptions(role, block)
            }
        } catch (error) {
            problems.push(
                String(error instanceof Error ? error.message : error)
            )
        }
    }

    if (sameLocation(stations.washButton, stations.cookButton)) {
        problems.push(
            'Für das Händewaschen und das Suppenkochen sind zwei verschiedene Knöpfe nötig.'
        )
    }
    if (sameLocation(stations.ingredientBarrel, stations.fuelBarrel)) {
        problems.push(
            'Zutaten und Brennstoff brauchen zwei verschiedene Fässer.'
        )
    }
    return problems.length
        ? ['Aufbau noch nicht vollständig geprüft:', ...problems].join('\n')
        : 'Aufbau vollständig und geprüft.'
}

/** @param {import('@minecraft/server').Player} player */
function openSetupMenu(player) {
    return runMenu(player, {
        id: MENU_ID,
        title: 'Quest-Setup: Mensa Madness',
        render: () => {
            const { stations } = readLayout()
            const dimensionId = player.dimension.id
            const blockTarget = lookedBlock(
                player,
                () => true,
                'ein Küchenblock',
                { includePassableBlocks: true }
            )
            const entries = Object.entries(STATIONS).map(([role, station]) => ({
                text: `${mark(stations[role])}${station.label} (ansehen)`,
                run: () => setStation(role, blockTarget, dimensionId),
            }))

            return {
                lines: [
                    'Block ansehen, dann den Kompass benutzen und die Markierung wählen.',
                    'Ins Brennstofffass nur Brennstoffe für den Ofen legen.',
                    '',
                    ...Object.entries(STATIONS).map(
                        ([role, station]) =>
                            `${station.label}: ${describeLocation(stations[role])}`
                    ),
                ],
                entries: [
                    ...entries,
                    { text: 'Aufbau prüfen', run: checkSetup },
                    {
                        text: 'Quest-Stand zurücksetzen',
                        run: () => {
                            resetMensaMadness()
                            return 'Quest-Stand zurückgesetzt. Sprich mit der Mensaköchin, um neu anzufangen.'
                        },
                    },
                    {
                        text: 'Konfiguration löschen',
                        run: async () => {
                            if (
                                !(await confirm(
                                    player,
                                    'Konfiguration löschen?',
                                    'Alle Markierungen für Mensa Madness löschen?'
                                ))
                            )
                                return
                            clearLayout()
                            return 'Markierungen für Mensa Madness gelöscht.'
                        },
                    },
                    { text: 'Schließen', run: () => 'close' },
                ],
            }
        },
    }).catch((error) => {
        console.error(`[Mensa Madness setup]: ${String(error)}`)
        if (player.isValid)
            player.sendMessage(
                '§cQuest-Setup für Mensa Madness konnte nicht geöffnet werden.'
            )
    })
}

registerSetupMenu({ id: MENU_ID, title: 'Mensa Madness', open: openSetupMenu })

system.afterEvents.scriptEventReceive.subscribe(({ id, sourceEntity }) => {
    if (id !== SETUP_EVENT || sourceEntity?.typeId !== 'minecraft:player')
        return
    const player = /** @type {import('@minecraft/server').Player} */ (
        sourceEntity
    )
    giveSetupCompass(player)
    player.sendMessage(
        '§eQuest-Setup: Schließe den Chat. Rechtsklick mit dem Kompass öffnet das Menü erneut.'
    )
    void openSetupMenu(player)
})
