import type KonvaTypes from 'konva'
import { CELL_HEIGHT, CELL_WIDTH, GRID_COLUMNS } from '#/lib/grid-state'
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

export async function exportCanvasRegions(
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
        // Invert the display scale so exported images are full resolution.
        pixelRatio: 1 / displayScale,
      })
      triggerDownload(dataUrl, filename)
      // Paced so browsers do not block multiple simultaneous downloads.
      const { promise, resolve } = Promise.withResolvers<void>()
      setTimeout(resolve, 150)
      await promise
    }
  } finally {
    restore()
  }
}

// One 900x900 image per grid column, matching the visual grid cells.
export function buildRowRegion(rowIndex: number): CanvasRegion[] {
  const regions: CanvasRegion[] = []
  for (let column = 0; column < GRID_COLUMNS; column += 1) {
    regions.push([
      column * CELL_WIDTH,
      rowIndex * CELL_HEIGHT,
      CELL_WIDTH,
      CELL_HEIGHT,
      `row${rowIndex + 1}-${column}.png`,
    ])
  }
  return regions
}
