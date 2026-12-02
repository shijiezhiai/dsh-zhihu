/**
 * Persisted reading state of the Zhihu page: the lane on screen, the pages every lane has loaded,
 * the search text with its results, and where the list was left.
 *
 * Only settled content lives here. A request in flight, a continuation in progress and a refusal
 * stay in the component that issues them, so a reopened page restores what the reader had and
 * never revives an error or asks for a page on its own.
 */
import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-store'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type {
  ZhihuFeedRow,
  ZhihuFeedSort,
  ZhihuFeedTimeWindow,
  ZhihuSyncDiscussion,
  ZhihuSyncMove,
  ZhihuSyncState,
  ZhihuSyncTurn,
} from '@deepseek-ai/dsh-zhihu-plugin/types'
import type { ZhihuQuoteSource } from './zhihu-quote.ts'
import { zhihuRowKey } from './zhihu-row-key.ts'

/** The lanes the page pages through the feed Remote. */
export type ZhihuFeedTab = 'recommend' | 'hot' | 'follow' | 'topic'

/** Every lane the page switches between. */
export type ZhihuPageTab = ZhihuFeedTab | 'search'

/** How much room one row of a list takes, and how many lines of its excerpt it shows. */
export type ZhihuPageDensity = 'compact' | 'comfortable'

/** One lane's loaded rows and the token that continues them; an empty cursor means nothing follows. */
export interface ZhihuPageLane {
  rows: readonly ZhihuFeedRow[]
  cursor: string
}

/** One search the page keeps open, with the hits that answered it. */
export interface ZhihuSearchTab {
  /** The text that produced the hits, which also names the tab. */
  readonly query: string
  /** The hits as this search left them. */
  readonly lane: ZhihuPageLane
}

/** How many searches the page keeps, so a long reading session does not grow the stored state. */
export const ZHIHU_SEARCH_TABS = 8

/** One keyword the page watches, with the rows that answered it and the order they were read in. */
export interface ZhihuTopicTab {
  /** The keyword that produced the rows, which also names the tab. */
  readonly topic: string
  /** The order its rows were listed in; absent keeps Zhihu's own relevance order. */
  readonly sort?: ZhihuFeedSort
  /** How far back the read reached; absent keeps entries of every age. */
  readonly timeWindow?: ZhihuFeedTimeWindow
  /** The rows as that read left them. */
  readonly lane: ZhihuPageLane
}

/** How many keywords the page keeps, so a long watching session does not grow the stored state. */
export const ZHIHU_TOPIC_TABS = 8

/** The row the page shows on its own, with how far into its body the reader got. */
export interface ZhihuPageReading {
  /** The row the reader opened. */
  readonly row: ZhihuFeedRow
  /** Vertical offset of that row's body, so a reopened page resumes the paragraph they left. */
  readonly offset: number
}

/** How one row moved when its lane was read, measured against that lane's previous read. */
export type ZhihuRankMove = ZhihuSyncMove

/** One row's discussion, as the page lists it again after a reload. */
export interface ZhihuDiscussionEntry {
  /** The Session the discussion runs in. */
  readonly sessionId: SessionId
  /** The row as it was when the discussion opened, so the list reopens the same item. */
  readonly row: ZhihuFeedRow
  /**
   * Every item a comparison quotes, when the discussion compares several; absent for a discussion
   * about one row, which {@link row} already names.
   */
  readonly rows?: readonly ZhihuFeedRow[]
  /** When the discussion was last opened, in milliseconds since the epoch. */
  readonly openedAt: number
  /** The first line of the last answer the reader left it at, when one settled. */
  readonly lastLine?: string
  /**
   * The turns the discussion settled, so the row's conclusion outlives the Session: another machine
   * reads it out of the shared page, and a note filed here files it again.
   */
  readonly turns?: readonly ZhihuSyncTurn[]
}

/**
 * One discussion as persisted: the entry, or the Session id alone that a state written before the
 * page listed discussions carries.
 */
export type ZhihuDiscussionRecord = ZhihuDiscussionEntry | string

