import { z } from 'zod'

import { normalizeServerUrl } from './immich'
import {
  CANVAS_WIDTH,
  DEFAULT_ROW_COUNT,
  MAX_ROW_COUNT,
  MIN_ITEM_HEIGHT,
  MIN_ITEM_WIDTH,
  MIN_ROW_COUNT,
  canvasHeight,
  createInitialWorkspace,
} from './grid-state'

import type { CanvasItem, WorkspaceAsset, WorkspaceState } from './grid-state'

export const WORKSPACE_STORAGE_KEY = 'immich-grid:workspace:v1'
export const CREDENTIALS_STORAGE_KEY = 'immich-grid:credentials:v1'

const storedCredentialsSchema = z.object({
  serverUrl: z.string(),
  apiToken: z.string(),
})

export type StoredCredentials = z.infer<typeof storedCredentialsSchema>

const importedWorkspaceSchema = z
  .object({
    format: z.literal('immich-grid'),
    version: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    serverUrl: z.string(),
    rowCount: z.unknown().optional(),
    items: z.unknown().optional(),
    rows: z.unknown().optional(),
    assets: z.record(z.string(), z.unknown()),
  })
  .passthrough()

type ExportPayload = {
  format: 'immich-grid'
  version: 3
  serverUrl: string
  rowCount: number
  items: CanvasItem[]
  assets: Record<string, WorkspaceAsset>
}

