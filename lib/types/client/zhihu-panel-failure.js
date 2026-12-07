/**
 * The line the panel shows for a failed request.
 * @param t - the panel's translate seat.
 * @param failure - the Remote failure the call returned.
 * @returns localized copy naming the cause.
 */
export function zhihuPanelFailureLine(t, failure) {
    switch (failure.code) {
        case 'zhihu/login-required':
            return t('panel.failure.loginRequired');
        case 'zhihu/rate-limited':
            return t('panel.failure.rateLimited');
        case 'zhihu/blocked':
            return t('panel.failure.blocked');
        default:
            return t('panel.failure.generic');
    }
}
//# sourceMappingURL=zhihu-panel-failure.js.map