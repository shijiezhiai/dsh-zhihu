/**
 * `zhihu_search`: in-site search across Zhihu questions, answers, and articles,
 * read through the `ctx.zhihu` seam.
 *
 * @module @deepseek-ai/dsh-zhihu-plugin/tool/search
 */
import { defineTool } from '@deepseek-ai/dsh-tools';
import { boundText, describeZhihuFailure, formatDay, formatEntryLine, readString, requireText, resolveLimit, ZHIHU_UNTRUSTED_CONTENT_NOTICE } from "./shared.js";
/** Registered name of the search tool. */
export const SEARCH_TOOL_NAME = 'zhihu_search';
/** Orders `zhihu_search` accepts, in the order its schema lists them. */
const SEARCH_SORTS = ['relevance', 'newest', 'top'];
/** Time windows `zhihu_search` accepts, in the order its schema lists them. */
const SEARCH_TIME_WINDOWS = ['day', 'week', 'month', 'year'];
const SEARCH_DESCRIPTION = 'Search inside Zhihu for questions, answers, and articles matching a query, and return hits whose ids zhihu_read accepts. Use it for Zhihu discussions; other sites need web_search, and web_fetch cannot retrieve Zhihu content because Zhihu answers 403 or a risk-control challenge page. Ids are decimal strings of varying length; a long one loses precision if treated as a number, so pass it back exactly as returned. Zhihu content needs the account\'s login state. Failures name their cause: ZHIHU_LOGIN_REQUIRED means no Zhihu cookie is stored, ZHIHU_RATE_LIMITED means the calls are too frequent, and ZHIHU_BLOCKED means a verification challenge is pending. Report the cause instead of repeating the same call. Pass sort to order the hits and timeWindow to keep only recent ones: an ordered or windowed search reads several pages and answers one slice, and every dated hit shows its creation date.';
/**
 * Project one seam hit into the canonical value, bounding the excerpt so the
 * value, the render text, and the meta stay the same size.
 * @param hit - one hit from `ctx.zhihu.search`.
 * @param excerptMaxChars - the deployment's excerpt cap.
 * @returns the hit's canonical form.
 */
export function projectSearchHit(hit, excerptMaxChars) {
    return {
        kind: hit.kind,
        id: hit.id,
        title: hit.title,
        excerpt: boundText(hit.excerpt, excerptMaxChars),
        url: hit.url,
        ...(hit.createdTime === undefined ? {} : { createdTime: hit.createdTime }),
    };
}
/**
 * Reduce the canonical value to the replayable facts a card needs. Excerpts stay
 * out so the meta is bounded and carries no body text.
 * @param value - the canonical search value.
 * @returns the bounded presentation meta.
 */
export function searchMeta(value) {
    return {
        kind: value.kind,
        query: value.query,
        limit: value.limit,
        count: value.items.length,
        items: value.items.map(item => ({
            kind: item.kind,
            id: item.id,
            title: item.title,
            url: item.url,
        })),
        truncated: value.truncated,
    };
}
/**
 * Render the hits for the model: the untrusted-content notice, one markdown line
 * per hit, and what a follow-up call can do with the ids.
 * @param value - the canonical search value.
 * @returns the model-facing text.
 */
export function formatSearchOutput(value) {
    const window = value.timeWindow === undefined ? '' : `created within the last ${value.timeWindow}`;
    const scope = ['limit ' + String(value.limit), value.sort === 'relevance' ? '' : value.sort + ' first', window]
        .filter(part => part.length > 0)
        .join(', ');
    const body = value.items.length === 0
        ? `No hits${window === '' ? '' : ' ' + window}.`
        : value.items.map(item => formatEntryLine({
            kind: item.kind,
            id: item.id,
            title: item.title,
            excerpt: item.excerpt,
            url: item.url,
            ...(item.createdTime === undefined ? {} : { dateLabel: formatDay(item.createdTime) }),
        })).join('\n');
    const notes = [
        ...(value.truncated ? [`Showing the first ${value.items.length} hits; refine the query for a different slice.`] : []),
        ...(value.cursor === undefined ? [] : [`More hits follow: repeat this call with cursor="${value.cursor}".`]),
        ...(value.sort === 'relevance' && value.timeWindow === undefined
            ? []
            : ['An ordered or windowed search reads several pages and answers one slice, so it returns no cursor; refine the query to reach other hits.']),
        'Pass a hit\'s id to zhihu_read to read that question or answer in full. An article hit needs its title too, copied exactly as its line shows it.',
    ];
    return [
        ZHIHU_UNTRUSTED_CONTENT_NOTICE,
        `Zhihu search results for "${value.query}" (${scope}):\n\n${body}`,
        notes.join('\n'),
    ].join('\n\n');
}
/**
 * Title one search card; malformed replay arguments fall back to the generic
 * card.
 * @param args - presenter arguments of unknown form.
 * @returns the card title, or undefined when the query is unusable.
 */
