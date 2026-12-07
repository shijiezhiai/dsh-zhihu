/**
 * Canonical public URLs. Zhihu payloads carry no `url` field, so every link is built here and
 * carried by the seam result; consumers never assemble one.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/urls
 */
const BUILDERS = {
    question: id => `https://www.zhihu.com/question/${id}`,
    answer: id => `https://www.zhihu.com/answer/${id}`,
    article: id => `https://zhuanlan.zhihu.com/p/${id}`,
};
/**
 * Build the canonical public URL of one content item.
 * @param kind - content kind.
 * @param id - lossless content id.
 * @returns the absolute https URL.
 */
export function contentUrl(kind, id) {
    return BUILDERS[kind](id);
}
//# sourceMappingURL=urls.js.map