/**
 * Read back the entry a persisted discussion carries.
 * @param record - one discussion as the store holds it.
 * @returns the entry, or undefined for the Session id alone a legacy state wrote.
 */
export function zhihuDiscussionEntry(record: ZhihuDiscussionRecord | undefined): ZhihuDiscussionEntry | undefined {
  if (record === undefined || typeof record === 'string') return undefined
  return record
}

/**
 * Read the turns a persisted discussion already settled.
 * @param record - one discussion as the store holds it.
 * @returns its turns, empty when nothing was filed or the state predates them.
 */
export function zhihuDiscussionTurns(record: ZhihuDiscussionRecord | undefined): readonly ZhihuSyncTurn[] {
  return zhihuDiscussionEntry(record)?.turns ?? []
}

/**
 * Count the turns the end of one transcript and the start of another share.
 * @param kept - the turns a discussion already settled.
 * @param incoming - the turns a Session holds.
 * @returns how many turns overlap, so joining them names each turn once.
 */
function overlapTurns(kept: readonly ZhihuSyncTurn[], incoming: readonly ZhihuSyncTurn[]): number {
  const most = Math.min(kept.length, incoming.length)
  for (let size = most; size > 0; size -= 1) {
    const tail = kept.slice(kept.length - size)
    const shared = tail.every((turn, index) => {
      const other = incoming[index]
      return other !== undefined && other.role === turn.role && other.text === turn.text
    })
    if (shared) return size
  }
  return 0
}

/**
 * Join the turns a Session holds to the ones a discussion already settled.
 * @param kept - the turns the store holds for that row, possibly carried from another machine.
 * @param incoming - the turns the Session this machine holds reports.
 * @returns every turn in order, each named once as that Session grows.
 */
export function zhihuMergedTurns(
  kept: readonly ZhihuSyncTurn[],
  incoming: readonly ZhihuSyncTurn[],
): readonly ZhihuSyncTurn[] {
  return [...kept, ...incoming.slice(overlapTurns(kept, incoming))]
}

/**
 * Read the turns of a shared discussion that this machine's Session says nothing about.
 * @param kept - the turns the store holds for that row.
 * @param live - the turns the Session this machine holds reports.
 * @returns the conclusion another machine reached, empty when this one holds all of it.
 */
export function zhihuCarriedTurns(
  kept: readonly ZhihuSyncTurn[],
  live: readonly ZhihuSyncTurn[],
): readonly ZhihuSyncTurn[] {
  return kept.slice(0, kept.length - overlapTurns(kept, live))
}

/**
 * Read the Session one persisted discussion runs in.
 * @param record - one discussion as the store holds it.
 * @returns its Session, or undefined when the row has no discussion.
 */
export function zhihuDiscussionSession(record: ZhihuDiscussionRecord | undefined): SessionId | undefined {
  if (record === undefined) return undefined
  return typeof record === 'string' ? record as SessionId : record.sessionId
}

/** The lanes the page pages through the feed Remote, in the order state takes them over. */
const FEED_TABS: readonly ZhihuFeedTab[] = ['recommend', 'hot', 'follow', 'topic']

/**
 * Take over the discussions another machine recorded, keeping each one's Session.
 * @param discussions - shared discussions, or the bare Session id a legacy copy wrote.
 * @returns the records this store holds.
 */
function adoptedDiscussions(
  discussions: Readonly<Record<string, ZhihuSyncDiscussion | string>>,
): Record<string, ZhihuDiscussionRecord> {
  const records: Record<string, ZhihuDiscussionRecord> = {}
  for (const [key, record] of Object.entries(discussions)) {
    records[key] = typeof record === 'string'
      ? record
      : { ...record, sessionId: record.sessionId as SessionId }
  }
  return records
}

/**
 * Keep the lane moves another machine recorded for the lanes this page pages through.
 * @param moves - shared moves, keyed by lane and then by row key.
 * @returns the moves of the feed lanes.
 */
