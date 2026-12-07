import zhihuRemote from '@deepseek-ai/dsh-zhihu-plugin/remote';
import { ZhihuFeedCard } from "./ZhihuFeedCard.js";
import { ZhihuReadCard } from "./ZhihuReadCard.js";
import { ZhihuSearchCard } from "./ZhihuSearchCard.js";
import { ZhihuPanel } from "./ZhihuPanel.js";
import { de, en, es, fr, ja, NS, pt, ru, zh } from "./locales.js";
import { ZHIHU_PANEL_ID, zhihuPanelDefinition } from "./zhihu-panel-definition.js";
import { zhihuPanelFace, zhihuPanelInject, zhihuRemoteReader } from "./zhihu-panel-face.js";
import { createZhihuPageStore } from "./zhihu-page-store.js";
import { createZhihuPanelStore } from "./zhihu-panel-store.js";
import { zhihuPageFace } from "./zhihu-page-face.js";
import { ZhihuPanelIcon } from "./ZhihuPanelIcon.js";
import { zhihuPageFor } from "./ZhihuPage.js";
import { ZhihuDiscussionPanel } from "./ZhihuDiscussion.js";
import { createZhihuDetailRegistry } from "./zhihu-detail.js";
import { registerZhihuDetailShortcuts, zhihuKeycaps } from "./zhihu-shortcuts.js";
import { zhihuAsk } from "./zhihu-ask.js";
import { createZhihuDiscussionSeat } from "./zhihu-discussion.js";
import { copyZhihuText } from "./zhihu-clipboard.js";
import { readComposerText, typeComposerText } from "./zhihu-composer.js";
import { createZhihuNotice, ZhihuToast, zhihuToastSeat } from "./zhihu-notice.js";
/** Main panel id of the Zhihu page, shared by the left navigation entry and the page seat. */
export const ZHIHU_PAGE_ID = 'zhihu';
/**
 * Required services: the registries, copy, the command registry, workspace
 * navigation, the Session controller, and the Remote service this plugin mounts into.
 */
export const inject = ['slots', 'locale', 'sidebarRightTabs', 'shortcuts', 'uiWorkspace', 'sessions', 'remote'];
/**
 * Mount the Zhihu Remote and register the cards and the panel.
 * @param ctx - client root context.
 * @returns disposer unmounting the Remote contribution.
 */
export async function apply(ctx) {
    const unmount = await ctx.remote.$mount(zhihuRemote);
    const reader = zhihuRemoteReader();
    const published = ctx.inject(['remote.zhihu'], (inner) => { reader.attach(inner.remote.zhihu); });
    try {
        registerZhihuUi(ctx, reader.read);
    }
    catch (error) {
        await published.dispose();
        await unmount();
        throw error;
    }
    return async () => {
        await published.dispose();
        await unmount();
    };
}
/**
 * Register the Zhihu dictionaries, one keyed toolview card per Zhihu tool, and the feed panel tab type.
 * @param ctx - client context that mounted the Zhihu Remote.
 * @param resolveRemote - reads the published namespace, or undefined until the Host publishes it.
 */
function registerZhihuUi(ctx, resolveRemote) {
    ctx.effect(() => ctx.locale.register(NS, { en, zh, ja, es, fr, de, ru, pt }), 'ui-zhihu: dictionaries');
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'zhihu_feed', locale: NS }, ZhihuFeedCard));
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'zhihu_read', locale: NS }, ZhihuReadCard));
    ctx.slots.inject('tool.call.toolview', () => ctx.slots.register({ name: 'tool.call.toolview', key: 'zhihu_search', locale: NS }, ZhihuSearchCard));
    const t = ctx.locale.bind(NS);
    // An action moves the reader somewhere else, so its outcome is announced on the shell overlay.
    const notice = createZhihuNotice();
    ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
        name: 'shell.overlay',
        id: 'zhihu.notice',
        locale: NS,
        ...zhihuToastSeat(notice),
    }, ZhihuToast)), 'ui-zhihu: outcome notice');
    // The draft lands in a Workspace session, so the conversation is logged like any other.
    const ask = zhihuAsk(ctx.uiWorkspace, t, {
        composerText: readComposerText,
        type: typeComposerText,
        copy: copyZhihuText,
        report: notice.announce,
    });
    const store = createZhihuPanelStore();
    const face = zhihuPanelFace(resolveRemote, ask);
    ctx.effect(() => ctx.sidebarRightTabs.register(zhihuPanelDefinition(t)), 'ui-zhihu: feed panel type');
    ctx.effect(() => ctx.slots.inject('sidebar.right.pane.tab', () => ctx.slots.register({
        name: 'sidebar.right.pane.tab', key: ZHIHU_PANEL_ID, locale: NS, store,
        inject: zhihuPanelInject(face),
    }, ZhihuPanel)), 'ui-zhihu: feed panel body');
    const page = zhihuPageFace(resolveRemote);
    // The page keeps the reader's lanes, rows and offset here, so a reopened page resumes them.
    const pageStore = createZhihuPageStore();
    const details = createZhihuDetailRegistry();
    registerZhihuDetailShortcuts(ctx, details, t);
    const discussion = createZhihuDiscussionSeat(ctx.sessions);
    // The menu shows whatever the reader actually bound, so it reads the effective catalog.
    ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main', key: ZHIHU_PAGE_ID, locale: NS, store: pageStore,
        children: { 'zhihu.discussion': { kind: 'single', scope: 'session' } },
    }, zhihuPageFor(page, details, zhihuKeycaps(ctx.shortcuts), discussion, 
    // Filing a discussion away archives the Session it ran in, so the session list and this page agree.
    sessionId => ctx.uiWorkspace.archiveSession(sessionId), notice.announce))), 'ui-zhihu: feed page');
    // The page declares the slot above; a row's discussion renders the Conversation factory's chat view inside it.
    ctx.effect(() => ctx.slots.inject('zhihu.discussion', () => ctx.slots.register({ name: 'zhihu.discussion', locale: NS }, ZhihuDiscussionPanel)), 'ui-zhihu: discussion body');
    ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist', id: ZHIHU_PAGE_ID, order: 20, locale: NS, label: () => t('panel.title'),
    }, ZhihuPanelIcon)), 'ui-zhihu: sidebar entry');
}
//# sourceMappingURL=index.js.map