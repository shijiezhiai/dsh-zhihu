import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * The bubble that asks what to do with the passage a reader pointed at.
 *
 * A passage reaches the row's discussion as one instruction: a prepared
 * question, or the reader's own. The bubble is placed from the passage, so it
 * never covers the text being discussed.
 */
import { useState } from 'react';
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import css from './ZhihuQuote.module.css';
/** The prepared questions, named by the copy the discussion chips also use. */
const QUICK_KEYS = ['discussion.summary', 'discussion.evidence', 'discussion.doubt'];
/**
 * Let the field show the lines typed into it, up to the height its styles cap.
 * @param field - the textarea the reader types in.
 */
function grow(field) {
    if (field.scrollHeight <= field.clientHeight)
        return;
    field.style.height = 'auto';
    field.style.height = String(field.scrollHeight) + 'px';
}
/**
 * Render the passage bubble. The page owns everything that dismisses it, so the
 * bubble only collects the question.
 * @param props - the passage, the copy and the ask handler.
 * @returns the bubble, carrying the passage above its questions.
 */
export function ZhihuQuoteBox({ passage, count, t, onAsk, onCollect }) {
    const [draft, setDraft] = useState('');
    const asking = draft.trim();
    return (_jsxs("div", { className: css.quote, style: { left: passage.left, top: passage.top, width: passage.width }, "data-zhihu-passage": "", role: "dialog", "aria-label": t('quote.action'), children: [_jsx("p", { className: css.passage, children: passage.text }), count > 1 && _jsx("p", { className: css.count, children: t('quote.segments', { count }) }), _jsxs("div", { className: css.quick, children: [_jsx(Button, { variant: "outline", size: "sm", onClick: () => { onCollect(); }, children: t('quote.collect') }), QUICK_KEYS.map(key => (_jsx(Button, { variant: "outline", size: "sm", onClick: () => { onAsk(t(key)); }, children: t(key) }, key)))] }), _jsxs("div", { className: css.compose, children: [_jsx("textarea", { className: css.field, rows: 2, value: draft, placeholder: t('quote.placeholder'), "aria-label": t('quote.placeholder'), onChange: (event) => {
                            setDraft(event.target.value);
                            grow(event.target);
                        }, onKeyDown: (event) => {
                            if (event.key !== 'Enter' || event.shiftKey)
                                return;
                            event.preventDefault();
                            if (asking !== '')
                                onAsk(asking);
                        } }), _jsx(Button, { variant: "primary", size: "sm", disabled: asking === '', onClick: () => { onAsk(asking); }, children: t('quote.send') })] })] }));
}
//# sourceMappingURL=ZhihuQuote.js.map