function searchTitle(args) {
    const query = readString(args, 'query');
    if (query === undefined || query.length === 0)
        return undefined;
    return `Zhihu search "${query}"`;
}
/**
 * Present a pending `zhihu_search` call.
 * @param args - presenter arguments from the session log.
 * @returns the generic card view, or undefined for the default card.
 */
export function presentSearchCall(args) {
    const title = searchTitle(args);
    if (title === undefined)
        return undefined;
    return { card: 'generic', title, kind: 'search' };
}
/**
 * Present a completed `zhihu_search` result.
 * @param args - presenter arguments from the session log.
 * @param result - the final model-facing result.
 * @returns the generic card view, or undefined for the default card.
 */
export function presentSearchResult(args, result) {
    const title = searchTitle(args);
    if (title === undefined)
        return undefined;
    return { card: 'generic', title, content: result.content };
}
/**
 * Register `zhihu_search` on the calling context.
 * @param ctx - context providing the tool registry and the Zhihu service.
 * @param limits - deployment caps resolved from the plugin config.
 */
export function applyZhihuSearchTool(ctx, limits) {
    const { maxItems, excerptMaxChars, timeoutMs } = limits;
    ctx.tools.register(defineTool({
        name: SEARCH_TOOL_NAME,
        description: SEARCH_DESCRIPTION,
        parameters: {
            query: {
                type: 'string',
                required: true,
                description: 'Search text; Zhihu matches it against questions, answers, and articles.',
            },
            limit: {
                type: 'number',
                description: `How many hits to return, at most ${maxItems}. Omitted returns up to ${maxItems}.`,
            },
            cursor: {
                type: 'string',
                description: 'Continuation token from a previous call\'s cursor, to read the next page of the same query. Omit for the first page. A call that sets sort or timeWindow returns no cursor.',
            },
            sort: {
                type: 'string',
                enum: SEARCH_SORTS,
                description: 'Order of the hits: relevance keeps Zhihu\'s own order, newest puts the latest first, and top puts the most upvoted first. Omitted keeps relevance.',
            },
            timeWindow: {
                type: 'string',
                enum: SEARCH_TIME_WINDOWS,
                description: 'Keep only hits created within this window, measured from now. Omitted keeps every age.',
            },
        },
        output: {
            schema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    kind: { type: 'string', required: true, enum: ['search'] },
                    query: { type: 'string', required: true },
                    limit: { type: 'number', required: true },
                    sort: { type: 'string', required: true, enum: ['relevance', 'newest', 'top'] },
                    timeWindow: { type: 'string', enum: ['day', 'week', 'month', 'year'] },
                    items: {
                        type: 'array',
                        required: true,
                        items: {
                            type: 'object',
                            additionalProperties: false,
                            properties: {
                                kind: { type: 'string', required: true, enum: ['question', 'answer', 'article'] },
                                id: { type: 'string', required: true },
                                title: { type: 'string', required: true },
                                excerpt: { type: 'string', required: true },
                                url: { type: 'string', required: true },
                                createdTime: { type: 'number' },
                            },
                        },
                    },
                    truncated: { type: 'boolean', required: true },
                    cursor: { type: 'string' },
                },
            },
            render: (_args, value) => [{ type: 'text', text: formatSearchOutput(value) }],
            presentationMeta: (_args, value) => searchMeta(value),
        },
        timeoutMs,
        // Search reads do not mutate parent-agent state.
        isConcurrencySafe: () => true,
        async execute(args, exec) {
            const query = requireText(args.query, 'query');
            const limit = resolveLimit(args.limit, 'limit', maxItems);
            const cursor = typeof args.cursor === 'string' && args.cursor.trim() !== '' ? args.cursor.trim() : undefined;
            const sort = SEARCH_SORTS.find(candidate => candidate === args.sort) ?? 'relevance';
            const timeWindow = SEARCH_TIME_WINDOWS.find(candidate => candidate === args.timeWindow);
            let page;
            try {
                page = await ctx.zhihu.search({
                    query,
                    limit,
                    ...(cursor === undefined ? {} : { cursor }),
                    ...(sort === 'relevance' ? {} : { sort }),
                    ...(timeWindow === undefined ? {} : { timeWindow }),
                }, exec.signal);
            }
            catch (error) {
                throw new Error(describeZhihuFailure(error), { cause: error });
            }
            return {
                kind: 'search',
                query,
                limit,
                sort,
                ...(timeWindow === undefined ? {} : { timeWindow }),
                items: page.items.map(hit => projectSearchHit(hit, excerptMaxChars)),
                truncated: page.items.length >= limit,
                ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
            };
        },
        presentCall: presentSearchCall,
        presentResult: presentSearchResult,
    }));
}
//# sourceMappingURL=search.js.map