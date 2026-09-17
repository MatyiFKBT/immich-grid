import * as Konva from 'react-konva'
import { CANVAS_WIDTH, MIN_ITEM_HEIGHT, MIN_ITEM_WIDTH } from '#/lib/grid-state'
import { CanvasItemNode } from './grid-canvas-item'
import type { CanvasPoint } from './grid-canvas-types'
import type KonvaTypes from 'konva'
import type { CanvasItem, WorkspaceState } from '#/lib/grid-state'

const DROP_PREVIEW_WIDTH = 220
const DROP_PREVIEW_HEIGHT = 180
const EMPTY_TEXT_FONT = 34

export function CanvasContentLayer({
  workspace,
  orderedItems,
  thumbnailUrls,
  displayScale,
  boardHeight,
  dropPoint,
  externalDragAssetId,
  transformerRef,
  registerNode,
  selectItem,
  startItemMove,
  onUpdateItem,
  updateTransform,
  removeItem,
  toggleItem,
}: {
  workspace: WorkspaceState
  orderedItems: CanvasItem[]
  thumbnailUrls: Record<string, string>
  displayScale: number
  boardHeight: number
  dropPoint: CanvasPoint | null
  externalDragAssetId: string | null
  transformerRef: React.RefObject<KonvaTypes.Transformer | null>
  registerNode: (itemId: string, node: KonvaTypes.Group | null) => void
  selectItem: (itemId: string, additive: boolean) => void
  startItemMove: (itemId: string) => void
  onUpdateItem: (itemId: string, patch: Partial<CanvasItem>) => void
  updateTransform: (
    itemId: string,
    width: number,
    height: number,
    rotation: number,
    x: number,
    y: number,
  ) => void
  removeItem: (itemId: string) => void
  toggleItem: (itemId: string, selected: boolean) => void
}) {
  return (
    <Konva.Layer scaleX={displayScale} scaleY={displayScale}>
      {orderedItems.map((item) => (
        <CanvasItemNode
          key={item.id}
          item={item}
          asset={workspace.assets[item.assetId]}
          thumbnailUrl={thumbnailUrls[item.assetId]}
          selected={item.selected}
          onSelect={selectItem}
          onMoveStart={startItemMove}
          onMoveEnd={(itemId, x, y) => onUpdateItem(itemId, { x, y })}
          onTransformEnd={updateTransform}
          onRemove={removeItem}
          onToggle={toggleItem}
          registerNode={registerNode}
          canvasHeight={boardHeight}
        />
      ))}
      {dropPoint && externalDragAssetId && (
        <Konva.Rect
          x={dropPoint.x - 110}
          y={dropPoint.y - 90}
          width={DROP_PREVIEW_WIDTH}
          height={DROP_PREVIEW_HEIGHT}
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
          fontSize={EMPTY_TEXT_FONT}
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
          if (newBox.width < MIN_ITEM_WIDTH || newBox.height < MIN_ITEM_HEIGHT)
            return oldBox
          return newBox
        }}
      />
    </Konva.Layer>
  )
}
