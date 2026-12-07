import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
// Shared Zhihu content pieces: the untrusted-content notice, one feed list, and
// one opened row. The right Sidebar tab and the full page render the same
// markup, so a row reads the same wherever it is opened.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Input, MarkdownText, Menu, Tag } from '@deepseek-ai/dsh-client-ui-primitives';
import { zhihuPanelFailureLine } from "./zhihu-panel-failure.js";
import { zhihuLinkRow } from "./zhihu-link.js";
import { zhihuRowKey } from "./zhihu-row-key.js";
import css from './ZhihuContent.module.css';
/**
 * Render one body as Markdown. The provider converts Zhihu's HTML before the body reaches a
 * client, so this surface never parses HTML itself. A body citing another answer or article is
 * common, so a link to Zhihu's own content opens in the surface showing the body.
 * @param props.text - GitHub-flavored Markdown body of the opened row.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.onOpenLink - opens the row a link inside the body addresses.
 * @returns the formatted body.
 */
function ZhihuBody({ text, t, onOpenLink }) {
    const copyLabel = t('markdown.copy');
    const copiedLabel = t('markdown.copied');
    const codeLabel = t('markdown.code');
    const wrapLabel = t('markdown.wrap');
    const unwrapLabel = t('markdown.unwrap');
    const footnotes = t('markdown.footnotes');
    const labels = useMemo(() => ({
        code: { copyLabel, copiedLabel, toolbarLabels: { codeLabel, wrapLabel, unwrapLabel } }, footnotes,
    }), [copyLabel, copiedLabel, footnotes, codeLabel, wrapLabel, unwrapLabel]);
    return (_jsx("div", { onClickCapture: (event) => { openLinkedRow(event, onOpenLink); }, children: _jsx(MarkdownText, { text: text, labels: labels, omitHtml: true }) }));
}
/**
 * Take a click on a link inside a body to the content it names.
 *
 * The click is caught on the body's container because the anchor's own text is part of the row: a
 * link to an article is titled by its anchor text, and the body is located by that title. Only a
 * plain click is taken; a modified one keeps the new browser tab the reader asked for.
 * @param event - the click caught before it reaches the anchor.
 * @param open - opens the row the clicked link addresses.
 */
function openLinkedRow(event, open) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
        return;
    const target = event.target;
    /* v8 ignore next -- browser mouse events delivered through React target an Element. */
    if (!(target instanceof Element))
        return;
    const anchor = target.closest('a');
    if (anchor === null)
        return;
    const row = zhihuLinkRow(anchor.href, anchor.textContent);
    if (row === undefined)
        return;
    event.preventDefault();
    open(row);
}
/**
 * Mark how one row moved since its lane was last read.
 * @param props.move - the mark the lane's latest read recorded for this row.
 * @param props.t - copy of the Zhihu namespace.
 * @returns the tag naming that move.
 */
function ZhihuRankTag({ move, t }) {
    switch (move.kind) {
        case 'new': return _jsx(Tag, { tone: "info", children: t('rank.new') });
        case 'up': return _jsx(Tag, { tone: "success", children: t('rank.up', { places: move.places }) });
        case 'down': return _jsx(Tag, { tone: "danger", children: t('rank.down', { places: move.places }) });
    }
}
/**
 * Render the rows of one feed page.
 *
 * Every row opens inside the surface that lists it, including an article, which
 * the opened state shows as a linked row rather than leaving for the browser.
 * @param props.rows - rows of the current page, in feed order.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.onOpen - called with the row a reader picks.
 * @param props.moves - the marks the lane's latest read left; omitted where nothing ranks a lane.
 * @param props.counted - whether the rows that arrived since the previous read are counted above
 *   them. A stream lane has no position to mark, so its new arrivals are what the reader needs.
 * @param props.density - how tightly the rows pack and how many lines of an excerpt they show.
 * @returns the notice, an empty state, or the row list.
 */