function adoptedMoves(
  moves: ZhihuSyncState['moves'],
): Partial<Record<ZhihuFeedTab, Readonly<Record<string, ZhihuRankMove>>>> {
  const lanes: Partial<Record<ZhihuFeedTab, Readonly<Record<string, ZhihuRankMove>>>> = {}
  for (const lane of FEED_TABS) {
    const laneMoves = moves[lane]
    if (laneMoves !== undefined) lanes[lane] = laneMoves
  }
  return lanes
}

/** The page's persisted state. */
export interface ZhihuPageState {
  /** The lane on screen. */
  tab: ZhihuPageTab
  /** The search text the input shows. */
  query: string
  /**
   * The keyword the topic input shows.
   * A state persisted before topic lanes existed restores without the field, so readers default it.
   */
  topic?: string
  /**
   * The keyword whose rows are on screen; absent when the reader submitted none.
   * A state persisted before topic tabs existed restores without the field, so readers go through
   * {@link zhihuTopics}.
   */
  activeTopic?: string
  /**
   * The keywords the page watches, oldest first, so a second keyword adds a tab instead of
   * replacing the rows of the first.
   * A state persisted before topic tabs existed restores without the field, so readers go through
   * {@link zhihuTopics}.
   */
  topics?: readonly ZhihuTopicTab[]
  /**
   * Order the one topic lane of a state persisted before topic tabs existed listed its rows in.
   * Read it through {@link zhihuTopics}, which folds it into its own tab.
   */
  topicSort?: ZhihuFeedSort
  /**
   * How far back that lane reached; absent keeps entries of every age.
   * Read it through {@link zhihuTopics}, which folds it into its own tab.
   */
  topicWindow?: ZhihuFeedTimeWindow
  /**
   * The loaded content of each feed lane. A state persisted before topic lanes existed restores
   * without one, so readers go through {@link zhihuLane}.
   */
  feeds: Partial<Record<ZhihuFeedTab, ZhihuPageLane>>
  /**
   * The searches the page keeps, oldest first, so a second search adds a tab instead of replacing
   * the hits of the first.
   * A state persisted before search tabs existed restores without the field, so readers go through
   * {@link zhihuSearches}.
   */
  searches?: readonly ZhihuSearchTab[]
  /** The search whose hits are on screen; absent when the reader ran none. */
  activeSearch?: string
  /**
   * The one search lane of a state persisted before search tabs existed.
   * Read it through {@link zhihuSearches}, which folds it into its own tab.
   */
  search?: ZhihuPageLane
  /** Vertical offset of the list, so a reopened page resumes where the reader left it. */
  scrollTop: number
  /**
   * How tightly the lists pack their rows.
   * A state persisted before the density switch existed restores without the field, so readers default it.
   */
  density?: ZhihuPageDensity
  /**
   * The discussion each row holds, keyed by {@link zhihuRowKey}.
   * A state persisted before discussions existed restores without the field, so readers default it.
   */
  discussions?: Record<string, ZhihuDiscussionRecord>
  /**
   * How each row moved in the latest read of its lane, keyed by lane and then by {@link zhihuRowKey}.
   * Only a row that was new, climbed or fell carries an entry, so the field stays small and the
   * list marks nothing for a row that held its place or a lane read for the first time.
   * A state persisted before rank tracking existed restores without the field, so readers default it.
   */
  moves?: Partial<Record<ZhihuFeedTab, Readonly<Record<string, ZhihuRankMove>>>>
  /**
   * The passages collected for the next discussion, in the order the reader added them, each
   * grouped under the row it was read in.
   * A state persisted before comparisons existed restores without the field, so readers default it.
   */
  comparison?: readonly ZhihuQuoteSource[]
  /**
   * The row the reader left open and how far into its body they had read, so the page reopens on it
   * instead of the list.
   * A state persisted before an opened row was kept restores without the field, so readers default it.
   */
  reading?: ZhihuPageReading
}

