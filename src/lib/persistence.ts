import { normalizeServerUrl } from './immich'
import type { GridRow, WorkspaceAsset, WorkspaceState } from './grid-state'
import { createInitialWorkspace } from './grid-state'

export const WORKSPACE_STORAGE_KEY = 'immich-grid:workspace:v1'
export const CREDENTIALS_STORAGE_KEY = 'immich-grid:credentials:v1'

export type StoredCredentials = {
  serverUrl: string
  apiToken: string
}

type ExportPayload = {
  format: 'immich-grid'
  version: 1
  serverUrl: string
  rows: GridRow[]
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

function validDimension(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isFinite(value))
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

function validateRow(value: unknown, rowIds: Set<string>): GridRow {
  if (!isRecord(value)) throw new Error('Workspace contains an invalid row.')
  if (
    typeof value.id !== 'string' ||
    value.id.length === 0 ||
    rowIds.has(value.id) ||
    !Array.isArray(value.cells) ||
    value.cells.length !== 3 ||
    typeof value.selected !== 'boolean'
  ) {
    throw new Error(
      'Workspace rows must have unique IDs and exactly three cells.',
    )
  }
  if (
    !value.cells.every(
      (cell) => cell === null || (typeof cell === 'string' && cell.length > 0),
    )
  ) {
    throw new Error('Workspace contains an invalid cell reference.')
  }
  rowIds.add(value.id)
  return {
    id: value.id,
    cells: [...value.cells] as GridRow['cells'],
    selected: value.selected,
  }
}

export function parseImportedWorkspace(json: string): WorkspaceState {
  let value: unknown
  try {
    value = JSON.parse(json)
  } catch {
    throw new Error('That file is not valid JSON.')
  }

  if (
    !isRecord(value) ||
    value.format !== 'immich-grid' ||
    value.version !== 1 ||
    typeof value.serverUrl !== 'string' ||
    !Array.isArray(value.rows) ||
    !isRecord(value.assets)
  ) {
    throw new Error('This is not a supported Immich Grid workspace export.')
  }

  const serverUrl = normalizeServerUrl(value.serverUrl)
  const rowIds = new Set<string>()
  const rows = value.rows.map((row) => validateRow(row, rowIds))
  const assets: Record<string, WorkspaceAsset> = {}
  for (const [id, asset] of Object.entries(value.assets)) {
    if (!id) throw new Error('Workspace contains an empty asset ID.')
    assets[id] = validateAsset(asset, id)
  }

  const referencedIds = new Set<string>()
  for (const row of rows) {
    for (const cell of row.cells) {
      if (cell !== null) {
        if (!(cell in assets))
          throw new Error(`Workspace is missing metadata for asset ${cell}.`)
        if (referencedIds.has(cell))
          throw new Error('Workspace places the same asset more than once.')
        referencedIds.add(cell)
      }
    }
  }

  const referencedAssets: Record<string, WorkspaceAsset> = {}
  for (const id of referencedIds) referencedAssets[id] = assets[id]
  return { version: 1, serverUrl, rows, assets: referencedAssets }
}

export function serializeWorkspace(state: WorkspaceState): string {
  const payload: ExportPayload = {
    format: 'immich-grid',
    version: 1,
    serverUrl: state.serverUrl ? normalizeServerUrl(state.serverUrl) : '',
    rows: state.rows.map((row) => ({
      ...row,
      cells: [...row.cells] as GridRow['cells'],
    })),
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
  if (
    isRecord(storedCredentials) &&
    typeof storedCredentials.serverUrl === 'string' &&
    typeof storedCredentials.apiToken === 'string'
  ) {
    try {
      credentials = {
        serverUrl: normalizeServerUrl(storedCredentials.serverUrl),
        apiToken: storedCredentials.apiToken,
      }
    } catch {
      credentials = null
    }
  }

  if (!workspace.serverUrl && credentials)
    workspace = { ...workspace, serverUrl: credentials.serverUrl }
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
  try {
    store.setItem(
      CREDENTIALS_STORAGE_KEY,
      JSON.stringify({
        serverUrl: normalizeServerUrl(credentials.serverUrl),
        apiToken: credentials.apiToken,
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
