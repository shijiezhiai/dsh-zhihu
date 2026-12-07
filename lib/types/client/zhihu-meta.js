function recordOf(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value) ? value : undefined;
}
function stringOf(record, key) {
    const value = record[key];
    return typeof value === 'string' ? value : undefined;
}
function numberFieldOf(record, key) {
    const value = record[key];
    return typeof value === 'number' ? value : undefined;
}
function booleanFieldOf(record, key) {
    const value = record[key];
    return typeof value === 'boolean' ? value : undefined;
}
function entryKindOf(value) {
    return value === 'question' || value === 'answer' || value === 'article' ? value : undefined;
}
function rowsOf(value, read) {
    if (!Array.isArray(value))
        return undefined;
    const rows = [];
    for (const item of value) {
        const record = recordOf(item);
        const row = record === undefined ? undefined : read(record);
        if (row === undefined)
            return undefined;
        rows.push(row);
    }
    return rows;
}
function entryRowOf(record) {
    const kind = entryKindOf(record.kind);
    const id = stringOf(record, 'id');
    const title = stringOf(record, 'title');
    const url = stringOf(record, 'url');
    if (kind === undefined || id === undefined || title === undefined || url === undefined)
        return undefined;
    const heatLabel = stringOf(record, 'heatLabel');
    return heatLabel === undefined ? { kind, id, title, url } : { kind, id, title, url, heatLabel };
}
function readRowOf(record) {
    const entry = entryRowOf(record);
    const voteupCount = numberFieldOf(record, 'voteupCount');
    const author = stringOf(record, 'author');
    if (entry === undefined || voteupCount === undefined || author === undefined)
        return undefined;
    return { ...entry, voteupCount, author };
}
/**
 * Read feed facts from a recorded `zhihu_feed` result metadata value.
 * @param meta - the unvalidated `presentationMeta` of the result.
 * @returns the feed facts, or undefined when the metadata has another layout.
 */
export function feedFacts(meta) {
    const record = recordOf(meta);
    if (record === undefined)
        return undefined;
    const kind = record.kind === 'hot' || record.kind === 'recommend' ? record.kind : undefined;
    const count = numberFieldOf(record, 'count');
    const truncated = booleanFieldOf(record, 'truncated');
    const rows = rowsOf(record.items, entryRowOf);
    if (kind === undefined || count === undefined || truncated === undefined || rows === undefined || rows.length !== count)
        return undefined;
    return { kind, count, truncated, rows };
}
/**
 * Read search facts from a recorded `zhihu_search` result metadata value.
 * @param meta - the unvalidated `presentationMeta` of the result.
 * @returns the search facts, or undefined when the metadata has another layout.
 */
export function searchFacts(meta) {
    const record = recordOf(meta);
    if (record === undefined)
        return undefined;
    const kind = record.kind === 'search' ? record.kind : undefined;
    const query = stringOf(record, 'query');
    const count = numberFieldOf(record, 'count');
    const truncated = booleanFieldOf(record, 'truncated');
    const rows = rowsOf(record.items, entryRowOf);
    if (kind === undefined || query === undefined || count === undefined || truncated === undefined
        || rows === undefined || rows.length !== count)
        return undefined;
    return { kind, query, count, truncated, rows };
}
/**
 * Read facts from a recorded `zhihu_read` result metadata value.
 * @param meta - the unvalidated `presentationMeta` of the result.
 * @returns the read facts, or undefined when the metadata has another layout.
 */
export function readFacts(meta) {
    const record = recordOf(meta);
    if (record === undefined)
        return undefined;
    const kind = entryKindOf(record.kind);
    const id = stringOf(record, 'id');
    const truncated = booleanFieldOf(record, 'contentTruncated');
    const rows = rowsOf(record.items, readRowOf);
    const row = rows?.[0];
    if (kind === undefined || id === undefined || truncated === undefined || rows?.length !== 1 || row === undefined)
        return undefined;
    return { kind, id, row, truncated };
}
/**
 * Concatenate the text blocks of a recorded result.
 * @param content - the result content blocks.
 * @returns the text blocks joined by newlines.
 */
export function plainText(content) {
    return content.flatMap(item => item.type === 'text' ? [item.text] : []).join('\n');
}
/**
 * Recover the answer body from a `zhihu_read` result text. The tool formats that text as the
 * untrusted-content notice, one header line, the body, then one note block, all separated by blank
 * lines; body paragraphs keep their own blank lines, so only the outer blocks are trimmed.
 * @param text - the recorded result text.
 * @returns the body, or undefined when the text is not in that layout.
 */
export function readBody(text) {
    const sections = text.split('\n\n');
    if (sections.length < 4)
        return undefined;
    return sections.slice(2, -1).join('\n\n').trim();
}
//# sourceMappingURL=zhihu-meta.js.map