import { system } from '@minecraft/server'
import { isCrackSilenced } from './toolbox.js'
import { isColdCrack, showColdDraft } from './crack-style.js'

system.beforeEvents.startup.subscribe(({ blockComponentRegistry }) => {
    blockComponentRegistry.registerCustomComponent('dhsn:cracks_steam', {
        onTick({ block }) {
            // A crack sealed with the toolbox (toolbox.js) no longer steams or hisses.
            if (isCrackSilenced(block)) return
            // Cold air comes in here (crack-style.js, e.g. entrance and roof of "Hitze-Hilfe"): snowflakes instead of steam.
            if (isColdCrack(block)) {
                showColdDraft(block)
                return
            }

            const { x, y, z } = block.location
            const effectLocation = { x: x + 0.5, y: y + 0.5, z: z + 0.5 }

            block.dimension.playSound('random.fizz', effectLocation, {
                volume: 0.8,
                pitch: 1,
            })
            block.dimension.spawnParticle(
                'minecraft:water_evaporation_bucket_emitter',
                effectLocation
            )
        },
    })
})
