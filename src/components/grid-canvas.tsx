import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Download,
} from 'lucide-react'
import useImage from 'use-image'
import { useEffect, useRef, useState } from 'react'
import type { DragEvent as ReactDragEvent } from 'react'
import type KonvaTypes from 'konva'
import * as Konva from 'react-konva'
import {
  CANVAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  DISPLAY_SCALE,
  canvasHeight,
} from '../lib/grid-state'
import type {
  CanvasItem,
  CanvasLayerMove,
  WorkspaceState,
} from '../lib/grid-state'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'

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
  onMoveLayer: (itemId: string, direction: CanvasLayerMove) => void
  onAddRow: () => void
  onCancelExternalDrag: () => void
}

type CanvasItemNodeProps = {
  item: CanvasItem
  asset: WorkspaceState['assets'][string] | undefined
  thumbnailUrl: string | undefined
  selected: boolean
  onSelect: (itemId: string, additive: boolean) => void
  onMoveStart: (itemId: string) => void
  onMoveEnd: (itemId: string, x: number, y: number) => void
  onTransformEnd: (
    itemId: string,
    width: number,
    height: number,
    rotation: number,
    x: number,
    y: number,
  ) => void
  onRemove: (itemId: string) => void
  onToggle: (itemId: string, selected: boolean) => void
  registerNode: (itemId: string, node: KonvaTypes.Group | null) => void
  canvasHeight: number
}

