import { RemoteError } from '@deepseek-ai/dsh-typert-protocol';
/** Rows requested per feed: a fixed product cap, not a deployment setting. */
const FEED_LIMIT = 20;
/**
 * Hold the Zhihu namespace as the Client's inject seat attaches it, so a face built before the
 * namespace appears still reads it when a request arrives.
 * @returns the writer the inject callback calls and the reader the face holds.
 */
export function zhihuRemoteReader() {
    let remote;
    return {
        attach: (next) => { remote = next; },
        read: () => remote,
    };
}
/**
 * Bind a face factory to the slot's `inject` seat, which passes the session id first.
 * @param face - factory produced by {@link zhihuPanelFace}.
 * @returns the callback a `sidebar.right.pane.tab` registration declares.
 */
export function zhihuPanelInject(face) {
    return (_sessionId, actions) => face(actions);
}
/**
 * Build the panel body's injected face.
 * @param resolveRemote - reads the Zhihu Remote namespace, or undefined while the Host does not publish it.
 * @param ask - sends the row's discussion draft and reports what happened to it.
 * @returns the face the `sidebar.right.pane.tab` registration exposes.
 */
export function zhihuPanelFace(resolveRemote, ask) {
    return (actions) => {
        /** Latest request per tab and segment, so an older answer writes nothing. */
        const generations = new Map();
        /** Latest open per tab, so an answer for a row the reader left writes nothing. */
        const readings = new Map();
        const armed = new Set();
        return {
            load(tabId, segment, signal) {
                if (signal.aborted)
                    return;
                const remote = resolveRemote();
                if (remote === undefined) {
                    actions.failed(tabId, segment, new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: segment }));
                    return;
                }
                if (!armed.has(tabId)) {
                    armed.add(tabId);
                    signal.addEventListener('abort', () => {
                        armed.delete(tabId);
                        generations.delete(tabId);
                        readings.delete(tabId);
                        actions.forget(tabId);
                    }, { once: true });
                }
                const perTab = generations.get(tabId) ?? new Map();
                generations.set(tabId, perTab);
                const generation = (perTab.get(segment) ?? 0) + 1;
                perTab.set(segment, generation);
                actions.loading(tabId, segment);
                void remote.feed({ kind: segment, limit: FEED_LIMIT }).then((result) => {
                    if (signal.aborted || perTab.get(segment) !== generation)
                        return;
                    if (!result.ok) {
                        actions.failed(tabId, segment, result.error);
                        return;
                    }
                    actions.loaded(tabId, segment, result.value.rows);
                });
            },
            read(tabId, row, signal) {
                if (signal.aborted)
                    return;
                const remote = resolveRemote();
                actions.open(tabId, row);
                if (remote === undefined) {
                    actions.openFailed(tabId, row, new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: row.kind }));
                    return;
                }
                const reading = (readings.get(tabId) ?? 0) + 1;
                readings.set(tabId, reading);
                void remote.read({ kind: row.kind, id: row.id, title: row.title }).then((result) => {
                    if (signal.aborted || readings.get(tabId) !== reading)
                        return;
                    if (!result.ok) {
                        // An article body is located by title; a miss still leaves its excerpt worth reading.
                        if (row.kind === 'article')
                            actions.linked(tabId, row, result.error);
                        else
                            actions.openFailed(tabId, row, result.error);
                        return;
                    }
                    actions.opened(tabId, row, result.value);
                });
            },
            comments(row, slice) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: row.kind }),
                    });
                }
                return remote.comments({ kind: row.kind, id: row.id, ...slice }).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            replies(commentId, slice) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: 'comments' }),
                    });
                }
                return remote.replies({ commentId, ...slice }).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            vote(query) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: query.kind }),
                    });
                }
                return remote.vote(query).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            collections(limit) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: 'collections' }),
                    });
                }
                return remote.collections(limit === undefined ? {} : { limit }).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            collect(query) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: query.kind }),
                    });
                }
                return remote.collect(query).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            held(query) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: 'held' }),
                    });
                }
                return remote.held(query).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            createCollection(title) {
                const remote = resolveRemote();
                if (remote === undefined) {
                    return Promise.resolve({
                        ok: false,
                        failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind: 'collections' }),
                    });
                }
                return remote.createCollection({ title }).then(result => result.ok
                    ? { ok: true, value: result.value }
                    : { ok: false, failure: result.error });
            },
            ask,
        };
    };
}
//# sourceMappingURL=zhihu-panel-face.js.map