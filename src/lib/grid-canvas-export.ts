import type KonvaTypes from 'konva'
import {
  CANVAS_WIDTH,
  CELL_HEIGHT,
  CELL_WIDTH,
  GRID_COLUMNS,
} from '#/lib/grid-state'
import type { CanvasRegion } from '../components/grid-canvas-types'

function triggerDownload(dataUrl: string, filename: string) {
  const link = document.createElement('a')
  link.href = dataUrl
  link.download = filename
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
}

export function exportCanvasRegions(
  stage: KonvaTypes.Stage,
  regions: CanvasRegion[],
  displayScale: number,
  prepare: () => void,
  restore: () => void,
) {
  prepare()
  try {
    for (const [x, y, width, height, filename] of regions) {
      const dataUrl = stage.toDataURL({
        x: x * displayScale,
        y: y * displayScale,
        width: width * displayScale,
        height: height * displayScale,
        pixelRatio: 1 / displayScale,
      })
      triggerDownload(dataUrl, filename)
    }
  } finally {
    restore()
  }
}

export function buildRowRegion(rowIndex: number): CanvasRegion[] {
  return [
    [
      0,
      rowIndex * CELL_HEIGHT,
      CANVAS_WIDTH,
      CELL_HEIGHT,
      `immich-grid-row-${rowIndex + 1}.png`,
    ],
  ]
}

export function buildRowRegions(rowCount: number): CanvasRegion[] {
  const regions: CanvasRegion[] = []
  for (let row = 0; row < rowCount; row += 1) {
    regions.push([
      0,
      row * CELL_HEIGHT,
      CANVAS_WIDTH,
      CELL_HEIGHT,
      `immich-grid-row-${row + 1}.png`,
    ])
  }
  return regions
}

export function buildCellRegions(rowCount: number): CanvasRegion[] {
  const regions: CanvasRegion[] = []
  for (let row = 0; row < rowCount; row += 1) {
    for (let column = 0; column < GRID_COLUMNS; column += 1) {
      regions.push([
        column * CELL_WIDTH,
        row * CELL_HEIGHT,
        CELL_WIDTH,
        CELL_HEIGHT,
        `immich-grid-cell-r${row + 1}-c${column + 1}.png`,
      ])
    }
  }
  return regions
}