function CanvasItemNode({
  item,
  asset,
  thumbnailUrl,
  selected,
  onSelect,
  onMoveStart,
  onMoveEnd,
  onTransformEnd,
  onRemove,
  onToggle,
  registerNode,
  canvasHeight: boardHeight,
}: CanvasItemNodeProps) {
  const [image] = useImage(thumbnailUrl ?? '')
  if (!asset) return null

  const width = Math.max(1, item.width)
  const height = Math.max(1, item.height)
  const controlSize = Math.min(58, Math.max(36, Math.min(width, height) * 0.2))
  const label = asset.originalFileName.slice(0, 28)

  return (
    <Konva.Group
      ref={(node) => registerNode(item.id, node)}
      x={item.x}
      y={item.y}
      width={width}
      height={height}
      rotation={item.rotation}
      draggable
      dragBoundFunc={(position) => ({
        x: Math.min(Math.max(0, position.x), CANVAS_WIDTH - width),
        y: Math.min(Math.max(0, position.y), boardHeight - height),
      })}
      onClick={(event) => {
        onSelect(item.id, event.evt.shiftKey)
      }}
      onTap={(event) => {
        onSelect(item.id, event.evt.shiftKey)
      }}
      onDragStart={() => onMoveStart(item.id)}
      onDragEnd={(event) => {
        const node = event.target
        onMoveEnd(item.id, node.x(), node.y())
      }}
      onTransformEnd={(event) => {
        const node = event.target
        const scaleX = Math.max(0.01, node.scaleX())
        const scaleY = Math.max(0.01, node.scaleY())
        onTransformEnd(
          item.id,
          width * scaleX,
          height * scaleY,
          node.rotation(),
          node.x(),
          node.y(),
        )
        node.scaleX(1)
        node.scaleY(1)
      }}
      aria-label={`${asset.originalFileName} canvas item`}
    >
      {image ? (
        <Konva.Image
          image={image}
          width={width}
          height={height}
          cornerRadius={18}
          listening={false}
        />
      ) : (
        <Konva.Rect
          width={width}
          height={height}
          cornerRadius={18}
          fill="#dcefeb"
          listening={false}
        />
      )}
      {!image && (
        <Konva.Text
          x={18}
          y={height / 2 - 24}
          width={Math.max(1, width - 36)}
          text={label}
          align="center"
          fontSize={24}
          fill="#315b60"
          ellipsis
          listening={false}
        />
      )}
      {selected && (
        <Konva.Rect
          width={width}
          height={height}
          cornerRadius={18}
          stroke="#166b73"
          strokeWidth={8}
          shadowColor="#166b73"
          shadowBlur={18}
          shadowOpacity={0.35}
          listening={false}
        />
      )}
      <Konva.Rect
        x={12}
        y={12}
        width={controlSize}
        height={controlSize}
        cornerRadius={10}
        fill={selected ? '#166b73' : '#f8fffd'}
        stroke="#166b73"
        strokeWidth={3}
        onClick={(event) => {
          event.cancelBubble = true
          onToggle(item.id, !item.selected)
        }}
        onTap={(event) => {
          event.cancelBubble = true
          onToggle(item.id, !item.selected)
        }}
      />
      {selected && (
        <Konva.Text
          x={12}
          y={12}
          width={controlSize}
          height={controlSize}
          text="✓"
          align="center"
          verticalAlign="middle"
          fontSize={34}
          fill="#f8fffd"
          listening={false}
        />
      )}
      <Konva.Rect
        x={width - controlSize - 12}
        y={12}
        width={controlSize}
        height={controlSize}
        cornerRadius={10}
        fill="#fff8f7"
        stroke="#a74646"
        strokeWidth={3}
        onClick={(event) => {
          event.cancelBubble = true
          onRemove(item.id)
        }}
        onTap={(event) => {
          event.cancelBubble = true
          onRemove(item.id)
        }}
      />
      <Konva.Text
        x={width - controlSize - 12}
        y={12}
        width={controlSize}
        height={controlSize}
        text="×"
        align="center"
        verticalAlign="middle"
        fontSize={34}
        fill="#a74646"
        onClick={(event) => {
          event.cancelBubble = true
          onRemove(item.id)
        }}
        onTap={(event) => {
          event.cancelBubble = true
          onRemove(item.id)
        }}
      />
    </Konva.Group>
  )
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
  const selectedItems = workspace.items.filter((item) => item.selected)
  const activeItem = workspace.items.find((item) => item.id === activeItemId)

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
    const selected = workspace.items.some(
      (item) => item.id === activeItemId && item.selected,
    )
    const node = selected ? itemRefs.current.get(activeItemId ?? '') : undefined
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

  function triggerDownload(dataUrl: string, filename: string) {
    const link = document.createElement('a')
    link.href = dataUrl
    link.download = filename
    link.rel = 'noopener'
    document.body.append(link)
    link.click()
    link.remove()
  }

  function exportRegion(
    x: number,
    y: number,
    width: number,
    height: number,
    filename: string,
  ) {
    const stage = stageRef.current
    if (!stage) return
    const dataUrl = stage.toDataURL({
      x: x * displayScale,
      y: y * displayScale,
      width: width * displayScale,
      height: height * displayScale,
      pixelRatio: 1 / displayScale,
    })
    triggerDownload(dataUrl, filename)
  }

  function exportRegions(
    regions: Array<[number, number, number, number, string]>,
  ) {
    const stage = stageRef.current
    const gridLayer = gridLayerRef.current
    const transformer = transformerRef.current
    if (!stage || !gridLayer || !transformer) return

    setExporting(true)
    const selectedNodes = transformer.nodes()
    gridLayer.hide()
    transformer.nodes([])
    stage.draw()
    try {
      for (const [x, y, width, height, filename] of regions) {
        exportRegion(x, y, width, height, filename)
      }
    } finally {
      gridLayer.show()
      transformer.nodes(selectedNodes)
      stage.draw()
      setExporting(false)
    }
  }

  function exportRows() {
    const regions: Array<[number, number, number, number, string]> = []
    for (let row = 0; row < workspace.rowCount; row += 1) {
      regions.push([
        0,
        row * CELL_HEIGHT,
        CANVAS_WIDTH,
        CELL_HEIGHT,
        `immich-grid-row-${row + 1}.png`,
      ])
    }
    exportRegions(regions)
  }

  function exportCells() {
    const regions: Array<[number, number, number, number, string]> = []
    for (let row = 0; row < workspace.rowCount; row += 1) {
      for (let column = 0; column < 3; column += 1) {
        regions.push([
          column * CELL_WIDTH,
          row * CELL_HEIGHT,
          CELL_WIDTH,
          CELL_HEIGHT,
          `immich-grid-cell-r${row + 1}-c${column + 1}.png`,
        ])
      }
    }
    exportRegions(regions)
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
          <p className="text-sm text-muted-foreground">
            {selectedItems.length} selected · {workspace.items.length} image
            {workspace.items.length === 1 ? '' : 's'}
          </p>
        </div>
        <p className="text-sm text-muted-foreground">
          Drag to move. Select an image to resize or rotate with the
          Transformer. The board is {CANVAS_WIDTH} × {boardHeight} logical
          pixels and scales with the window.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" size="sm" variant="outline" onClick={onAddRow}>
            Add row at top
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => activeItem && onMoveLayer(activeItem.id, 'back')}
            disabled={!activeItem}
            aria-label="Send selected image to back"
          >
            <ChevronsDown aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => activeItem && onMoveLayer(activeItem.id, 'backward')}
            disabled={!activeItem}
            aria-label="Move selected image backward"
          >
            <ArrowDown aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => activeItem && onMoveLayer(activeItem.id, 'forward')}
            disabled={!activeItem}
            aria-label="Move selected image forward"
          >
            <ArrowUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => activeItem && onMoveLayer(activeItem.id, 'front')}
            disabled={!activeItem}
            aria-label="Bring selected image to front"
          >
            <ChevronsUp aria-hidden="true" />
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={exportRows}
            disabled={exporting || !mounted}
          >
            <Download aria-hidden="true" />
            Export rows
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={exportCells}
            disabled={exporting || !mounted}
          >
            <Download aria-hidden="true" />
            Export cells
          </Button>
        </div>
      </CardHeader>
      <CardContent className="px-0 pb-0">
        <div
          ref={canvasRef}
          className={`freeform-canvas ${externalDragAssetId ? 'is-external-drag' : ''}`}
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
              <Konva.Layer
                ref={gridLayerRef}
                scaleX={displayScale}
                scaleY={displayScale}
              >
                <Konva.Rect
                  width={CANVAS_WIDTH}
                  height={boardHeight}
                  fill="#f2faf7"
                  listening={false}
                />
                {Array.from({ length: workspace.rowCount + 1 }, (_, index) => (
                  <Konva.Line
                    key={`row-${index}`}
                    points={[
                      0,
                      index * CELL_HEIGHT,
                      CANVAS_WIDTH,
                      index * CELL_HEIGHT,
                    ]}
                    stroke="#b8d3ce"
                    strokeWidth={4}
                    dash={[14, 12]}
                    listening={false}
                  />
                ))}
                {[0, 1, 2, 3].map((index) => (
                  <Konva.Line
                    key={`column-${index}`}
                    points={[
                      index * CELL_WIDTH,
                      0,
                      index * CELL_WIDTH,
                      boardHeight,
                    ]}
                    stroke="#b8d3ce"
                    strokeWidth={4}
                    dash={[14, 12]}
                    listening={false}
                  />
                ))}
                {Array.from({ length: workspace.rowCount }, (_, row) =>
                  Array.from({ length: 3 }, (_, column) => (
                    <Konva.Text
                      key={`label-${row}-${column}`}
                      x={column * CELL_WIDTH + 24}
                      y={row * CELL_HEIGHT + 24}
                      text={`Row ${row + 1} Col ${column + 1}`}
                      fontSize={30}
                      fill="#799592"
                      listening={false}
                    />
                  )),
                )}
              </Konva.Layer>
              <Konva.Layer scaleX={displayScale} scaleY={displayScale}>
                {orderedItems.map((item) => (
                  <CanvasItemNode
                    key={item.id}
                    item={item}
                    asset={workspace.assets[item.assetId]}
                    thumbnailUrl={thumbnailUrls[item.assetId]}
                    selected={item.selected}
                    onSelect={selectItem}
                    onMoveStart={(itemId) => {
                      selectItem(itemId, false)
                      onBringToFront(itemId)
                    }}
                    onMoveEnd={(itemId, x, y) => onUpdateItem(itemId, { x, y })}
                    onTransformEnd={updateTransform}
                    onRemove={onRemoveItem}
                    onToggle={onToggleItem}
                    registerNode={registerNode}
                    canvasHeight={boardHeight}
                  />
                ))}
                {dropPoint && externalDragAssetId && (
                  <Konva.Rect
                    x={dropPoint.x - 110}
                    y={dropPoint.y - 90}
                    width={220}
                    height={180}
                    cornerRadius={18}
                    stroke="#166b73"
                    strokeWidth={8}
                    dash={[20, 14]}
                    fill="#6bb8b033"
                    listening={false}
                  />
                )}
                {!workspace.items.length && !externalDragAssetId && (
                  <Konva.Text
                    x={0}
                    y={boardHeight / 2 - 30}
                    width={CANVAS_WIDTH}
                    text="Drop an image here to start your board"
                    align="center"
                    fontSize={34}
                    fill="#55777a"
                    listening={false}
                  />
                )}
                <Konva.Transformer
                  ref={transformerRef}
                  rotateEnabled
                  resizeEnabled
                  keepRatio={false}
                  enabledAnchors={[
                    'top-left',
                    'top-right',
                    'bottom-left',
                    'bottom-right',
                  ]}
                  anchorSize={28}
                  anchorCornerRadius={8}
                  borderStroke="#166b73"
                  anchorFill="#f8fffd"
                  anchorStroke="#166b73"
                  boundBoxFunc={(oldBox, newBox) => {
                    if (newBox.width < 80 || newBox.height < 60) return oldBox
                    return newBox
                  }}
                />
              </Konva.Layer>
            </Konva.Stage>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
