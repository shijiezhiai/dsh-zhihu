/**
 * Persisted reading state of the Zhihu page: the lane on screen, the pages every lane has loaded,
 * the search text with its results, and where the list was left.
 *
 * Only settled content lives here. A request in flight, a continuation in progress and a refusal
 * stay in the component that issues them, so a reopened page restores what the reader had and
 * never revives an error or asks for a page on its own.
 */
import { defineStore } from '@deepseek-ai/dsh-client-store';
import { zhihuRowKey } from "./zhihu-row-key.js";
/** How many searches the page keeps, so a long reading session does not grow the stored state. */
export const ZHIHU_SEARCH_TABS = 8;
/** How many keywords the page keeps, so a long watching session does not grow the stored state. */
export const ZHIHU_TOPIC_TABS = 8;
/**
 * Read back the entry a persisted discussion carries.
 * @param record - one discussion as the store holds it.
 * @returns the entry, or undefined for the Session id alone a legacy state wrote.
 */
export function zhihuDiscussionEntry(record) {
    if (record === undefined || typeof record === 'string')
        return undefined;
    return record;
}
/**
 * Read the turns a persisted discussion already settled.
 * @param record - one discussion as the store holds it.
 * @returns its turns, empty when nothing was filed or the state predates them.
 */
export function zhihuDiscussionTurns(record) {
    return zhihuDiscussionEntry(record)?.turns ?? [];
}
/**
 * Count the turns the end of one transcript and the start of another share.
 * @param kept - the turns a discussion already settled.
 * @param incoming - the turns a Session holds.
 * @returns how many turns overlap, so joining them names each turn once.
 */
function overlapTurns(kept, incoming) {
    const most = Math.min(kept.length, incoming.length);
    for (let size = most; size > 0; size -= 1) {
        const tail = kept.slice(kept.length - size);
        const shared = tail.every((turn, index) => {
            const other = incoming[index];
            return other !== undefined && other.role === turn.role && other.text === turn.text;
        });
        if (shared)
            return size;
    }
    return 0;
}
/**
 * Join the turns a Session holds to the ones a discussion already settled.
 * @param kept - the turns the store holds for that row, possibly carried from another machine.
 * @param incoming - the turns the Session this machine holds reports.
 * @returns every turn in order, each named once as that Session grows.
 */
export function zhihuMergedTurns(kept, incoming) {
    return [...kept, ...incoming.slice(overlapTurns(kept, incoming))];
}
/**
 * Read the turns of a shared discussion that this machine's Session says nothing about.
 * @param kept - the turns the store holds for that row.
 * @param live - the turns the Session this machine holds reports.
 * @returns the conclusion another machine reached, empty when this one holds all of it.
 */
export function zhihuCarriedTurns(kept, live) {
    return kept.slice(0, kept.length - overlapTurns(kept, live));
}
/**
 * Read the Session one persisted discussion runs in.
 * @param record - one discussion as the store holds it.
 * @returns its Session, or undefined when the row has no discussion.
 */
export function zhihuDiscussionSession(record) {
    if (record === undefined)
        return undefined;
    return typeof record === 'string' ? record : record.sessionId;
}
/** The lanes the page pages through the feed Remote, in the order state takes them over. */
const FEED_TABS = ['recommend', 'hot', 'follow', 'topic'];
/**
 * Take over the discussions another machine recorded, keeping each one's Session.
 * @param discussions - shared discussions, or the bare Session id a legacy copy wrote.
 * @returns the records this store holds.
 */
function adoptedDiscussions(discussions) {
    const records = {};
    for (const [key, record] of Object.entries(discussions)) {
        records[key] = typeof record === 'string'
            ? record
            : { ...record, sessionId: record.sessionId };
    }
    return records;
}
/**
 * Keep the lane moves another machine recorded for the lanes this page pages through.
 * @param moves - shared moves, keyed by lane and then by row key.
 * @returns the moves of the feed lanes.
 */
