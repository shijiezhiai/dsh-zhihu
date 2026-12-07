/**
 * System time source for the HTTP client.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/clock
 */
/** Wall-clock milliseconds plus a real timer; tests inject a deterministic clock instead. */
export const systemClock = {
    now: () => Date.now(),
    sleep: ms => new Promise((resolve) => {
        setTimeout(resolve, ms);
    }),
};
//# sourceMappingURL=clock.js.map