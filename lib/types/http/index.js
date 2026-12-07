/**
 * Credentialed HTTP provider for the Zhihu content seam (`ctx.zhihu`). The cookie comes from the
 * credentials service through a `CookieSource`, never from plugin config; requests refuse
 * redirects, respect a per-provider minimum interval, and every failure names the credential only by
 * its length and ticket presence.
 * @module @deepseek-ai/dsh-zhihu-plugin/http
 */
import { credentialRef, isCredentialRefName } from '@deepseek-ai/dsh-credentials';
import z from '@deepseek-ai/schemastery';
import { ZhihuCachedTransport } from "./cache.js";
import { ZhihuContentCache } from "./content-cache.js";
import { ZhihuMembershipCache } from "./membership-cache.js";
import { ZhihuHttpClient } from "./client.js";
import { systemClock } from "./clock.js";
import { ZhihuHttpProvider } from "./provider.js";
const MAX_NODE_TIMER_DELAY_MS = 2_147_483_647;
export { ZhihuCachedTransport } from "./cache.js";
export { ZhihuContentCache } from "./content-cache.js";
export { ZhihuMembershipCache } from "./membership-cache.js";
export { ZhihuHttpClient } from "./client.js";
export { systemClock } from "./clock.js";
export { ZhihuHttpProvider } from "./provider.js";
/** Browser `User-Agent` Zhihu serves without a client-upgrade error. */
export const DEFAULT_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
/** Cordis plugin name used by loader diagnostics. */
export const name = 'zhihu-http';
/** The Zhihu seam this provider registers into. */
export const inject = ['zhihu'];
/** Config schema; every deployment-varying choice is a validated field. */
export const Config = z.object({
    credential: z.string().default('zhihu'),
    requestTimeoutMs: z.number().default(20_000),
    minIntervalMs: z.number().default(1_000),
    maxContentChars: z.number().default(100_000),
    pageSize: z.number().default(20),
    maxFeedPages: z.number().default(3),
    answerLimit: z.number().default(1),
    searchScanPages: z.number().default(3),
    commentPages: z.number().default(3),
    cacheTtlMs: z.number().default(60_000),
    contentTtlMs: z.number().default(21_600_000),
    membershipTtlMs: z.number().default(600_000),
    retryCeilingMs: z.number().default(30_000),
    userAgent: z.string().default(DEFAULT_USER_AGENT),
});
/**
 * Read the cookie from the credentials service for every request, so a rotated or newly stored
 * cookie applies without remounting the provider. The credentials service is read through
 * `ctx.get()`, which keeps this plugin's `inject` list to the seam it contributes to.
 * @param ctx - the plugin context.
 * @param reference - the credentials reference name, validated by the plugin config.
 * @returns a source answering the cookie, or `undefined` when no credential is stored or the
 *   credentials service is not mounted.
 */
export function credentialsCookieSource(ctx, reference) {
    return async () => {
        const credentials = ctx.get('credentials');
        if (credentials === undefined)
            return undefined;
        const resolved = await credentials.resolve(credentialRef(reference));
        return resolved?.value;
    };
}
/**
 * Mount the HTTP provider on the Zhihu seam.
 * @param ctx - the plugin context; `ctx.zhihu` must be mounted.
 * @param config - the validated plugin config.
 */
