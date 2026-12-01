/**
 * Content-keyed TTL cache for read results. A body fetched once is served from memory until its
 * lifetime elapses, so reopening a row costs neither an upstream request nor a re-render.
 * @module @deepseek-ai/dsh-zhihu-plugin/http/content-cache
 */

import type { ZhihuReadKind, ZhihuReadRequest, ZhihuReadResult } from '../service/index.ts'
import type { ZhihuClock } from './types.ts'

/** Character no content kind or id contains, so two keys never collide. */
const SEPARATOR = String.fromCharCode(0)

/** Construction inputs for {@link ZhihuContentCache}. */
export interface ZhihuContentCacheOptions {
  /** Time source for an entry's lifetime; injected so tests never wait. */
  readonly clock: ZhihuClock
  /** How long one read result stays usable, in milliseconds. */
  readonly ttlMs: number
}

/** One stored read result and when it was stored. */
interface ContentEntry {
  /** Clock reading at the moment the read answered. */
  readonly storedAt: number
  /** The result the provider returned. */
  readonly result: ZhihuReadResult
}

/**
 * A cache that answers a repeated read of one content from memory. A failed read stores nothing, so
 * the next attempt reaches Zhihu again.
 */
export class ZhihuContentCache {
  private readonly entries = new Map<string, ContentEntry>()

  constructor(private readonly options: ZhihuContentCacheOptions) {}

  /**
   * Answer one stored read, while its entry is fresh.
   * @param request - the content to look up, keyed by kind, id, and a question's answer count.
   * @returns the stored result, or undefined when nothing fresh is stored for it.
   */
  get(request: ZhihuReadRequest): ZhihuReadResult | undefined {
    const key = contentKey(request)
    const entry = this.entries.get(key)
    if (entry === undefined) return undefined
    if (this.options.clock.now() - entry.storedAt < this.options.ttlMs) return entry.result
    this.entries.delete(key)
    return undefined
  }

  /**
   * Store one read result, dropping every entry whose lifetime has elapsed first so that contents
   * the reader never reopens do not accumulate for the life of the plugin mount.
   * @param request - the content the result answers.
   * @param result - the result to serve for it.
   */
  set(request: ZhihuReadRequest, result: ZhihuReadResult): void {
    this.prune()
    this.entries.set(contentKey(request), { storedAt: this.options.clock.now(), result })
  }

  /**
   * Drop every stored read of one content. A vote or a collection change alters a field the read
   * reports, so the copy on hand is no longer what a fresh read would say.
   * @param kind - which kind of content changed.
   * @param id - lossless decimal content id.
   */
  forget(kind: ZhihuReadKind, id: string): void {
    const prefix = kind + SEPARATOR + id + SEPARATOR
    for (const key of this.entries.keys()) {
      if (key.startsWith(prefix)) this.entries.delete(key)
    }
  }

  /** Drop every entry whose lifetime has elapsed. */
  private prune(): void {
    const now = this.options.clock.now()
    for (const [key, entry] of this.entries) {
      if (now - entry.storedAt >= this.options.ttlMs) this.entries.delete(key)
    }
  }
}

/**
 * Build the key one read is stored under. The answer count distinguishes two reads of one question,
 * because each answers a different answer's text.
 * @param request - the read to key.
 * @returns the cache key.
 */
function contentKey(request: ZhihuReadRequest): string {
  const answerLimit = request.answerLimit === undefined ? '' : String(request.answerLimit)
  return request.kind + SEPARATOR + request.id + SEPARATOR + answerLimit
}
