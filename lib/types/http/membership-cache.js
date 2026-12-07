/**
 * Content-keyed TTL cache for the collection memberships the panel asks about one at a time. Zhihu
 * reports whether a collection holds a row only per collection, so an uncached menu opening spends one
 * request per collection; this keeps those answers while they are fresh.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/membership-cache
 */
/** Character no kind, id, or collection id contains, so two keys never collide. */
const SEPARATOR = String.fromCharCode(0);
/**
 * A cache that answers a repeated membership question from memory. Only an answer Zhihu gave is
 * stored, so a refused request leaves the collection to be asked again.
 */
export class ZhihuMembershipCache {
    options;
    entries = new Map();
    constructor(options) {
        this.options = options;
    }
    /**
     * Answer one membership question, while its entry is fresh.
     * @param request - the row the menu asks about.
     * @param collectionId - the collection to ask about.
     * @returns whether that collection held the row, or undefined when nothing fresh is stored.
     */
    peek(request, collectionId) {
        const key = membershipKey(request.kind, request.id, collectionId);
        const entry = this.entries.get(key);
        if (entry === undefined)
            return undefined;
        if (this.options.clock.now() - entry.storedAt < this.options.ttlMs)
            return entry.held;
        this.entries.delete(key);
        return undefined;
    }
    /**
     * Store one answer, dropping every entry whose lifetime has elapsed first so that rows the reader
     * never reopens do not accumulate for the life of the plugin mount.
     * @param request - the row the answer is about.
     * @param collectionId - the collection that answered.
     * @param held - whether it held the row.
     */
    remember(request, collectionId, held) {
        this.prune();
        this.entries.set(membershipKey(request.kind, request.id, collectionId), { storedAt: this.options.clock.now(), held });
    }
    /**
     * Drop every answer about one row. Filing it into a collection, or taking it out, changes what the
     * next menu opening has to show.
     * @param kind - which kind of content changed.
     * @param id - lossless decimal content id.
     */
    forget(kind, id) {
        const prefix = kind + SEPARATOR + id + SEPARATOR;
        for (const key of this.entries.keys()) {
            if (key.startsWith(prefix))
                this.entries.delete(key);
        }
    }
    /** Drop every entry whose lifetime has elapsed. */
    prune() {
        const now = this.options.clock.now();
        for (const [key, entry] of this.entries) {
            if (now - entry.storedAt >= this.options.ttlMs)
                this.entries.delete(key);
        }
    }
}
/**
 * Build the key one membership answer is stored under.
 * @param kind - content kind the row links to.
 * @param id - lossless content id.
 * @param collectionId - the collection that answered.
 * @returns the cache key.
 */
function membershipKey(kind, id, collectionId) {
    return kind + SEPARATOR + id + SEPARATOR + collectionId;
}
//# sourceMappingURL=membership-cache.js.map