/** The page store's write set. A type alias, not an interface, so it satisfies `ActionsDecl`'s index signature. */
export type ZhihuPageActions = {
  /**
   * Show one lane.
   * @param draft - the current state.
   * @param tab - the lane to show.
   */
  show(draft: ZhihuPageState, tab: ZhihuPageTab): void
  /**
   * Record the search text the reader is editing.
   * @param draft - the current state.
   * @param query - the text the input now shows.
   */
  typed(draft: ZhihuPageState, query: string): void
  /**
   * Record the keyword the reader is watching.
   * @param draft - the current state.
   * @param topic - the text the topic input now shows.
   */
  topicTyped(draft: ZhihuPageState, topic: string): void
  /**
   * Open a keyword tab, or the one a repeated keyword already named, and show it.
   * @param draft - the current state.
   * @param topic - the keyword the reader submitted.
   */
  topicOpened(draft: ZhihuPageState, topic: string): void
  /**
   * Show one keyword tab the reader already has.
   * @param draft - the current state.
   * @param topic - the keyword to show.
   */
  topicShown(draft: ZhihuPageState, topic: string): void
  /**
   * Close one keyword tab, moving to a neighbour when the closed one was on screen.
   * @param draft - the current state.
   * @param topic - the keyword to stop watching.
   */
  topicClosed(draft: ZhihuPageState, topic: string): void
  /**
   * Record the order and the time window the reader picked for the keyword on screen.
   * @param draft - the current state.
   * @param sort - the order its rows are listed in.
   * @param timeWindow - how far back the lane reaches; undefined keeps every age.
   */
  topicOrdered(draft: ZhihuPageState, sort: ZhihuFeedSort, timeWindow: ZhihuFeedTimeWindow | undefined): void
  /**
   * Replace one keyword tab's rows with a first page.
   * @param draft - the current state.
   * @param topic - the keyword that answered.
   * @param lane - the rows and continuation of that page.
   */
  topicLoaded(draft: ZhihuPageState, topic: string, lane: ZhihuPageLane): void
  /**
   * Extend one keyword tab with a continuation page.
   * @param draft - the current state.
   * @param topic - the keyword that answered.
   * @param lane - the rows of the continuation and the token that follows them.
   */
  topicAppended(draft: ZhihuPageState, topic: string, lane: ZhihuPageLane): void
  /**
   * Open a search tab, or the one a repeated query already named, and show it.
   * @param draft - the current state.
   * @param query - the text the reader submitted.
   */
  searchOpened(draft: ZhihuPageState, query: string): void
  /**
   * Show one search tab the reader already has.
   * @param draft - the current state.
   * @param query - the search to show.
   */
  searchShown(draft: ZhihuPageState, query: string): void
  /**
   * Close one search tab, moving to a neighbour when the closed one was on screen.
   * @param draft - the current state.
   * @param query - the search to drop.
   */
  searchClosed(draft: ZhihuPageState, query: string): void
  /**
   * Replace one feed lane with a first page.
   * @param draft - the current state.
   * @param tab - the lane that answered.
   * @param lane - the rows and continuation of that page.
   */
  loaded(draft: ZhihuPageState, tab: ZhihuFeedTab, lane: ZhihuPageLane): void
  /**
   * Extend one feed lane with a continuation page.
   * @param draft - the current state.
   * @param tab - the lane that answered.
   * @param lane - the rows of the continuation and the token that follows them.
   */
  appended(draft: ZhihuPageState, tab: ZhihuFeedTab, lane: ZhihuPageLane): void
  /**
   * Replace one search tab's hits with a first page.
   * @param draft - the current state.
   * @param query - the search that answered.
   * @param lane - the rows and continuation of that page.
   */
  searchLoaded(draft: ZhihuPageState, query: string, lane: ZhihuPageLane): void
  /**
   * Extend one search tab with a continuation page.
   * @param draft - the current state.
   * @param query - the search that answered.
   * @param lane - the rows of the continuation and the token that follows them.
   */
  searchAppended(draft: ZhihuPageState, query: string, lane: ZhihuPageLane): void
  /**
   * Record where the list was left.
   * @param draft - the current state.
   * @param scrollTop - the list's vertical offset.
   */
  scrolled(draft: ZhihuPageState, scrollTop: number): void
  /**
   * Keep the row the page shows on its own, or forget it when the reader goes back to the list.
   * @param draft - the current state.
   * @param row - the row now on screen, or undefined when the list is.
   */
  readingOpened(draft: ZhihuPageState, row: ZhihuFeedRow | undefined): void
  /**
   * Record how far into the open row's body the reader got.
   * @param draft - the current state.
   * @param offset - the body's vertical offset.
   */
  readingScrolled(draft: ZhihuPageState, offset: number): void
  /**
   * Take over the page another machine left, so both machines read the same lane and the same row.
   * @param draft - the current state.
   * @param state - the fields the other machine shared.
   */
  adopted(draft: ZhihuPageState, state: ZhihuSyncState): void
  /**
   * Pack the lists tightly or roomily.
   * @param draft - the current state.
   * @param density - the density the reader picked.
   */
  densified(draft: ZhihuPageState, density: ZhihuPageDensity): void
  /**
   * Remember one row's discussion, keeping the line an earlier visit left it at.
   * @param draft - the current state.
   * @param key - the row's discussion key.
   * @param entry - the discussion as this visit opened it.
   */
  remember(draft: ZhihuPageState, key: string, entry: ZhihuDiscussionEntry): void
  /**
   * Record the turns one discussion settled, and the answer the reader left it at.
   * @param draft - the current state.
   * @param key - the row's discussion key.
   * @param line - the first line of its last answer, when one settled.
   * @param turns - the turns settled so far, which the shared page carries to the other machine.
   */
  noted(
    draft: ZhihuPageState,
    key: string,
    line: string | undefined,
    turns?: readonly ZhihuSyncTurn[],
  ): void
  /**
   * Drop one discussion from the page, once the Session it ran in was filed away.
   * @param draft - the current state.
   * @param key - the row's discussion key.
   */
  forgot(draft: ZhihuPageState, key: string): void
  /**
   * Replace the passages collected for the next discussion.
   * @param draft - the current state.
   * @param sources - the comparison as the page now holds it; empty clears the bar.
   */
  collected(draft: ZhihuPageState, sources: readonly ZhihuQuoteSource[]): void
}

