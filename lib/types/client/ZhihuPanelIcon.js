import { jsx as _jsx } from "react/jsx-runtime";
/** Decorative occupant for the Zhihu sidebar entry. */
import { IconQuestionOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives';
/**
 * Render the question glyph at the size the sidebar asks for; the sidebar owns
 * its accessible navigation label. The glyph is the row's direct icon child, as
 * on every other panel row.
 * @param props - the sidebar's icon share: the requested size and whether the panel is selected.
 * @returns decorative question-mark icon.
 */
export function ZhihuPanelIcon({ size }) {
    return _jsx(IconQuestionOutlineRegular, { size: size });
}
//# sourceMappingURL=ZhihuPanelIcon.js.map