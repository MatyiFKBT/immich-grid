import { Download, LoaderCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import type KonvaTypes from 'konva'
import * as Konva from 'react-konva'
import { CANVAS_WIDTH, DISPLAY_SCALE, canvasHeight } from '#/lib/grid-state'
import type {
  CanvasItem,
  CanvasLayerMove,
  WorkspaceState,
} from '#/lib/grid-state'
import { CanvasGridLayer } from './grid-canvas-grid'
import { CanvasContentLayer } from './grid-canvas-content'
import { CanvasToolbar } from './grid-canvas-toolbar'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { buildRowRegion, exportCanvasRegions } from '#/lib/grid-canvas-export'
import type { CanvasPoint, CanvasRegion } from './grid-canvas-types'

export type { CanvasPoint }

export type GridCanvasProps = {
  workspace: WorkspaceState
  thumbnailUrls: Record<string, string>
  externalDragAssetId: string | null
  onAddAsset: (assetId: string, position: CanvasPoint) => void
  onUpdateItem: (itemId: string, patch: Partial<CanvasItem>) => void
  onRemoveItem: (itemId: string) => void
  onToggleItem: (itemId: string, selected: boolean) => void
  onBringToFront: (itemId: string) => void
  onMoveLayer: (itemId: string, direction: CanvasLayerMove) => void
  onAddRow: () => void
  onDownloadRow: (rowIndex: number) => void
  downloadBusy: boolean
  onCancelExternalDrag: () => void
}

export function GridCanvas({
  workspace,
  thumbnailUrls,
  externalDragAssetId,
  onAddAsset,
  onUpdateItem,
  onRemoveItem,
  onToggleItem,
  onBringToFront,
  onMoveLayer,
  onAddRow,
  onDownloadRow,
  downloadBusy,
  onCancelExternalDrag,
}: GridCanvasProps) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<KonvaTypes.Stage>(null)
  const gridLayerRef = useRef<KonvaTypes.Layer>(null)
  const itemRefs = useRef(new Map<string, KonvaTypes.Group>())
  const transformerRef = useRef<KonvaTypes.Transformer>(null)
  const [canvasWidth, setCanvasWidth] = useState(CANVAS_WIDTH * DISPLAY_SCALE)
  const [mounted, setMounted] = useState(false)
  const [dropPoint, setDropPoint] = useState<CanvasPoint | null>(null)
  const [activeItemId, setActiveItemId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const boardHeight = canvasHeight(workspace.rowCount)
  const displayScale = canvasWidth / CANVAS_WIDTH
  const displayHeight = boardHeight * displayScale

  useEffect(() => {
    setMounted(true)
    const element = canvasRef.current
    if (!element) return
    const updateWidth = () => {
      const nextWidth = element.getBoundingClientRect().width
      if (nextWidth > 0) setCanvasWidth(nextWidth)
    }
    updateWidth()
    const observer = new ResizeObserver(updateWidth)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (
      activeItemId &&
      !workspace.items.some((item) => item.id === activeItemId)
    )
      setActiveItemId(null)
  }, [activeItemId, workspace.items])

  useEffect(() => {
    const transformer = transformerRef.current
    if (!transformer) return
    const node = activeItemId
      ? (itemRefs.current.get(activeItemId) ?? undefined)
      : undefined
    transformer.nodes(node ? [node] : [])
    transformer.getLayer()?.batchDraw()
  }, [activeItemId, workspace.items])

  useEffect(() => {
    if (!activeItemId) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Backspace' && event.key !== 'Delete') return
      const item = workspace.items.find(
        (candidate) => candidate.id === activeItemId,
      )
      if (!item) return
      event.preventDefault()
      onRemoveItem(item.id)
      setActiveItemId(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [activeItemId, onRemoveItem, workspace.items])

  useEffect(() => {
    if (!externalDragAssetId) return
    function cancelOutsideDrop(event: PointerEvent) {
      if (!canvasRef.current?.contains(event.target as Node)) {
        setDropPoint(null)
        onCancelExternalDrag()
      }
    }
    window.addEventListener('pointerup', cancelOutsideDrop)
    return () => window.removeEventListener('pointerup', cancelOutsideDrop)
  }, [externalDragAssetId, onCancelExternalDrag])

  function pointFromClient(clientX: number, clientY: number): CanvasPoint {
    const rect = canvasRef.current?.getBoundingClientRect()
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0, y: 0 }
    return {
      x: Math.min(
        CANVAS_WIDTH,
        Math.max(0, ((clientX - rect.left) / rect.width) * CANVAS_WIDTH),
      ),
      y: Math.min(
        boardHeight,
        Math.max(0, ((clientY - rect.top) / rect.height) * boardHeight),
      ),
    }
  }

  function updateDropPoint(clientX: number, clientY: number) {
    if (!externalDragAssetId) return
    setDropPoint(pointFromClient(clientX, clientY))
  }

  function dropExternal(clientX: number, clientY: number) {
    if (!externalDragAssetId) return
    onAddAsset(externalDragAssetId, pointFromClient(clientX, clientY))
    setDropPoint(null)
    onCancelExternalDrag()
  }

  function handleStageMouseMove(
    event: KonvaTypes.KonvaEventObject<MouseEvent>,
  ) {
    updateDropPoint(event.evt.clientX, event.evt.clientY)
  }

  function handleStageMouseUp(event: KonvaTypes.KonvaEventObject<MouseEvent>) {
    if (externalDragAssetId) dropExternal(event.evt.clientX, event.evt.clientY)
  }

  function selectItem(itemId: string, additive: boolean) {
    setActiveItemId(itemId)
    if (!additive) {
      for (const item of workspace.items) {
        if (item.selected && item.id !== itemId) onToggleItem(item.id, false)
      }
    }
    const item = workspace.items.find((candidate) => candidate.id === itemId)
    if (item && !item.selected) onToggleItem(itemId, true)
  }

  function clearSelection(event: KonvaTypes.KonvaEventObject<MouseEvent>) {
    if (event.target !== event.currentTarget) return
    setActiveItemId(null)
    for (const item of workspace.items) {
      if (item.selected) onToggleItem(item.id, false)
    }
  }

  function registerNode(itemId: string, node: KonvaTypes.Group | null) {
    if (node) itemRefs.current.set(itemId, node)
    else itemRefs.current.delete(itemId)
  }

  function updateTransform(
    itemId: string,
    width: number,
    height: number,
    rotation: number,
    x: number,
    y: number,
  ) {
    onUpdateItem(itemId, { width, height, rotation, x, y })
  }

  function startItemMove(itemId: string) {
    selectItem(itemId, false)
    onBringToFront(itemId)
  }

  function runExport(regions: CanvasRegion[]) {
    const stage = stageRef.current
    const gridLayer = gridLayerRef.current
    const transformer = transformerRef.current
    if (!stage || !gridLayer || !transformer) return

    setExporting(true)
    const selectedNodes = transformer.nodes()
    exportCanvasRegions(
      stage,
      regions,
      displayScale,
      () => {
        gridLayer.hide()
        transformer.nodes([])
        stage.draw()
      },
      () => {
        gridLayer.show()
        transformer.nodes(selectedNodes)
        stage.draw()
      },
    )
    setExporting(false)
  }

  function exportRow(rowIndex: number) {
    runExport(buildRowRegion(rowIndex))
  }

  const orderedItems = [...workspace.items].sort(
    (left, right) => left.zIndex - right.zIndex,
  )

  return (
    <Card className="island-shell border-0 bg-transparent shadow-none">
      <CardHeader className="gap-3 px-0 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="island-kicker">Canvas</p>
            <CardTitle className="mt-1 text-xl">Freeform image board</CardTitle>
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          Drag to move. Select an image to resize or rotate with the
          Transformer. The board is {CANVAS_WIDTH} × {boardHeight} logical
          pixels and scales with the window.
        </p>
        <CanvasToolbar
          activeItemId={activeItemId}
          itemCount={workspace.items.length}
          onMoveLayer={onMoveLayer}
          onAddRow={onAddRow}
        />
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div className="flex items-start gap-3">
          <div
            ref={canvasRef}
            className={`freeform-canvas min-w-0 flex-1 ${externalDragAssetId ? 'is-external-drag' : ''}`}
            style={{ aspectRatio: `${CANVAS_WIDTH} / ${boardHeight}` }}
            onDragOver={(event: ReactDragEvent<HTMLDivElement>) => {
              event.preventDefault()
              updateDropPoint(event.clientX, event.clientY)
            }}
            onDrop={(event: ReactDragEvent<HTMLDivElement>) => {
              event.preventDefault()
              dropExternal(event.clientX, event.clientY)
            }}
          >
            {mounted && (
              <Konva.Stage
                ref={stageRef}
                width={canvasWidth}
                height={displayHeight}
                role="application"
                aria-label="Immich image board"
                style={{ width: '100%', height: '100%' }}
                onMouseMove={handleStageMouseMove}
                onTouchMove={(event) =>
                  updateDropPoint(
                    event.evt.touches[0].clientX,
                    event.evt.touches[0].clientY,
                  )
                }
                onMouseUp={handleStageMouseUp}
                onTouchEnd={(event) => {
                  const touch = event.evt.changedTouches[0]
                  if (externalDragAssetId)
                    dropExternal(touch.clientX, touch.clientY)
                }}
                onMouseDown={clearSelection}
                onTouchStart={(event) => {
                  if (event.target === event.currentTarget) {
                    setActiveItemId(null)
                    for (const item of workspace.items) {
                      if (item.selected) onToggleItem(item.id, false)
                    }
                  }
                }}
              >
                <CanvasGridLayer
                  rowCount={workspace.rowCount}
                  boardHeight={boardHeight}
                  displayScale={displayScale}
                  layerRef={gridLayerRef}
                />
                <CanvasContentLayer
                  workspace={workspace}
                  orderedItems={orderedItems}
                  thumbnailUrls={thumbnailUrls}
                  displayScale={displayScale}
                  boardHeight={boardHeight}
                  dropPoint={dropPoint}
                  externalDragAssetId={externalDragAssetId}
                  transformerRef={transformerRef}
                  registerNode={registerNode}
                  selectItem={selectItem}
                  startItemMove={startItemMove}
                  onUpdateItem={onUpdateItem}
                  updateTransform={updateTransform}
                  removeItem={onRemoveItem}
                />
              </Konva.Stage>
            )}
          </div>
          <div className="flex shrink-0 flex-col justify-between gap-2 py-2">
            {Array.from({ length: workspace.rowCount }, (_, rowIndex) => (
              <div
                key={`row-actions-${rowIndex}`}
                className="flex flex-col gap-2"
              >
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => exportRow(rowIndex)}
                  disabled={exporting || !mounted}
                  aria-label={`Export row ${rowIndex + 1} PNG images`}
                >
                  <Download aria-hidden="true" />
                  Export row {rowIndex + 1}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  onClick={() => onDownloadRow(rowIndex)}
                  disabled={downloadBusy}
                  aria-label={`Download row ${rowIndex + 1} original images`}
                >
                  {downloadBusy ? (
                    <LoaderCircle aria-hidden="true" className="animate-spin" />
                  ) : (
                    <Download aria-hidden="true" />
                  )}
                  Download row {rowIndex + 1}
                </Button>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