/** The store handle the `main` registration declares and the page reads. */
export type ZhihuPageStore = EngineStoreHandle<ZhihuPageState, ZhihuPageActions>

/** One lane nobody has loaded yet. */
function emptyLane(): ZhihuPageLane {
  return { rows: [], cursor: '' }
}

/**
 * Read one lane of a stored page.
 * @param state - the page state.
 * @param tab - the lane to read.
 * @returns the stored lane, or an empty one when the state predates that lane.
 */
export function zhihuLane(state: ZhihuPageState, tab: ZhihuFeedTab): ZhihuPageLane {
  return state.feeds[tab] ?? emptyLane()
}

/**
 * Read the searches a stored page keeps from the fields that carry them.
 * @param searches - the tabs a state persisted with search tabs carries.
 * @param legacy - the single search lane of a state persisted before tabs existed.
 * @param query - the text that lane was run with.
 * @returns the tabs, oldest first; a lane that never answered keeps no tab at all.
 */
export function zhihuSearchTabs(
  searches: readonly ZhihuSearchTab[] | undefined,
  legacy: ZhihuPageLane | undefined,
  query: string,
): readonly ZhihuSearchTab[] {
  if (searches !== undefined) return searches
  if (legacy === undefined || legacy.rows.length === 0) return []
  return [{ query, lane: legacy }]
}

/**
 * Read the searches one page state keeps.
 * @param state - the page state.
 * @returns the tabs, oldest first, folding a state persisted before tabs existed into one.
 */
export function zhihuSearches(state: ZhihuPageState): readonly ZhihuSearchTab[] {
  return zhihuSearchTabs(state.searches, state.search, state.query)
}

