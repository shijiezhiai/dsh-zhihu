/**
 * Request-keyed TTL cache for the Zhihu transport. Two reads of the same lane inside one lifetime
 * answer from memory, so reopening a panel costs no upstream request. Failures are never stored.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/cache
 */
/**
 * A transport that answers a repeated URL from memory until its entry expires. Two identical
 * concurrent misses each reach Zhihu, because a request in flight is not yet an entry.
 */
export class ZhihuCachedTransport {
    options;
    entries = new Map();
    constructor(options) {
        this.options = options;
    }
    /**
     * Answer one GET, from memory while its entry is fresh.
     * @param url - absolute request URL, which is also the cache key.
     * @param signal - cancellation of the request this call misses into.
     * @returns the parsed body.
     */
    async get(url, signal) {
        const entry = this.entries.get(url);
        if (entry !== undefined) {
            if (this.options.clock.now() - entry.storedAt < this.options.ttlMs)
                return entry.body;
            this.entries.delete(url);
        }
        const body = await this.options.inner.get(url, signal);
        this.prune();
        this.entries.set(url, { storedAt: this.options.clock.now(), body });
        return body;
    }
    /**
     * Send one write straight through: a POST answers what its body asks for, so no earlier GET of the
     * same URL may stand in for it.
     * @param url - absolute request URL.
     * @param body - JSON request body, or `undefined` to send none.
     * @param signal - cancellation of the call.
     * @returns the parsed body.
     */
    async post(url, body, signal) {
        return await this.options.inner.post(url, body, signal);
    }
    /**
     * Send one delete straight through, for the same reason a POST bypasses the cache.
     * @param url - absolute request URL.
     * @param signal - cancellation of the call.
     * @returns the parsed body.
     */
    async delete(url, signal) {
        return await this.options.inner.delete(url, signal);
    }
    /**
     * Drop every entry whose lifetime has elapsed. Called before a store so that keys a caller never
     * re-requests do not accumulate for the life of the plugin mount.
     */
    prune() {
        const now = this.options.clock.now();
        for (const [url, entry] of this.entries) {
            if (now - entry.storedAt >= this.options.ttlMs)
                this.entries.delete(url);
        }
    }
}
//# sourceMappingURL=cache.js.map