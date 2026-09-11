export const GRID_COLUMNS = 3

export type GridCell = string | null

export type GridRow = {
  id: string
  cells: [GridCell, GridCell, GridCell]
  selected: boolean
}

export type WorkspaceAsset = {
  id: string
  originalFileName: string
  type: 'IMAGE'
  width: number | null
  height: number | null
}

export type WorkspaceState = {
  version: 1
  serverUrl: string
  rows: GridRow[]
  assets: Record<string, WorkspaceAsset>
}

function createRow(): GridRow {
  return { id: crypto.randomUUID(), cells: [null, null, null], selected: false }
}

function cloneRows(rows: GridRow[]): GridRow[] {
  return rows.map((row) => ({
    ...row,
    cells: [...row.cells] as GridRow['cells'],
  }))
}

function isColumn(value: number): value is 0 | 1 | 2 {
  return Number.isInteger(value) && value >= 0 && value < GRID_COLUMNS
}

function hasAsset(state: WorkspaceState, assetId: string): boolean {
  return state.rows.some((row) => row.cells.includes(assetId))
}

export function createInitialWorkspace(serverUrl = ''): WorkspaceState {
  return {
    version: 1,
    serverUrl,
    rows: [createRow(), createRow(), createRow()],
    assets: {},
  }
}

export function addRowAtTop(state: WorkspaceState): WorkspaceState {
  return { ...state, rows: [createRow(), ...cloneRows(state.rows)] }
}

export function addAssetToFirstEmptyCell(
  state: WorkspaceState,
  asset: WorkspaceAsset,
): { state: WorkspaceState; placed: boolean } {
  if (hasAsset(state, asset.id)) return { state, placed: false }

  for (let rowIndex = 0; rowIndex < state.rows.length; rowIndex += 1) {
    const column = state.rows[rowIndex].cells.findIndex((cell) => cell === null)
    if (column >= 0) {
      const rows = cloneRows(state.rows)
      rows[rowIndex].cells[column as 0 | 1 | 2] = asset.id
      return {
        state: {
          ...state,
          rows,
          assets: { ...state.assets, [asset.id]: { ...asset, type: 'IMAGE' } },
        },
        placed: true,
      }
    }
  }

  return { state, placed: false }
}

export function moveAsset(
  state: WorkspaceState,
  from: { rowId: string; column: number },
  to: { rowId: string; column: number },
): WorkspaceState {
  if (!isColumn(from.column) || !isColumn(to.column)) return state

  const fromRowIndex = state.rows.findIndex((row) => row.id === from.rowId)
  const toRowIndex = state.rows.findIndex((row) => row.id === to.rowId)
  if (fromRowIndex < 0 || toRowIndex < 0) return state
  if (from.rowId === to.rowId && from.column === to.column) return state

  const rows = cloneRows(state.rows)
  const sourceCell = rows[fromRowIndex].cells[from.column]
  if (sourceCell === null) return state

  const targetCell = rows[toRowIndex].cells[to.column]
  rows[fromRowIndex].cells[from.column] = targetCell
  rows[toRowIndex].cells[to.column] = sourceCell
  return { ...state, rows }
}

export function removeAsset(
  state: WorkspaceState,
  rowId: string,
  column: number,
): WorkspaceState {
  if (!isColumn(column)) return state
  const rowIndex = state.rows.findIndex((row) => row.id === rowId)
  if (rowIndex < 0 || state.rows[rowIndex].cells[column] === null) return state

  const assetId = state.rows[rowIndex].cells[column]
  const rows = cloneRows(state.rows)
  rows[rowIndex].cells[column] = null
  const assets = { ...state.assets }
  if (assetId && !rows.some((row) => row.cells.includes(assetId))) {
    delete assets[assetId]
  }
  return { ...state, rows, assets }
}

export function toggleRowSelection(
  state: WorkspaceState,
  rowId: string,
  selected: boolean,
): WorkspaceState {
  const rowIndex = state.rows.findIndex((row) => row.id === rowId)
  if (rowIndex < 0 || state.rows[rowIndex].selected === selected) return state

  const rows = cloneRows(state.rows)
  rows[rowIndex] = { ...rows[rowIndex], selected }
  return { ...state, rows }
}
