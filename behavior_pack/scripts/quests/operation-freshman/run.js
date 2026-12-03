/** Runtime cancellation shared by the entrance wait, movement, and dialogues. */
export class QuestRun {
    constructor() {
        /** @type {boolean} Whether a reset requested this run to stop. */
        this.cancelled = false
        /** @type {Set<() => void>} Cleanup actions for currently pending work. */
        this.cancelHandlers = new Set()
    }

    /**
     * Stops progression at an asynchronous boundary after cancellation.
     * @returns {void}
     * @throws {Error} If this run has been cancelled.
     */
    check() {
        if (this.cancelled) throw new Error('Quest run cancelled.')
    }

    /**
     * Registers cleanup while an entrance wait, walk, or form is active.
     * @param {() => void} handler Synchronous cancellation cleanup.
     * @returns {() => void} Unregisters the cleanup when the work finishes.
     */
    onCancel(handler) {
        this.check()
        this.cancelHandlers.add(handler)
        return () => this.cancelHandlers.delete(handler)
    }

    /**
     * Requests cancellation and releases pending waits and forms.
     * All handlers are attempted; failures are reported in the content log.
     * The owner must still await the run before resetting persistent progress.
     * @returns {void}
     */
    cancel() {
        this.cancelled = true
        for (const handler of this.cancelHandlers) {
            try {
                handler()
            } catch (error) {
                console.error(`[Operation Erstsemester cleanup]: ${String(error)}`)
            }
        }
        this.cancelHandlers.clear()
    }
}
