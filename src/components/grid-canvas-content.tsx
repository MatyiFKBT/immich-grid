import { useSelector } from '@tanstack/react-store'
import * as Konva from 'react-konva'
import { CANVAS_WIDTH, MIN_ITEM_HEIGHT, MIN_ITEM_WIDTH } from '#/lib/grid-state'
import { workspaceActions, workspaceStore } from '#/lib/workspace-store'
import { CanvasItemNode } from './grid-canvas-item'
import type { CanvasPoint } from './grid-canvas-types'
import type KonvaTypes from 'konva'
import type { CanvasItem } from '#/lib/grid-state'

const DROP_PREVIEW_WIDTH = 220
const DROP_PREVIEW_HEIGHT = 180
const EMPTY_TEXT_FONT = 34

export function CanvasContentLayer({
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
}: {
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
}) {
  const assets = useSelector(workspaceStore, (state) => state.assets)

  function updateTransform(
    itemId: string,
    width: number,
    height: number,
    rotation: number,
    x: number,
    y: number,
  ) {
    workspaceActions.updateItem(itemId, { width, height, rotation, x, y })
  }
  return (
    <Konva.Layer scaleX={displayScale} scaleY={displayScale}>
      {orderedItems.map((item) => (
        <CanvasItemNode
          key={item.id}
          item={item}
          asset={assets[item.assetId]}
          thumbnailUrl={thumbnailUrls[item.assetId]}
          registerNode={registerNode}
          canvasHeight={boardHeight}
          onSelect={selectItem}
          onMoveStart={startItemMove}
          onMoveEnd={(itemId, x, y) =>
            workspaceActions.updateItem(itemId, { x, y })
          }
          onTransformEnd={updateTransform}
          onResetAspectRatio={(itemId) => workspaceActions.resetItem(itemId)}
          onRemove={(itemId) => workspaceActions.removeItem(itemId)}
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
      {!orderedItems.length && !externalDragAssetId && (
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
