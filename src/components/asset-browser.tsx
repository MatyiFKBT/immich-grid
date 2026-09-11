import { ImagePlus, LoaderCircle, Plus, RefreshCw } from 'lucide-react'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { ScrollArea } from './ui/scroll-area'
import type { ImmichAsset } from '../lib/immich'

export type AssetBrowserProps = {
  assets: ImmichAsset[]
  thumbnailUrls: Record<string, string>
  loading: boolean
  loadingMore: boolean
  error: string | null
  hasMore: boolean
  onAdd: (asset: ImmichAsset) => void
  onLoadMore: () => void
  onRetry: () => void
  onStartDrag: (asset: ImmichAsset) => void
}

export function AssetBrowser({
  assets,
  thumbnailUrls,
  loading,
  loadingMore,
  error,
  hasMore,
  onAdd,
  onLoadMore,
  onRetry,
  onStartDrag,
}: AssetBrowserProps) {
  return (
    <div className="grid min-h-0 gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ImagePlus
            aria-hidden="true"
            className="size-4 text-[var(--lagoon-deep)]"
          />
          <h2 className="font-semibold">Image library</h2>
          <Badge variant="secondary">{assets.length}</Badge>
        </div>
        {loading && (
          <LoaderCircle
            aria-label="Loading images"
            className="size-4 animate-spin"
          />
        )}
      </div>
      <ScrollArea className="asset-browser min-h-72 rounded-lg border border-[var(--line)] bg-black/5 p-2 sm:min-h-96">
        {error ? (
          <div className="grid min-h-64 place-items-center gap-3 p-6 text-center">
            <p className="max-w-sm text-sm text-destructive">{error}</p>
            <Button type="button" variant="outline" size="sm" onClick={onRetry}>
              <RefreshCw aria-hidden="true" />
              Try again
            </Button>
          </div>
        ) : assets.length === 0 && !loading ? (
          <div className="grid min-h-64 place-items-center p-6 text-center text-sm text-muted-foreground">
            No image assets found.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {assets.map((asset) => (
              <AssetTile
                key={asset.id}
                asset={asset}
                thumbnailUrl={thumbnailUrls[asset.id]}
                onAdd={onAdd}
                onStartDrag={onStartDrag}
              />
            ))}
          </div>
        )}
      </ScrollArea>
      {hasMore && (
        <Button
          type="button"
          variant="outline"
          onClick={onLoadMore}
          disabled={loadingMore || loading}
          className="w-full"
        >
          {loadingMore && (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          )}
          {loadingMore ? 'Loading more…' : 'Load more images'}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Click Add for keyboard use, or press and drag a thumbnail onto an empty
        canvas cell.
      </p>
    </div>
  )
}

type AssetTileProps = {
  asset: ImmichAsset
  thumbnailUrl?: string
  onAdd: (asset: ImmichAsset) => void
  onStartDrag: (asset: ImmichAsset) => void
}

function AssetTile({
  asset,
  thumbnailUrl,
  onAdd,
  onStartDrag,
}: AssetTileProps) {
  return (
    <article
      className="asset-tile group relative overflow-hidden rounded-md border border-[var(--line)] bg-[var(--surface-strong)]"
      onPointerDown={(event) => {
        if (event.button === 0) onStartDrag(asset)
      }}
      onDragStart={() => onStartDrag(asset)}
      draggable
    >
      <div className="aspect-square bg-black/10">
        {thumbnailUrl ? (
          <img
            src={thumbnailUrl}
            alt={asset.originalFileName}
            className="size-full object-cover"
            draggable={false}
          />
        ) : (
          <div className="grid size-full place-items-center text-xs text-muted-foreground">
            Loading…
          </div>
        )}
      </div>
      <div className="grid gap-1 p-2">
        <p className="truncate text-xs" title={asset.originalFileName}>
          {asset.originalFileName}
        </p>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="w-full"
          onClick={() => onAdd(asset)}
        >
          <Plus aria-hidden="true" />
          Add
        </Button>
      </div>
    </article>
  )
}
