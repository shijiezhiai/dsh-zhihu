import { jsx as _jsx } from "react/jsx-runtime";
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store';
import { Toast } from '@deepseek-ai/dsh-client-ui-primitives';
/**
 * Create the one store every action reports into.
 * @returns the announcement observable with its announce and dismiss actions.
 */
export function createZhihuNotice() {
    const store = createSnapshotStore(null);
    let seq = 0;
    return {
        hooks: { notice: store },
        announce: (text) => {
            seq += 1;
            store.set({ text, seq });
        },
        dismiss: () => { store.set(null); },
    };
}
/**
 * The seat registration of the overlay entry, apart from the component that reads it.
 * @param notice - the announcement store the entry shows.
 * @returns the injected face the entry receives when rendered.
 */
export function zhihuToastSeat(notice) {
    return { inject: () => ({ hooks: notice.hooks, dismiss: notice.dismiss }) };
}
/**
 * Render the outcome announcement.
 * @param props - the announcement hook, its dismissal, and the locale seat.
 * @returns the banner on display, or null.
 */
export function ZhihuToast({ useNotice, dismiss }) {
    const notice = useNotice(current => current);
    if (notice === null)
        return null;
    return _jsx(Toast, { text: notice.text, holdMs: 5000, onDone: dismiss }, `zhihu-notice-${String(notice.seq)}`);
}
//# sourceMappingURL=zhihu-notice.js.map