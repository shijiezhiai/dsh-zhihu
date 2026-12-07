var __runInitializers = (this && this.__runInitializers) || function (thisArg, initializers, value) {
    var useValue = arguments.length > 2;
    for (var i = 0; i < initializers.length; i++) {
        value = useValue ? initializers[i].call(thisArg, value) : initializers[i].call(thisArg);
    }
    return useValue ? value : void 0;
};
var __esDecorate = (this && this.__esDecorate) || function (ctor, descriptorIn, decorators, contextIn, initializers, extraInitializers) {
    function accept(f) { if (f !== void 0 && typeof f !== "function") throw new TypeError("Function expected"); return f; }
    var kind = contextIn.kind, key = kind === "getter" ? "get" : kind === "setter" ? "set" : "value";
    var target = !descriptorIn && ctor ? contextIn["static"] ? ctor : ctor.prototype : null;
    var descriptor = descriptorIn || (target ? Object.getOwnPropertyDescriptor(target, contextIn.name) : {});
    var _, done = false;
    for (var i = decorators.length - 1; i >= 0; i--) {
        var context = {};
        for (var p in contextIn) context[p] = p === "access" ? {} : contextIn[p];
        for (var p in contextIn.access) context.access[p] = contextIn.access[p];
        context.addInitializer = function (f) { if (done) throw new TypeError("Cannot add initializers after decoration has completed"); extraInitializers.push(accept(f || null)); };
        var result = (0, decorators[i])(kind === "accessor" ? { get: descriptor.get, set: descriptor.set } : descriptor[key], context);
        if (kind === "accessor") {
            if (result === void 0) continue;
            if (result === null || typeof result !== "object") throw new TypeError("Object expected");
            if (_ = accept(result.get)) descriptor.get = _;
            if (_ = accept(result.set)) descriptor.set = _;
            if (_ = accept(result.init)) initializers.unshift(_);
        }
        else if (_ = accept(result)) {
            if (kind === "field") initializers.unshift(_);
            else descriptor[key] = _;
        }
    }
    if (target) Object.defineProperty(target, contextIn.name, descriptor);
    done = true;
};
import z from '@deepseek-ai/schemastery';
import { Remote, RemoteError, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol';
import { ZhihuError } from "../service/index.js";
import { credentialRef } from '@deepseek-ai/dsh-credentials';
import { fileCapture, noteName, notePath, readDocument, statePath, writeDocument, ObsidianError } from "./obsidian.js";
import { assertStateDocument, readStateDocument } from "./state.js";
/** Seam failure codes this Remote can name; anything else stays a carrier failure. */
const FAILURE_CODES = {
    ZHIHU_LOGIN_REQUIRED: 'zhihu/login-required',
    ZHIHU_RATE_LIMITED: 'zhihu/rate-limited',
    ZHIHU_BLOCKED: 'zhihu/blocked',
    ZHIHU_NOT_FOUND: 'zhihu/not-found',
    ZHIHU_BAD_RESPONSE: 'zhihu/bad-response',
    ZHIHU_PROVIDER_UNAVAILABLE: 'zhihu/unavailable',
    ZHIHU_PROVIDER_CONFIGURED_MISSING: 'zhihu/unavailable',
    ZHIHU_PROVIDER_CONFIGURED_UNAVAILABLE: 'zhihu/unavailable',
    ZHIHU_PROVIDER_AMBIGUOUS: 'zhihu/unavailable',
    ZHIHU_DUPLICATE_PROVIDER: undefined,
};
/** Orders a `topic` feed accepts, in the order an entry is offered. */
const FEED_SORTS = ['relevance', 'newest', 'top'];
/** Votes a vote call accepts, in the order a reader meets them. */
const VOTES = ['up', 'none'];
/** Content kinds a collection change accepts; a question is followed rather than collected. */
const COLLECT_KINDS = ['answer', 'article'];
/** Time windows a `topic` feed accepts, narrowest first. */
const FEED_WINDOWS = ['day', 'week', 'month', 'year'];
/**
 * Read one enumerable wire value, refusing anything the seam does not accept.
 * @param allowed - the values this field accepts.
 * @param value - value the Client sent.
 * @param field - field name reported by the refusal.
 * @returns the same value once it is one of `allowed`.
 */
function readMember(allowed, value, field) {
    const found = allowed.find(candidate => candidate === value);
    if (found === undefined) {
        throw new RemoteError('gateway/bad-request', `${field} must be one of ${allowed.join(', ')}, received ${value}`, {});
    }
    return found;
}
/**
 * Reject a wire limit the seam cannot honour.
 * @param limit - limit supplied by the Client.
 * @returns the same limit once it is a positive integer.
 */
function requireLimit(limit) {
    if (!Number.isSafeInteger(limit) || limit < 1) {
        throw new RemoteError('gateway/bad-request', `limit must be a positive integer, received ${String(limit)}`, {});
    }
    return limit;
}
/**
 * Translate one seam failure into its declared Remote code.
 * @param error - value thrown by `ctx.zhihu.feed` or `ctx.zhihu.read`.
 * @param kind - the request the failed call named.
 * @returns the Remote failure, or undefined when the code stays unclassified.
 */
function seamFailure(error, kind) {
    if (!(error instanceof ZhihuError))
        return undefined;
    const code = FAILURE_CODES[error.code];
    if (code === undefined)
        return undefined;
    return new RemoteError(code, error.message, { kind }, { cause: error });
}
/**
 * Render the day a capture was saved, in the reader's own time zone.
 * @param now - the moment the capture landed.
 * @returns `YYYY-MM-DD`.
 */
function localDay(now) {
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${String(now.getFullYear())}-${month}-${day}`;
}
let ZhihuController = (() => {
    let _classSuper = TypertRemoteService;
    let _instanceExtraInitializers = [];
    let _settings_decorators;
    let _state_decorators;
    let _saveState_decorators;
    let _feed_decorators;
    let _read_decorators;
    let _search_decorators;
    let _comments_decorators;
    let _replies_decorators;
    let _vote_decorators;
    let _collections_decorators;
    let _createCollection_decorators;
    let _collect_decorators;
    let _held_decorators;
    let _export_decorators;
    return class ZhihuController extends _classSuper {
        static {
            const _metadata = typeof Symbol === "function" && Symbol.metadata ? Object.create(_classSuper[Symbol.metadata] ?? null) : void 0;
            _settings_decorators = [Remote];
            _state_decorators = [Remote];
            _saveState_decorators = [Remote];
            _feed_decorators = [Remote];
            _read_decorators = [Remote];
            _search_decorators = [Remote];
            _comments_decorators = [Remote];
            _replies_decorators = [Remote];
            _vote_decorators = [Remote];
            _collections_decorators = [Remote];
            _createCollection_decorators = [Remote];
            _collect_decorators = [Remote];
            _held_decorators = [Remote];
            _export_decorators = [Remote];
            __esDecorate(this, null, _settings_decorators, { kind: "method", name: "settings", static: false, private: false, access: { has: obj => "settings" in obj, get: obj => obj.settings }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _state_decorators, { kind: "method", name: "state", static: false, private: false, access: { has: obj => "state" in obj, get: obj => obj.state }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _saveState_decorators, { kind: "method", name: "saveState", static: false, private: false, access: { has: obj => "saveState" in obj, get: obj => obj.saveState }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _feed_decorators, { kind: "method", name: "feed", static: false, private: false, access: { has: obj => "feed" in obj, get: obj => obj.feed }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _read_decorators, { kind: "method", name: "read", static: false, private: false, access: { has: obj => "read" in obj, get: obj => obj.read }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _search_decorators, { kind: "method", name: "search", static: false, private: false, access: { has: obj => "search" in obj, get: obj => obj.search }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _comments_decorators, { kind: "method", name: "comments", static: false, private: false, access: { has: obj => "comments" in obj, get: obj => obj.comments }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _replies_decorators, { kind: "method", name: "replies", static: false, private: false, access: { has: obj => "replies" in obj, get: obj => obj.replies }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _vote_decorators, { kind: "method", name: "vote", static: false, private: false, access: { has: obj => "vote" in obj, get: obj => obj.vote }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _collections_decorators, { kind: "method", name: "collections", static: false, private: false, access: { has: obj => "collections" in obj, get: obj => obj.collections }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _createCollection_decorators, { kind: "method", name: "createCollection", static: false, private: false, access: { has: obj => "createCollection" in obj, get: obj => obj.createCollection }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _collect_decorators, { kind: "method", name: "collect", static: false, private: false, access: { has: obj => "collect" in obj, get: obj => obj.collect }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _held_decorators, { kind: "method", name: "held", static: false, private: false, access: { has: obj => "held" in obj, get: obj => obj.held }, metadata: _metadata }, null, _instanceExtraInitializers);
            __esDecorate(this, null, _export_decorators, { kind: "method", name: "export", static: false, private: false, access: { has: obj => "export" in obj, get: obj => obj.export }, metadata: _metadata }, null, _instanceExtraInitializers);
            if (_metadata) Object.defineProperty(this, Symbol.metadata, { enumerable: true, configurable: true, writable: true, value: _metadata });
        }
        config = __runInitializers(this, _instanceExtraInitializers);
        static inject = ['zhihu', 'typert'];
        static Config = z.object({
            defaultLimit: z.natural().min(1).default(20),
            maxLimit: z.natural().min(1).default(50),
            quoteMaxChars: z.natural().min(1).default(1200),
            obsidianUrl: z.string().default('https://127.0.0.1:27124'),
            obsidianFolder: z.string().default('zhihu'),
            obsidianCredential: z.string().default('OBSIDIAN_API_KEY'),
        });
        constructor(ctx, config) {
            super(ctx, 'zhihuController', { namespace: 'zhihu' });
            this.config = config;
        }
        /**
         * Report the deployment settings the browser half applies.
         * @returns the passage cap this deployment sets.
         */
        settings() {
            return Promise.resolve({ quoteMaxChars: this.config.quoteMaxChars });
        }
        /**
         * Read the page state another machine stored in the vault.
         * @returns the stored document; a vault that holds none or cannot be reached answers with nothing.
         */
        async state() {
            const token = await this.storedObsidianToken();
            if (token === undefined)
                return {};
            const target = { url: this.config.obsidianUrl, folder: this.config.obsidianFolder, token };
            let stored;
            try {
                stored = await readDocument(target, statePath(this.config.obsidianFolder));
            }
            catch (error) {
                /* v8 ignore next 3 -- the vault reports every refusal as ObsidianError */
                if (error instanceof ObsidianError)
                    return {};
                /* v8 ignore next -- the rethrow only carries a failure readNote never reports */
                throw error;
            }
            const document = stored === undefined ? undefined : readStateDocument(stored);
            return document === undefined ? {} : { document };
        }
        /**
         * Store the page state so another machine opens the same page.
         * @param document - the fields two machines share, with the format version and write instant.
         * @returns whether the vault took the document; a vault that refuses leaves the local copy in charge.
         */
        async saveState(document) {
            assertStateDocument(document);
            const token = await this.storedObsidianToken();
            if (token === undefined)
                return { saved: false };
            const target = { url: this.config.obsidianUrl, folder: this.config.obsidianFolder, token };
            try {
                await writeDocument(target, statePath(this.config.obsidianFolder), JSON.stringify(document));
            }
            catch (error) {
                /* v8 ignore next 3 -- the vault reports every refusal as ObsidianError */
                if (error instanceof ObsidianError)
                    return { saved: false };
                /* v8 ignore next -- the rethrow only carries a failure readNote never reports */
                throw error;
            }
            return { saved: true };
        }
        /**
         * Read one bounded feed page from the selected provider.
         * @param request - feed kind and an optional item limit.
         * @returns rows carrying ids, titles, heat labels, excerpts and canonical URLs.
         */
        async feed(request) {
            const query = this.resolve(request);
            try {
                const page = await this.ctx.zhihu.feed(query);
                return { rows: page.items, ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Read one question or answer as plain text.
         * @param request - content kind, lossless id, an article's title, and an optional answer count.
         * @returns the title, body text, author, upvotes and canonical URL.
         */
        async read(request) {
            const query = this.resolveRead(request);
            try {
                return await this.ctx.zhihu.read(query);
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Search Zhihu content.
         * @param request - query text, an optional hit count, and an optional continuation token.
         * @returns one page of matching rows with nothing removed.
         */
        async search(request) {
            const query = this.resolveSearch(request);
            try {
                const page = await this.ctx.zhihu.search(query);
                return { rows: page.items, ...(page.cursor === undefined ? {} : { cursor: page.cursor }) };
            }
            catch (error) {
                const failure = seamFailure(error, 'search');
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Read one slice of a content's root comments, ranked by Zhihu's own hotness score.
         * @param request - content kind, lossless id, an optional comment count, and an optional cursor.
         * @returns the comments with their authors, likes, replies and dates, and where to read on.
         */
        async comments(request) {
            const query = this.resolveComments(request);
            try {
                const page = await this.ctx.zhihu.comments(query);
                return {
                    items: page.items,
                    ...(page.total === undefined ? {} : { total: page.total }),
                    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
                };
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Read the replies under one root comment.
         * @param request - the root comment id, an optional reply limit, and an optional cursor.
         * @returns one slice of the replies, the thread size when the payload names it, and where to
         * read on.
         */
        async replies(request) {
            const query = this.resolveReplies(request);
            try {
                const page = await this.ctx.zhihu.replies(query);
                return {
                    items: page.items,
                    ...(page.total === undefined ? {} : { total: page.total }),
                    ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
                };
            }
            catch (error) {
                const failure = seamFailure(error, 'comments');
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Cast or withdraw the reader's upvote on one answer or article. This is the one call that changes
         * the reader's Zhihu account, so only a reader action reaches it: no tool of this plugin votes.
         * @param request - content kind, lossless id, and the vote to hold after the call.
         * @returns the count the vote left, and the state the reader now holds.
         */
        async vote(request) {
            const query = this.resolveVote(request);
            try {
                return await this.ctx.zhihu.vote(query);
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * List the collections the reader keeps items in.
         * @param request - an optional limit on returned collections.
         * @returns the collections of the reader's own account, in the order Zhihu lists them.
         */
        async collections(request) {
            const limit = request.limit === undefined ? this.config.defaultLimit : requireLimit(request.limit);
            try {
                const items = await this.ctx.zhihu.collections({ limit: Math.min(limit, this.config.maxLimit) });
                return { items: items.map(({ id, title, itemCount }) => ({ id, title, itemCount })) };
            }
            catch (error) {
                const failure = seamFailure(error, 'collections');
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Create one private collection on the reader's account. Like a collection change this writes to
         * the reader's account, so only a reader action reaches it: no tool of this plugin creates one.
         * @param request - the title the reader typed.
         * @returns the collection that now exists on the account.
         */
        async createCollection(request) {
            const title = request.title.trim();
            if (title.length === 0) {
                throw new RemoteError('gateway/bad-request', 'title must not be empty', {});
            }
            try {
                const created = await this.ctx.zhihu.createCollection({ title });
                return { id: created.id, title: created.title, itemCount: created.itemCount };
            }
            catch (error) {
                const failure = seamFailure(error, 'collections');
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Add one answer or article to a collection of the reader, or take it out again. This call changes
         * the reader's Zhihu account, so only a reader action reaches it: no tool of this plugin collects.
         * @param request - the content, the collection, and whether it belongs there after the call.
         * @returns the membership the call left.
         */
        async collect(request) {
            const query = this.resolveCollect(request);
            try {
                return await this.ctx.zhihu.collect(query);
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * Report which of the named collections of the reader hold one answer or article. Membership is
         * read-only and costs one request per collection.
         * @param request - the content and the collections to ask about.
         * @returns the subset of those collections that hold it.
         */
        async held(request) {
            const query = this.resolveHeld(request);
            try {
                return await this.ctx.zhihu.held(query);
            }
            catch (error) {
                const failure = seamFailure(error, query.kind);
                if (failure === undefined)
                    throw error;
                throw failure;
            }
        }
        /**
         * File one capture into the Obsidian vault, adding a marked passage to the note it came from.
         * @param request - the opened row plus the body the reader already holds.
         * @returns the vault path that was written.
         */
        async export(request) {
            const entry = this.resolveExport(request);
            const token = await this.obsidianToken(entry.kind);
            const path = notePath(this.config.obsidianFolder, noteName(entry.title, entry.id));
            try {
                return { path: await fileCapture({ url: this.config.obsidianUrl, folder: this.config.obsidianFolder, token }, path, entry, localDay(new Date())) };
            }
            catch (error) {
                /* v8 ignore next 3 -- putNote reports every failure as ObsidianError */
                if (error instanceof ObsidianError) {
                    throw new RemoteError('zhihu/export-failed', error.message, { kind: entry.kind }, { cause: error });
                }
                /* v8 ignore next -- the rethrow only carries a failure putNote never reports */
                throw error;
            }
        }
        /**
         * Validate one capture before it reaches the vault.
         * @param request - capture as the Client sent it.
         * @returns the same capture once every field a note needs is present.
         */
        resolveExport(request) {
            for (const field of ['id', 'title', 'url']) {
                if (request[field].trim().length === 0) {
                    throw new RemoteError('gateway/bad-request', `${field} must not be empty`, {});
                }
            }
            if (request.discussion !== undefined && request.discussion.heading.trim().length === 0) {
                throw new RemoteError('gateway/bad-request', 'discussion.heading must not be empty', {});
            }
            if (request.excerpt !== undefined) {
                if (request.excerpt.heading.trim().length === 0) {
                    throw new RemoteError('gateway/bad-request', 'excerpt.heading must not be empty', {});
                }
                if (request.excerpt.text.trim().length === 0) {
                    throw new RemoteError('gateway/bad-request', 'excerpt.text must not be empty', {});
                }
            }
            return request;
        }
        /**
         * Read the Local REST API token from the credentials service.
         * @param kind - capture kind, so a refusal names what the reader was filing.
         * @returns the token bytes.
         */
        async obsidianToken(kind) {
            const token = await this.storedObsidianToken();
            if (token === undefined) {
                throw new RemoteError('zhihu/export-failed', `no Obsidian token is stored under ${this.config.obsidianCredential}`, { kind });
            }
            return token;
        }
        /**
         * Read the Local REST API token, without naming a refusal.
         * @returns the token bytes, or undefined when the deployment stores none.
         */
        async storedObsidianToken() {
            const credentials = this.ctx.get('credentials');
            const resolved = credentials === undefined
                ? undefined
                : await credentials.resolve(credentialRef(this.config.obsidianCredential));
            return resolved?.value;
        }
        /**
         * Apply this deployment's limits to one wire request.
         * @param request - request as the Client sent it.
         * @returns the request `ctx.zhihu` must serve.
         */
        resolve(request) {
            const limit = request.limit === undefined ? this.config.defaultLimit : requireLimit(request.limit);
            const cursor = request.cursor;
            const capped = Math.min(limit, this.config.maxLimit);
            const continuation = cursor === undefined ? {} : { cursor };
            if (request.kind !== 'topic')
                return { kind: request.kind, limit: capped, ...continuation };
            const topic = request.topic?.trim() ?? '';
            if (topic.length === 0) {
                throw new RemoteError('gateway/bad-request', 'topic must not be empty for a topic feed', {});
            }
            const sort = request.sort === undefined
                ? undefined
                : readMember(FEED_SORTS, request.sort, 'sort');
            const timeWindow = request.timeWindow === undefined
                ? undefined
                : readMember(FEED_WINDOWS, request.timeWindow, 'timeWindow');
            // An ordered or windowed feed is answered from several pages into one slice, so it continues
            // none of them: the token a Client holds belongs to the unordered feed it read before.
            const ordered = (sort !== undefined && sort !== 'relevance') || timeWindow !== undefined;
            return {
                kind: 'topic',
                topic,
                limit: capped,
                ...(sort === undefined ? {} : { sort }),
                ...(timeWindow === undefined ? {} : { timeWindow }),
                ...(ordered ? {} : continuation),
            };
        }
        /**
         * Validate one search request against this deployment's limits.
         * @param request - request as the Client sent it.
         * @returns the request `ctx.zhihu` must serve.
         */
        resolveSearch(request) {
            if (request.query.trim().length === 0) {
                throw new RemoteError('gateway/bad-request', 'query must not be empty', {});
            }
            const limit = request.limit === undefined ? this.config.defaultLimit : requireLimit(request.limit);
            const cursor = request.cursor;
            return {
                query: request.query,
                limit: Math.min(limit, this.config.maxLimit),
                ...(cursor === undefined || cursor === '' ? {} : { cursor }),
            };
        }
        /**
         * Validate one comments request against this deployment's limits.
         * @param request - request as the Client sent it.
         * @returns the request `ctx.zhihu` must serve.
         */
        /**
         * Validate one replies request and apply the deployment's limit.
         * @param request - the wire request.
         * @returns the seam request.
         */
        resolveReplies(request) {
            if (request.commentId.length === 0) {
                throw new RemoteError('gateway/bad-request', 'commentId must not be empty', {});
            }
            const limit = request.limit === undefined ? this.config.defaultLimit : requireLimit(request.limit);
            return {
                commentId: request.commentId,
                limit: Math.min(limit, this.config.maxLimit),
                ...(request.cursor === undefined ? {} : { cursor: request.cursor }),
            };
        }
        /**
         * Validate one vote before it reaches the seam.
         * @param request - the wire request.
         * @returns the seam request.
         */
        resolveVote(request) {
            if (request.id.length === 0) {
                throw new RemoteError('gateway/bad-request', 'id must not be empty', {});
            }
            return { kind: request.kind, id: request.id, vote: readMember(VOTES, request.vote, 'vote') };
        }
        /**
         * Validate one collection change before it reaches the seam.
         * @param request - the wire request.
         * @returns the seam request.
         */
        resolveCollect(request) {
            if (request.id.length === 0) {
                throw new RemoteError('gateway/bad-request', 'id must not be empty', {});
            }
            if (request.collectionId.length === 0) {
                throw new RemoteError('gateway/bad-request', 'collectionId must not be empty', {});
            }
            return {
                kind: readMember(COLLECT_KINDS, request.kind, 'kind'),
                id: request.id,
                collectionId: request.collectionId,
                collected: request.collected,
            };
        }
        /**
         * Validate one membership question before it reaches the seam.
         * @param request - the wire request.
         * @returns the seam request.
         */
        resolveHeld(request) {
            if (request.id.length === 0) {
                throw new RemoteError('gateway/bad-request', 'id must not be empty', {});
            }
            return {
                kind: readMember(COLLECT_KINDS, request.kind, 'kind'),
                id: request.id,
                collectionIds: request.collectionIds.filter(id => id.length > 0),
            };
        }
        resolveComments(request) {
            if (request.id.length === 0) {
                throw new RemoteError('gateway/bad-request', 'id must not be empty', {});
            }
            const limit = request.limit === undefined ? this.config.defaultLimit : requireLimit(request.limit);
            return {
                kind: request.kind,
                id: request.id,
                limit: Math.min(limit, this.config.maxLimit),
                ...(request.cursor === undefined ? {} : { cursor: request.cursor }),
            };
        }
        /**
         * Validate one read request against this deployment's limits.
         * @param request - request as the Client sent it.
         * @returns the request `ctx.zhihu` must serve.
         */
        resolveRead(request) {
            if (request.id.length === 0) {
                throw new RemoteError('gateway/bad-request', 'id must not be empty', {});
            }
            const answers = request.answerLimit;
            if (answers !== undefined)
                requireLimit(answers);
            const title = request.title;
            return {
                kind: request.kind,
                id: request.id,
                ...(answers === undefined ? {} : { answerLimit: answers }),
                ...(title === undefined ? {} : { title }),
            };
        }
    };
})();
/** Zhihu feed rows for browser clients; reading and search stay tool capabilities. */
export default ZhihuController;
//# sourceMappingURL=index.js.map