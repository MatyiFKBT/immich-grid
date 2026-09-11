import { ArrowUp, GripVertical, Trash2 } from 'lucide-react'
import type { GridRow, WorkspaceState } from '../lib/grid-state'
import { Button } from './ui/button'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Checkbox } from './ui/checkbox'
import { Separator } from './ui/separator'

export type CanvasDrag = {
  assetId: string
  source: { rowId: string; column: number } | null
}

export type GridCanvasProps = {
  workspace: WorkspaceState
  thumbnailUrls: Record<string, string>
  drag: CanvasDrag | null
  dragOver: { rowId: string; column: number } | null
  onAddRow: () => void
  onToggleRow: (rowId: string, selected: boolean) => void
  onRemove: (rowId: string, column: number) => void
  onStartDrag: (drag: CanvasDrag) => void
  onDragOver: (target: { rowId: string; column: number } | null) => void
  onDrop: (target: { rowId: string; column: number }) => void
  onCancelDrag: () => void
}

export function GridCanvas({
  workspace,
  thumbnailUrls,
  drag,
  dragOver,
  onAddRow,
  onToggleRow,
  onRemove,
  onStartDrag,
  onDragOver,
  onDrop,
  onCancelDrag,
}: GridCanvasProps) {
  return (
    <Card className="island-shell border-0 bg-transparent shadow-none">
      <CardHeader className="gap-3 px-0 pt-0">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="island-kicker">Canvas</p>
            <CardTitle className="mt-1 text-xl">Three-column grid</CardTitle>
          </div>
          <Button type="button" variant="outline" onClick={onAddRow}>
            <ArrowUp aria-hidden="true" />
            Add row to top
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          Drag images between cells to move or swap them. Select rows for
          original downloads.
        </p>
      </CardHeader>
      <CardContent
        className="grid gap-3 px-0 pb-0"
        onPointerLeave={() => onDragOver(null)}
      >
        {workspace.rows.map((row, rowIndex) => (
          <GridRowView
            key={row.id}
            row={row}
            rowIndex={rowIndex}
            workspace={workspace}
            thumbnailUrls={thumbnailUrls}
            drag={drag}
            dragOver={dragOver}
            onToggle={onToggleRow}
            onRemove={onRemove}
            onStartDrag={onStartDrag}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onCancelDrag={onCancelDrag}
          />
        ))}
      </CardContent>
    </Card>
  )
}

type GridRowViewProps = {
  row: GridRow
  rowIndex: number
  workspace: WorkspaceState
  thumbnailUrls: Record<string, string>
  drag: CanvasDrag | null
  dragOver: { rowId: string; column: number } | null
  onToggle: (rowId: string, selected: boolean) => void
  onRemove: (rowId: string, column: number) => void
  onStartDrag: (drag: CanvasDrag) => void
  onDragOver: (target: { rowId: string; column: number } | null) => void
  onDrop: (target: { rowId: string; column: number }) => void
  onCancelDrag: () => void
}

function GridRowView({
  row,
  rowIndex,
  workspace,
  thumbnailUrls,
  drag,
  dragOver,
  onToggle,
  onRemove,
  onStartDrag,
  onDragOver,
  onDrop,
  onCancelDrag,
}: GridRowViewProps) {
  return (
    <section className="grid-row rounded-xl border border-[var(--line)] bg-[var(--surface)] p-3">
      <header className="mb-3 flex flex-wrap items-center gap-3">
        <Checkbox
          checked={row.selected}
          onCheckedChange={(checked) => onToggle(row.id, checked === true)}
          aria-label={`Select row ${rowIndex + 1} for download`}
        />
        <div>
          <p className="text-sm font-semibold">Row {rowIndex + 1}</p>
          <p className="text-xs text-muted-foreground">
            {row.cells.filter((cell) => cell !== null).length} of 3 cells
            occupied
          </p>
        </div>
        <span
          className="ml-auto font-mono text-[10px] text-muted-foreground"
          title={row.id}
        >
          {row.id.slice(0, 8)}
        </span>
      </header>
      <Separator className="mb-3" />
      <div
        className="grid grid-cols-3 gap-2"
        role="group"
        aria-label={`Row ${rowIndex + 1}`}
      >
        {row.cells.map((assetId, column) => {
          const target = { rowId: row.id, column }
          const asset = assetId ? workspace.assets[assetId] : undefined
          const isOver =
            dragOver?.rowId === row.id && dragOver.column === column
          return (
            <div
              key={`${row.id}-${column}`}
              data-cell-asset={assetId ?? undefined}
              className={`grid-cell relative aspect-square min-w-0 rounded-lg border border-dashed border-[var(--line)] bg-black/5 ${isOver ? 'is-drag-over' : ''}`}
              tabIndex={0}
              role="button"
              aria-label={
                asset
                  ? `Row ${rowIndex + 1}, column ${column + 1}, ${asset.originalFileName}`
                  : `Empty row ${rowIndex + 1}, column ${column + 1} drop target`
              }
              onPointerEnter={() => drag && onDragOver(target)}
              onPointerUp={() => drag && onDrop(target)}
              onPointerCancel={onCancelDrag}
              onDragOver={(event) => {
                event.preventDefault()
                onDragOver(target)
              }}
              onDrop={(event) => {
                event.preventDefault()
                onDrop(target)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Escape') onCancelDrag()
              }}
            >
              {assetId && asset ? (
                <>
                  {thumbnailUrls[assetId] ? (
                    <img
                      src={thumbnailUrls[assetId]}
                      alt={asset.originalFileName}
                      className="size-full rounded-lg object-cover"
                      draggable={false}
                    />
                  ) : (
                    <div className="grid size-full place-items-center p-3 text-center text-xs text-muted-foreground">
                      <span>
                        <span className="block font-medium">
                          {asset.originalFileName}
                        </span>
                        <span className="mt-1 block">
                          Thumbnail unavailable
                        </span>
                        <span className="mt-1 block font-mono text-[10px]">
                          {asset.id}
                        </span>
                      </span>
                    </div>
                  )}
                  <button
                    type="button"
                    className="absolute inset-0 cursor-grab rounded-lg focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-ring"
                    aria-label={`Drag ${asset.originalFileName}`}
                    onPointerDown={(event) => {
                      if (event.button === 0) {
                        event.preventDefault()
                        onStartDrag({ assetId, source: target })
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="absolute top-1 right-1 z-10 grid size-7 place-items-center rounded-full bg-black/65 text-white hover:bg-black/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                    aria-label={`Clear row ${rowIndex + 1}, column ${column + 1}`}
                    onPointerDown={(event) => event.stopPropagation()}
                    onClick={(event) => {
                      event.stopPropagation()
                      onRemove(row.id, column)
                    }}
                  >
                    <Trash2 aria-hidden="true" className="size-3.5" />
                  </button>
                </>
              ) : (
                <div className="grid size-full place-items-center p-2 text-center text-xs text-muted-foreground">
                  <span>
                    <GripVertical
                      aria-hidden="true"
                      className="mx-auto mb-1 size-4"
                    />
                    Drop image here
                  </span>
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
