import { RemoteError } from '@deepseek-ai/dsh-typert-protocol';
/** Rows one page requests: ten, so a recommendation page fills the viewport. */
const PAGE_LIMIT = 10;
/**
 * Hits one search page requests: the endpoint caps a response at twenty entries and spends that
 * budget on promo cards too, so a full entry page is what keeps a page of results worth showing.
 */
const SEARCH_LIMIT = 20;
/**
 * Narrow one lane to the wire fields a `topic` read carries.
 * @param lane - the keyword the reader watches and the order they picked.
 * @returns the request fields the Host reads.
 */
function laneRequest(lane) {
    return {
        topic: lane.topic,
        ...(lane.sort === undefined ? {} : { sort: lane.sort }),
        ...(lane.timeWindow === undefined ? {} : { timeWindow: lane.timeWindow }),
    };
}
/**
 * Build the page face over a lazily resolved namespace.
 * @param resolveRemote - reads the Zhihu Remote namespace, or undefined while the Host does not publish it.
 * @returns the face the page component calls.
 */
export function zhihuPageFace(resolveRemote) {
    function unavailable(kind) {
        return {
            ok: false,
            failure: new RemoteError('zhihu/unavailable', 'The Zhihu Remote namespace is not mounted on this Client', { kind }),
        };
    }
    return {
        async feed(kind, cursor, lane) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(kind);
            const request = {
                kind,
                limit: PAGE_LIMIT,
                ...(cursor === undefined ? {} : { cursor }),
                ...(kind !== 'topic' || lane === undefined ? {} : laneRequest(lane)),
            };
            const result = await remote.feed(request);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async search(query, cursor) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('search');
            const request = cursor === undefined
                ? { query, limit: SEARCH_LIMIT }
                : { query, limit: SEARCH_LIMIT, cursor };
            const result = await remote.search(request);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async read(row) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(row.kind);
            const result = await remote.read({ kind: row.kind, id: row.id, title: row.title });
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async comments(row, slice) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(row.kind);
            const result = await remote.comments({ kind: row.kind, id: row.id, ...slice });
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async replies(commentId, slice) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('comments');
            const result = await remote.replies({ commentId, ...slice });
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async vote(query) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(query.kind);
            const result = await remote.vote(query);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async collections(limit) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('collections');
            const result = await remote.collections(limit === undefined ? {} : { limit });
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async collect(query) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(query.kind);
            const result = await remote.collect(query);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async held(query) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('held');
            const result = await remote.held(query);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async createCollection(title) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('collections');
            const result = await remote.createCollection({ title });
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async settings() {
            const remote = resolveRemote();
            if (remote === undefined)
                return undefined;
            const result = await remote.settings();
            return result.ok ? result.value : undefined;
        },
        async state() {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('state');
            const result = await remote.state();
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async saveState(document) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable('state');
            const result = await remote.saveState(document);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
        async export(query) {
            const remote = resolveRemote();
            if (remote === undefined)
                return unavailable(query.kind);
            const result = await remote.export(query);
            return result.ok ? { ok: true, value: result.value } : { ok: false, failure: result.error };
        },
    };
}
//# sourceMappingURL=zhihu-page-face.js.map