export const CELL_WIDTH = 900
export const CELL_HEIGHT = 900
export const GRID_COLUMNS = 3
export const DISPLAY_SCALE = 1 / 3
export const MIN_ROW_COUNT = 1
export const MAX_ROW_COUNT = 100
export const DEFAULT_ROW_COUNT = 3
export const CANVAS_WIDTH = GRID_COLUMNS * CELL_WIDTH
export const CANVAS_HEIGHT = DEFAULT_ROW_COUNT * CELL_HEIGHT
export const MIN_ITEM_WIDTH = 80
export const MIN_ITEM_HEIGHT = 60

// Target size for the longer side when first placing an asset on the canvas.
export const DEFAULT_ITEM_MAX_SIDE = 480

export type CanvasItem = {
  id: string
  assetId: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  zIndex: number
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
  version: 3
  serverUrl: string
  rowCount: number
  items: CanvasItem[]
  assets: Record<string, WorkspaceAsset>
}

export type CanvasItemPatch = Partial<
  Pick<
    CanvasItem,
    'x' | 'y' | 'width' | 'height' | 'rotation' | 'zIndex' | 'selected'
  >
>

export type CanvasLayerMove = 'front' | 'forward' | 'backward' | 'back'

export function canvasHeight(rowCount: number): number {
  return Math.max(MIN_ROW_COUNT, rowCount) * CELL_HEIGHT
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum)
}

function hasAsset(state: WorkspaceState, assetId: string): boolean {
  return state.items.some((item) => item.assetId === assetId)
}

function nextZIndex(items: CanvasItem[]): number {
  return items.reduce((maximum, item) => Math.max(maximum, item.zIndex), 0) + 1
}

function clampItemDimensions(
  item: CanvasItem,
  rowCount: number,
): { width: number; height: number } {
  return {
    width: clamp(item.width, MIN_ITEM_WIDTH, CANVAS_WIDTH),
    height: clamp(item.height, MIN_ITEM_HEIGHT, canvasHeight(rowCount)),
  }
}

function normalizeItem(item: CanvasItem, rowCount: number): CanvasItem {
  const { width, height } = clampItemDimensions(item, rowCount)
  return {
    ...item,
    x: clamp(item.x, 0, CANVAS_WIDTH - width),
    y: clamp(item.y, 0, canvasHeight(rowCount) - height),
    width,
    height,
    rotation: Number.isFinite(item.rotation) ? item.rotation : 0,
  }
}

// Fit into a DEFAULT_ITEM_MAX_SIDE box, keeping the asset's aspect ratio.
function initialItemSize(asset: WorkspaceAsset): {
  width: number
  height: number
} {
  if (!asset.width || !asset.height) return { width: 220, height: 180 }
  const scale = DEFAULT_ITEM_MAX_SIDE / Math.max(asset.width, asset.height)
  return { width: asset.width * scale, height: asset.height * scale }
}

export function createInitialWorkspace(serverUrl = ''): WorkspaceState {
  return {
    version: 3,
    serverUrl,
    rowCount: DEFAULT_ROW_COUNT,
    items: [],
    assets: {},
  }
}

export function addAssetToCanvas(
  state: WorkspaceState,
  asset: WorkspaceAsset,
  position?: { x: number; y: number },
): { state: WorkspaceState; placed: boolean; itemId: string | null } {
  if (hasAsset(state, asset.id)) return { state, placed: false, itemId: null }

  const offset = (state.items.length % 6) * 24
  const size = initialItemSize(asset)
  const item = normalizeItem(
    {
      id: crypto.randomUUID(),
      assetId: asset.id,
      x: position?.x ?? 40 + offset,
      y: position?.y ?? 40 + offset,
      width: size.width,
      height: size.height,
      rotation: 0,
      zIndex: nextZIndex(state.items),
      selected: false,
    },
    state.rowCount,
  )
  return {
    state: {
      ...state,
      items: [...state.items, item],
      assets: { ...state.assets, [asset.id]: { ...asset, type: 'IMAGE' } },
    },
    placed: true,
    itemId: item.id,
  }
}

export function updateCanvasItem(
  state: WorkspaceState,
  itemId: string,
  patch: CanvasItemPatch,
): WorkspaceState {
  const itemIndex = state.items.findIndex((item) => item.id === itemId)
  if (itemIndex < 0) return state

  const items = [...state.items]
  items[itemIndex] = normalizeItem(
    { ...items[itemIndex], ...patch },
    state.rowCount,
  )
  return { ...state, items }
}

export function bringCanvasItemToFront(
  state: WorkspaceState,
  itemId: string,
): WorkspaceState {
  return moveCanvasItem(state, itemId, 'front')
}

export function moveCanvasItem(
  state: WorkspaceState,
  itemId: string,
  direction: CanvasLayerMove,
): WorkspaceState {
  const ordered = [...state.items].sort(
    (left, right) => left.zIndex - right.zIndex,
  )
  const currentIndex = ordered.findIndex((item) => item.id === itemId)
  if (currentIndex < 0) return state

  const targetIndex =
    direction === 'front'
      ? ordered.length - 1
      : direction === 'back'
        ? 0
        : direction === 'forward'
          ? Math.min(currentIndex + 1, ordered.length - 1)
          : Math.max(currentIndex - 1, 0)
  if (targetIndex === currentIndex) return state

  const [item] = ordered.splice(currentIndex, 1)
  ordered.splice(targetIndex, 0, item)
  const zIndexes = new Map(
    ordered.map((candidate, index) => [candidate.id, index + 1]),
  )
  return {
    ...state,
    items: state.items.map((item) => ({
      ...item,
      zIndex: zIndexes.get(item.id) ?? item.zIndex,
    })),
  }
}

export function addRowAtTop(state: WorkspaceState): WorkspaceState {
  if (state.rowCount >= MAX_ROW_COUNT) return state
  return {
    ...state,
    rowCount: state.rowCount + 1,
    items: state.items.map((item) =>
      normalizeItem({ ...item, y: item.y + CELL_HEIGHT }, state.rowCount + 1),
    ),
  }
}

export function removeCanvasItem(
  state: WorkspaceState,
  itemId: string,
): WorkspaceState {
  const item = state.items.find((candidate) => candidate.id === itemId)
  if (!item) return state

  const items = state.items.filter((candidate) => candidate.id !== itemId)
  const assets = { ...state.assets }
  if (!items.some((candidate) => candidate.assetId === item.assetId)) {
    delete assets[item.assetId]
  }
  return { ...state, items, assets }
}

export function toggleItemSelection(
  state: WorkspaceState,
  itemId: string,
  selected: boolean,
): WorkspaceState {
  return updateCanvasItem(state, itemId, { selected })
}

// Restore the asset's aspect ratio, keeping the item's current width.
export function resetItemAspectRatio(
  state: WorkspaceState,
  itemId: string,
): WorkspaceState {
  const item = state.items.find((candidate) => candidate.id === itemId)
  if (!item) return state
  const asset = state.assets[item.assetId]
  if (!asset.width || !asset.height) return state
  const ratio = asset.height / asset.width
  let width = item.width
  let height = width * ratio
  if (height > canvasHeight(state.rowCount)) {
    height = canvasHeight(state.rowCount)
    width = height / ratio
  }
  return updateCanvasItem(state, itemId, { width, height })
}