export function ZhihuRowList({ rows, t, onOpen, moves, counted = false, density = 'comfortable' }) {
    const buttons = useRef([]);
    const [active, setActive] = useState(-1);
    /**
     * The row the list counts as its current one: the one the reader moved to, or the first row
     * before they moved at all. One row owns the tab stop, so Tab enters the list once.
     */
    const current = active >= 0 && active < rows.length ? active : 0;
    /**
     * Put the reader on one row, and keep the index inside the page they are looking at.
     * @param index - the row to move to.
     */
    function moveTo(index) {
        const next = Math.max(0, Math.min(rows.length - 1, index));
        setActive(next);
        buttons.current[next]?.focus();
    }
    /**
     * Walk the list from the keyboard. The shortcuts registry reserves a modifier for every
     * command, so the list handles its own plain keys instead of registering them.
     * @param event - the key press, from a row or from a field inside a row.
     */
    function keyDown(event) {
        if (event.metaKey || event.ctrlKey || event.altKey)
            return;
        // A row reached with Tab was never walked to, so the row holding focus is where the next key starts.
        const from = active >= 0 && active < rows.length
            ? active
            : buttons.current.findIndex(button => button !== null && button === document.activeElement);
        switch (event.key) {
            case 'ArrowDown':
            case 'j':
                event.preventDefault();
                moveTo(from === -1 ? 0 : from + 1);
                return;
            case 'ArrowUp':
            case 'k':
                event.preventDefault();
                moveTo(from === -1 ? rows.length - 1 : from - 1);
                return;
            case 'Home':
            case 'End':
                event.preventDefault();
                moveTo(event.key === 'Home' ? 0 : rows.length - 1);
                return;
            case 'Escape':
                if (from === -1)
                    return;
                event.preventDefault();
                buttons.current[from]?.blur();
                setActive(-1);
                return;
            default:
                return;
        }
    }
    if (rows.length === 0)
        return _jsx("p", { className: css.state, children: t('list.empty') });
    // Only the leading run is counted: a row that turns up further down keeps its own mark instead
    // of pulling the dividing line somewhere the reader would not expect it.
    let arrived = 0;
    if (counted && moves !== undefined) {
        while (arrived < rows.length) {
            const row = rows[arrived];
            if (row === undefined || moves[zhihuRowKey(row)]?.kind !== 'new')
                break;
            arrived += 1;
        }
    }
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: css.notice, children: t('panel.untrusted') }), _jsx("ol", { className: css.list, "data-density": density, onKeyDown: keyDown, children: rows.map((row, index) => {
                    const move = moves?.[zhihuRowKey(row)];
                    return (_jsxs(Fragment, { children: [_jsxs("li", { className: css.row, children: [_jsx("button", { type: "button", className: css.rowTitle, tabIndex: index === current ? 0 : -1, ref: (element) => { buttons.current[index] = element; }, onClick: () => { onOpen(row); }, children: row.title }), _jsx("span", { className: css.excerpt, children: row.excerpt }), (move !== undefined || row.heatLabel !== undefined || row.voteupCount !== undefined) && (_jsxs("span", { className: css.meta, children: [move !== undefined && _jsx(ZhihuRankTag, { move: move, t: t }), row.heatLabel !== undefined && _jsx("span", { className: css.heat, children: row.heatLabel }), row.voteupCount !== undefined && (_jsx("span", { className: css.heat, children: row.voteupCount === 1 ? t('read.upvotesOne') : t('read.upvotes', { count: row.voteupCount }) }))] }))] }), index + 1 === arrived && (_jsx("li", { className: css.divider, children: t('list.arrived', { count: arrived }) }))] }, zhihuRowKey(row)));
                }) })] }));
}
/**
 * Comments one request asks for: the endpoint's own page size, so the cursor a read returns starts
 * at the comment after the last one it listed.
 */
const COMMENT_STEP = 10;
/**
 * Append the comments one read added, skipping any the list already shows.
 * @param shown - comments already listed, in the order the thread ranked them.
 * @param read - comments this read answered, which may overlap the tail of `shown`.
 * @returns the thread with the comments it did not carry yet at the end.
 */
