/**
 * Create the registry both the page and the shortcut commands read.
 * @returns an empty registry.
 */
export function createZhihuDetailRegistry() {
    let published;
    return {
        attach(handle) {
            published = handle;
            return () => {
                if (published === handle)
                    published = undefined;
            };
        },
        current() {
            return published;
        },
    };
}
/**
 * The application command id of one detail action.
 * @param action - the action a command runs.
 * @returns the branded id the shortcuts registry keys on.
 */
export function zhihuShortcutId(action) {
    return `zhihu.${action}`;
}
//# sourceMappingURL=zhihu-detail.js.map