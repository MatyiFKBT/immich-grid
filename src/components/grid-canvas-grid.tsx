import type KonvaTypes from 'konva'
import * as Konva from 'react-konva'
import {
  CANVAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_COLUMNS,
} from '#/lib/grid-state'

const GRID_LINE_COLOR = '#b8d3ce'
const GRID_LABEL_COLOR = '#799592'
const GRID_INSET = 24
const GRID_LABEL_FONT = 30

export function CanvasGridLayer({
  rowCount,
  boardHeight,
  displayScale,
  layerRef,
}: {
  rowCount: number
  boardHeight: number
  displayScale: number
  layerRef: React.RefObject<KonvaTypes.Layer | null>
}) {
  return (
    <Konva.Layer ref={layerRef} scaleX={displayScale} scaleY={displayScale}>
      <Konva.Rect
        width={CANVAS_WIDTH}
        height={boardHeight}
        fill="#f2faf7"
        listening={false}
      />
      {Array.from({ length: rowCount + 1 }, (_, index) => (
        <Konva.Line
          key={`row-${index}`}
          points={[0, index * CELL_HEIGHT, CANVAS_WIDTH, index * CELL_HEIGHT]}
          stroke={GRID_LINE_COLOR}
          strokeWidth={4}
          dash={[14, 12]}
          listening={false}
        />
      ))}
      {Array.from({ length: GRID_COLUMNS + 1 }, (_, index) => (
        <Konva.Line
          key={`column-${index}`}
          points={[index * CELL_WIDTH, 0, index * CELL_WIDTH, boardHeight]}
          stroke={GRID_LINE_COLOR}
          strokeWidth={4}
          dash={[14, 12]}
          listening={false}
        />
      ))}
      {Array.from({ length: rowCount }, (_, row) =>
        Array.from({ length: GRID_COLUMNS }, (_unusedColumn, column) => (
          <Konva.Text
            key={`label-${row}-${column}`}
            x={column * CELL_WIDTH + GRID_INSET}
            y={row * CELL_HEIGHT + GRID_INSET}
            text={`Row ${row + 1} Col ${column + 1}`}
            fontSize={GRID_LABEL_FONT}
            fill={GRID_LABEL_COLOR}
            listening={false}
          />
        )),
      )}
    </Konva.Layer>
  )
}
