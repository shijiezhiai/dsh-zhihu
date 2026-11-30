/**
 * Durable baselines for `zhihu_watch`: the ids one keyword lane reported at
 * its last read, kept in a Host storage domain so a restart does not re-arm
 * every check as a fresh baseline.
 * @module @deepseek-ai/dsh-zhihu-plugin/tool/watch-baselines
 */
import type { Context } from '@deepseek-ai/cordis';
/** Baselines one Host keeps for the keywords its Sessions watch. */
export interface ZhihuWatchBaselines {
    /**
     * Ids the keyword carried at the last read.
     * @param key - baseline key of one Session and one keyword.
     * @returns the remembered ids, or `undefined` when the keyword was never read.
     */
    read(key: string): readonly string[] | undefined;
    /**
     * Remember the ids the lane carried at this read.
     * @param key - baseline key of one Session and one keyword.
     * @param ids - the lane's entry ids, in lane order.
     */
    write(key: string, ids: readonly string[]): void;
    /**
     * Forget a keyword's ids, so its next read starts a fresh baseline.
     * @param key - baseline key of one Session and one keyword.
     */
    forget(key: string): void;
    /** Release the domain, draining the writes already queued. */
    close(): Promise<void>;
}
/**
 * Open the baseline store of one Host.
 *
 * The keywords survive a restart only where the composition mounts the storage
 * domain facility; without it — or when the domain fails to open — the
 * baselines stay in memory for the life of the process, which is the behavior
 * every check had before the domain existed.
 * @param ctx - context possibly providing `storageDomain`.
 * @returns the baseline store, opened over the domain when one is mounted.
 */
export declare function openZhihuWatchBaselines(ctx: Context): Promise<ZhihuWatchBaselines>;
//# sourceMappingURL=watch-baselines.d.ts.map