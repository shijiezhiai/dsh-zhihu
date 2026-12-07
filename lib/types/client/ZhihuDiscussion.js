import { Fragment as _Fragment, jsx as _jsx } from "react/jsx-runtime";
import css from './ZhihuPage.module.css';
/**
 * The Conversation view this panel renders: the chat view.
 * @param props - the slot renderer of the Conversation.
 * @returns the chat view of the discussion Session.
 */
export function ChatView({ renderSlot }) {
    return _jsx(_Fragment, { children: renderSlot('conversation.session', { view: 'chat' }) });
}
/**
 * Render one discussion Session's Conversation inside the Zhihu panel.
 * @param props - runtime props of the retained discussion Session.
 * @returns the embedded Conversation.
 */
export function ZhihuDiscussionPanel({ renderFactorySlot }) {
    // A blank Session renders no hero: its landing screen asks for a workspace and offers no composer,
    // while this panel's first instruction is sent from the page's own chips and input.
    return (_jsx("div", { className: css.conversation, children: renderFactorySlot('conversation.content', { variant: 'embedded', phase: 'active', hero: false }, { slots: { views: ChatView } }) }));
}
//# sourceMappingURL=ZhihuDiscussion.js.map