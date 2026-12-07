/**
 * Key one row by what it points at.
 * @param row - a feed or search row.
 * @returns a key stable across reloads and unique within one lane.
 */
export function zhihuRowKey(row) {
    return `${row.kind}:${row.id}`;
}
//# sourceMappingURL=zhihu-row-key.js.map