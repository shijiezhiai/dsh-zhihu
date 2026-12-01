/**
 * Service Definition for the Zhihu content capability seam (`ctx.zhihu`): a provider registry plus
 * provider-selecting execution for feeds, content reads, and search. Duplicate ids are rejected. At
 * execution time a configured provider must exist and be usable; without one, exactly one usable
 * provider is required, so selection never depends on registration order.
 * @module @deepseek-ai/dsh-zhihu
 */

import { Context, Service, type Volatile } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import type {
  ZhihuCollectRequest,
  ZhihuCollectResult,
  ZhihuCollection,
  ZhihuCollectionsRequest,
  ZhihuCommentsPage,
  ZhihuCommentsRequest,
  ZhihuCreateCollectionRequest,
  ZhihuErrorCode,
  ZhihuFeedPage,
  ZhihuFeedRequest,
  ZhihuHeldRequest,
  ZhihuHeldResult,
  ZhihuProvider,
  ZhihuReadRequest,
  ZhihuReadResult,
  ZhihuRepliesRequest,
  ZhihuSearchPage,
  ZhihuSearchRequest,
  ZhihuVoteRequest,
  ZhihuVoteResult,
} from './types.ts'

export type {
  ZhihuCollectableKind,
  ZhihuCollectRequest,
  ZhihuCollectResult,
  ZhihuCollection,
  ZhihuCollectionsRequest,
  ZhihuComment,
  ZhihuCommentsPage,
  ZhihuCommentsRequest,
  ZhihuContentKind,
  ZhihuCreateCollectionRequest,
  ZhihuErrorCode,
  ZhihuFeedItem,
  ZhihuFeedKind,
  ZhihuFeedPage,
  ZhihuFeedRequest,
  ZhihuHeldRequest,
  ZhihuHeldResult,
  ZhihuProvider,
  ZhihuReadKind,
  ZhihuReadRequest,
  ZhihuReadResult,
  ZhihuRepliesRequest,
  ZhihuSearchHit,
  ZhihuSearchPage,
  ZhihuSearchRequest,
  ZhihuSearchSort,
  ZhihuSearchTimeWindow,
  ZhihuVote,
  ZhihuVotableKind,
  ZhihuVoteRequest,
  ZhihuVoteResult,
} from './types.ts'

/** Construction inputs for {@link ZhihuError}. */
export interface ZhihuErrorOptions extends ErrorOptions {
  /** Whole seconds Zhihu asked the caller to wait, from its `Retry-After` header. */
  readonly retryAfterSeconds?: number
}

/**
 * Failure raised by the seam or by a provider. `code` is the machine-readable discriminant; every
 * message is free of credential material, so it is safe to log and to show a model.
 */
export class ZhihuError extends HarnessError {
  /** Discriminant; see {@link ZhihuErrorCode}. */
  override readonly code: ZhihuErrorCode

  /**
   * Wait Zhihu asked for before the next request, in whole seconds; `undefined` when the response
   * named none. Present on a rate-limited failure so a caller can say when to try again.
   */
  readonly retryAfterSeconds: number | undefined

  /**
   * @param message - human-readable failure description; never contains a cookie.
   * @param code - the discriminant.
   * @param options - optional `cause` for the underlying transport failure, and the wait Zhihu named.
   */
  constructor(message: string, code: ZhihuErrorCode, options?: ZhihuErrorOptions) {
    super(message, code, options)
    this.code = code
    this.retryAfterSeconds = options?.retryAfterSeconds
  }
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** The Zhihu content seam; present once one `dsh-zhihu` service instance is mounted. */
    zhihu: ZhihuService
  }
}

/**
 * Config for the Zhihu seam. `provider` pins which registered provider wins; omitted means
 * auto-select when exactly one usable provider is registered. Each operation reads the current
 * value, so a settings change applies to the next call without remounting the service.
 */
export interface ZhihuServiceConfig {
  /** Explicit provider id. Omitted = auto-select when exactly one provider is usable. */
  readonly provider: Volatile<string | undefined>
}