function appendComments(shown, read) {
    const known = new Set(shown.map(item => item.id));
    return [...shown, ...read.filter(item => !known.has(item.id))];
}
/**
 * Render one opened row's root comments, read once it opens.
 *
 * Each read asks for the endpoint's own page size and answers the cursor of the page after it, so a
 * thread longer than the pages one call may read is still read to its end.
 * @param props.row - the row whose thread this is.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.load - reads one slice of the thread.
 * @param props.loadReplies - reads one slice of the replies under one comment.
 * @returns the comment section.
 */
export function ZhihuComments({ row, t, load, loadReplies }) {
    const [thread, setThread] = useState({ status: 'loading', items: [] });
    const [request, setRequest] = useState({ limit: COMMENT_STEP });
    /** Counts reads of the same slice, so a retry runs again with the request unchanged. */
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let live = true;
        setThread(previous => ({ ...previous, status: 'loading' }));
        void load(row, request).then((result) => {
            if (!live)
                return;
            setThread((previous) => {
                if (!result.ok)
                    return { ...previous, status: 'failed', failure: result.failure };
                const { items, total, cursor } = result.value;
                const merged = request.cursor === undefined ? items : appendComments(previous.items, items);
                return {
                    status: 'ready',
                    items: merged,
                    ...(total === undefined ? {} : { total }),
                    ...(cursor === undefined ? {} : { cursor }),
                };
            });
        });
        return () => { live = false; };
    }, [load, row, request, attempt]);
    const count = thread.total === undefined
        ? ''
        : ' · ' + t('comments.count', { shown: thread.items.length, total: thread.total });
    return (_jsxs("section", { className: css.comments, children: [_jsxs("h4", { className: css.commentsTitle, children: [t('comments.heading'), count] }), thread.status === 'loading' && thread.items.length === 0 && _jsx("p", { className: css.state, children: t('card.loading') }), thread.status === 'failed' && thread.failure !== undefined && (_jsxs("div", { className: css.failure, children: [_jsx("p", { className: css.state, children: zhihuPanelFailureLine(t, thread.failure) }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => {
                            setThread(previous => ({ ...previous, status: 'loading' }));
                            setAttempt(count => count + 1);
                        }, children: t('panel.retry') })] })), thread.status === 'ready' && thread.items.length === 0 && _jsx("p", { className: css.state, children: t('comments.empty') }), thread.items.length > 0 && (_jsx("ol", { className: css.commentList, children: thread.items.map(item => (_jsxs("li", { className: css.comment, children: [_jsx("p", { className: css.commentText, children: item.text }), _jsxs("span", { className: css.meta, children: [item.author === '' ? t('panel.anonymous') : item.author, ' · ', item.likes === 1 ? t('read.upvotesOne') : t('read.upvotes', { count: item.likes }), item.replies > 0 && (_jsxs(_Fragment, { children: [' · ', item.replies === 1
                                            ? t('comments.repliesOne')
                                            : t('comments.replies', { count: item.replies })] }))] }), item.replies > 0 && loadReplies !== undefined && (_jsx(ZhihuReplies, { comment: item, t: t, load: loadReplies }))] }, item.id))) })), thread.status === 'ready' && thread.cursor !== undefined && (_jsx(Button, { variant: "outline", size: "sm", onClick: () => {
                    if (thread.cursor !== undefined)
                        setRequest({ limit: COMMENT_STEP, cursor: thread.cursor });
                }, children: t('comments.more') }))] }));
}
/** Replies one request asks for: the endpoint's own page size, as for the thread above. */
const REPLY_STEP = 10;
/**
 * Render the replies under one root comment, requested only once the reader asks for them.
 *
 * Zhihu keeps one level of replies: a reply to a reply arrives in the same list, so nothing here
 * opens a further thread.
 * @param props.comment - the root comment whose replies these are.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.load - reads one slice of the replies.
 * @returns the reply list, or the button that reveals it.
 */
