import { useSelector } from '@tanstack/react-store'
import { ArrowDown, ArrowUp, ChevronsDown, ChevronsUp } from 'lucide-react'
import { Button } from './ui/button'
import type { CanvasLayerMove } from '#/lib/grid-state'
import { workspaceActions, workspaceStore } from '#/lib/workspace-store'

export type CanvasToolbarProps = {
  activeItemId: string | null
}

export function CanvasToolbar({ activeItemId }: CanvasToolbarProps) {
  const itemCount = useSelector(workspaceStore, (state) => state.items.length)

  function move(direction: CanvasLayerMove) {
    if (activeItemId) workspaceActions.moveLayer(activeItemId, direction)
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() => workspaceActions.addRow()}
      >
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
      <p className="text-xs text-muted-foreground">
        {itemCount} image{itemCount === 1 ? '' : 's'}
      </p>
    </div>
  )
}
