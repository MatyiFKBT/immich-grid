import {
  ArrowDown,
  ArrowUp,
  ChevronsDown,
  ChevronsUp,
  Download,
} from 'lucide-react'
import { Button } from './ui/button'
import type { CanvasLayerMove } from '#/lib/grid-state'

export type CanvasToolbarProps = {
  selectedCount: number
  itemCount: number
  activeItemId: string | null
  exporting: boolean
  mounted: boolean
  onMoveLayer: (itemId: string, direction: CanvasLayerMove) => void
  onAddRow: () => void
  onExportRows: () => void
  onExportCells: () => void
}

export function CanvasToolbar({
  selectedCount,
  itemCount,
  activeItemId,
  exporting,
  mounted,
  onMoveLayer,
  onAddRow,
  onExportRows,
  onExportCells,
}: CanvasToolbarProps) {
  function move(direction: CanvasLayerMove) {
    if (activeItemId) onMoveLayer(activeItemId, direction)
  }
  const exportDisabled = exporting || !mounted

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" size="sm" variant="outline" onClick={onAddRow}>
        Add row at top
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => move('back')}
        disabled={!activeItemId}
        aria-label="Send selected image to back"
      >
        <ChevronsDown aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => move('backward')}
        disabled={!activeItemId}
        aria-label="Move selected image backward"
      >
        <ArrowDown aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => move('forward')}
        disabled={!activeItemId}
        aria-label="Move selected image forward"
      >
        <ArrowUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => move('front')}
        disabled={!activeItemId}
        aria-label="Bring selected image to front"
      >
        <ChevronsUp aria-hidden="true" />
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onExportRows}
        disabled={exportDisabled}
      >
        <Download aria-hidden="true" />
        Export rows
      </Button>
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={onExportCells}
        disabled={exportDisabled}
      >
        <Download aria-hidden="true" />
        Export cells
      </Button>
      <p className="text-xs text-muted-foreground">
        {selectedCount} selected · {itemCount} image
        {itemCount === 1 ? '' : 's'}
      </p>
    </div>
  )
}