export function ZhihuReplies({ comment, t, load }) {
    const [thread, setThread] = useState({ open: false, status: 'loading', items: [] });
    const [request, setRequest] = useState({ limit: REPLY_STEP });
    /** Counts reads of the same slice, so a retry runs again with the request unchanged. */
    const [attempt, setAttempt] = useState(0);
    const open = thread.open;
    useEffect(() => {
        if (!open)
            return;
        let live = true;
        setThread(previous => ({ ...previous, status: 'loading' }));
        void load(comment.id, request).then((result) => {
            if (!live)
                return;
            setThread((previous) => {
                if (!result.ok)
                    return { ...previous, status: 'failed', failure: result.failure };
                const { items, total, cursor } = result.value;
                const merged = request.cursor === undefined ? items : appendComments(previous.items, items);
                return {
                    ...previous,
                    status: 'ready',
                    items: merged,
                    ...(total === undefined ? {} : { total }),
                    ...(cursor === undefined ? {} : { cursor }),
                };
            });
        });
        return () => { live = false; };
    }, [comment.id, load, open, request, attempt]);
    if (!open) {
        return (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { setThread(previous => ({ ...previous, open: true })); }, children: comment.replies === 1
                ? t('comments.showRepliesOne')
                : t('comments.showReplies', { count: comment.replies }) }));
    }
    return (_jsxs("div", { className: css.replies, children: [thread.status === 'loading' && thread.items.length === 0 && _jsx("p", { className: css.state, children: t('card.loading') }), thread.status === 'failed' && thread.failure !== undefined && (_jsxs("div", { className: css.failure, children: [_jsx("p", { className: css.state, children: zhihuPanelFailureLine(t, thread.failure) }), _jsx(Button, { variant: "outline", size: "sm", onClick: () => {
                            setThread(previous => ({ ...previous, status: 'loading' }));
                            setAttempt(count => count + 1);
                        }, children: t('panel.retry') })] })), thread.status === 'ready' && thread.items.length === 0 && _jsx("p", { className: css.state, children: t('comments.empty') }), thread.items.length > 0 && (_jsx("ul", { className: css.replyList, children: thread.items.map(item => (_jsxs("li", { className: css.reply, children: [_jsx("p", { className: css.commentText, children: item.text }), _jsxs("span", { className: css.meta, children: [item.author === '' ? t('panel.anonymous') : item.author, ' · ', item.likes === 1 ? t('read.upvotesOne') : t('read.upvotes', { count: item.likes })] })] }, item.id))) })), thread.status === 'ready' && thread.cursor !== undefined && (_jsx(Button, { variant: "outline", size: "sm", onClick: () => {
                    if (thread.cursor !== undefined)
                        setRequest({ limit: REPLY_STEP, cursor: thread.cursor });
                }, children: t('comments.more') }))] }));
}
/**
 * Render one row's upvote count, with the reader's own vote button when the seat offers one.
 *
 * Zhihu names the vote to hold rather than a toggle, so a second click withdraws the first; a
 * repeated `up` leaves the account where it was. The read reports the vote this reader already
 * holds, so a reopened row shows the state the account is in.
 * @param props.kind - content kind the row links to; a question is followed, not voted on.
 * @param props.id - lossless content id.
 * @param props.count - upvote count the read reported.
 * @param props.voted - true when the read reported this reader's own upvote.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.cast - casts or withdraws the reader's vote; omitted where the seat cannot vote.
 * @returns the count, and the button when a vote is possible.
 */
function ZhihuVote({ kind, id, count, voted, t, cast }) {
    const [state, setState] = useState({ count, voted, busy: false });
    const votable = cast !== undefined && kind !== 'question';
    const label = (total) => total === 1 ? t('read.upvotesOne') : t('read.upvotes', { count: total });
    const send = (vote) => {
        if (cast === undefined || state.busy || kind === 'question')
            return;
        setState(previous => ({ ...previous, busy: true }));
        void cast({ kind, id, vote }).then((outcome) => {
            if (!outcome.ok) {
                setState(previous => ({ ...previous, busy: false, failure: outcome.failure }));
                return;
            }
            setState({
                count: outcome.value.voteupCount ?? state.count,
                voted: outcome.value.voted,
                busy: false,
            });
        });
    };
    return (_jsxs(_Fragment, { children: [_jsx("span", { children: label(state.count) }), votable && (_jsx(Button, { variant: "ghost", size: "sm", disabled: state.busy, onClick: () => { send(state.voted ? 'none' : 'up'); }, children: state.voted ? t('read.upvoted') : t('read.upvote') })), state.failure !== undefined && _jsx("span", { className: css.writeFailure, children: zhihuPanelFailureLine(t, state.failure) })] }));
}
/**
 * Collections asked about in one membership question. Zhihu answers one collection per request and
 * the transport spaces requests, so sixteen collections cost sixteen intervals; asking in batches
 * lets the marks appear while the rest are still being asked about.
 */
