import {
  AssetMediaSize,
  AssetTypeEnum,
  downloadAsset,
  init as initImmichSdk,
  isHttpError,
  isMalformedResponseError,
  searchAssets,
  viewAsset,
} from '@immich/sdk'
import type { AssetResponseDto } from '@immich/sdk'

export type ImmichConnection = {
  serverUrl: string
  apiToken: string
}

export type ImmichAsset = {
  id: string
  originalFileName: string
  type: 'IMAGE'
  width: number | null
  height: number | null
  mediaPath: string
}

export class ImmichApiError extends Error {
  readonly status: number | null
  readonly kind: 'http' | 'network' | 'unsupported'

  constructor(
    message: string,
    options: {
      status?: number | null
      kind?: 'http' | 'network' | 'unsupported'
      cause?: unknown
    } = {},
  ) {
    super(message, { cause: options.cause })
    this.name = 'ImmichApiError'
    this.status = options.status ?? null
    this.kind = options.kind ?? 'http'
  }
}

export function normalizeServerUrl(input: string): string {
  const value = input.trim()
  if (!value) throw new Error('Enter an Immich server URL.')

  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('Enter a valid Immich URL, including http:// or https://.')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Immich URL must use http:// or https://.')
  }

  url.hash = ''
  url.search = ''
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/api$/, '')
  return url.toString().replace(/\/$/, '')
}

function configureSdk(connection: ImmichConnection): void {
  initImmichSdk({
    baseUrl: `${normalizeServerUrl(connection.serverUrl)}/api`,
    apiKey: connection.apiToken,
  })
}

function toImmichError(error: unknown): ImmichApiError {
  if (error instanceof ImmichApiError) return error
  if (isHttpError(error)) {
    const status = error.status
    if (status === 401 || status === 403) {
      return new ImmichApiError(
        'Immich rejected this API token. Check the token and its permissions.',
        { status, cause: error },
      )
    }
    if (status === 404) {
      return new ImmichApiError(
        'Immich did not recognize this API endpoint. Check the server URL and version.',
        { status, cause: error },
      )
    }
    return new ImmichApiError(
      error.data.message || `Immich request failed with HTTP ${status}.`,
      {
        status,
        cause: error,
      },
    )
  }
  if (isMalformedResponseError(error)) {
    return new ImmichApiError('Immich returned an unsupported response.', {
      status: error.status,
      kind: 'unsupported',
      cause: error,
    })
  }
  if (error instanceof TypeError) {
    return new ImmichApiError(
      'Could not reach Immich. Check the server URL and CORS settings for this app origin.',
      { kind: 'network', cause: error },
    )
  }
  return new ImmichApiError('Immich request failed. Try again.', {
    kind: 'network',
    cause: error,
  })
}

async function callSdk<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  } catch (error) {
    throw toImmichError(error)
  }
}

function normalizeAsset(asset: AssetResponseDto): ImmichAsset | null {
  if (asset.type !== AssetTypeEnum.Image || !asset.id) return null
  return {
    id: asset.id,
    originalFileName: asset.originalFileName || `asset-${asset.id}`,
    type: 'IMAGE',
    width: asset.width ?? null,
    height: asset.height ?? null,
    mediaPath: `/api/assets/${encodeURIComponent(asset.id)}`,
  }
}

export async function searchImages(
  connection: ImmichConnection,
  page: number,
  size: number,
): Promise<{ assets: ImmichAsset[]; hasMore: boolean }> {
  if (!connection.apiToken.trim()) {
    throw new ImmichApiError('Enter an Immich API token before connecting.', {
      status: 401,
    })
  }
  configureSdk(connection)
  const response = await callSdk(() =>
    searchAssets({
      metadataSearchDto: {
        page,
        size,
        type: AssetTypeEnum.Image,
      },
    }),
  )
  const assets = response.assets.items.flatMap((asset) => {
    const normalized = normalizeAsset(asset)
    return normalized ? [normalized] : []
  })
  const hasMore = Boolean(
    response.assets.nextPage ||
    response.assets.nextCursor ||
    (page - 1) * size + response.assets.items.length < response.assets.total,
  )
  return { assets, hasMore }
}

export async function fetchAssetBlob(
  connection: ImmichConnection,
  assetId: string,
  kind: 'thumbnail' | 'original',
): Promise<Blob> {
  if (!connection.apiToken.trim()) {
    throw new ImmichApiError('Enter an Immich API token before connecting.', {
      status: 401,
    })
  }
  configureSdk(connection)
  return callSdk(() =>
    kind === 'thumbnail'
      ? viewAsset({ id: assetId, size: AssetMediaSize.Preview })
      : downloadAsset({ id: assetId }),
  )
}

export function describeImmichError(error: unknown): string {
  if (error instanceof ImmichApiError) return error.message
  if (error instanceof Error) return error.message
  return 'Immich request failed. Try again.'
}
