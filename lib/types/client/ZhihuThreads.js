import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Button } from '@deepseek-ai/dsh-client-ui-primitives';
import { zhihuKindKey } from "./zhihu-discussion.js";
import css from './ZhihuPage.module.css';
/**
 * List the reader's discussions, newest first.
 * @param props - the entries, the copy, and what reopening or filing one away does.
 * @returns the list, or its empty state.
 */
export function ZhihuThreads({ threads, t, onOpen, onArchive }) {
    if (threads.length === 0)
        return _jsx("p", { className: css.state, children: t('threads.empty') });
    return (_jsx("ol", { className: css.threads, children: threads.map(thread => (_jsxs("li", { className: css.thread, children: [_jsx("button", { type: "button", className: css.threadTitle, onClick: () => { onOpen(thread); }, children: thread.entry.rows !== undefined && thread.entry.rows.length > 1
                        ? t('threads.compare', { title: thread.entry.row.title, count: thread.entry.rows.length - 1 })
                        : thread.entry.row.title }), _jsxs("span", { className: css.threadMeta, children: [_jsx("span", { children: t(zhihuKindKey(thread.entry.row.kind)) }), _jsx("time", { dateTime: new Date(thread.entry.openedAt).toISOString(), children: new Date(thread.entry.openedAt).toLocaleString() })] }), thread.entry.lastLine !== undefined && _jsx("span", { className: css.threadLine, children: thread.entry.lastLine }), _jsx(Button, { variant: "ghost", size: "sm", onClick: () => { onArchive(thread); }, children: t('threads.archive') })] }, thread.key))) }));
}
//# sourceMappingURL=ZhihuThreads.js.map