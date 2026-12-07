/**
 * One installable Zhihu plugin. It mounts the `ctx.zhihu` service, its credentialed HTTP provider,
 * the model-facing tools and the authenticated Remote; the browser surface is declared by
 * `dsh.client` in package.json and loaded from the same package.
 * @module @deepseek-ai/dsh-zhihu-plugin
 */
import z from '@deepseek-ai/schemastery';
import * as http from "./http/index.js";
import Remote from "./remote/index.js";
import ZhihuService from "./service/index.js";
import * as tool from "./tool/index.js";
/** Loader name reported by plugin diagnostics. */
export const name = 'zhihu';
/** Schema that validates {@link Config} and fills each section from its own schema. */
export const Config = z.object({
    http: http.Config,
    tool: tool.Config,
    remote: Remote.Config,
});
/**
 * Mount every half of the plugin on one context.
 * @param ctx - the Host context every composed plugin registers into.
 * @param config - per-section settings; each section defaults through its own schema.
 */
export function apply(ctx, config) {
    ctx.plugin(ZhihuService, {});
    ctx.plugin(http, config.http);
    ctx.plugin(tool, config.tool);
    ctx.plugin(Remote, config.remote);
}
//# sourceMappingURL=index.js.map