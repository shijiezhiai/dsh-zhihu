import { zhihuKindKey } from "./zhihu-discussion.js";
/** Characters of the body carried into the draft; the rest stays behind its link. */
export const ASK_BODY_LIMIT = 6000;
/** The pause between revealing the blank Session and handing it the draft. */
export const ASK_DRAFT_DELAY_MS = 250;
/** How long the draft is looked for in the composer before the reader gets a copy instead. */
export const ASK_CONFIRM_TIMEOUT_MS = 1500;
/** The pause between two looks at the composer. */
export const ASK_CONFIRM_POLL_MS = 150;
/**
 * Picks the body a reader acts on: Markdown when the provider supplied one, plain text otherwise.
 * @param item - the read result, absent while the page holds only a row.
 * @returns the body, or an empty string when the provider supplied none.
 */
export function readableBody(item) {
    const markdown = item?.contentMarkdown;
    return markdown !== undefined && markdown !== '' ? markdown : item?.contentText ?? '';
}
/**
 * Compose the draft that asks the model about the open row.
 *
 * A body the provider already truncated, or one this draft cuts, says so, so the
 * reader can tell a short answer from a clipped one before sending.
 * @param t - copy of the Zhihu namespace.
 * @param row - the row the reader has open.
 * @param item - its read result, absent when the body was not fetched.
 * @returns the draft text, ready for the composer.
 */
export function zhihuAskPrompt(t, row, item) {
    const full = readableBody(item);
    const body = full.slice(0, ASK_BODY_LIMIT);
    const cut = body.length < full.length || (item?.contentTruncated ?? false);
    const author = item?.author ?? '';
    return [
        t('ask.intro', { kind: t(zhihuKindKey(row.kind)) }),
        '',
        t('ask.title', { title: row.title }),
        ...(author === '' ? [] : [t('ask.author', { author })]),
        t('ask.link', { url: row.url }),
        '',
        t('ask.bodyLead'),
        ...(body === '' ? [t('ask.bodyEmpty')] : [body]),
        ...(cut ? ['', t('ask.truncated', { count: String(ASK_BODY_LIMIT) })] : []),
        '',
        t('ask.question'),
    ].join('\n');
}
/**
 * Wait one delay without holding the caller's stack.
 * @param ms - milliseconds to wait.
 * @returns settled after the delay.
 */
function wait(ms) {
    return new Promise((resolve) => {
        setTimeout(resolve, ms);
    });
}
/**
 * Look for the draft until the composer shows it or the wait runs out.
 * @param drafted - whether the composer holds the draft now.
 * @returns whether it ever did.
 */
async function confirmDraft(drafted) {
    for (let waited = 0; waited < ASK_CONFIRM_TIMEOUT_MS; waited += ASK_CONFIRM_POLL_MS) {
        await wait(ASK_CONFIRM_POLL_MS);
        if (drafted())
            return true;
    }
    return false;
}
/**
 * Bind the draft to a Workspace's navigation, so the page holds no service of its own.
 *
 * A Workspace whose blank Session never takes the draft would leave the click
 * looking like a no-op, so the same text is typed into the composer the reader is
 * looking at; only when that composer refuses it does the draft go to the
 * clipboard, and the outcome is reported wherever the reader is looking.
 * @param target - the workspace navigation that opens the drafting Session.
 * @param t - copy of the Zhihu namespace.
 * @param deps - the composer the draft lands in and the clipboard behind it.
 * @returns the page's ask action.
 */
export function zhihuAsk(target, t, deps) {
    return async (row, item) => {
        const prompt = zhihuAskPrompt(t, row, item);
        let opened = true;
        try {
            await target.startSession(undefined, { whenDraftExists: 'append' });
            await wait(ASK_DRAFT_DELAY_MS);
            await target.startSession(undefined, { prompt, whenDraftExists: 'append' });
        }
        catch {
            opened = false;
        }
        const drafted = () => deps.composerText().includes(row.title);
        if (opened && (await confirmDraft(drafted))) {
            deps.report(t('ask.drafted'));
            return 'drafted';
        }
        // Typing into a composer the reader already filled would duplicate or bury their words.
        if (opened && deps.composerText() === '' && deps.type(prompt) && (await confirmDraft(drafted))) {
            deps.report(t('ask.drafted'));
            return 'drafted';
        }
        deps.copy(prompt);
        deps.report(opened ? t('ask.copied') : t('ask.openFailed'));
        return 'copied';
    };
}
//# sourceMappingURL=zhihu-ask.js.map