/**
 * The row one link inside a Zhihu body addresses.
 *
 * A body reaches a client as Markdown, and the shared renderer turns only an absolute HTTP(S)
 * destination into an anchor. A destination that names a question, an answer, or an article
 * addresses content this plugin reads itself, so the surface showing the body opens it there; a
 * destination naming anything else the site serves — a person, a topic, a search — is a page, and
 * a page stays with the browser.
 */
import type { ZhihuFeedRow } from '@deepseek-ai/dsh-zhihu-plugin/types';
/**
 * Read the row one in-body link addresses.
 * @param href - the absolute destination of an anchor inside a Zhihu body.
 * @param label - the anchor's visible text, which is the only title an article link carries.
 * @returns the row this link opens, or undefined when the link names no content to read.
 */
export declare function zhihuLinkRow(href: string, label: string): ZhihuFeedRow | undefined;
//# sourceMappingURL=zhihu-link.d.ts.map