/**
 * The Zhihu content service, registered as `ctx.zhihu` (one instance per context).
 *
 * Selection semantics (resolved per call, never order-dependent):
 * - A configured id that is registered and `available()` → that provider.
 * - A configured id not registered → `ZHIHU_PROVIDER_CONFIGURED_MISSING`.
 * - A configured id registered but unavailable → `ZHIHU_PROVIDER_CONFIGURED_UNAVAILABLE`.
 * - No id configured, exactly one registered usable provider → that provider.
 * - No id configured, multiple usable providers → `ZHIHU_PROVIDER_AMBIGUOUS`.
 * - No id configured, no usable provider → `ZHIHU_PROVIDER_UNAVAILABLE`.
 */
export class ZhihuService extends Service {
  /** Provider selection config, read on every call. */
  static Config = z.object({
    provider: z.string().volatile(),
  })

  private readonly providers = new Map<string, ZhihuProvider>()

  constructor(ctx: Context, private readonly config: ZhihuServiceConfig) {
    super(ctx, 'zhihu')
  }

  /**
   * Register a provider. Throws {@link ZhihuError} `ZHIHU_DUPLICATE_PROVIDER` when its id is
   * already registered. The returned disposer unregisters it; the registration is also disposed
   * with the calling fiber.
   * @param provider - the provider; its `id` is the registry key and the value `provider` pins.
   * @returns the disposer that unregisters the provider.
   */
  registerProvider(provider: ZhihuProvider): () => void {
    if (this.providers.has(provider.id)) {
      throw new ZhihuError(`a Zhihu provider with id "${provider.id}" is already registered`, 'ZHIHU_DUPLICATE_PROVIDER')
    }
    const store = this.providers
    const dispose = this.ctx.effect(function* () {
      store.set(provider.id, provider)
      yield () => store.delete(provider.id)
    }, 'zhihu.registerProvider()')
    // ctx.effect's disposer returns Promise<void>; the registry's disposer is synchronous.
    return () => void dispose()
  }

  /**
   * List one feed page through the selected provider, capped to `request.limit`.
   * @param request - the feed kind, an optional item limit, and an optional continuation token.
   * @param signal - cancellation of the call.
   * @returns the page, its entries truncated when the provider over-returns.
   */
  async feed(request: ZhihuFeedRequest, signal?: AbortSignal): Promise<ZhihuFeedPage> {
    const page = await this.selectProvider().feed(request, signal)
    const cap = request.limit
    if (cap === undefined || page.items.length <= cap) return page
    return { items: page.items.slice(0, cap), ...(page.cursor === undefined ? {} : { cursor: page.cursor }) }
  }

  /**
   * Read one question or answer through the selected provider. A question read returns its title
   * plus the text of one answer, because Zhihu's question-detail API is unavailable.
   * @param request - the content kind, its lossless id, and an optional answer count.
   * @param signal - cancellation of the call.
   * @returns the read result with the body already converted to plain text.
   */
  async read(request: ZhihuReadRequest, signal?: AbortSignal): Promise<ZhihuReadResult> {
    return await this.selectProvider().read(request, signal)
  }

  /**
   * Search Zhihu content through the selected provider, capped to `request.limit`.
   * @param request - the query, an optional hit limit, and an optional continuation token.
   * @param signal - cancellation of the call.
   * @returns the page, its hits truncated when the provider over-returns.
   */
  async search(request: ZhihuSearchRequest, signal?: AbortSignal): Promise<ZhihuSearchPage> {
    const page = await this.selectProvider().search(request, signal)
    const hits = capItems([...page.items], request.limit)
    return page.cursor === undefined ? { items: hits } : { items: hits, cursor: page.cursor }
  }

  /**
   * List one slice of a content's root comments through the selected provider, capped to
   * `request.limit`.
   * @param request - the content kind and id, an optional comment limit, and an optional cursor.
   * @param signal - cancellation of the call.
   * @returns the comments read, truncated when the provider over-returns, and the cursor of the
   * page that follows.
   */
  async comments(request: ZhihuCommentsRequest, signal?: AbortSignal): Promise<ZhihuCommentsPage> {
    const page = await this.selectProvider().comments(request, signal)
    return {
      items: capItems([...page.items], request.limit),
      ...(page.total === undefined ? {} : { total: page.total }),
      ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
    }
  }

