/**
 * The page fields two machines share through the reader's vault, and the marker that orders the
 * two copies. Loaded rows and search hits stay on the machine that read them.
 */
import type {
  ZhihuSyncDiscussion, ZhihuSyncDocument, ZhihuSyncMove, ZhihuSyncState, ZhihuSyncTopic,
  ZhihuSyncTurn,
} from '@deepseek-ai/dsh-zhihu-plugin/types'
import type { ZhihuPageState } from './zhihu-page-store.ts'
import { zhihuActiveTopic, zhihuTopics } from './zhihu-page-store.ts'

/** Browser key holding the write instant of the copy this machine last read or wrote. */
const SYNC_MARKER_KEY = 'dsh.zhihu.page.v1.sync'

/** Wait after the last change before the shared page is written, so one scroll writes once. */
export const SYNC_PUSH_DELAY = 1_000

/** Format this Client writes; the Host refuses any other one. */
const DOCUMENT_VERSION = 1

/** Turns one discussion contributes, so a long conversation does not grow the shared document. */
export const SYNC_TURNS = 20

/** Characters one turn contributes; a longer one is cut at the end. */
export const SYNC_TURN_CHARS = 4_000

/**
 * Collect the fields one page contributes to the copy two machines share.
 * @param state - the page's persisted state.
 * @returns the fields, with this page's defaults filled in.
 */
export function zhihuSyncedState(state: ZhihuPageState): ZhihuSyncState {
  const moves: Record<string, Readonly<Record<string, ZhihuSyncMove>>> = {}
  for (const [lane, laneMoves] of Object.entries(state.moves ?? {})) moves[lane] = laneMoves
  const activeTopic = zhihuActiveTopic(state)
  return {
    tab: state.tab,
    topic: state.topic ?? '',
    density: state.density ?? 'comfortable',
    scrollTop: state.scrollTop,
    discussions: sharedDiscussions(state.discussions ?? {}),
    moves,
    topics: watchedTopics(state),
    ...(activeTopic === undefined ? {} : { activeTopic }),
    ...(state.reading === undefined ? {} : { reading: state.reading }),
  }
}

/**
 * Collect the keyword tabs one page watches, without the rows they hold: a tab reaches the other
 * machine as the keyword and the order it was read in, and that machine reads its own rows.
 * @param state - the page's persisted state.
 * @returns the tabs, oldest first.
 */
function watchedTopics(state: ZhihuPageState): readonly ZhihuSyncTopic[] {
  return zhihuTopics(state).map(tab => ({
    topic: tab.topic,
    ...(tab.sort === undefined ? {} : { sort: tab.sort }),
    ...(tab.timeWindow === undefined ? {} : { timeWindow: tab.timeWindow }),
  }))
}

/**
 * Cut the turns one discussion contributes to the shared document.
 * @param turns - every turn the discussion settled.
 * @returns the last few turns, each cut at the turn limit.
 */
function sharedTurns(turns: readonly ZhihuSyncTurn[]): readonly ZhihuSyncTurn[] {
  return turns.slice(-SYNC_TURNS).map(turn => ({ role: turn.role, text: turn.text.slice(0, SYNC_TURN_CHARS) }))
}

/**
 * Carry each discussion with the turns the other machine needs, bounded by the shared limits.
 * @param discussions - every discussion the page remembers.
 * @returns the discussions as the shared document holds them.
 */
function sharedDiscussions(
  discussions: Readonly<Record<string, ZhihuSyncDiscussion | string>>,
): Readonly<Record<string, ZhihuSyncDiscussion | string>> {
  const shared: Record<string, ZhihuSyncDiscussion | string> = {}
  for (const [key, record] of Object.entries(discussions)) {
    shared[key] = typeof record === 'string'
      ? record
      : { ...record, ...(record.turns === undefined ? {} : { turns: sharedTurns(record.turns) }) }
  }
  return shared
}