const HELD_BATCH = 6;
/**
 * @param ids - collection ids known to hold the row.
 * @param id - collection id to add.
 * @returns `ids` with `id` at the end, unchanged when it is already there.
 */
function withHeld(ids, id) {
    return ids.includes(id) ? ids : [...ids, id];
}
/** Menu id that names no collection, so a row with nothing to pick still closes the menu. */
const NO_COLLECTION = '';
/** Menu id that asks for a new collection instead of picking one of the listed ones. */
const NEW_COLLECTION = 'new';
/**
 * Render the collection control of one opened row: a button that files the row into one of the
 * reader's collections, and takes it out again when a collection already holding it is picked.
 *
 * A read names no item's memberships, so the opening menu asks each collection whether it holds the
 * row and marks the ones that answer yes; the marks arrive while the reader is already picking, and
 * a pick made in the meantime stays marked.
 * @param props.kind - content kind the row links to; a question is followed, not collected.
 * @param props.id - lossless content id.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.collections - lists the reader's own collections.
 * @param props.held - reports which of those collections hold the row.
 * @param props.collect - adds the row to a collection or removes it again.
 * @param props.create - creates a collection and files the row into it; omitted where the seat cannot write.
 * @returns the button, its menu of collections, and any refusal.
 */
function ZhihuCollect({ kind, id, t, collections, held, collect, create }) {
    const [open, setOpen] = useState(false);
    const [naming, setNaming] = useState(false);
    const [name, setName] = useState('');
    const [list, setList] = useState({ status: 'idle', items: [] });
    const [state, setState] = useState({ saved: [], busy: false });
    // The list is asked for once per opening: the request settles after the effect ran, so its own
    // status change must not restart it.
    const asked = useRef(false);
    useEffect(() => {
        if (!open || asked.current)
            return;
        asked.current = true;
        let live = true;
        setList({ status: 'loading', items: [] });
        void collections().then((outcome) => {
            if (!live)
                return;
            if (!outcome.ok) {
                setList({ status: 'idle', items: [] });
                setState(previous => ({ ...previous, busy: false, failure: outcome.failure }));
                return;
            }
            setList({ status: 'ready', items: outcome.value.items });
        });
        return () => {
            live = false;
            asked.current = false;
        };
    }, [collections, open]);
    // Membership is asked for once the list names the collections, in batches so the marks appear
    // while the rest are still being asked about. A refusal stops the walk and keeps what it found.
    const inquiry = useRef(0);
    useEffect(() => {
        if (!open || list.status !== 'ready' || list.items.length === 0)
            return;
        const round = inquiry.current + 1;
        inquiry.current = round;
        let live = true;
        void (async () => {
            for (let start = 0; start < list.items.length; start += HELD_BATCH) {
                const batch = list.items.slice(start, start + HELD_BATCH).map(item => item.id);
                const outcome = await held({ kind, id, collectionIds: batch });
                // The reader may have closed the menu, or opened it again, while the walk was in flight.
                // oxlint-disable-next-line typescript/no-unnecessary-condition -- `live` flips in cleanup.
                if (!live || inquiry.current !== round)
                    return;
                if (!outcome.ok) {
                    setState(previous => ({ ...previous, failure: outcome.failure }));
                    return;
                }
                const found = outcome.value.held;
                if (found.length === 0)
                    continue;
                setState(previous => ({ ...previous, saved: found.reduce(withHeld, previous.saved) }));
            }
        })();
        return () => { live = false; };
    }, [held, id, kind, list, open]);
    const pick = (collectionId) => {
        if (state.busy)
            return;
        const removing = state.saved.includes(collectionId);
        setState(previous => ({ ...previous, busy: true }));
        void collect({ kind, id, collectionId, collected: !removing }).then((outcome) => {
            if (!outcome.ok) {
                setState(previous => ({ ...previous, busy: false, failure: outcome.failure }));
                return;
            }
            const kept = outcome.value.collected
                ? withHeld(state.saved, collectionId)
                : state.saved.filter(entry => entry !== collectionId);
            setState(previous => ({ ...previous, busy: false, saved: kept }));
        });
    };
    /**
     * Create the named collection and file the row into it: the reader asked for both, and a new
     * collection holding nothing would leave them to pick it again.
     */
    const createNamed = () => {
        const title = name.trim();
        if (state.busy || title.length === 0 || create === undefined)
            return;
        setState(previous => ({ ...previous, busy: true }));
        void create(title).then((outcome) => {
            if (!outcome.ok) {
                setState(previous => ({ ...previous, busy: false, failure: outcome.failure }));
                return;
            }
            const made = outcome.value;
            setList(previous => ({ status: 'ready', items: [...previous.items, made] }));
            setNaming(false);
            setName('');
            void collect({ kind, id, collectionId: made.id, collected: true }).then((filed) => {
                if (!filed.ok) {
                    setState(previous => ({ ...previous, busy: false, saved: withHeld(previous.saved, made.id), failure: filed.failure }));
                    return;
                }
                setState(previous => ({
                    ...previous,
                    busy: false,
                    saved: filed.value.collected ? withHeld(previous.saved, made.id) : previous.saved,
                }));
            });
        });
    };
    const listed = list.items.length === 0
        ? [{ id: NO_COLLECTION, label: list.status === 'loading' ? t('card.loading') : t('read.noCollections') }]
        : list.items.map(item => ({ id: item.id, label: item.title }));
    const items = create === undefined ? listed : [...listed, { id: NEW_COLLECTION, label: t('read.newCollection') }];
    return (_jsxs(_Fragment, { children: [_jsx(Menu, { open: open, onClose: () => { setOpen(false); }, items: items, selectedIds: state.saved, onSelect: (collectionId) => {
                    setOpen(false);
                    if (collectionId === NEW_COLLECTION) {
                        setNaming(true);
                        return;
                    }
                    if (collectionId !== NO_COLLECTION)
                        pick(collectionId);
                }, portal: true, anchor: (_jsx(Button, { variant: "ghost", size: "sm", disabled: state.busy, "aria-haspopup": "menu", "aria-expanded": open, "aria-label": t('read.collect'), onClick: () => { setOpen(!open); }, children: state.saved.length === 0 ? t('read.collect') : t('read.collected') })) }), naming && (_jsxs("span", { className: css.naming, children: [_jsx(Input, { value: name, "aria-label": t('read.collectionName'), placeholder: t('read.collectionName'), maxLength: 50, disabled: state.busy, onChange: (event) => { setName(event.target.value); }, onKeyDown: (event) => {
                            if (event.key === 'Enter') {
                                event.preventDefault();
                                createNamed();
                                return;
                            }
                            if (event.key === 'Escape') {
                                event.preventDefault();
                                setNaming(false);
                                setName('');
                            }
                        } }), _jsx(Button, { variant: "outline", size: "sm", disabled: state.busy || name.trim().length === 0, onClick: createNamed, children: t('read.createCollection') }), _jsx(Button, { variant: "ghost", size: "sm", disabled: state.busy, onClick: () => { setNaming(false); setName(''); }, children: t('read.cancel') })] })), state.failure !== undefined && _jsx("span", { className: css.writeFailure, children: zhihuPanelFailureLine(t, state.failure) })] }));
}
/**
 * Render one opened row: its title, body, author line, and the refusal path.
 * @param props.state - the open row, its content, or its refusal.
 * @param props.t - copy of the Zhihu namespace.
 * @param props.onRetry - called when the reader retries a refused read.
 * @param props.onOpenLink - opens a row a link inside the body addresses, so a body citing another row reads in place.
 * @param props.onAsk - drafts a conversation about this row; omitted where the seat has no Workspace.
 * @param props.onComments - reads the row's thread; omitted where the seat has no comment lane.
 * @param props.onReplies - reads a comment's replies; omitted where the seat has no reply lane.
 * @param props.onVote - casts the reader's own upvote; omitted where the seat cannot write one.
 * @param props.onCollections - lists the reader's own collections; omitted where the seat cannot write.
 * @param props.onHeld - reports which collections hold the row; omitted where the seat cannot write.
 * @param props.onCollect - files the row into a collection; omitted where the seat cannot write.
 * @param props.onCreateCollection - creates a collection of the reader's account; omitted where the seat cannot write.
 * @returns the opened row.
 */