  /**
   * Read the replies under one root comment.
   * @param request - the root comment id and an optional reply limit.
   * @param signal - cancellation of the call.
   * @returns one slice of the replies, capped to `request.limit`.
   */
  async replies(request: ZhihuRepliesRequest, signal?: AbortSignal): Promise<ZhihuCommentsPage> {
    const page = await this.selectProvider().replies(request, signal)
    return {
      items: capItems([...page.items], request.limit),
      ...(page.total === undefined ? {} : { total: page.total }),
      ...(page.cursor === undefined ? {} : { cursor: page.cursor }),
    }
  }

  /**
   * List the collections the reader keeps items in, through the selected provider.
   * @param request - an optional limit on returned collections.
   * @param signal - cancellation of the call.
   * @returns the collections the payload named, in its order.
   */
  async collections(request: ZhihuCollectionsRequest, signal?: AbortSignal): Promise<readonly ZhihuCollection[]> {
    return capItems([...(await this.selectProvider().collections(request, signal))], request.limit)
  }

  /**
   * Add one answer or article to a collection of the reader, or take it out again, through the
   * selected provider.
   * @param request - the content, the collection, and whether it belongs there after the call.
   * @param signal - cancellation of the call.
   * @returns the membership the call left.
   */
  async collect(request: ZhihuCollectRequest, signal?: AbortSignal): Promise<ZhihuCollectResult> {
    return await this.selectProvider().collect(request, signal)
  }

  /**
   * Report which of the named collections of the reader hold one content, through the selected
   * provider.
   * @param request - the content and the collections to ask about.
   * @param signal - cancellation of the calls.
   * @returns the subset that holds it.
   */
  async held(request: ZhihuHeldRequest, signal?: AbortSignal): Promise<ZhihuHeldResult> {
    return await this.selectProvider().held(request, signal)
  }

  /**
   * Create one private collection on the reader's account through the selected provider.
   * @param request - the title the reader typed.
   * @param signal - cancellation of the call.
   * @returns the collection the payload named.
   */
  async createCollection(request: ZhihuCreateCollectionRequest, signal?: AbortSignal): Promise<ZhihuCollection> {
    return await this.selectProvider().createCollection(request, signal)
  }

  /**
   * Cast or withdraw the reader's upvote on one answer or article through the selected provider.
   * @param request - the content kind, its id, and the vote to hold after the call.
   * @param signal - cancellation of the call.
   * @returns the count the vote left and the state the caller now holds.
   */
  async vote(request: ZhihuVoteRequest, signal?: AbortSignal): Promise<ZhihuVoteResult> {
    return await this.selectProvider().vote(request, signal)
  }

  /** Select the provider with the rules above, throwing the matching {@link ZhihuError}. */
  private selectProvider(): ZhihuProvider {
    return resolveProvider(this.providers, this.config.provider.get())
  }
}

/** Resolve the selected provider or throw the matching {@link ZhihuError}. */
function resolveProvider(providers: ReadonlyMap<string, ZhihuProvider>, configuredId: string | undefined): ZhihuProvider {
  if (configuredId !== undefined) {
    const provider = providers.get(configuredId)
    if (provider === undefined) {
      throw new ZhihuError(`configured Zhihu provider "${configuredId}" is not registered`, 'ZHIHU_PROVIDER_CONFIGURED_MISSING')
    }
    if (!provider.available()) {
      throw new ZhihuError(`configured Zhihu provider "${configuredId}" is registered but unavailable`, 'ZHIHU_PROVIDER_CONFIGURED_UNAVAILABLE')
    }
    return provider
  }
  const usable = [...providers.values()].filter(provider => provider.available())
  const [single] = usable
  if (single === undefined) {
    throw new ZhihuError('no usable Zhihu provider is registered', 'ZHIHU_PROVIDER_UNAVAILABLE')
  }
  if (usable.length > 1) {
    const ids = usable.map(provider => provider.id).join(', ')
    throw new ZhihuError(`multiple usable Zhihu providers are registered (${ids}); configure one explicitly`, 'ZHIHU_PROVIDER_AMBIGUOUS')
  }
  return single
}

/** Enforce a caller-supplied item limit: truncate only when the provider over-returns. */
function capItems<T>(items: T[], limit: number | undefined): T[] {
  if (limit === undefined || items.length <= limit) return items
  return items.slice(0, limit)
}

export default ZhihuService
