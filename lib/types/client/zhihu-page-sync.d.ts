/**
 * The page fields two machines share through the reader's vault, and the marker that orders the
 * two copies. Loaded rows and search hits stay on the machine that read them.
 */
import type { ZhihuSyncDocument, ZhihuSyncState } from '@deepseek-ai/dsh-zhihu-plugin/types';
import type { ZhihuPageState } from './zhihu-page-store.ts';
/** Wait after the last change before the shared page is written, so one scroll writes once. */
export declare const SYNC_PUSH_DELAY = 1000;
/** Turns one discussion contributes, so a long conversation does not grow the shared document. */
export declare const SYNC_TURNS = 20;
/** Characters one turn contributes; a longer one is cut at the end. */
export declare const SYNC_TURN_CHARS = 4000;
/**
 * Collect the fields one page contributes to the copy two machines share.
 * @param state - the page's persisted state.
 * @returns the fields, with this page's defaults filled in.
 */
export declare function zhihuSyncedState(state: ZhihuPageState): ZhihuSyncState;
/**
 * Merge the page this machine holds into the copy the vault holds, field by field, so a change made
 * on either machine since the two last agreed survives the other machine's write. Discussions and
 * each lane's moves merge entry by entry; a scalar keeps this page's value when this page changed
 * it, and the vault's otherwise.
 * @param base - the copy both machines last agreed on, or undefined when they agreed on none.
 * @param ours - the fields this page holds.
 * @param theirs - the fields the vault holds now.
 * @returns the fields both machines keep.
 */
export declare function zhihuMergedState(base: ZhihuSyncState | undefined, ours: ZhihuSyncState, theirs: ZhihuSyncState): ZhihuSyncState;
/**
 * Write a shared state as JSON.
 * @param state - fields two machines share.
 * @returns the JSON the vault holds.
 */
export declare function zhihuSyncJson(state: ZhihuSyncState): string;
/**
 * Tell whether two shared states say the same thing, so a selection keeps one identity.
 * @param left - one shared state.
 * @param right - the other shared state.
 * @returns true when both name the same page.
 */
export declare function zhihuSyncEqual(left: ZhihuSyncState, right: ZhihuSyncState): boolean;
/**
 * Build the document the vault keeps.
 * @param state - fields two machines share.
 * @param savedAt - ISO instant of the write.
 * @returns the document to store.
 */
export declare function zhihuSyncDocument(state: ZhihuSyncState, savedAt: string): ZhihuSyncDocument;
/**
 * Tell whether a stored document is newer than the copy this machine last read or wrote.
 * @param document - document read from the vault.
 * @param marker - write instant this machine last saw, or undefined when it has seen none.
 * @returns true when the stored document wins.
 */
export declare function zhihuSyncIsNewer(document: ZhihuSyncDocument, marker: string | undefined): boolean;
/**
 * Read the write instant this machine last saw.
 * @returns the ISO instant, or undefined when no marker is stored or it cannot be read.
 */
export declare function readSyncMarker(): string | undefined;
/**
 * Record the write instant of the copy this machine last read or wrote.
 * @param savedAt - ISO instant of that write.
 */
export declare function writeSyncMarker(savedAt: string): void;
//# sourceMappingURL=zhihu-page-sync.d.ts.map