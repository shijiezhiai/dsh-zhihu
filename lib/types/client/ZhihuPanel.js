import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
// The Zhihu feed panel body: a segment switch, the selected feed, and the states a
// request can leave it in. All state lives in the panel store and all fetching
// lives in the injected face, so this file renders and listens only.
import { useCallback, useEffect } from 'react';
import { Button, SegmentedControl } from '@deepseek-ai/dsh-client-ui-primitives';
import { zhihuPanelFailureLine } from "./zhihu-panel-failure.js";
import { ZhihuOpenedContent, ZhihuRowList } from "./ZhihuContent.js";
import css from './ZhihuPanel.module.css';
/** The segments in display order. */
const SEGMENTS = ['hot', 'recommend', 'follow'];
/** The copy key of each segment label. */
const SEGMENT_KEYS = {
    hot: 'panel.segment.hot',
    recommend: 'panel.segment.recommend',
    follow: 'panel.segment.follow',
};
/** The state of a segment nothing has been requested for yet. */
const IDLE_FEED = { status: 'idle' };
/** The list view a tab nothing has opened shows. */
const IDLE_DETAIL = { status: 'closed' };
/**
 * Render the Zhihu feed panel of one tab.
 * @param props - the slot's runtime seats, the panel store, the injected face, and copy.
 * @returns the panel element.
 */
export function ZhihuPanel({ 
// oxlint-disable-next-line typescript/unbound-method -- the injected face methods are closures that never read `this`.
useTabInfo, useStore, actions, load, read, ask, comments, replies, vote, collections, held, collect, 
// oxlint-disable-next-line typescript/unbound-method -- the injected face methods are closures that never read `this`.
createCollection, t, }) {
    const { tab } = useTabInfo();
    const state = useStore(snapshot => snapshot.byTab[tab.id]);
    const segment = state?.segment ?? 'hot';
    const feed = state?.feeds[segment] ?? IDLE_FEED;
    const detail = state?.detail ?? IDLE_DETAIL;
    const base = 'zhihu-feed-' + tab.id;
    const loading = feed.status === 'loading';
    const request = useCallback(() => {
        load(tab.id, segment, tab.signal);
    }, [load, segment, tab.id, tab.signal]);
    // Only an untouched segment is fetched on its own: a segment that already
    // answered is shown as it is until the reader asks for fresher rows.
    useEffect(() => {
        if (feed.status === 'idle')
            request();
    }, [feed.status, request]);
    const options = SEGMENTS.map(kind => ({
        value: kind,
        label: t(SEGMENT_KEYS[kind]),
    }));
    if (detail.status !== 'closed') {
        return (_jsxs("section", { className: css.panel, "data-state": detail.status, children: [_jsx("div", { className: css.toolbar, children: _jsx(Button, { variant: "ghost", size: "sm", onClick: () => { actions.close(tab.id); }, children: t('panel.back') }) }), _jsx("div", { className: css.content, children: _jsx(ZhihuOpenedContent, { state: detail, t: t, onRetry: () => { read(tab.id, detail.row, tab.signal); }, onOpenLink: (row) => { read(tab.id, row, tab.signal); }, onAsk: () => { void ask(detail.row, detail.status === 'ready' ? detail.item : undefined); }, onComments: comments, onReplies: replies, onVote: vote, onCollections: collections, onHeld: held, onCollect: collect, onCreateCollection: createCollection }) })] }));
    }
    return (_jsxs("section", { className: css.panel, "data-state": feed.status, children: [_jsxs("div", { className: css.toolbar, children: [_jsx(SegmentedControl, { id: base, value: segment, options: options, onChange: (next) => { actions.select(tab.id, next); }, label: t('panel.segments') }), _jsx(Button, { variant: "outline", size: "sm", onClick: request, disabled: loading, children: t('panel.refresh') })] }), _jsxs("div", { role: "tabpanel", id: base + '-' + segment + '-panel', "aria-labelledby": base + '-' + segment, className: css.content, children: [loading && _jsx("p", { className: css.state, children: t('card.loading') }), feed.status === 'failed' && (_jsxs("div", { className: css.failure, children: [_jsx("p", { className: css.state, children: zhihuPanelFailureLine(t, feed.failure) }), _jsx(Button, { variant: "outline", size: "sm", onClick: request, children: t('panel.retry') })] })), feed.status === 'ready' && (_jsx(ZhihuRowList, { rows: feed.rows, t: t, onOpen: (row) => { read(tab.id, row, tab.signal); } }))] })] }));
}
//# sourceMappingURL=ZhihuPanel.js.map