/**
 * Content-keyed TTL cache for read results. A body fetched once is served from memory until its
 * lifetime elapses, so reopening a row costs neither an upstream request nor a re-render.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/content-cache
 */
import type { ZhihuReadKind, ZhihuReadRequest, ZhihuReadResult } from '../service/index.ts';
import type { ZhihuClock } from './types.ts';
/** Construction inputs for {@link ZhihuContentCache}. */
export interface ZhihuContentCacheOptions {
    /** Time source for an entry's lifetime; injected so tests never wait. */
    readonly clock: ZhihuClock;
    /** How long one read result stays usable, in milliseconds. */
    readonly ttlMs: number;
}
/**
 * A cache that answers a repeated read of one content from memory. A failed read stores nothing, so
 * the next attempt reaches Zhihu again.
 */
export declare class ZhihuContentCache {
    private readonly options;
    private readonly entries;
    constructor(options: ZhihuContentCacheOptions);
    /**
     * Answer one stored read, while its entry is fresh.
     * @param request - the content to look up, keyed by kind, id, and a question's answer count.
     * @returns the stored result, or undefined when nothing fresh is stored for it.
     */
    get(request: ZhihuReadRequest): ZhihuReadResult | undefined;
    /**
     * Store one read result, dropping every entry whose lifetime has elapsed first so that contents
     * the reader never reopens do not accumulate for the life of the plugin mount.
     * @param request - the content the result answers.
     * @param result - the result to serve for it.
     */
    set(request: ZhihuReadRequest, result: ZhihuReadResult): void;
    /**
     * Drop every stored read of one content. A vote or a collection change alters a field the read
     * reports, so the copy on hand is no longer what a fresh read would say.
     * @param kind - which kind of content changed.
     * @param id - lossless decimal content id.
     */
    forget(kind: ZhihuReadKind, id: string): void;
    /** Drop every entry whose lifetime has elapsed. */
    private prune;
}
//# sourceMappingURL=content-cache.d.ts.map