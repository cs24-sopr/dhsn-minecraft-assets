import { system, world } from '@minecraft/server'
import { isSameBlock } from '../../events/area.js'
import {
    confirm,
    format,
    giveSetupCompass,
    lookedBlock,
    mark,
    registerSetupMenu,
    runMenu,
} from '../../util/setup-menu.js'
import { clearLayout, readLayout, writeLayout } from './persist.js'

const MENU_ID = 'mensa_madness'
const SETUP_EVENT = 'dhsn:mensa_madness_setup'

const isButton = (typeId) =>
    typeId.startsWith('minecraft:') && typeId.endsWith('_button')

const STATIONS = {
    washButton: { label: 'Händewaschen-Knopf', accepts: isButton },
    hopper: {
        label: 'Trichter unter dem Kessel',
        accepts: (typeId) => typeId === 'minecraft:hopper',
    },
    cookButton: { label: 'Suppe-kochen-Knopf', accepts: isButton },
    soupDispenser: {
        label: 'Suppenausgabe (Dispenser)',
        accepts: (typeId) => typeId === 'minecraft:dispenser',
    },
    furnace: {
        label: 'Ofen',
        accepts: (typeId) =>
            typeId === 'minecraft:furnace' ||
            typeId === 'minecraft:lit_furnace',
    },
}

/** @typedef {import('./persist.js').BlockLocation} BlockLocation */

function describeLocation(location) {
    return location
        ? `${format(location.position)} (${location.dimensionId})`
        : 'nicht gesetzt'
}

/**
 * @param {BlockLocation | undefined} first
 * @param {BlockLocation | undefined} second
 */
function sameLocation(first, second) {
    if (!first || !second) return false
    return (
        first.dimensionId === second.dimensionId &&
        isSameBlock(first.position, second.position)
    )
}

/** Gets the live block only while its chunk is loaded. @param {BlockLocation} location */
function getStationBlock(location, { label, accepts }) {
    const dimension = world.getDimension(location.dimensionId)
    if (!dimension.isChunkLoaded(location.position)) {
        throw new Error(
            `${label}: Der Bereich ist nicht geladen. Geh zur Markierung und prüfe erneut.`
        )
    }
    const block = dimension.getBlock(location.position)
    if (!block || !accepts(block.typeId)) {
        throw new Error(
            `${label}: Am Ziel steht ${block?.typeId ?? 'kein verfügbarer Block'}.`
        )
    }
    return block
}

function setStation(role, target, dimensionId) {
    const station = STATIONS[role]
    if (!target.location) return target.error
    const location = { position: target.location, dimensionId }
    getStationBlock(location, station)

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

    for (const [role, station] of Object.entries(STATIONS)) {
        const location = stations[role]
        if (!location) {
            problems.push(`${station.label}: nicht gesetzt.`)
            continue
        }
        try {
            const block = getStationBlock(location, station)
            if (
                role === 'hopper' &&
                block.above()?.typeId !== 'minecraft:cauldron'
            ) {
                problems.push(
                    'Über dem Trichter muss direkt ein Kessel stehen.'
                )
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