function adoptedMoves(moves) {
    const lanes = {};
    for (const lane of FEED_TABS) {
        const laneMoves = moves[lane];
        if (laneMoves !== undefined)
            lanes[lane] = laneMoves;
    }
    return lanes;
}
/** One lane nobody has loaded yet. */
function emptyLane() {
    return { rows: [], cursor: '' };
}
/**
 * Read one lane of a stored page.
 * @param state - the page state.
 * @param tab - the lane to read.
 * @returns the stored lane, or an empty one when the state predates that lane.
 */
export function zhihuLane(state, tab) {
    return state.feeds[tab] ?? emptyLane();
}
/**
 * Read the searches a stored page keeps from the fields that carry them.
 * @param searches - the tabs a state persisted with search tabs carries.
 * @param legacy - the single search lane of a state persisted before tabs existed.
 * @param query - the text that lane was run with.
 * @returns the tabs, oldest first; a lane that never answered keeps no tab at all.
 */
export function zhihuSearchTabs(searches, legacy, query) {
    if (searches !== undefined)
        return searches;
    if (legacy === undefined || legacy.rows.length === 0)
        return [];
    return [{ query, lane: legacy }];
}
/**
 * Read the searches one page state keeps.
 * @param state - the page state.
 * @returns the tabs, oldest first, folding a state persisted before tabs existed into one.
 */
