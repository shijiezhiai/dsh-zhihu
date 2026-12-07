/** The tab kind this package owns. */
export const ZHIHU_PANEL_KIND = 'zhihu';
/** This implementation's identity in the tab system: also the key its body registers under. */
export const ZHIHU_PANEL_ID = '@deepseek-ai/dsh-client-ui-zhihu';
/**
 * The feed panel's registry definition.
 * @param t - localized copy for the chip and the guide entry.
 * @returns the definition to register.
 */
export function zhihuPanelDefinition(t) {
    return {
        id: ZHIHU_PANEL_ID,
        kind: ZHIHU_PANEL_KIND,
        priority: 'builtin',
        title: () => t('panel.title'),
        guide: [{
                id: 'feed',
                order: 30,
                title: () => t('panel.title'),
                description: () => t('panel.description'),
            }],
    };
}
//# sourceMappingURL=zhihu-panel-definition.js.map