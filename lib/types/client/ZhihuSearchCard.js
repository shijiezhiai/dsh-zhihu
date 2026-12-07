import { jsx as _jsx } from "react/jsx-runtime";
/** `zhihu_search` card: the recorded in-site search hits, styled like the feed. */
import { IconSearchOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
import { ZhihuFallback } from "./ZhihuFallback.js";
import { ZhihuListCard } from "./ZhihuListCard.js";
import { searchFacts } from "./zhihu-meta.js";
/**
 * Render a search call from its recorded metadata, or the compact fallback when the call has not
 * settled or the metadata has another layout.
 * @param props - tool call state and localized copy.
 * @returns the search card.
 */
export function ZhihuSearchCard(props) {
    if (props.phase !== 'result')
        return _jsx(ZhihuFallback, { ...props });
    const facts = searchFacts(props.block.meta);
    if (facts === undefined)
        return _jsx(ZhihuFallback, { ...props });
    return _jsx(ZhihuListCard, { t: props.t, toolName: props.toolName, icon: _jsx(IconSearchOutlineRegular, { size: 14 }), title: facts.query === '' ? props.t('search.titleBare') : props.t('search.title', { query: facts.query }), count: facts.count, truncated: facts.truncated, rows: facts.rows });
}
//# sourceMappingURL=ZhihuSearchCard.js.map