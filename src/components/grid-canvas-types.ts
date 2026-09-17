import type KonvaTypes from 'konva'
import type { CanvasItem, WorkspaceState } from '#/lib/grid-state'

export type CanvasPoint = { x: number; y: number }

export type CanvasEvent = KonvaTypes.KonvaEventObject<MouseEvent | TouchEvent>

export type CanvasItemNodeProps = {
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

export type CanvasRegion = [number, number, number, number, string]
