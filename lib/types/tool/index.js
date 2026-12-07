/**
 * Model-facing Zhihu tools: the hot and recommendation feeds, question and
 * answer reading, in-site search, and the root comments of one item, all served
 * from the `ctx.zhihu` service, plus the keyword watch that hands its recurring
 * check to the Host Schedule service.
 *
 * @module @deepseek-ai/dsh-zhihu-plugin/tool
 */
import z from '@deepseek-ai/schemastery';
import { applyZhihuCommentsTool } from "./comments.js";
import { applyZhihuFeedTool } from "./feed.js";
import { applyZhihuReadTool } from "./read.js";
import { applyZhihuSearchTool } from "./search.js";
import { applyZhihuWatchTool } from "./watch.js";
import { assertPositiveInteger } from "./shared.js";
export { FEED_TOOL_NAME, applyZhihuFeedTool, formatFeedOutput, feedMeta, presentFeedCall, presentFeedResult, projectFeedItem } from "./feed.js";
export { READ_TOOL_NAME, applyZhihuReadTool, formatReadOutput, readMeta, presentReadCall, presentReadResult } from "./read.js";
export { SEARCH_TOOL_NAME, applyZhihuSearchTool, formatSearchOutput, searchMeta, presentSearchCall, presentSearchResult, projectSearchHit } from "./search.js";
export { COMMENTS_TOOL_NAME, applyZhihuCommentsTool, commentsMeta, formatCommentsOutput, presentCommentsCall, presentCommentsResult, projectComment } from "./comments.js";
export { WATCH_TOOL_NAME, applyZhihuWatchTool, formatWatchOutput, presentWatchCall, presentWatchResult, projectWatchItem, watchMeta, watchPrompt, watchTitle } from "./watch.js";
export { ZHIHU_UNTRUSTED_CONTENT_NOTICE, boundText, describeZhihuFailure, formatDay, formatEntryLine, requireText, resolveLimit } from "./shared.js";
/** Plugin name under which these tools register. */
export const name = 'tool-zhihu';
/** Services the tools read: the tool registry and the Zhihu content seam. */
export const inject = ['tools', 'zhihu'];
/** Schema that validates {@link Config} and fills its defaults. */
export const Config = z.object({
    maxItems: z.number().default(20).description('Maximum entries one zhihu_feed, zhihu_search, or zhihu_comments call returns.'),
    maxAnswerLimit: z.number().default(5).description('Maximum answers one zhihu_read call requests for a question.'),
    excerptMaxChars: z.number().default(200).description('Maximum characters of one excerpt, including the ellipsis.'),
    timeoutMs: z.number().default(30_000).description('Cooperative timeout budget for one Zhihu call, in milliseconds.'),
});
/**
 * Register `zhihu_feed`, `zhihu_read`, `zhihu_search`, and `zhihu_comments`, and
 * `zhihu_watch` wherever the Host Schedule service is mounted.
 * @param ctx - context providing the tool registry and the Zhihu service.
 * @param config - deployment limits; schemastery supplies every default.
 */
export function apply(ctx, config) {
    const resolved = config;
    const limits = {
        maxItems: assertPositiveInteger('maxItems', resolved.maxItems),
        maxAnswerLimit: assertPositiveInteger('maxAnswerLimit', resolved.maxAnswerLimit),
        excerptMaxChars: assertPositiveInteger('excerptMaxChars', resolved.excerptMaxChars),
        timeoutMs: assertPositiveInteger('timeoutMs', resolved.timeoutMs),
    };
    applyZhihuFeedTool(ctx, limits);
    applyZhihuReadTool(ctx, limits);
    applyZhihuSearchTool(ctx, limits);
    applyZhihuCommentsTool(ctx, limits);
    // The reminder half needs the Host Schedule service; a profile without it keeps the four content tools.
    ctx.inject(['schedule'], (scheduleCtx) => {
        applyZhihuWatchTool(scheduleCtx, limits);
    });
}
//# sourceMappingURL=index.js.map