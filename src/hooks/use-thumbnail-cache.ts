import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ImmichAsset, ImmichConnection } from '#/lib/immich'
import { fetchAssetBlob } from '#/lib/immich'
import type { WorkspaceAsset } from '#/lib/grid-state'

type UseThumbnailCacheOptions = {
  connection: ImmichConnection | null
  catalog: ImmichAsset[]
  workspaceAssets: Record<string, WorkspaceAsset>
}

export function useThumbnailCache({
  connection,
  catalog,
  workspaceAssets,
}: UseThumbnailCacheOptions) {
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<string, string>>({})
  const thumbnailCache = useRef(new Map<string, string>())
  const thumbnailRequests = useRef(new Set<string>())
  const assetIds = useMemo(
    () =>
      [
        ...new Set([
          ...catalog.map((asset) => asset.id),
          ...Object.keys(workspaceAssets),
        ]),
      ]
        .sort()
        .join(','),
    [catalog, workspaceAssets],
  )

  const resetThumbnailCache = useCallback(() => {
    for (const url of thumbnailCache.current.values()) URL.revokeObjectURL(url)
    thumbnailCache.current.clear()
    thumbnailRequests.current.clear()
    setThumbnailUrls({})
  }, [])

  useEffect(() => {
    if (!connection) return
    const assets = new Map<string, { id: string }>()
    for (const asset of catalog) assets.set(asset.id, asset)
    for (const asset of Object.values(workspaceAssets))
      assets.set(asset.id, asset)

    for (const asset of assets.values()) {
      if (
        thumbnailCache.current.has(asset.id) ||
        thumbnailRequests.current.has(asset.id)
      )
        continue
      thumbnailRequests.current.add(asset.id)
      void fetchAssetBlob(connection, asset.id, 'thumbnail')
        .then((blob) => {
          const url = URL.createObjectURL(blob)
          thumbnailCache.current.set(asset.id, url)
          setThumbnailUrls((current) => ({ ...current, [asset.id]: url }))
        })
        .catch(() => undefined)
    }
  }, [assetIds, catalog, connection, workspaceAssets])

  useEffect(() => {
    const wanted = new Set(assetIds ? assetIds.split(',') : [])
    for (const [assetId, url] of thumbnailCache.current) {
      if (!wanted.has(assetId)) {
        URL.revokeObjectURL(url)
        thumbnailCache.current.delete(assetId)
        thumbnailRequests.current.delete(assetId)
        setThumbnailUrls((current) => {
          const next = { ...current }
          delete next[assetId]
          return next
        })
      }
    }
  }, [assetIds])

  useEffect(() => {
    const cache = thumbnailCache.current
    return () => {
      for (const url of cache.values()) URL.revokeObjectURL(url)
    }
  }, [])

  return { thumbnailUrls, resetThumbnailCache }
}
