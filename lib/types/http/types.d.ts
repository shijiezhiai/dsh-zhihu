/**
 * Wire, transport, and time-source types for the credentialed Zhihu HTTP provider. Every wire
 * member is optional because Zhihu omits fields per content kind; ids may arrive as numbers in a
 * payload whose values were not rewritten, so each one is converted with `String()` at the edge.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/types
 */
/** Supplies the cookie for one request. `undefined` means no credential is stored. */
export type CookieSource = () => Promise<string | undefined>;
/** Time source for rate limiting; tests inject a deterministic one instead of waiting. */
export interface ZhihuClock {
    /** Current time in milliseconds. */
    now(): number;
    /**
     * Resolve after at least `ms` milliseconds.
     * @param ms - the delay; negative values resolve immediately.
     */
    sleep(ms: number): Promise<void>;
}
/** The HTTP surface the provider maps into seam results; tests replace it with typed fixtures. */
export interface ZhihuTransport {
    /**
     * Perform one GET and parse the body losslessly.
     * @param url - absolute request URL.
     * @param signal - cancellation of the call and of any wait it performs.
     * @returns the parsed body.
     */
    get<T>(url: string, signal?: AbortSignal): Promise<T>;
    /**
     * Perform one POST and parse the answer losslessly. A body is sent as JSON; omitting it sends a
     * bare POST, which is what the endpoints that take every argument in the query expect.
     * @param url - absolute request URL.
     * @param body - JSON request body, or `undefined` to send none.
     * @param signal - cancellation of the call and of any wait it performs.
     * @returns the parsed body.
     */
    post<T>(url: string, body: string | undefined, signal?: AbortSignal): Promise<T>;
    /**
     * Perform one DELETE and parse the answer losslessly.
     * @param url - absolute request URL.
     * @param signal - cancellation of the call and of any wait it performs.
     * @returns the parsed body.
     */
    delete<T>(url: string, signal?: AbortSignal): Promise<T>;
}
/** The `error` member of a Zhihu failure body. */
export interface ZhihuWireError {
    /** Numeric API error code; a string is accepted because a rewritten payload may carry one. */
    readonly code?: number | string;
    /** Machine-readable name such as `AuthenticationError`. */
    readonly name?: string;
    /** Human-readable message; safe to surface, never contains the cookie. */
    readonly message?: string;
    /** True when the answer asks the caller to sign in rather than reporting a refused resource. */
    readonly need_login?: boolean;
    /** Where that answer sends the caller; present only when it asks for a sign-in. */
    readonly redirect?: string;
}
/** The reader's own account, as `/api/v4/me` reports it. */
export interface ZhihuMeWire {
    /** Account id; the collections endpoint addresses the account by it. */
    readonly id?: number | string;
}
/** One collection a reader keeps items in, as the collections endpoint reports it. */
export interface ZhihuCollectionWire {
    /** Collection id; a rewritten payload may carry it as a number. */
    readonly id?: number | string;
    /** Title the reader gave it. */
    readonly title?: string;
    /** Number of items the collection holds. */
    readonly item_count?: number;
}
/** Whether one collection of the reader holds one content, as the contents endpoint reports it. */
export interface ZhihuMembershipWire {
    /** True when that collection holds the content named by the request. */
    readonly is_favorited?: boolean;
}
/** The answer of a collection created on the reader's account. */
export interface ZhihuCollectionCreatedWire {
    /** The new collection; absent when the API answers with an error object instead. */
    readonly collection?: ZhihuCollectionWire;
}
/** A body carrying a `data` array, shared by feeds, search, and comments. */
export interface ZhihuListBody<T> {
    /** Page of items; absent when the API answers with an error object instead. */
    readonly data?: readonly T[];
    /** Continuation marker; absent on feeds that do not page. */
    readonly paging?: ZhihuPaging;
}
/** Pagination marker of a list response. */
export interface ZhihuPaging {
    /** Absolute URL of the next page; absent when none follows. */
    readonly next?: string;
    /** True when the response is the last page. */
    readonly is_end?: boolean;
    /** Total entries behind the listing; the comment endpoint reports the root-comment count here. */
    readonly totals?: number;
}
/** The `target` of one hot-list entry. */
export interface ZhihuHotTarget {
    /** Wire type; `question` for content entries. */
    readonly type?: string;
    /** Content id. */
    readonly id?: string | number;
    /** Display title. */
    readonly title?: string;
    /** Rich-text excerpt. */
    readonly excerpt?: string;
    /** Upvote count; a hot-list question target carries none. */
    readonly voteup_count?: number;
}
/** One hot-list entry. */
export interface ZhihuHotItem {
    /** Wire type of the entry. */
    readonly type?: string;
    /** The linked content; absent for promo cards. */
    readonly target?: ZhihuHotTarget;
    /** Heat label such as `3308 万热度`. */
    readonly detail_text?: string;
}
/** The `target` of one recommendation entry. */
export interface ZhihuRecommendTarget {
    /** Wire type: `answer` or `article`. */
    readonly type?: string;
    /** Content id. */
    readonly id?: string | number;
    /** Article title; answers carry none. */
    readonly title?: string;
    /** Rich-text body. */
    readonly content?: string;
    /** Rich-text excerpt. */
    readonly excerpt?: string;
    /** The question an answer belongs to; its title is the only title an answer has. */
    readonly question?: {
        readonly title?: string;
    };
    /** Upvote count of the linked answer or article. */
    readonly voteup_count?: number;
}
/** One recommendation-feed entry. */
export interface ZhihuRecommendItem {
    /** The linked content; absent for promo cards. */
    readonly target?: ZhihuRecommendTarget;
}
/** One follow-feed entry, as returned by `api/v3/moments`. */
export interface ZhihuMomentItem {
    /** The linked content; absent for promo entries. */
    readonly target?: ZhihuRecommendTarget;
}
/** The answer to one vote: the count after it, and the state the caller now holds. */
export interface ZhihuVoteBody {
    /** Upvote count after the vote; absent when the payload carried none. */
    readonly voteup_count?: number;
    /** State the caller holds: 1 when upvoted, 0 when the vote was withdrawn. */
    readonly voting?: number;
}
/** One answer object, as returned by the answers list and the answer detail endpoint. */
export interface ZhihuAnswer {
    /** Answer id. */
    readonly id?: string | number;
    /** Rich-text body. */
    readonly content?: string;
    /** Rich-text excerpt. */
    readonly excerpt?: string;
    /** Upvote count. */
    readonly voteup_count?: number;
    /** Author. */
    readonly author?: {
        readonly name?: string;
    };
    /** The question this answer belongs to. */
    readonly question?: {
        readonly title?: string;
        readonly id?: string | number;
    };
    /**
     * The caller's own relation to the answer. `voting` is reported only when the request asks for it
     * through `include=relationship.voting`, and 0 and 1 are the answer for a withdrawn and a cast
     * upvote.
     */
    readonly relationship?: {
        readonly voting?: number;
    };
}
/** The `object` member of one search entry. */
export interface ZhihuSearchObject {
    /** Content type: `question`, `answer`, `article`, or a non-content type. */
    readonly type?: string;
    /** Content id. */
    readonly id?: string | number;
    /** Display title. */
    readonly title?: string;
    /** Rich-text excerpt. */
    readonly excerpt?: string;
    /** Rich-text body; search returns it for an article, whose detail endpoint is signed. */
    readonly content?: string;
    /** Upvote count. */
    readonly voteup_count?: number;
    /** Creation time in epoch seconds. */
    readonly created_time?: number;
    /** Author. */
    readonly author?: {
        readonly name?: string;
    };
    /**
     * State the caller holds on this content: 1 when upvoted, 0 when not. Search reports it without
     * being asked, which is the only place an article's own upvote state is available.
     */
    readonly voting?: number;
}
/** The `author` of one comment; the comment payload carries it flat, unlike an answer's. */
export interface ZhihuCommentAuthor {
    /** Display name. */
    readonly name?: string;
    /** Handle in the profile URL. */
    readonly url_token?: string;
}
/** One root comment, as returned by `api/v4/comment_v5/.../root_comment`. */
export interface ZhihuCommentRow {
    /** Comment id. */
    readonly id?: string | number;
    /** Rich-text body. */
    readonly content?: string;
    /** Creation time in epoch seconds. */
    readonly created_time?: number;
    /** Upvotes of the comment, which this payload names `like_count` rather than `voteup_count`. */
    readonly like_count?: number;
    /** Number of replies the comment collected. */
    readonly child_comment_count?: number;
    /** True when the comment was written by the content's author. */
    readonly is_author?: boolean;
    /** Who wrote the comment. */
    readonly author?: ZhihuCommentAuthor;
}
/** One search entry. */
export interface ZhihuSearchItem {
    /** Entry type: only `search_result` carries content; `hot_timing` and `knowledge_ad` are promos. */
    readonly type?: string;
    /** The linked content. */
    readonly object?: ZhihuSearchObject;
}
//# sourceMappingURL=types.d.ts.map