export function ZhihuOpenedContent({ state, t, onRetry, onOpenLink, onAsk, onComments, onReplies, onVote, onCollections, onHeld, onCollect, onCreateCollection, }) {
    const collectable = onCollections !== undefined && onHeld !== undefined && onCollect !== undefined
        && state.row.kind !== 'question'
        ? state.row.kind
        : undefined;
    return (_jsxs("div", { className: css.content, children: [_jsx("h3", { className: css.detailTitle, children: state.status === 'ready' && state.item.title !== '' ? state.item.title : state.row.title }), _jsx("p", { className: css.notice, children: t('panel.untrusted') }), onAsk !== undefined && (_jsx(Button, { variant: "outline", size: "sm", onClick: onAsk, children: t('ask.action') })), state.status === 'loading' && _jsx("p", { className: css.state, children: t('card.loading') }), state.status === 'linked' && (_jsxs(_Fragment, { children: [_jsx("p", { className: css.paragraph, children: state.row.excerpt }), _jsx("p", { className: css.state, children: t('read.noBody') }), state.failure !== undefined && (_jsxs("div", { className: css.failure, children: [_jsx("p", { className: css.state, children: zhihuPanelFailureLine(t, state.failure) }), _jsx(Button, { variant: "outline", size: "sm", onClick: onRetry, children: t('panel.retry') })] }))] })), state.status === 'failed' && (_jsxs("div", { className: css.failure, children: [_jsx("p", { className: css.state, children: zhihuPanelFailureLine(t, state.failure) }), _jsx(Button, { variant: "outline", size: "sm", onClick: onRetry, children: t('panel.retry') })] })), state.status === 'ready' && state.item.contentMarkdown.trim() === '' && (_jsx("p", { className: css.state, children: t('read.bodyEmpty') })), state.status === 'ready' && state.item.contentMarkdown.trim() !== '' && (_jsx(ZhihuBody, { text: state.item.contentMarkdown, t: t, onOpenLink: onOpenLink })), state.status === 'ready' && state.item.contentTruncated && (_jsx("p", { className: css.state, children: t('read.truncated') })), state.status === 'ready' && (_jsxs("p", { className: css.meta, children: [state.item.author === '' ? t('panel.anonymous') : state.item.author + ' · ', _jsx(ZhihuVote, { kind: state.row.kind, id: state.row.id, count: state.item.voteupCount, voted: state.item.voted === true, t: t, ...(onVote === undefined ? {} : { cast: onVote }) }), collectable !== undefined && onCollections !== undefined && onHeld !== undefined
                        && onCollect !== undefined && (_jsx(ZhihuCollect, { kind: collectable, id: state.row.id, t: t, collections: onCollections, held: onHeld, collect: onCollect, create: onCreateCollection }))] })), _jsx("a", { className: css.original, href: state.row.url, target: "_blank", rel: "noreferrer", children: t('panel.openOriginal') }), onComments !== undefined && (_jsx(ZhihuComments, { row: state.row, t: t, load: onComments, ...(onReplies === undefined ? {} : { loadReplies: onReplies }) }))] }));
}
//# sourceMappingURL=ZhihuContent.js.map