/** Tell whether two shared values say the same thing; the merge decides field by field. */
function sameShared(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

/**
 * Tell whether this page's value for one field wins over the copy the vault holds: a field this
 * page changed since both machines last agreed wins, and so does one it holds with no copy yet.
 * @param ours - the value this page holds, or undefined when it holds none.
 * @param agreed - the value the copy both machines last agreed on held.
 * @param settled - true when that copy exists to compare against.
 * @returns true when the merged page keeps this page's value.
 */
function oursWins(ours: unknown, agreed: unknown, settled: boolean): boolean {
  if (!settled) return ours !== undefined
  return !sameShared(ours, agreed)
}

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
export function zhihuMergedState(
  base: ZhihuSyncState | undefined,
  ours: ZhihuSyncState,
  theirs: ZhihuSyncState,
): ZhihuSyncState {
  const settled = base !== undefined
  const kept = <T>(our: T, their: T, agreed: T | undefined): T =>
    (oursWins(our, agreed, settled) ? our : their)

  const agreedDiscussions = base?.discussions ?? {}
  const discussions: Record<string, ZhihuSyncDiscussion | string> = {}
  for (const key of new Set([...Object.keys(ours.discussions), ...Object.keys(theirs.discussions)])) {
    const chosen = kept(ours.discussions[key], theirs.discussions[key], agreedDiscussions[key])
    if (chosen !== undefined) discussions[key] = chosen
  }

  // One lane's moves are one snapshot of the read that produced them, so the lane is the entry.
  const agreedMoves = base?.moves ?? {}
  const moves: Record<string, Readonly<Record<string, ZhihuSyncMove>>> = {}
  for (const lane of new Set([...Object.keys(ours.moves), ...Object.keys(theirs.moves)])) {
    const chosen = kept(ours.moves[lane], theirs.moves[lane], agreedMoves[lane])
    if (chosen !== undefined) moves[lane] = chosen
  }

  const ourTopics = ours.topics ?? []
  const theirTopics = theirs.topics ?? []
  const agreedTopics = new Map((base?.topics ?? []).map(tab => [tab.topic, tab]))
  const byTopic = new Map(theirTopics.map(tab => [tab.topic, tab]))
  const topics: ZhihuSyncTopic[] = []
  for (const tab of ourTopics) {
    const chosen = kept(tab, byTopic.get(tab.topic), agreedTopics.get(tab.topic))
    if (chosen !== undefined) topics.push(chosen)
  }
  // A tab the other machine opened joins after the tab that precedes it there; a tab this page
  // closed stays closed.
  for (const tab of theirTopics) {
    if (ourTopics.some(known => known.topic === tab.topic)) continue
    if (settled && agreedTopics.has(tab.topic)) continue
    let at = 0
    for (const earlier of theirTopics) {
      if (earlier.topic === tab.topic) break
      const index = topics.findIndex(known => known.topic === earlier.topic)
      if (index >= 0) at = index + 1
    }
    topics.splice(at, 0, tab)
  }

  const activeTopic = kept(ours.activeTopic, theirs.activeTopic, base?.activeTopic)
  const reading = kept(ours.reading, theirs.reading, base?.reading)
  return {
    tab: kept(ours.tab, theirs.tab, base?.tab),
    topic: kept(ours.topic, theirs.topic, base?.topic),
    density: kept(ours.density, theirs.density, base?.density),
    scrollTop: kept(ours.scrollTop, theirs.scrollTop, base?.scrollTop),
    discussions,
    moves,
    topics,
    ...(activeTopic === undefined ? {} : { activeTopic }),
    ...(reading === undefined ? {} : { reading }),
  }
}

/**
 * Write a shared state as JSON.
 * @param state - fields two machines share.
 * @returns the JSON the vault holds.
 */
export function zhihuSyncJson(state: ZhihuSyncState): string {
  return JSON.stringify(state)
}

/**
 * Tell whether two shared states say the same thing, so a selection keeps one identity.
 * @param left - one shared state.
 * @param right - the other shared state.
 * @returns true when both name the same page.
 */
export function zhihuSyncEqual(left: ZhihuSyncState, right: ZhihuSyncState): boolean {
  return zhihuSyncJson(left) === zhihuSyncJson(right)
}

/**
 * Build the document the vault keeps.
 * @param state - fields two machines share.
 * @param savedAt - ISO instant of the write.
 * @returns the document to store.
 */
export function zhihuSyncDocument(state: ZhihuSyncState, savedAt: string): ZhihuSyncDocument {
  return { version: DOCUMENT_VERSION, savedAt, state }
}

/**
 * Tell whether a stored document is newer than the copy this machine last read or wrote.
 * @param document - document read from the vault.
 * @param marker - write instant this machine last saw, or undefined when it has seen none.
 * @returns true when the stored document wins.
 */
export function zhihuSyncIsNewer(document: ZhihuSyncDocument, marker: string | undefined): boolean {
  if (marker === undefined) return true
  return Date.parse(document.savedAt) > Date.parse(marker)
}

/**
 * Read the write instant this machine last saw.
 * @returns the ISO instant, or undefined when no marker is stored or it cannot be read.
 */
export function readSyncMarker(): string | undefined {
  try {
    const stored = localStorage.getItem(SYNC_MARKER_KEY)
    if (stored === null) return undefined
    const value: unknown = JSON.parse(stored)
    if (typeof value !== 'object' || value === null || !('savedAt' in value)) return undefined
    return typeof value.savedAt === 'string' ? value.savedAt : undefined
  } catch {
    // A browser that refuses storage, or a marker it cannot parse, leaves the documents to order
    // themselves on the next read.
    return undefined
  }
}

/**
 * Record the write instant of the copy this machine last read or wrote.
 * @param savedAt - ISO instant of that write.
 */
export function writeSyncMarker(savedAt: string): void {
  try {
    localStorage.setItem(SYNC_MARKER_KEY, JSON.stringify({ savedAt }))
  } catch {
    // A browser that refuses storage costs one redundant vault write, and nothing else.
  }
}
