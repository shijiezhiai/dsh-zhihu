import { zhihuRowKey } from "./zhihu-row-key.js";
/**
 * The longest passage one instruction carries before the deployment answers: a page reads its
 * configured cap from the Remote, and this is what it quotes with until that answer arrives.
 */
export const QUOTE_MAX_CHARS = 1200;
/** Blocks a click without a selection can quote whole. */
const BLOCK_SELECTOR = 'p, li, blockquote, pre, figcaption, td, th, h1, h2, h3, h4, h5, h6';
// The bubble's measured size, kept here so placement is a pure calculation.
const QUOTE_WIDTH = 340;
const QUOTE_HEIGHT = 200;
const QUOTE_GAP = 8;
const QUOTE_MARGIN = 8;
/**
 * Hold a passage to what one instruction carries, marking where it was cut.
 * @param text - the collapsed passage.
 * @param maxChars - longest passage this deployment quotes.
 * @returns the passage as the instruction quotes it.
 */
function cap(text, maxChars) {
    return text.length > maxChars ? text.slice(0, maxChars) + '…' : text;
}
/**
 * Collapse a passage for one instruction, keeping its paragraph breaks.
 * @param text - raw text from the selection or the clicked block.
 * @param maxChars - longest passage this deployment quotes.
 * @returns the carried text, or undefined when the gesture named no text.
 */
function passageText(text, maxChars) {
    const collapsed = text.replace(/[ \t]+/gu, ' ').replace(/\n{3,}/gu, '\n\n').trim();
    return collapsed === '' ? undefined : cap(collapsed, maxChars);
}
/**
 * Add a passage to the ones an instruction quotes, or take back one it already has.
 * @param segments - the passages quoted so far, in the order they were pointed at.
 * @param text - the passage this gesture named.
 * @returns the passages to quote next; naming a quoted passage again removes it.
 */
export function toggleSegment(segments, text) {
    return segments.includes(text) ? segments.filter(segment => segment !== text) : [...segments, text];
}
/**
 * Join the passages one instruction quotes into the text it carries.
 * @param segments - the passages quoted, in the order they were pointed at.
 * @param maxChars - longest passage this deployment quotes.
 * @returns the passages separated by a blank line, capped as a whole.
 */
export function segmentsText(segments, maxChars) {
    return cap(segments.join('\n\n'), maxChars);
}
/**
 * Add passages read in one row to the comparison.
 * @param sources - the comparison so far.
 * @param row - the row the passages came from.
 * @param segments - the passages this gesture named.
 * @returns the comparison carrying those passages, deduplicated; a row already quoted keeps its place.
 */
export function collectQuote(sources, row, segments) {
    const key = zhihuRowKey(row);
    const at = sources.findIndex(source => zhihuRowKey(source.row) === key);
    if (at === -1)
        return [...sources, { row, segments }];
    const current = sources[at];
    const merged = current === undefined
        ? segments
        : [...current.segments, ...segments.filter(segment => !current.segments.includes(segment))];
    return sources.map((source, index) => (index === at ? { row, segments: merged } : source));
}
/**
 * Place the bubble against the passage, keeping it inside the area it opens in
 * and no wider than that area leaves room for.
 * @param rect - the passage's viewport rectangle.
 * @param area - the area the bubble must stay inside.
 * @returns the bubble's fixed left, top and width.
 */
export function placePassage(rect, area) {
    const width = Math.max(0, Math.min(QUOTE_WIDTH, area.width - 2 * QUOTE_MARGIN));
    const left = Math.min(Math.max(rect.left, area.left + QUOTE_MARGIN), Math.max(area.left + QUOTE_MARGIN, area.left + area.width - width - QUOTE_MARGIN));
    const below = rect.bottom + QUOTE_GAP;
    const top = below + QUOTE_HEIGHT + QUOTE_MARGIN <= area.top + area.height
        ? below
        : Math.max(area.top + QUOTE_MARGIN, rect.top - QUOTE_GAP - QUOTE_HEIGHT);
    return { left, top, width };
}
/**
 * Read a block's text; a range reports text as a string, where textContent admits null.
 * @param block - the block whose text the reader pointed at.
 * @returns the block's text.
 */
function blockText(block) {
    const range = document.createRange();
    range.selectNodeContents(block);
    return range.toString();
}
/**
 * Find the area a gesture landed in: the surface holding the text, since a pane
 * in the sidebar is narrower than the window the bubble is fixed to.
 * @param target - the element the gesture landed on.
 * @returns that surface's viewport rectangle, or the window when there is none.
 */
function areaOf(target) {
    const surface = target instanceof Element ? target.closest('[data-surface]') : null;
    const rect = surface?.getBoundingClientRect();
    if (rect === undefined)
        return { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
}
/**
 * Read the passage the reader just pointed at: the text they selected, or the block a modified
 * click named. A plain click names nothing, so reading through the body raises no bubble.
 * @param target - the element the gesture landed on.
 * @param maxChars - longest passage this deployment quotes.
 * @param block - whether the gesture asked for the block under it; a click carrying the platform modifier.
 * @returns the passage and where its bubble goes, or undefined when the gesture named no text.
 */
export function readPassage(target, maxChars, block = false) {
    const area = areaOf(target);
    const selection = window.getSelection();
    if (selection !== null && !selection.isCollapsed && selection.rangeCount > 0) {
        const text = passageText(selection.toString(), maxChars);
        if (text === undefined)
            return undefined;
        return { text, ...placePassage(selection.getRangeAt(0).getBoundingClientRect(), area) };
    }
    if (!block)
        return undefined;
    const element = target instanceof Element ? target.closest(BLOCK_SELECTOR) : null;
    if (element === null)
        return undefined;
    const text = passageText(blockText(element), maxChars);
    if (text === undefined)
        return undefined;
    return { text, ...placePassage(element.getBoundingClientRect(), area) };
}
/**
 * Mark a passage as a blockquote.
 * @param text - the passage as the reader selected it.
 * @returns the same lines, each prefixed as a quote.
 */
function blockquote(text) {
    return text.split('\n').map(line => '> ' + line).join('\n');
}
/**
 * Ask about one passage, quoting it so the model can find it in the body.
 * @param t - copy of the Zhihu namespace.
 * @param passage - the text the reader pointed at.
 * @param instruction - what the reader asked about it.
 * @returns the instruction, with the passage marked as a quote.
 */
export function zhihuQuotedInstruction(t, passage, instruction) {
    return t('quote.quoted', { quote: blockquote(passage), instruction });
}
/**
 * Cite one passage the way a note records it: the text quoted, then where it came from.
 * @param text - the passage the reader selected.
 * @param title - title of the row it came from.
 * @param url - canonical URL of that row.
 * @returns the passage as a Markdown blockquote followed by a link to its source.
 */
export function zhihuCitation(text, title, url) {
    return `${blockquote(text)}\n\n[${title}](${url})`;
}
//# sourceMappingURL=zhihu-quote.js.map