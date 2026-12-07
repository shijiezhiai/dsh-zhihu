import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** `zhihu_read` card: the recorded question or answer with a collapsible body. */
import { useState } from 'react';
import { DisclosureRow, IconDeliverDocRegular, Tag } from '@deepseek-ai/dsh-client-ui-primitives';
import { ZhihuFallback } from "./ZhihuFallback.js";
import { kindLabel } from "./ZhihuListCard.js";
import { plainText, readBody, readFacts } from "./zhihu-meta.js";
import css from './ZhihuCard.module.css';
/**
 * Name the vote count, using the singular copy for one vote.
 * @param t - translated-copy seat of the card.
 * @param count - recorded vote count.
 * @returns the localized vote label.
 */
function upvotesLabel(t, count) {
    return count === 1 ? t('read.upvotesOne') : t('read.upvotes', { count });
}
/**
 * Render a read call from its recorded metadata and result text. The body is expanded on demand and
 * marked when the tool cut it at the deployment cap.
 * @param props - tool call state and localized copy.
 * @returns the read card.
 */
export function ZhihuReadCard(props) {
    const [expanded, setExpanded] = useState(false);
    if (props.phase !== 'result')
        return _jsx(ZhihuFallback, { ...props });
    const facts = readFacts(props.block.meta);
    if (facts === undefined)
        return _jsx(ZhihuFallback, { ...props });
    const body = readBody(plainText(props.block.content));
    return _jsxs("section", { className: css.card, "data-tool": props.toolName, "data-state": "ok", children: [_jsxs("header", { className: css.header, children: [_jsx("span", { className: css.icon, children: _jsx(IconDeliverDocRegular, { size: 14 }) }), _jsx("h3", { className: css.title, children: _jsx("a", { className: css.link, href: facts.row.url, target: "_blank", rel: "noopener noreferrer", children: facts.row.title }) }), _jsxs("span", { className: css.badges, children: [_jsx(Tag, { tone: "outline", children: kindLabel(props.t, facts.kind) }), _jsx(Tag, { tone: "neutral", children: upvotesLabel(props.t, facts.row.voteupCount) }), facts.truncated && _jsx(Tag, { tone: "quiet", children: props.t('read.truncated') })] })] }), facts.row.author !== '' && _jsx("p", { className: css.author, children: facts.row.author }), _jsx(DisclosureRow, { icon: _jsx(IconDeliverDocRegular, { size: 14 }), title: props.t('read.body'), open: expanded, expandable: true, expandOnRowClick: true, onToggle: () => { setExpanded(value => !value); }, children: body === undefined || body === '' ? _jsx("p", { className: css.body, children: props.t('read.bodyEmpty') })
                    : _jsx("p", { className: css.body, children: body }) })] });
}
//# sourceMappingURL=ZhihuReadCard.js.map