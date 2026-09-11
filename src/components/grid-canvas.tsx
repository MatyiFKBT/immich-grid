import { RotateCw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type {
  CSSProperties,
  DragEvent as ReactDragEvent,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../lib/grid-state'
import type { CanvasItem, WorkspaceState } from '../lib/grid-state'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Checkbox } from './ui/checkbox'

export type CanvasPoint = { x: number; y: number }

export type GridCanvasProps = {
  workspace: WorkspaceState
  thumbnailUrls: Record<string, string>
  externalDragAssetId: string | null
  onAddAsset: (assetId: string, position: CanvasPoint) => void
  onUpdateItem: (itemId: string, patch: Partial<CanvasItem>) => void
  onRemoveItem: (itemId: string) => void
  onToggleItem: (itemId: string, selected: boolean) => void
  onBringToFront: (itemId: string) => void
  onCancelExternalDrag: () => void
}

type Interaction = {
  kind: 'move' | 'resize' | 'rotate'
  handle?: ResizeHandle
  item: CanvasItem
  startPoint: CanvasPoint
  startAngle: number
}

type ResizeHandle = 'nw' | 'ne' | 'sw' | 'se'

export function GridCanvas({
  workspace,
  thumbnailUrls,
  externalDragAssetId,
  onAddAsset,
  onUpdateItem,
  onRemoveItem,
  onToggleItem,
  onBringToFront,
  onCancelExternalDrag,
}: GridCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [interaction, setInteraction] = useState<Interaction | null>(null)
  const [dropPoint, setDropPoint] = useState<CanvasPoint | null>(null)
  function pointFromClient(clientX: number, clientY: number): CanvasPoint {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect) return { x: 0, y: 0 }
    return {
      x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
      y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
    }
  }

  function pointFromEvent(event: ReactPointerEvent): CanvasPoint {
    return pointFromClient(event.clientX, event.clientY)
  }

  function startMove(event: ReactPointerEvent, item: CanvasItem) {
    event.preventDefault()
    event.stopPropagation()
    onToggleItem(item.id, true)
    onBringToFront(item.id)
    setInteraction({
      kind: 'move',
      item,
      startPoint: pointFromEvent(event),
      startAngle: 0,
    })
  }

  function startResize(
    event: ReactPointerEvent,
    item: CanvasItem,
    handle: ResizeHandle,
  ) {
    event.preventDefault()
    event.stopPropagation()
    onToggleItem(item.id, true)
    onBringToFront(item.id)
    setInteraction({
      kind: 'resize',
      handle,
      item,
      startPoint: pointFromEvent(event),
      startAngle: 0,
    })
  }

  function startRotate(event: ReactPointerEvent, item: CanvasItem) {
    event.preventDefault()
    event.stopPropagation()
    const point = pointFromEvent(event)
    const center = {
      x: item.x + item.width / 2,
      y: item.y + item.height / 2,
    }
    setInteraction({
      kind: 'rotate',
      item,
      startPoint: point,
      startAngle: Math.atan2(point.y - center.y, point.x - center.x),
    })
  }

  useEffect(() => {
    if (!interaction) return
    const activeInteraction: Interaction = interaction

    function move(event: PointerEvent) {
      const point = pointFromClient(event.clientX, event.clientY)
      const deltaX = point.x - activeInteraction.startPoint.x
      const deltaY = point.y - activeInteraction.startPoint.y
      const item = activeInteraction.item

      if (activeInteraction.kind === 'move') {
        onUpdateItem(item.id, { x: item.x + deltaX, y: item.y + deltaY })
      } else if (activeInteraction.kind === 'rotate') {
        const center = {
          x: item.x + item.width / 2,
          y: item.y + item.height / 2,
        }
        const angle = Math.atan2(point.y - center.y, point.x - center.x)
        onUpdateItem(item.id, {
          rotation:
            item.rotation +
            ((angle - activeInteraction.startAngle) * 180) / Math.PI,
        })
      } else if (activeInteraction.handle) {
        const patch = resizePatch(
          item,
          activeInteraction.handle,
          deltaX,
          deltaY,
        )
        onUpdateItem(item.id, patch)
      }
    }

    function finish() {
      setInteraction(null)
    }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish, { once: true })
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
    }
  }, [interaction, onUpdateItem])

  function updateDropPoint(event: ReactPointerEvent | ReactDragEvent) {
    if (!externalDragAssetId) return
    event.preventDefault()
    const point = pointFromClient(event.clientX, event.clientY)
    setDropPoint(point)
  }

  function dropExternal(event: ReactPointerEvent | ReactDragEvent) {
    if (!externalDragAssetId) return
    event.preventDefault()
    const point = pointFromClient(event.clientX, event.clientY)
    onAddAsset(externalDragAssetId, point)
    setDropPoint(null)
    onCancelExternalDrag()
  }

  const selectedCount = workspace.items.filter((item) => item.selected).length

  return (
    <Card className="island-shell border-0 bg-transparent shadow-none">
      <CardHeader className="gap-3 px-0 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="island-kicker">Canvas</p>
            <CardTitle className="mt-1 text-xl">Freeform image board</CardTitle>
          </div>
          <p className="text-sm text-muted-foreground">
            {selectedCount} selected · {workspace.items.length} image
            {workspace.items.length === 1 ? '' : 's'}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Drag to move. Use the corner handles to resize and the top handle to
          rotate. The canvas is {CANVAS_WIDTH} × {CANVAS_HEIGHT} logical pixels
          and scales with the window.
        </p>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div
          ref={canvasRef}
          className={`freeform-canvas ${externalDragAssetId ? 'is-external-drag' : ''}`}
          style={{ aspectRatio: `${CANVAS_WIDTH} / ${CANVAS_HEIGHT}` }}
          onPointerMove={updateDropPoint}
          onPointerUp={dropExternal}
          onPointerLeave={() => setDropPoint(null)}
          onDragOver={updateDropPoint}
          onDrop={dropExternal}
        >
          {workspace.items.map((item) => (
            <CanvasItemView
              key={item.id}
              item={item}
              asset={workspace.assets[item.assetId]}
              thumbnailUrl={thumbnailUrls[item.assetId]}
              onStartMove={startMove}
              onStartResize={startResize}
              onStartRotate={startRotate}
              onRemove={onRemoveItem}
              onToggle={onToggleItem}
            />
          ))}
          {externalDragAssetId && dropPoint && (
            <div
              className="canvas-drop-preview"
              style={{
                left: `${(dropPoint.x / CANVAS_WIDTH) * 100}%`,
                top: `${(dropPoint.y / CANVAS_HEIGHT) * 100}%`,
              }}
            />
          )}
          {!workspace.items.length && !externalDragAssetId && (
            <div className="freeform-empty-state">
              <p>Drop an image here to start your board.</p>
              <p className="text-xs">
                Images can be moved, resized, rotated, and layered.
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}

type CanvasItemViewProps = {
  item: CanvasItem
  asset?: WorkspaceState['assets'][string]
  thumbnailUrl?: string
  onStartMove: (event: ReactPointerEvent, item: CanvasItem) => void
  onStartResize: (
    event: ReactPointerEvent,
    item: CanvasItem,
    handle: ResizeHandle,
  ) => void
  onStartRotate: (event: ReactPointerEvent, item: CanvasItem) => void
  onRemove: (itemId: string) => void
  onToggle: (itemId: string, selected: boolean) => void
}

function CanvasItemView({
  item,
  asset,
  thumbnailUrl,
  onStartMove,
  onStartResize,
  onStartRotate,
  onRemove,
  onToggle,
}: CanvasItemViewProps) {
  if (!asset) return null
  const style = {
    left: `${(item.x / CANVAS_WIDTH) * 100}%`,
    top: `${(item.y / CANVAS_HEIGHT) * 100}%`,
    width: `${(item.width / CANVAS_WIDTH) * 100}%`,
    height: `${(item.height / CANVAS_HEIGHT) * 100}%`,
    zIndex: item.zIndex,
    transform: `rotate(${item.rotation}deg)`,
  } satisfies CSSProperties

  return (
    <div
      className={`canvas-item ${item.selected ? 'is-selected' : ''}`}
      style={style}
      onPointerDown={(event) => onStartMove(event, item)}
      role="group"
      aria-label={`${asset.originalFileName} canvas item`}
    >
      {thumbnailUrl ? (
        <img
          src={thumbnailUrl}
          alt={asset.originalFileName}
          draggable={false}
        />
      ) : (
        <div className="canvas-item-placeholder">
          <strong>{asset.originalFileName}</strong>
          <span>Thumbnail unavailable</span>
          <small>{asset.id}</small>
        </div>
      )}
      <div className="canvas-item-toolbar">
        <Checkbox
          checked={item.selected}
          onCheckedChange={(checked) => onToggle(item.id, checked === true)}
          aria-label={`Select ${asset.originalFileName} for download`}
          onPointerDown={(event) => event.stopPropagation()}
        />
        <Button
          type="button"
          variant="destructive"
          size="icon-xs"
          aria-label={`Remove ${asset.originalFileName}`}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => onRemove(item.id)}
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
      <button
        type="button"
        className="canvas-rotate-handle"
        aria-label={`Rotate ${asset.originalFileName}`}
        onPointerDown={(event) => onStartRotate(event, item)}
      >
        <RotateCw aria-hidden="true" />
      </button>
      {(['nw', 'ne', 'sw', 'se'] as const).map((handle) => (
        <button
          key={handle}
          type="button"
          className={`canvas-resize-handle is-${handle}`}
          aria-label={`Resize ${asset.originalFileName} from ${handle}`}
          onPointerDown={(event) => onStartResize(event, item, handle)}
        />
      ))}
    </div>
  )
}

function resizePatch(
  item: CanvasItem,
  handle: ResizeHandle,
  deltaX: number,
  deltaY: number,
): Partial<CanvasItem> {
  let x = item.x
  let y = item.y
  let width = item.width
  let height = item.height

  if (handle.includes('e')) width += deltaX
  if (handle.includes('s')) height += deltaY
  if (handle.includes('w')) {
    x += deltaX
    width -= deltaX
  }
  if (handle.includes('n')) {
    y += deltaY
    height -= deltaY
  }
  return { x, y, width, height }
}
