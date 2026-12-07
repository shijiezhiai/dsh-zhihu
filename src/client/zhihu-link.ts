/**
 * The row one link inside a Zhihu body addresses.
 *
 * A body reaches a client as Markdown, and the shared renderer turns only an absolute HTTP(S)
 * destination into an anchor. A destination that names a question, an answer, or an article
 * addresses content this plugin reads itself, so the surface showing the body opens it there; a
 * destination naming anything else the site serves — a person, a topic, a search — is a page, and
 * a page stays with the browser.
 */
import type { ZhihuFeedRow } from '@deepseek-ai/dsh-zhihu-plugin/types'

/** Paths naming one question, answer, or article, in the spellings links reach a body in. */
const CONTENT_PATHS: readonly { readonly kind: ZhihuFeedRow['kind']; readonly path: RegExp }[] = [
  { kind: 'question', path: /^\/question\/(\d+)\/?$/u },
  { kind: 'answer', path: /^\/question\/\d+\/answer\/(\d+)\/?$/u },
  { kind: 'answer', path: /^\/answer\/(\d+)\/?$/u },
  { kind: 'article', path: /^\/p\/(\d+)\/?$/u },
]

/** The content an address names, and the address its row keeps. */
interface ZhihuContentAddress {
  readonly kind: ZhihuFeedRow['kind']
  readonly id: string
  readonly url: string
}

/**
 * Read the row one in-body link addresses.
 * @param href - the absolute destination of an anchor inside a Zhihu body.
 * @param label - the anchor's visible text, which is the only title an article link carries.
 * @returns the row this link opens, or undefined when the link names no content to read.
 */
export function zhihuLinkRow(href: string, label: string): ZhihuFeedRow | undefined {
  const address = contentAddress(href)
  if (address === undefined) return undefined
  return {
    kind: address.kind,
    id: address.id,
    title: label.replace(/\s+/gu, ' ').trim(),
    excerpt: '',
    url: address.url,
  }
}

/**
 * Resolve one absolute destination to the content it names.
 * @param href - the destination an anchor carries.
 * @returns the content address, or undefined for a page or a destination Zhihu does not serve.
 */
function contentAddress(href: string): ZhihuContentAddress | undefined {
  let parsed: URL
  try {
    parsed = new URL(href)
  } catch {
    // A body carries absolute destinations only; a relative one never became an anchor.
    return undefined
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined
  const host = parsed.hostname.toLowerCase()
  if (host !== 'zhihu.com' && !host.endsWith('.zhihu.com')) return undefined
  for (const content of CONTENT_PATHS) {
    const id = content.path.exec(parsed.pathname)?.[1]
    if (id === undefined) continue
    // The tracking a shared link carries is not part of what its row addresses.
    return { kind: content.kind, id, url: parsed.origin + parsed.pathname }
  }
  return undefined
}