export function apply(ctx, config) {
    const resolved = config;
    assertTimeoutMs(resolved.requestTimeoutMs);
    assertMinIntervalMs(resolved.minIntervalMs);
    assertPositiveInteger('maxContentChars', resolved.maxContentChars);
    assertPositiveInteger('pageSize', resolved.pageSize);
    assertPositiveInteger('maxFeedPages', resolved.maxFeedPages);
    assertPositiveInteger('answerLimit', resolved.answerLimit);
    assertPositiveInteger('searchScanPages', resolved.searchScanPages);
    assertPositiveInteger('commentPages', resolved.commentPages);
    assertCacheTtlMs(resolved.cacheTtlMs);
    assertCacheTtlMs(resolved.contentTtlMs);
    assertCacheTtlMs(resolved.membershipTtlMs);
    assertRetryCeilingMs(resolved.retryCeilingMs);
    assertCredentialName(resolved.credential);
    assertUserAgent(resolved.userAgent);
    const client = new ZhihuHttpClient({
        cookie: credentialsCookieSource(ctx, resolved.credential),
        clock: systemClock,
        userAgent: resolved.userAgent,
        requestTimeoutMs: resolved.requestTimeoutMs,
        minIntervalMs: resolved.minIntervalMs,
        retryCeilingMs: resolved.retryCeilingMs,
    });
    const transport = resolved.cacheTtlMs === 0
        ? client
        : new ZhihuCachedTransport({ inner: client, clock: systemClock, ttlMs: resolved.cacheTtlMs });
    const content = resolved.contentTtlMs === 0
        ? undefined
        : new ZhihuContentCache({ clock: systemClock, ttlMs: resolved.contentTtlMs });
    const membership = resolved.membershipTtlMs === 0
        ? undefined
        : new ZhihuMembershipCache({ clock: systemClock, ttlMs: resolved.membershipTtlMs });
    ctx.zhihu.registerProvider(new ZhihuHttpProvider({
        transport,
        maxContentChars: resolved.maxContentChars,
        pageSize: resolved.pageSize,
        maxFeedPages: resolved.maxFeedPages,
        answerLimit: resolved.answerLimit,
        searchScanPages: resolved.searchScanPages,
        commentPages: resolved.commentPages,
        ...(content === undefined ? {} : { content }),
        ...(membership === undefined ? {} : { membership }),
    }));
}
/**
 * Reject a timeout Node cannot represent in a timer.
 * @param value - configured `requestTimeoutMs`.
 */
function assertTimeoutMs(value) {
    if (!Number.isInteger(value) || value <= 0 || value > MAX_NODE_TIMER_DELAY_MS) {
        throw new Error(`zhihu-http: requestTimeoutMs must be a positive integer no greater than ${MAX_NODE_TIMER_DELAY_MS}`);
    }
}
/**
 * Reject a spacing that is negative, infinite, or longer than a Node timer.
 * @param value - configured `minIntervalMs`.
 */
function assertMinIntervalMs(value) {
    if (!Number.isFinite(value) || value < 0 || value > MAX_NODE_TIMER_DELAY_MS) {
        throw new Error(`zhihu-http: minIntervalMs must be a finite number between 0 and ${MAX_NODE_TIMER_DELAY_MS}`);
    }
}
/**
 * Reject a cache lifetime Node cannot compare against, or that no caller could mean.
 * @param value - configured `cacheTtlMs`, where 0 disables the cache.
 */
function assertCacheTtlMs(value) {
    if (!Number.isInteger(value) || value < 0 || value > MAX_NODE_TIMER_DELAY_MS) {
        throw new Error(`zhihu-http: cacheTtlMs must be an integer between 0 and ${MAX_NODE_TIMER_DELAY_MS}; 0 disables the cache`);
    }
}
/**
 * Reject a retry ceiling Node cannot compare against, or that no caller could mean.
 * @param value - configured `retryCeilingMs`, where 0 disables the resend.
 */
function assertRetryCeilingMs(value) {
    if (!Number.isInteger(value) || value < 0 || value > MAX_NODE_TIMER_DELAY_MS) {
        throw new Error(`zhihu-http: retryCeilingMs must be an integer between 0 and ${MAX_NODE_TIMER_DELAY_MS}; 0 disables the resend`);
    }
}
/**
 * Reject a non-positive or fractional count.
 * @param field - config field name used in the message.
 * @param value - configured value.
 */
function assertPositiveInteger(field, value) {
    if (!Number.isInteger(value) || value <= 0) {
        throw new Error(`zhihu-http: ${field} must be a positive integer`);
    }
}
/**
 * Reject a value that is not a credentials reference name.
 * @param value - configured `credential`.
 */
function assertCredentialName(value) {
    if (!isCredentialRefName(value)) {
        throw new Error('zhihu-http: credential must be a credentials reference name (letters, digits, underscores; not starting with a digit)');
    }
}
/**
 * Reject an empty `user-agent`, which Zhihu would serve as an anonymous client.
 * @param value - configured `userAgent`.
 */
function assertUserAgent(value) {
    if (value.trim() === '') {
        throw new Error('zhihu-http: userAgent must be a non-empty string');
    }
}
//# sourceMappingURL=index.js.map