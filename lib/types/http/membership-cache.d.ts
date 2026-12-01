/**
 * Content-keyed TTL cache for the collection memberships the panel asks about one at a time. Zhihu
 * reports whether a collection holds a row only per collection, so an uncached menu opening spends one
 * request per collection; this keeps those answers while they are fresh.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/membership-cache
 */
import type { ZhihuHeldRequest, ZhihuReadKind } from '../service/index.ts';
import type { ZhihuClock } from './types.ts';
/** Construction inputs for {@link ZhihuMembershipCache}. */
export interface ZhihuMembershipCacheOptions {
    /** Time source for an answer's lifetime; injected so tests never wait. */
    readonly clock: ZhihuClock;
    /** How long one answer stays usable, in milliseconds. */
    readonly ttlMs: number;
}
/**
 * A cache that answers a repeated membership question from memory. Only an answer Zhihu gave is
 * stored, so a refused request leaves the collection to be asked again.
 */
export declare class ZhihuMembershipCache {
    private readonly options;
    private readonly entries;
    constructor(options: ZhihuMembershipCacheOptions);
    /**
     * Answer one membership question, while its entry is fresh.
     * @param request - the row the menu asks about.
     * @param collectionId - the collection to ask about.
     * @returns whether that collection held the row, or undefined when nothing fresh is stored.
     */
    peek(request: ZhihuHeldRequest, collectionId: string): boolean | undefined;
    /**
     * Store one answer, dropping every entry whose lifetime has elapsed first so that rows the reader
     * never reopens do not accumulate for the life of the plugin mount.
     * @param request - the row the answer is about.
     * @param collectionId - the collection that answered.
     * @param held - whether it held the row.
     */
    remember(request: ZhihuHeldRequest, collectionId: string, held: boolean): void;
    /**
     * Drop every answer about one row. Filing it into a collection, or taking it out, changes what the
     * next menu opening has to show.
     * @param kind - which kind of content changed.
     * @param id - lossless decimal content id.
     */
    forget(kind: ZhihuReadKind, id: string): void;
    /** Drop every entry whose lifetime has elapsed. */
    private prune;
}
//# sourceMappingURL=membership-cache.d.ts.map