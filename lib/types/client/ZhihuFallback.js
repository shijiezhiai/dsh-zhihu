import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/** Compact presentation for a call or result the card layouts do not recognize. */
import { IconLinkOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import css from './ZhihuCard.module.css';
/**
 * Render one line naming the tool and its state, so a preparing call, a failed call, or an
 * unfamiliar result still reads as a Zhihu card.
 * @param props - tool call state and localized copy.
 * @returns the fallback row.
 */
export function ZhihuFallback(props) {
    const state = props.phase === 'result' ? (props.block.isError ? 'error' : 'empty')
        : props.phase === 'start' ? 'running' : 'preparing';
    const note = state === 'error' ? props.t('card.failed')
        : state === 'empty' ? props.t('card.unavailable') : props.t('card.loading');
    return _jsxs("div", { className: css.fallback, "data-tool": props.toolName, "data-state": state, children: [_jsx(IconLinkOutlineRegular, { size: 14 }), _jsx("span", { className: css.fallbackTitle, children: props.t('fallback.title') }), _jsx("span", { children: note })] });
}
//# sourceMappingURL=ZhihuFallback.js.map