import { defineStore } from '@deepseek-ai/dsh-client-store';
/** The state every bucket starts from; never mutated, only replaced. */
const IDLE = { status: 'idle' };
/** The list view every bucket starts from. */
const CLOSED = { status: 'closed' };
function fresh() {
    return { segment: 'hot', feeds: { hot: IDLE, recommend: IDLE, follow: IDLE }, detail: CLOSED };
}
function bucket(state, tabId) {
    return state.byTab[tabId] ??= fresh();
}
/**
 * Create the panel store. The slot runtime creates one instance per scope, so
 * two Sessions never share a bucket.
 * @returns the handle the \`sidebar.right.pane.tab\` registration carries.
 */
export function createZhihuPanelStore() {
    return defineStore({
        init: () => ({ byTab: {} }),
        actions: {
            select(draft, tabId, segment) {
                bucket(draft, tabId).segment = segment;
            },
            loading(draft, tabId, segment) {
                bucket(draft, tabId).feeds[segment] = { status: 'loading' };
            },
            loaded(draft, tabId, segment, rows) {
                bucket(draft, tabId).feeds[segment] = { status: 'ready', rows };
            },
            failed(draft, tabId, segment, failure) {
                bucket(draft, tabId).feeds[segment] = { status: 'failed', failure };
            },
            open(draft, tabId, row) {
                bucket(draft, tabId).detail = { status: 'loading', row };
            },
            opened(draft, tabId, row, item) {
                bucket(draft, tabId).detail = { status: 'ready', row, item };
            },
            linked(draft, tabId, row, failure) {
                bucket(draft, tabId).detail = { status: 'linked', row, ...(failure === undefined ? {} : { failure }) };
            },
            openFailed(draft, tabId, row, failure) {
                bucket(draft, tabId).detail = { status: 'failed', row, failure };
            },
            close(draft, tabId) {
                bucket(draft, tabId).detail = CLOSED;
            },
            forget(draft, tabId) {
                draft.byTab = Object.fromEntries(Object.entries(draft.byTab).filter(([id]) => id !== tabId));
            },
        },
    });
}
//# sourceMappingURL=zhihu-panel-store.js.map