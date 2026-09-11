export const CANVAS_WIDTH = 1200
export const CANVAS_HEIGHT = 800
export const MIN_ITEM_WIDTH = 80
export const MIN_ITEM_HEIGHT = 60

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
  version: 2
  serverUrl: string
  items: CanvasItem[]
  assets: Record<string, WorkspaceAsset>
}

export type CanvasItemPatch = Partial<
  Pick<
    CanvasItem,
    'x' | 'y' | 'width' | 'height' | 'rotation' | 'zIndex' | 'selected'
  >
>

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(Math.max(value, minimum), maximum)
}

function hasAsset(state: WorkspaceState, assetId: string): boolean {
  return state.items.some((item) => item.assetId === assetId)
}

function nextZIndex(items: CanvasItem[]): number {
  return items.reduce((maximum, item) => Math.max(maximum, item.zIndex), 0) + 1
}

function normalizeItem(item: CanvasItem): CanvasItem {
  const width = clamp(item.width, MIN_ITEM_WIDTH, CANVAS_WIDTH)
  const height = clamp(item.height, MIN_ITEM_HEIGHT, CANVAS_HEIGHT)
  return {
    ...item,
    x: clamp(item.x, 0, CANVAS_WIDTH - width),
    y: clamp(item.y, 0, CANVAS_HEIGHT - height),
    width,
    height,
    rotation: Number.isFinite(item.rotation) ? item.rotation : 0,
  }
}

export function createInitialWorkspace(serverUrl = ''): WorkspaceState {
  return { version: 2, serverUrl, items: [], assets: {} }
}

export function addAssetToCanvas(
  state: WorkspaceState,
  asset: WorkspaceAsset,
  position?: { x: number; y: number },
): { state: WorkspaceState; placed: boolean; itemId: string | null } {
  if (hasAsset(state, asset.id)) return { state, placed: false, itemId: null }

  const offset = (state.items.length % 6) * 24
  const width = 220
  const height = 180
  const item = normalizeItem({
    id: crypto.randomUUID(),
    assetId: asset.id,
    x: position?.x ?? 40 + offset,
    y: position?.y ?? 40 + offset,
    width,
    height,
    rotation: 0,
    zIndex: nextZIndex(state.items),
    selected: false,
  })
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
  items[itemIndex] = normalizeItem({ ...items[itemIndex], ...patch })
  return { ...state, items }
}

export function bringCanvasItemToFront(
  state: WorkspaceState,
  itemId: string,
): WorkspaceState {
  const itemIndex = state.items.findIndex((item) => item.id === itemId)
  if (itemIndex < 0) return state
  return updateCanvasItem(state, itemId, { zIndex: nextZIndex(state.items) })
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