export function zhihuSearches(state) {
    return zhihuSearchTabs(state.searches, state.search, state.query);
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
export function zhihuTopicTabs(topics, topic, sort, timeWindow, lane) {
    if (topics !== undefined)
        return topics;
    const keyword = (topic ?? '').trim();
    if (keyword === '')
        return [];
    return [{
            topic: keyword,
            ...(sort === undefined ? {} : { sort }),
            ...(timeWindow === undefined ? {} : { timeWindow }),
            lane: lane ?? emptyLane(),
        }];
}
/**
 * Read the keywords one page state keeps.
 * @param state - the page state.
 * @returns the tabs, oldest first, folding a state persisted before tabs existed into one.
 */
export function zhihuTopics(state) {
    return zhihuTopicTabs(state.topics, state.topic, state.topicSort, state.topicWindow, state.feeds.topic);
}
/**
 * Name the keyword whose rows are on screen.
 * @param state - the page state.
 * @returns that keyword, or undefined when nothing is watched yet.
 */
export function zhihuActiveTopic(state) {
    if (state.activeTopic !== undefined)
        return state.activeTopic;
    const topics = zhihuTopics(state);
    return topics.length === 0 ? undefined : topics[0]?.topic;
}
/**
 * Mark how the rows of a first page moved against the rows the lane listed before it.
 * @param previous - the rows the lane held before this read, in their order; empty when nothing
 * was read yet, which leaves nothing to compare against.
 * @param rows - the first page as it arrived.
 * @returns one mark per row that is new, climbed or fell, keyed by {@link zhihuRowKey}.
 */
function rankLane(previous, rows) {
    if (previous.length === 0)
        return {};
    const before = new Map(previous.map((row, index) => [zhihuRowKey(row), index + 1]));
    const next = {};
    rows.forEach((row, index) => {
        const rank = index + 1;
        const was = before.get(zhihuRowKey(row));
        if (was === undefined)
            next[zhihuRowKey(row)] = { kind: 'new' };
        else if (was > rank)
            next[zhihuRowKey(row)] = { kind: 'up', places: was - rank };
        else if (was < rank)
            next[zhihuRowKey(row)] = { kind: 'down', places: rank - was };
    });
    return next;
}
/**
 * Write one feed lane's content into its bucket.
 * @param state - the state to write.
 * @param tab - the lane to write.
 * @param lane - the content replacing that lane.
 */
function writeLane(state, tab, lane) {
    state.feeds[tab] = lane;
}
/**
 * Declare the page store, persisted so a reopened page keeps its lane, its rows and its offset.
 * @returns a fresh store handle for the `main` registration.
 */
export function createZhihuPageStore() {
    return defineStore({
        init: () => ({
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
            show: (draft, tab) => { draft.tab = tab; },
            typed: (draft, query) => { draft.query = query; },
            topicTyped: (draft, topic) => { draft.topic = topic; },
            topicOpened: (draft, topic) => {
                const trimmed = topic.trim();
                if (trimmed === '')
                    return;
                const tabs = zhihuTopics(draft);
                draft.topics = tabs.some(tab => tab.topic === trimmed)
                    ? tabs
                    : [...tabs, { topic: trimmed, lane: emptyLane() }].slice(-ZHIHU_TOPIC_TABS);
                draft.activeTopic = trimmed;
                draft.topic = trimmed;
                // The folded lane and its order now live in a tab, so the fields that carried them are spent.
                delete draft.feeds.topic;
                delete draft.topicSort;
                delete draft.topicWindow;
            },
            topicShown: (draft, topic) => {
                draft.activeTopic = topic;
                draft.topic = topic;
            },
            topicClosed: (draft, topic) => {
                const tabs = zhihuTopics(draft);
                const index = tabs.findIndex(tab => tab.topic === topic);
                if (index < 0)
                    return;
                const remaining = tabs.filter(tab => tab.topic !== topic);
                draft.topics = remaining;
                if (draft.activeTopic !== topic)
                    return;
                const next = remaining[index] ?? remaining[index - 1];
                if (next === undefined) {
                    delete draft.activeTopic;
                    draft.topic = '';
                    return;
                }
                draft.activeTopic = next.topic;
                draft.topic = next.topic;
            },
            topicOrdered: (draft, sort, timeWindow) => {
                const active = zhihuActiveTopic(draft);
                if (active === undefined)
                    return;
                draft.topics = zhihuTopics(draft).map((tab) => {
                    if (tab.topic !== active)
                        return tab;
                    return {
                        topic: tab.topic,
                        ...(sort === 'relevance' ? {} : { sort }),
                        ...(timeWindow === undefined ? {} : { timeWindow }),
                        lane: tab.lane,
                    };
                });
            },
            topicLoaded: (draft, topic, lane) => {
                const tabs = zhihuTopics(draft);
                const current = tabs.find(tab => tab.topic === topic)?.lane ?? emptyLane();
                draft.moves = { ...draft.moves, topic: rankLane(current.rows, lane.rows) };
                draft.topics = tabs.map(tab => (tab.topic === topic ? { ...tab, lane } : tab));
            },
            topicAppended: (draft, topic, lane) => {
                draft.topics = zhihuTopics(draft).map((tab) => {
                    if (tab.topic !== topic)
                        return tab;
                    return { ...tab, lane: { rows: [...tab.lane.rows, ...lane.rows], cursor: lane.cursor } };
                });
            },
            searchOpened: (draft, query) => {
                const trimmed = query.trim();
                if (trimmed === '')
                    return;
                const tabs = zhihuSearches(draft);
                draft.searches = tabs.some(tab => tab.query === trimmed)
                    ? tabs
                    : [...tabs, { query: trimmed, lane: emptyLane() }].slice(-ZHIHU_SEARCH_TABS);
                draft.activeSearch = trimmed;
                draft.query = trimmed;
                delete draft.search;
            },
            searchShown: (draft, query) => {
                draft.activeSearch = query;
                draft.query = query;
            },
            searchClosed: (draft, query) => {
                const tabs = zhihuSearches(draft);
                const index = tabs.findIndex(tab => tab.query === query);
                if (index < 0)
                    return;
                const remaining = tabs.filter(tab => tab.query !== query);
                draft.searches = remaining;
                if (draft.activeSearch !== query)
                    return;
                const next = remaining[index] ?? remaining[index - 1];
                if (next === undefined) {
                    delete draft.activeSearch;
                    draft.query = '';
                    return;
                }
                draft.activeSearch = next.query;
                draft.query = next.query;
            },
            loaded: (draft, tab, lane) => {
                draft.moves = { ...draft.moves, [tab]: rankLane(zhihuLane(draft, tab).rows, lane.rows) };
                writeLane(draft, tab, lane);
            },
            appended: (draft, tab, lane) => {
                const current = zhihuLane(draft, tab);
                writeLane(draft, tab, { rows: [...current.rows, ...lane.rows], cursor: lane.cursor });
            },
            searchLoaded: (draft, query, lane) => {
                draft.searches = zhihuSearches(draft).map(tab => (tab.query === query ? { query, lane } : tab));
            },
            searchAppended: (draft, query, lane) => {
                draft.searches = zhihuSearches(draft).map((tab) => {
                    if (tab.query !== query)
                        return tab;
                    return { query, lane: { rows: [...tab.lane.rows, ...lane.rows], cursor: lane.cursor } };
                });
            },
            scrolled: (draft, scrollTop) => { draft.scrollTop = scrollTop; },
            readingOpened: (draft, row) => {
                if (row === undefined) {
                    delete draft.reading;
                    return;
                }
                // The same row keeps the offset it was left at; another row starts at its top.
                const kept = draft.reading?.row.kind === row.kind && draft.reading.row.id === row.id;
                draft.reading = { row, offset: kept ? (draft.reading?.offset ?? 0) : 0 };
            },
            readingScrolled: (draft, offset) => {
                if (draft.reading === undefined)
                    return;
                draft.reading = { row: draft.reading.row, offset };
            },
            adopted: (draft, state) => {
                draft.tab = state.tab;
                draft.topic = state.topic;
                // The keyword tabs are shared, so a tab another machine opened shows up here with no rows
                // until this machine reads it; a keyword this machine already read keeps the rows it has.
                if (state.topics !== undefined) {
                    const known = zhihuTopics(draft);
                    draft.topics = state.topics.map((tab) => {
                        const lane = known.find(kept => kept.topic === tab.topic)?.lane ?? emptyLane();
                        return {
                            topic: tab.topic,
                            ...(tab.sort === undefined ? {} : { sort: tab.sort }),
                            ...(tab.timeWindow === undefined ? {} : { timeWindow: tab.timeWindow }),
                            lane,
                        };
                    });
                    delete draft.feeds.topic;
                    delete draft.topicSort;
                    delete draft.topicWindow;
                }
                // Only a keyword this machine watches can be the one on screen; another machine's keyword
                // stays in the input until the reader submits it.
                const wanted = state.activeTopic ?? state.topic;
                if (draft.topics !== undefined && draft.topics.some(tab => tab.topic === wanted)) {
                    draft.activeTopic = wanted;
                }
                draft.density = state.density;
                draft.scrollTop = state.scrollTop;
                draft.discussions = adoptedDiscussions(state.discussions);
                draft.moves = adoptedMoves(state.moves);
                if (state.reading === undefined)
                    delete draft.reading;
                else
                    draft.reading = state.reading;
            },
            densified: (draft, density) => { draft.density = density; },
            remember: (draft, key, entry) => {
                const kept = zhihuDiscussionEntry(draft.discussions?.[key]);
                const lastLine = entry.lastLine ?? kept?.lastLine;
                const turns = entry.turns ?? kept?.turns;
                const record = {
                    ...entry,
                    ...(lastLine === undefined ? {} : { lastLine }),
                    ...(turns === undefined ? {} : { turns }),
                };
                draft.discussions = { ...draft.discussions, [key]: record };
            },
            noted: (draft, key, line, turns) => {
                const entry = zhihuDiscussionEntry(draft.discussions?.[key]);
                if (entry === undefined)
                    return;
                if (line === undefined && turns === undefined)
                    return;
                const lastLine = line ?? entry.lastLine;
                const settled = turns === undefined ? entry.turns : zhihuMergedTurns(entry.turns ?? [], turns);
                const record = {
                    ...entry,
                    ...(lastLine === undefined ? {} : { lastLine }),
                    ...(settled === undefined ? {} : { turns: settled }),
                };
                // A discussion that settled nothing new is not a change: the pane reports one on every
                // event, and an unchanged record would rewrite the shared page for nothing.
                if (JSON.stringify(record) === JSON.stringify(entry))
                    return;
                draft.discussions = { ...draft.discussions, [key]: record };
            },
            collected: (draft, sources) => { draft.comparison = sources; },
            forgot: (draft, key) => {
                if (draft.discussions === undefined)
                    return;
                draft.discussions = Object.fromEntries(Object.entries(draft.discussions).filter(([kept]) => kept !== key));
            },
        },
    });
}
//# sourceMappingURL=zhihu-page-store.js.map