import { jsx as _jsx } from "react/jsx-runtime";
/** `zhihu_feed` card: the recorded hot list or recommendation list. */
import { IconGlobeOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { ZhihuFallback } from "./ZhihuFallback.js";
import { ZhihuListCard } from "./ZhihuListCard.js";
import { feedFacts } from "./zhihu-meta.js";
/**
 * Render a feed call from its recorded metadata, or the compact fallback when the call has not
 * settled or the metadata has another layout.
 * @param props - tool call state and localized copy.
 * @returns the feed card.
 */
export function ZhihuFeedCard(props) {
    if (props.phase !== 'result')
        return _jsx(ZhihuFallback, { ...props });
    const facts = feedFacts(props.block.meta);
    if (facts === undefined)
        return _jsx(ZhihuFallback, { ...props });
    return _jsx(ZhihuListCard, { t: props.t, toolName: props.toolName, icon: _jsx(IconGlobeOutlineRegular, { size: 14 }), title: facts.kind === 'hot' ? props.t('feed.hot') : props.t('feed.recommend'), count: facts.count, truncated: facts.truncated, rows: facts.rows });
}
//# sourceMappingURL=ZhihuFeedCard.js.map