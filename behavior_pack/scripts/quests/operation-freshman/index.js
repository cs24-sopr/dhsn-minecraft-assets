import { system } from '@minecraft/server'
import { registerDebugCommands } from './debug.js'
import './setup.js'

system.beforeEvents.startup.subscribe(registerDebugCommands)
