import useImage from 'use-image'
import * as Konva from 'react-konva'
import { CANVAS_WIDTH } from '#/lib/grid-state'
import type { CanvasItemNodeProps } from './grid-canvas-types'

export function CanvasItemNode({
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
