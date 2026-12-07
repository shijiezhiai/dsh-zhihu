import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Tag } from '@deepseek-ai/dsh-client-ui-primitives';
import css from './ZhihuCard.module.css';
/** Dictionary keys naming each entry kind. */
const KIND_KEY = {
    question: 'kind.question',
    answer: 'kind.answer',
    article: 'kind.article',
};
/**
 * Name one entry kind.
 * @param t - translated-copy seat of the card.
 * @param kind - the recorded entry kind.
 * @returns the localized kind label.
 */
export function kindLabel(t, kind) {
    return t(KIND_KEY[kind]);
}
/**
 * Name a row count, using the singular copy for one row.
 * @param t - translated-copy seat of the card.
 * @param count - number of rows.
 * @returns the localized count label.
 */
export function countLabel(t, count) {
    return count === 1 ? t('list.countOne') : t('list.count', { count });
}
/**
 * Render one header with the count and truncation badges and the linked rows below it.
 * @param props - tool name, header content, and rows.
 * @returns the list card.
 */
export function ZhihuListCard({ t, toolName, icon, title, count, truncated, rows }) {
    return _jsxs("section", { className: css.card, "data-tool": toolName, "data-state": "ok", children: [_jsxs("header", { className: css.header, children: [_jsx("span", { className: css.icon, children: icon }), _jsx("h3", { className: css.title, children: title }), _jsxs("span", { className: css.badges, children: [_jsx(Tag, { tone: "neutral", children: countLabel(t, count) }), truncated && _jsx(Tag, { tone: "quiet", children: t('list.truncated') })] })] }), rows.length === 0
                ? _jsx("p", { className: css.empty, children: t('list.empty') })
                : _jsx("ol", { className: css.list, children: rows.map((row, index) => _jsxs("li", { className: css.item, children: [_jsx("span", { className: css.rank, children: index + 1 }), _jsxs("div", { className: css.entry, children: [_jsx("a", { className: css.link, href: row.url, target: "_blank", rel: "noopener noreferrer", children: row.title }), _jsxs("span", { className: css.meta, children: [_jsx(Tag, { tone: "outline", children: kindLabel(t, row.kind) }), row.heatLabel !== undefined && _jsx(Tag, { tone: "quiet", children: row.heatLabel })] })] })] }, `${row.kind}:${row.id}`)) })] });
}
//# sourceMappingURL=ZhihuListCard.js.map