/**
 * Read the keywords a stored page keeps from the fields that carry them.
 * @param topics - the tabs a state persisted with topic tabs carries.
 * @param topic - the keyword of a state persisted before tabs existed.
 * @param sort - the order that lane was read in.
 * @param timeWindow - how far back that lane reached.
 * @param lane - the rows that lane held.
 * @returns the tabs, oldest first; a keyword nobody typed keeps no tab at all.
 */
export function zhihuTopicTabs(
  topics: readonly ZhihuTopicTab[] | undefined,
  topic: string | undefined,
  sort: ZhihuFeedSort | undefined,
  timeWindow: ZhihuFeedTimeWindow | undefined,
  lane: ZhihuPageLane | undefined,
): readonly ZhihuTopicTab[] {
  if (topics !== undefined) return topics
  const keyword = (topic ?? '').trim()
  if (keyword === '') return []
  return [{
    topic: keyword,
    ...(sort === undefined ? {} : { sort }),
    ...(timeWindow === undefined ? {} : { timeWindow }),
    lane: lane ?? emptyLane(),
  }]
}

/**
 * Read the keywords one page state keeps.
 * @param state - the page state.
 * @returns the tabs, oldest first, folding a state persisted before tabs existed into one.
 */
export function zhihuTopics(state: ZhihuPageState): readonly ZhihuTopicTab[] {
  return zhihuTopicTabs(state.topics, state.topic, state.topicSort, state.topicWindow, state.feeds.topic)
}

/**
 * Name the keyword whose rows are on screen.
 * @param state - the page state.
 * @returns that keyword, or undefined when nothing is watched yet.
 */
export function zhihuActiveTopic(state: ZhihuPageState): string | undefined {
  if (state.activeTopic !== undefined) return state.activeTopic
  const topics = zhihuTopics(state)
  return topics.length === 0 ? undefined : topics[0]?.topic
}

/**
 * Mark how the rows of a first page moved against the rows the lane listed before it.
 * @param previous - the rows the lane held before this read, in their order; empty when nothing
 * was read yet, which leaves nothing to compare against.
 * @param rows - the first page as it arrived.
 * @returns one mark per row that is new, climbed or fell, keyed by {@link zhihuRowKey}.
 */
function rankLane(
  previous: readonly ZhihuFeedRow[],
  rows: readonly ZhihuFeedRow[],
): Record<string, ZhihuRankMove> {
  if (previous.length === 0) return {}
  const before = new Map(previous.map((row, index) => [zhihuRowKey(row), index + 1]))
  const next: Record<string, ZhihuRankMove> = {}
  rows.forEach((row, index) => {
    const rank = index + 1
    const was = before.get(zhihuRowKey(row))
    if (was === undefined) next[zhihuRowKey(row)] = { kind: 'new' }
    else if (was > rank) next[zhihuRowKey(row)] = { kind: 'up', places: was - rank }
    else if (was < rank) next[zhihuRowKey(row)] = { kind: 'down', places: rank - was }
  })
  return next
}

/**
 * Write one feed lane's content into its bucket.
 * @param state - the state to write.
 * @param tab - the lane to write.
 * @param lane - the content replacing that lane.
 */
function writeLane(state: ZhihuPageState, tab: ZhihuFeedTab, lane: ZhihuPageLane): void {
  state.feeds[tab] = lane
}

/**
 * Declare the page store, persisted so a reopened page keeps its lane, its rows and its offset.
 * @returns a fresh store handle for the `main` registration.
 */
