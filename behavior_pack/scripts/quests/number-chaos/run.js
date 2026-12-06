/** Runtime cancellation for queued interactions and open dialogue forms. */
export class QuestRun {
    constructor() {
        /** @type {boolean} Whether reset or disconnect stopped this run. */
        this.cancelled = false
        /** @type {Set<() => void>} Cleanup for pending work. */
        this.cancelHandlers = new Set()
    }

    /**
     * Prevents cancelled asynchronous work from changing persistent progress.
     * @returns {void}
     * @throws {Error} If this run has been cancelled.
     */
    check() {
        if (this.cancelled) throw new Error('Quest run cancelled.')
    }

    /**
     * Registers cleanup until pending work completes.
     * @param {() => void} handler Synchronous cancellation callback.
     * @returns {() => void} Removes the callback after normal completion.
     * @throws {Error} If already cancelled.
     */
    onCancel(handler) {
        this.check()
        this.cancelHandlers.add(handler)
        return () => this.cancelHandlers.delete(handler)
    }

    /**
     * Cancels all pending work; the owner must still await the active task.
     * @returns {void} Cleanup failures are reported without skipping other handlers.
     */
    cancel() {
        this.cancelled = true
        for (const handler of this.cancelHandlers) {
            try {
                handler()
            } catch (error) {
                console.error(`[Zahlenchaos cleanup]: ${String(error)}`)
            }
        }
        this.cancelHandlers.clear()
    }
}