function storage(): Storage | null {
  if (typeof window === 'undefined') return null
  try {
    return window.localStorage
  } catch {
    return null
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readJson(key: string): unknown {
  const store = storage()
  if (!store) return null
  try {
    const value = store.getItem(key)
    return value ? JSON.parse(value) : null
  } catch {
    return null
  }
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

function validDimension(value: unknown): value is number | null {
  return value === null || isFiniteNumber(value)
}
function readRowCount(value: unknown): number {
  if (
    !isFiniteNumber(value) ||
    !Number.isInteger(value) ||
    value < MIN_ROW_COUNT ||
    value > MAX_ROW_COUNT
  ) {
    throw new Error('Workspace contains an invalid row count.')
  }
  return value
}

function validateAsset(value: unknown, expectedId: string): WorkspaceAsset {
  if (!isRecord(value))
    throw new Error('Workspace contains an invalid asset record.')
  if (
    value.id !== expectedId ||
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    typeof value.originalFileName !== 'string' ||
    value.type !== 'IMAGE' ||
    !validDimension(value.width) ||
    !validDimension(value.height)
  ) {
    throw new Error('Workspace contains invalid image metadata.')
  }
  return {
    id: value.id,
    originalFileName: value.originalFileName,
    type: 'IMAGE',
    width: value.width,
    height: value.height,
  }
}

function validateItem(
  value: unknown,
  itemIds: Set<string>,
  rowCount: number,
): CanvasItem {
  if (!isRecord(value))
    throw new Error('Workspace contains an invalid canvas item.')
  if (
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    itemIds.has(value.id) ||
    typeof value.assetId !== 'string' ||
    value.assetId.length === 0 ||
    !isFiniteNumber(value.x) ||
    !isFiniteNumber(value.y) ||
    !isFiniteNumber(value.width) ||
    !isFiniteNumber(value.height) ||
    !isFiniteNumber(value.rotation) ||
    !isFiniteNumber(value.zIndex) ||
    typeof value.selected !== 'boolean' ||
    value.width < MIN_ITEM_WIDTH ||
    value.height < MIN_ITEM_HEIGHT ||
    value.width > CANVAS_WIDTH ||
    value.height > canvasHeight(rowCount) ||
    value.x < 0 ||
    value.y < 0 ||
    value.x > CANVAS_WIDTH - value.width ||
    value.y > canvasHeight(rowCount) - value.height
  ) {
    throw new Error('Workspace contains invalid canvas item geometry.')
  }
  itemIds.add(value.id)
  return {
    id: value.id,
    assetId: value.assetId,
    x: value.x,
    y: value.y,
    width: value.width,
    height: value.height,
    rotation: value.rotation,
    zIndex: value.zIndex,
    selected: value.selected,
  }
}
function validateAssets(value: unknown): Record<string, WorkspaceAsset> {
  if (!isRecord(value))
    throw new Error('Workspace contains invalid asset metadata.')
  const assets: Record<string, WorkspaceAsset> = {}
  for (const [id, asset] of Object.entries(value)) {
    if (!id) throw new Error('Workspace contains an empty asset ID.')
    assets[id] = validateAsset(asset, id)
  }
  return assets
}

function migrateLegacyRows(
  rowsValue: unknown,
  assets: Record<string, WorkspaceAsset>,
  rowCount: number,
): CanvasItem[] {
  if (!Array.isArray(rowsValue)) throw new Error('Workspace rows are invalid.')
  const rowIds = new Set<string>()
  const itemIds = new Set<string>()
  const referencedIds = new Set<string>()
  const items: CanvasItem[] = []
  for (let rowIndex = 0; rowIndex < rowsValue.length; rowIndex += 1) {
    const row = rowsValue[rowIndex]
    if (
      !isRecord(row) ||
      typeof row.id !== 'string' ||
      !row.id ||
      rowIds.has(row.id) ||
      !Array.isArray(row.cells) ||
      row.cells.length !== 3 ||
      typeof row.selected !== 'boolean'
    ) {
      throw new Error(
        'Legacy workspace rows must have unique IDs and exactly three cells.',
      )
    }
    rowIds.add(row.id)
    for (let column = 0; column < row.cells.length; column += 1) {
      const assetId = row.cells[column]
      if (assetId === null) continue
      if (
        typeof assetId !== 'string' ||
        !assetId ||
        !(assetId in assets) ||
        referencedIds.has(assetId)
      ) {
        throw new Error(
          'Legacy workspace contains an invalid or duplicate asset reference.',
        )
      }
      referencedIds.add(assetId)
      items.push(
        validateItem(
          {
            id: `${row.id}-${column}`,
            assetId,
            x: 40 + column * 260,
            y: Math.min(40 + rowIndex * 200, canvasHeight(rowCount) - 180),
            width: 220,
            height: 180,
            rotation: 0,
            zIndex: items.length + 1,
            selected: row.selected,
          },
          itemIds,
          rowCount,
        ),
      )
    }
  }
  return items
}

function referencedAssets(
  items: CanvasItem[],
  assets: Record<string, WorkspaceAsset>,
): Record<string, WorkspaceAsset> {
  const referencedIds = new Set<string>()
  for (const item of items) {
    if (!(item.assetId in assets))
      throw new Error(
        `Workspace is missing metadata for asset ${item.assetId}.`,
      )
    if (referencedIds.has(item.assetId))
      throw new Error('Workspace places the same asset more than once.')
    referencedIds.add(item.assetId)
  }
  const result: Record<string, WorkspaceAsset> = {}
  for (const id of referencedIds) result[id] = assets[id]
  return result
}

export function parseImportedWorkspace(json: string): WorkspaceState {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error('That file is not valid JSON.')
  }

  const parsed = importedWorkspaceSchema.safeParse(value)
  if (!parsed.success) {
    throw new Error('This export is not a supported Immich Grid workspace.')
  }

  const imported = parsed.data
  const serverUrl = normalizeServerUrl(imported.serverUrl)
  const assets = validateAssets(imported.assets)
  if (imported.version === 3 && Array.isArray(imported.items)) {
    const rowCount = readRowCount(imported.rowCount)
    const itemIds = new Set<string>()
    const items = imported.items.map((item) =>
      validateItem(item, itemIds, rowCount),
    )
    return {
      version: 3,
      serverUrl,
      rowCount,
      items,
      assets: referencedAssets(items, assets),
    }
  }
  if (imported.version === 2 && Array.isArray(imported.items)) {
    const rowCount = DEFAULT_ROW_COUNT
    const itemIds = new Set<string>()
    const items = imported.items.map((item) =>
      validateItem(item, itemIds, rowCount),
    )
    return {
      version: 3,
      serverUrl,
      rowCount,
      items,
      assets: referencedAssets(items, assets),
    }
  }
  if (imported.version === 1 && Array.isArray(imported.rows)) {
    const rowCount = DEFAULT_ROW_COUNT
    const items = migrateLegacyRows(imported.rows, assets, rowCount)
    return {
      version: 3,
      serverUrl,
      rowCount,
      items,
      assets: referencedAssets(items, assets),
    }
  }
  throw new Error('This export is not a supported Immich Grid workspace.')
}

export function serializeWorkspace(state: WorkspaceState): string {
  const payload: ExportPayload = {
    format: 'immich-grid',
    version: 3,
    serverUrl: state.serverUrl ? normalizeServerUrl(state.serverUrl) : '',
    rowCount: state.rowCount,
    items: state.items.map((item) => ({ ...item })),
    assets: { ...state.assets },
  }
  return JSON.stringify(payload, null, 2)
}

export function loadLocalState(): {
  workspace: WorkspaceState
  credentials: StoredCredentials | null
} {
  const storedWorkspace = readJson(WORKSPACE_STORAGE_KEY)
  let workspace = createInitialWorkspace()
  if (storedWorkspace !== null) {
    try {
      workspace = parseImportedWorkspace(JSON.stringify(storedWorkspace))
    } catch {
      workspace = createInitialWorkspace()
    }
  }

  const storedCredentials = readJson(CREDENTIALS_STORAGE_KEY)
  let credentials: StoredCredentials | null = null
  const parsedCredentials = storedCredentialsSchema.safeParse(storedCredentials)
  if (parsedCredentials.success) {
    try {
      credentials = {
        serverUrl: normalizeServerUrl(parsedCredentials.data.serverUrl),
        apiToken: parsedCredentials.data.apiToken,
      }
    } catch {
      credentials = null
    }
  }

  if (!workspace.serverUrl && credentials) {
    workspace = { ...workspace, serverUrl: credentials.serverUrl }
  }
  return { workspace, credentials }
}

export function saveWorkspace(state: WorkspaceState): boolean {
  const store = storage()
  if (!store) return false
  try {
    store.setItem(WORKSPACE_STORAGE_KEY, serializeWorkspace(state))
    return true
  } catch {
    return false
  }
}

export function saveCredentials(credentials: StoredCredentials): boolean {
  const store = storage()
  if (!store) return false
  const parsedCredentials = storedCredentialsSchema.safeParse(credentials)
  if (!parsedCredentials.success) return false
  try {
    store.setItem(
      CREDENTIALS_STORAGE_KEY,
      JSON.stringify({
        serverUrl: normalizeServerUrl(parsedCredentials.data.serverUrl),
        apiToken: parsedCredentials.data.apiToken,
      }),
    )
    return true
  } catch {
    return false
  }
}

export function clearCredentials(): boolean {
  const store = storage()
  if (!store) return false
  try {
    store.removeItem(CREDENTIALS_STORAGE_KEY)
    return true
  } catch {
    return false
  }
}