export function createZhihuPageStore(): ZhihuPageStore {
  return defineStore({
    init: (): ZhihuPageState => ({
      tab: 'recommend',
      query: '',
      topic: '',
      feeds: { recommend: emptyLane(), hot: emptyLane(), follow: emptyLane(), topic: emptyLane() },
      searches: [],
      scrollTop: 0,
      density: 'comfortable',
      discussions: {},
      moves: {},
    }),
    persist: 'dsh.zhihu.page.v1',
    actions: {
      show: (draft, tab) => { draft.tab = tab },
      typed: (draft, query) => { draft.query = query },
      topicTyped: (draft, topic) => { draft.topic = topic },
      topicOpened: (draft, topic) => {
        const trimmed = topic.trim()
        if (trimmed === '') return
        const tabs = zhihuTopics(draft)
        draft.topics = tabs.some(tab => tab.topic === trimmed)
          ? tabs
          : [...tabs, { topic: trimmed, lane: emptyLane() }].slice(-ZHIHU_TOPIC_TABS)
        draft.activeTopic = trimmed
        draft.topic = trimmed
        // The folded lane and its order now live in a tab, so the fields that carried them are spent.
        delete draft.feeds.topic
        delete draft.topicSort
        delete draft.topicWindow
      },
      topicShown: (draft, topic) => {
        draft.activeTopic = topic
        draft.topic = topic
      },
      topicClosed: (draft, topic) => {
        const tabs = zhihuTopics(draft)
        const index = tabs.findIndex(tab => tab.topic === topic)
        if (index < 0) return
        const remaining = tabs.filter(tab => tab.topic !== topic)
        draft.topics = remaining
        if (draft.activeTopic !== topic) return
        const next = remaining[index] ?? remaining[index - 1]
        if (next === undefined) {
          delete draft.activeTopic
          draft.topic = ''
          return
        }
        draft.activeTopic = next.topic
        draft.topic = next.topic
      },
      topicOrdered: (draft, sort, timeWindow) => {
        const active = zhihuActiveTopic(draft)
        if (active === undefined) return
        draft.topics = zhihuTopics(draft).map((tab) => {
          if (tab.topic !== active) return tab
          return {
            topic: tab.topic,
            ...(sort === 'relevance' ? {} : { sort }),
            ...(timeWindow === undefined ? {} : { timeWindow }),
            lane: tab.lane,
          }
        })
      },
      topicLoaded: (draft, topic, lane) => {
        const tabs = zhihuTopics(draft)
        const current = tabs.find(tab => tab.topic === topic)?.lane ?? emptyLane()
        draft.moves = { ...draft.moves, topic: rankLane(current.rows, lane.rows) }
        draft.topics = tabs.map(tab => (tab.topic === topic ? { ...tab, lane } : tab))
      },
      topicAppended: (draft, topic, lane) => {
        draft.topics = zhihuTopics(draft).map((tab) => {
          if (tab.topic !== topic) return tab
          return { ...tab, lane: { rows: [...tab.lane.rows, ...lane.rows], cursor: lane.cursor } }
        })
      },
      searchOpened: (draft, query) => {
        const trimmed = query.trim()
        if (trimmed === '') return
        const tabs = zhihuSearches(draft)
        draft.searches = tabs.some(tab => tab.query === trimmed)
          ? tabs
          : [...tabs, { query: trimmed, lane: emptyLane() }].slice(-ZHIHU_SEARCH_TABS)
        draft.activeSearch = trimmed
        draft.query = trimmed
        delete draft.search
      },
      searchShown: (draft, query) => {
        draft.activeSearch = query
        draft.query = query
      },
      searchClosed: (draft, query) => {
        const tabs = zhihuSearches(draft)
        const index = tabs.findIndex(tab => tab.query === query)
        if (index < 0) return
        const remaining = tabs.filter(tab => tab.query !== query)
        draft.searches = remaining
        if (draft.activeSearch !== query) return
        const next = remaining[index] ?? remaining[index - 1]
        if (next === undefined) {
          delete draft.activeSearch
          draft.query = ''
          return
        }
        draft.activeSearch = next.query
        draft.query = next.query
      },
      loaded: (draft, tab, lane) => {
        draft.moves = { ...draft.moves, [tab]: rankLane(zhihuLane(draft, tab).rows, lane.rows) }
        writeLane(draft, tab, lane)
      },
      appended: (draft, tab, lane) => {
        const current = zhihuLane(draft, tab)
        writeLane(draft, tab, { rows: [...current.rows, ...lane.rows], cursor: lane.cursor })
      },
      searchLoaded: (draft, query, lane) => {
        draft.searches = zhihuSearches(draft).map(tab => (tab.query === query ? { query, lane } : tab))
      },
      searchAppended: (draft, query, lane) => {
        draft.searches = zhihuSearches(draft).map((tab) => {
          if (tab.query !== query) return tab
          return { query, lane: { rows: [...tab.lane.rows, ...lane.rows], cursor: lane.cursor } }
        })
      },
      scrolled: (draft, scrollTop) => { draft.scrollTop = scrollTop },
      readingOpened: (draft, row) => {
        if (row === undefined) {
          delete draft.reading
          return
        }
        // The same row keeps the offset it was left at; another row starts at its top.
        const kept = draft.reading?.row.kind === row.kind && draft.reading.row.id === row.id
        draft.reading = { row, offset: kept ? (draft.reading?.offset ?? 0) : 0 }
      },
      readingScrolled: (draft, offset) => {
        if (draft.reading === undefined) return
        draft.reading = { row: draft.reading.row, offset }
      },
      adopted: (draft, state) => {
        draft.tab = state.tab
        draft.topic = state.topic
        // The keyword tabs are shared, so a tab another machine opened shows up here with no rows
        // until this machine reads it; a keyword this machine already read keeps the rows it has.
        if (state.topics !== undefined) {
          const known = zhihuTopics(draft)
          draft.topics = state.topics.map((tab) => {
            const lane = known.find(kept => kept.topic === tab.topic)?.lane ?? emptyLane()
            return {
              topic: tab.topic,
              ...(tab.sort === undefined ? {} : { sort: tab.sort }),
              ...(tab.timeWindow === undefined ? {} : { timeWindow: tab.timeWindow }),
              lane,
            }
          })
          delete draft.feeds.topic
          delete draft.topicSort
          delete draft.topicWindow
        }
        // Only a keyword this machine watches can be the one on screen; another machine's keyword
        // stays in the input until the reader submits it.
        const wanted = state.activeTopic ?? state.topic
        if (draft.topics !== undefined && draft.topics.some(tab => tab.topic === wanted)) {
          draft.activeTopic = wanted
        }
        draft.density = state.density
        draft.scrollTop = state.scrollTop
        draft.discussions = adoptedDiscussions(state.discussions)
        draft.moves = adoptedMoves(state.moves)
        if (state.reading === undefined) delete draft.reading
        else draft.reading = state.reading
      },
      densified: (draft, density) => { draft.density = density },
      remember: (draft, key, entry) => {
        const kept = zhihuDiscussionEntry(draft.discussions?.[key])
        const lastLine = entry.lastLine ?? kept?.lastLine
        const turns = entry.turns ?? kept?.turns
        const record: ZhihuDiscussionEntry = {
          ...entry,
          ...(lastLine === undefined ? {} : { lastLine }),
          ...(turns === undefined ? {} : { turns }),
        }
        draft.discussions = { ...draft.discussions, [key]: record }
      },
      noted: (draft, key, line, turns) => {
        const entry = zhihuDiscussionEntry(draft.discussions?.[key])
        if (entry === undefined) return
        if (line === undefined && turns === undefined) return
        const lastLine = line ?? entry.lastLine
        const settled = turns === undefined ? entry.turns : zhihuMergedTurns(entry.turns ?? [], turns)
        const record: ZhihuDiscussionEntry = {
          ...entry,
          ...(lastLine === undefined ? {} : { lastLine }),
          ...(settled === undefined ? {} : { turns: settled }),
        }
        // A discussion that settled nothing new is not a change: the pane reports one on every
        // event, and an unchanged record would rewrite the shared page for nothing.
        if (JSON.stringify(record) === JSON.stringify(entry)) return
        draft.discussions = { ...draft.discussions, [key]: record }
      },
      collected: (draft, sources) => { draft.comparison = sources },
      forgot: (draft, key) => {
        if (draft.discussions === undefined) return
        draft.discussions = Object.fromEntries(
          Object.entries(draft.discussions).filter(([kept]) => kept !== key),
        )
      },
    },
  })
}
