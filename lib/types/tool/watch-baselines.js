/**
 * Durable baselines for `zhihu_watch`: the ids one keyword lane reported at
 * its last read, kept in a Host storage domain so a restart does not re-arm
 * every check as a fresh baseline.
 * @module @deepseek-ai/dsh-zhihu-plugin/tool/watch-baselines
 */
/** Domain holding the keyword baselines; its name is also the backend unit name. */
const DOMAIN_NAME = 'zhihu_watch';
/**
 * Declare the baseline domain.
 *
 * Records are keyed by `${sessionId}\u0000${keyword}` and the `single` layout
 * keeps record keys opaque, so a keyword needs no encoding. Zod is loaded
 * here rather than at module scope: the domain only opens where the storage
 * domain service is mounted, which is also where the schema library is
 * installed, so a profile without either still loads this plugin.
 * @returns the domain declaration.
 */
async function baselineDomain() {
    const { z } = await import('zod');
    return {
        name: DOMAIN_NAME,
        version: 1,
        tables: { baselines: { valueSchema: z.object({ ids: z.array(z.string()) }) } },
    };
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
export async function openZhihuWatchBaselines(ctx) {
    const remembered = new Map();
    const facility = ctx.get('storageDomain');
    if (facility === undefined)
        return memoryBaselines(remembered);
    const domain = await baselineDomain()
        .then(async (spec) => await facility.open(spec))
        .catch((error) => {
        ctx.logger.warn(`zhihu_watch: keeping baselines in memory: ${String(error)}`);
        return undefined;
    });
    if (domain === undefined)
        return memoryBaselines(remembered);
    const table = domain.table('baselines');
    const unsaved = (error) => {
        ctx.logger.warn(`zhihu_watch: could not save one keyword baseline: ${String(error)}`);
    };
    for (const [key, value] of table.entries())
        remembered.set(key, value.ids);
    return {
        read: key => remembered.get(key),
        write: (key, ids) => {
            remembered.set(key, ids);
            void table.put(key, { ids: [...ids] }).catch(unsaved);
        },
        forget: (key) => {
            remembered.delete(key);
            void table.delete(key).catch(unsaved);
        },
        close: async () => {
            await domain.close().catch((error) => {
                ctx.logger.warn(`zhihu_watch: closing the baseline domain failed: ${String(error)}`);
            });
        },
    };
}
/**
 * Keep baselines for the life of the process only.
 * @param remembered - ids already read or written.
 * @returns the memory-backed store.
 */
function memoryBaselines(remembered) {
    return {
        read: key => remembered.get(key),
        write: (key, ids) => { remembered.set(key, ids); },
        forget: (key) => { remembered.delete(key); },
        close: () => Promise.resolve(),
    };
}
//# sourceMappingURL=watch-baselines.js.map