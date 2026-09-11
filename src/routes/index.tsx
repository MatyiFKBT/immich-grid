import { createFileRoute } from '@tanstack/react-router'
import {
  Download,
  FileDown,
  FileUp,
  Images,
  LoaderCircle,
  ShieldAlert,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { ChangeEvent } from 'react'
import { AssetBrowser } from '../components/asset-browser'
import { ConnectionForm } from '../components/connection-form'
import { GridCanvas } from '../components/grid-canvas'
import type { CanvasDrag } from '../components/grid-canvas'
import { Alert, AlertDescription, AlertTitle } from '../components/ui/alert'
import { Badge } from '../components/ui/badge'
import { Button } from '../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../components/ui/card'
import { Separator } from '../components/ui/separator'
import {
  addAssetToFirstEmptyCell,
  addRowAtTop,
  createInitialWorkspace,
  moveAsset,
  removeAsset,
  toggleRowSelection,
} from '../lib/grid-state'
import type { WorkspaceAsset, WorkspaceState } from '../lib/grid-state'
import {
  describeImmichError,
  fetchAssetBlob,
  normalizeServerUrl,
  searchImages,
} from '../lib/immich'
import type { ImmichAsset, ImmichConnection } from '../lib/immich'
import { downloadSelectedRows } from '../lib/download'
import {
  clearCredentials,
  loadLocalState,
  parseImportedWorkspace,
  saveCredentials,
  saveWorkspace,
  serializeWorkspace,
} from '../lib/persistence'

export const Route = createFileRoute('/')({ component: ImmichGridApp })

const SEARCH_PAGE_SIZE = 100

type Notice = {
  variant: 'default' | 'destructive'
  title: string
  message: string
}

function ImmichGridApp() {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    createInitialWorkspace(),
  )
  const [connection, setConnection] = useState<ImmichConnection | null>(null)
  const [credentialDraft, setCredentialDraft] = useState({
    serverUrl: '',
    apiToken: '',
  })
  const [catalog, setCatalog] = useState<ImmichAsset[]>([])
  const [page, setPage] = useState(0)
  const [hasMore, setHasMore] = useState(false)
  const [loadingAssets, setLoadingAssets] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [assetError, setAssetError] = useState<string | null>(null)
  const [connectionBusy, setConnectionBusy] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [hydrated, setHydrated] = useState(false)
  const [drag, setDrag] = useState<CanvasDrag | null>(null)
  const [dragOver, setDragOver] = useState<{
    rowId: string
    column: number
  } | null>(null)
  const [thumbnailUrls, setThumbnailUrls] = useState<Record<string, string>>({})
  const [downloadBusy, setDownloadBusy] = useState(false)
  const [downloadStatus, setDownloadStatus] = useState<string | null>(null)
  const importInputRef = useRef<HTMLInputElement>(null)
  const thumbnailCache = useRef(new Map<string, string>())
  const thumbnailRequests = useRef(new Set<string>())
  function resetThumbnailCache() {
    for (const url of thumbnailCache.current.values()) URL.revokeObjectURL(url)
    thumbnailCache.current.clear()
    thumbnailRequests.current.clear()
    setThumbnailUrls({})
  }

  const loadPage = useCallback(
    async (
      nextConnection: ImmichConnection,
      nextPage: number,
      reset: boolean,
    ) => {
      if (reset) setLoadingAssets(true)
      else setLoadingMore(true)
      setAssetError(null)
      try {
        const result = await searchImages(
          nextConnection,
          nextPage,
          SEARCH_PAGE_SIZE,
        )
        setCatalog((current) => {
          const combined = reset
            ? result.assets
            : [...current, ...result.assets]
          const seen = new Set<string>()
          return combined.filter((asset) => {
            if (seen.has(asset.id)) return false
            seen.add(asset.id)
            return true
          })
        })
        setPage(nextPage)
        setHasMore(result.hasMore)
      } catch (error) {
        setAssetError(describeImmichError(error))
        throw error
      } finally {
        setLoadingAssets(false)
        setLoadingMore(false)
      }
    },
    [],
  )
  useEffect(() => {
    const local = loadLocalState()
    setWorkspace(local.workspace)
    if (local.credentials) {
      setCredentialDraft(local.credentials)
      const restoredConnection = {
        serverUrl: local.credentials.serverUrl,
        apiToken: local.credentials.apiToken,
      }
      setConnection(restoredConnection)
      void loadPage(restoredConnection, 1, true).catch(() => undefined)
    }
    setHydrated(true)
  }, [loadPage])

  useEffect(() => {
    if (!hydrated) return
    if (!saveWorkspace(workspace)) {
      setNotice({
        variant: 'default',
        title: 'Workspace is memory-only',
        message:
          'Browser storage is unavailable or full. Your changes will not survive reload.',
      })
    }
  }, [hydrated, workspace])

  const catalogById = useMemo(() => {
    const assets = new Map<string, ImmichAsset>()
    for (const asset of catalog) assets.set(asset.id, asset)
    return assets
  }, [catalog])
  const allAssetIds = useMemo(
    () =>
      [
        ...new Set([
          ...catalog.map((asset) => asset.id),
          ...Object.keys(workspace.assets),
        ]),
      ]
        .sort()
        .join(','),
    [catalog, workspace.assets],
  )

  useEffect(() => {
    if (!connection) return
    const assets = new Map<string, { id: string }>()
    for (const asset of catalog) assets.set(asset.id, asset)
    for (const asset of Object.values(workspace.assets))
      assets.set(asset.id, asset)

    for (const asset of assets.values()) {
      if (
        thumbnailCache.current.has(asset.id) ||
        thumbnailRequests.current.has(asset.id)
      )
        continue
      thumbnailRequests.current.add(asset.id)
      void fetchAssetBlob(connection, asset.id, 'thumbnail')
        .then((blob) => {
          const url = URL.createObjectURL(blob)
          thumbnailCache.current.set(asset.id, url)
          setThumbnailUrls((current) => ({ ...current, [asset.id]: url }))
        })
        .catch(() => undefined)
    }
  }, [allAssetIds, catalog, connection, workspace.assets])

  useEffect(() => {
    const wanted = new Set(allAssetIds ? allAssetIds.split(',') : [])
    for (const [assetId, url] of thumbnailCache.current) {
      if (!wanted.has(assetId)) {
        URL.revokeObjectURL(url)
        thumbnailCache.current.delete(assetId)
        thumbnailRequests.current.delete(assetId)
        setThumbnailUrls((current) => {
          const next = { ...current }
          delete next[assetId]
          return next
        })
      }
    }
  }, [allAssetIds])

  useEffect(() => {
    return () => {
      for (const url of thumbnailCache.current.values())
        URL.revokeObjectURL(url)
    }
  }, [])

  useEffect(() => {
    function cancelOutsideDrop() {
      setDrag(null)
      setDragOver(null)
    }
    window.addEventListener('pointerup', cancelOutsideDrop)
    return () => window.removeEventListener('pointerup', cancelOutsideDrop)
  }, [])

  async function connect(serverUrlInput: string, apiTokenInput: string) {
    let serverUrl: string
    try {
      serverUrl = normalizeServerUrl(serverUrlInput)
    } catch (error) {
      setNotice({
        variant: 'destructive',
        title: 'Invalid server URL',
        message: describeImmichError(error),
      })
      return
    }
    const apiToken = apiTokenInput.trim()
    if (!apiToken) {
      setNotice({
        variant: 'destructive',
        title: 'API token required',
        message: 'Enter an Immich API token.',
      })
      return
    }

    const nextConnection = { serverUrl, apiToken }
    setConnectionBusy(true)
    try {
      await loadPage(nextConnection, 1, true)
      resetThumbnailCache()
      setConnection(nextConnection)
      setCredentialDraft(nextConnection)
      setWorkspace((current) => ({ ...current, serverUrl }))
      if (!saveCredentials(nextConnection)) {
        setNotice({
          variant: 'default',
          title: 'Connected without credential persistence',
          message:
            'Browser storage is unavailable or full. The token remains active only in this tab.',
        })
      } else {
        setNotice({
          variant: 'default',
          title: 'Connected',
          message: 'Image search is ready.',
        })
      }
    } catch (error) {
      setNotice({
        variant: 'destructive',
        title: 'Connection failed',
        message: describeImmichError(error),
      })
    } finally {
      setConnectionBusy(false)
    }
  }

  function toWorkspaceAsset(asset: ImmichAsset): WorkspaceAsset {
    return {
      id: asset.id,
      originalFileName: asset.originalFileName,
      type: 'IMAGE',
      width: asset.width,
      height: asset.height,
    }
  }

  function focusAssetCell(assetId: string) {
    window.setTimeout(() => {
      document
        .querySelector<HTMLElement>(
          `[data-cell-asset="${CSS.escape(assetId)}"]`,
        )
        ?.focus()
    }, 0)
  }

  function addAsset(asset: ImmichAsset) {
    const result = addAssetToFirstEmptyCell(workspace, toWorkspaceAsset(asset))
    if (!result.placed) {
      setNotice({
        variant: 'destructive',
        title: 'Image not added',
        message: workspace.rows.every((row) =>
          row.cells.every((cell) => cell !== null),
        )
          ? 'The canvas is full.'
          : 'This image is already placed on the canvas.',
      })
      return
    }
    setWorkspace(result.state)
    focusAssetCell(asset.id)
  }

  function startBrowserDrag(asset: ImmichAsset) {
    setDrag({ assetId: asset.id, source: null })
  }

  function dropOnCanvas(target: { rowId: string; column: number }) {
    if (!drag) return
    if (drag.source) {
      setWorkspace((current) => moveAsset(current, drag.source!, target))
    } else {
      const asset = catalogById.get(drag.assetId)
      const targetRow = workspace.rows.find((row) => row.id === target.rowId)
      if (!asset || !targetRow || targetRow.cells[target.column] !== null) {
        setDrag(null)
        setDragOver(null)
        return
      }
      const added = addAssetToFirstEmptyCell(workspace, toWorkspaceAsset(asset))
      if (added.placed) {
        const origin = added.state.rows.find((row) =>
          row.cells.includes(asset.id),
        )
        const originColumn = origin?.cells.indexOf(asset.id) ?? -1
        if (origin && originColumn >= 0) {
          setWorkspace(
            moveAsset(
              added.state,
              { rowId: origin.id, column: originColumn },
              target,
            ),
          )
        }
      }
    }
    setDrag(null)
    setDragOver(null)
  }

  function exportWorkspace() {
    const blob = new Blob([serializeWorkspace(workspace)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'immich-grid.json'
    link.click()
    URL.revokeObjectURL(url)
  }

  async function importWorkspace(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    try {
      const imported = parseImportedWorkspace(await file.text())
      setWorkspace(imported)
      const activeServer = connection
        ? normalizeServerUrl(connection.serverUrl)
        : null
      if (activeServer !== imported.serverUrl) {
        resetThumbnailCache()
        setConnection(null)
        setCredentialDraft({ serverUrl: imported.serverUrl, apiToken: '' })
        setCatalog([])
        setPage(0)
        setHasMore(false)
        clearCredentials()
        setNotice({
          variant: 'default',
          title: 'Workspace imported',
          message:
            'This workspace uses another server. Enter its API token to browse and download.',
        })
      } else {
        setNotice({
          variant: 'default',
          title: 'Workspace imported',
          message: 'The active token was kept for this server.',
        })
      }
    } catch (error) {
      setNotice({
        variant: 'destructive',
        title: 'Import rejected',
        message: describeImmichError(error),
      })
    }
  }

  function persistCredentialDraft(serverUrlInput: string, apiToken: string) {
    setCredentialDraft({ serverUrl: serverUrlInput, apiToken })
    try {
      saveCredentials({
        serverUrl: normalizeServerUrl(serverUrlInput),
        apiToken,
      })
    } catch {
      // Keep the form usable while the user is still entering a URL.
    }
  }
  async function downloadRows() {
    if (!connection) return
    setDownloadBusy(true)
    setDownloadStatus(null)
    try {
      const result = await downloadSelectedRows(workspace, connection)
      const failureSummary = result.failed.length
        ? ` ${result.failed.length} failed: ${result.failed
            .map(
              (failure) =>
                `row ${workspace.rows.findIndex((row) => row.id === failure.rowId) + 1}, col ${failure.column + 1}: ${failure.message}`,
            )
            .join('; ')}`
        : ''
      setDownloadStatus(
        `${result.completed} original file${result.completed === 1 ? '' : 's'} downloaded.${failureSummary}`,
      )
    } finally {
      setDownloadBusy(false)
    }
  }

  const selectedRows = workspace.rows.filter((row) => row.selected)
  const occupiedSelectedCells = selectedRows.reduce(
    (count, row) => count + row.cells.filter((cell) => cell !== null).length,
    0,
  )
  const canDownload =
    Boolean(connection?.apiToken) && occupiedSelectedCells > 0 && !downloadBusy

  return (
    <main className="page-wrap py-6 sm:py-10">
      <div className="grid gap-6">
        <header className="grid gap-4 sm:flex sm:items-end sm:justify-between">
          <div>
            <p className="island-kicker">Immich workspace</p>
            <h1 className="display-title mt-2 text-4xl font-bold tracking-tight sm:text-5xl">
              Immich Grid
            </h1>
            <p className="mt-3 max-w-2xl text-sm text-[var(--sea-ink-soft)] sm:text-base">
              Build a three-column image grid from your library. Layouts stay in
              this browser; API tokens never enter exports.
            </p>
          </div>
          {connection && (
            <Badge variant="outline" className="w-fit">
              <Images aria-hidden="true" /> Connected to {connection.serverUrl}
            </Badge>
          )}
        </header>

        {notice && (
          <Alert variant={notice.variant}>
            <ShieldAlert aria-hidden="true" />
            <AlertTitle>{notice.title}</AlertTitle>
            <AlertDescription>{notice.message}</AlertDescription>
          </Alert>
        )}
        {downloadStatus && (
          <Alert>
            <Download aria-hidden="true" />
            <AlertTitle>Download report</AlertTitle>
            <AlertDescription>{downloadStatus}</AlertDescription>
          </Alert>
        )}

        <Card className="island-shell">
          <CardHeader>
            <CardTitle>Connect your library</CardTitle>
            <CardDescription>
              Direct browser requests use Immich’s API. CORS must allow this
              app’s origin.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConnectionForm
              serverUrl={credentialDraft.serverUrl || workspace.serverUrl}
              apiToken={credentialDraft.apiToken}
              busy={connectionBusy}
              onConnect={connect}
              onCredentialsChange={persistCredentialDraft}
            />
            <p className="mt-4 text-xs text-muted-foreground">
              Browser storage is not encrypted. The token is stored locally for
              reload convenience, but is excluded from JSON exports.
            </p>
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-[minmax(280px,0.8fr)_minmax(0,1.5fr)]">
          {connection ? (
            <Card className="island-shell min-h-0">
              <CardHeader>
                <CardTitle>Choose images</CardTitle>
                <CardDescription>
                  Image assets only · 100 per page
                </CardDescription>
              </CardHeader>
              <CardContent className="min-h-0">
                <AssetBrowser
                  assets={catalog}
                  thumbnailUrls={thumbnailUrls}
                  loading={loadingAssets}
                  loadingMore={loadingMore}
                  error={assetError}
                  hasMore={hasMore}
                  onAdd={addAsset}
                  onLoadMore={() =>
                    void loadPage(connection, page + 1, false).catch(
                      () => undefined,
                    )
                  }
                  onRetry={() =>
                    void loadPage(connection, page || 1, page === 0).catch(
                      () => undefined,
                    )
                  }
                  onStartDrag={startBrowserDrag}
                />
              </CardContent>
            </Card>
          ) : (
            <Card className="island-shell">
              <CardContent className="grid min-h-80 place-items-center p-8 text-center text-sm text-muted-foreground">
                Connect to an Immich server to browse image assets.
              </CardContent>
            </Card>
          )}

          <GridCanvas
            workspace={workspace}
            thumbnailUrls={thumbnailUrls}
            drag={drag}
            dragOver={dragOver}
            onAddRow={() => setWorkspace((current) => addRowAtTop(current))}
            onToggleRow={(rowId, selected) =>
              setWorkspace((current) =>
                toggleRowSelection(current, rowId, selected),
              )
            }
            onRemove={(rowId, column) =>
              setWorkspace((current) => removeAsset(current, rowId, column))
            }
            onStartDrag={setDrag}
            onDragOver={setDragOver}
            onDrop={dropOnCanvas}
            onCancelDrag={() => {
              setDrag(null)
              setDragOver(null)
            }}
          />
        </div>

        <Separator />
        <Card className="island-shell">
          <CardHeader>
            <CardTitle>Workspace actions</CardTitle>
            <CardDescription>
              {selectedRows.length} row{selectedRows.length === 1 ? '' : 's'}{' '}
              selected · {occupiedSelectedCells} occupied cell
              {occupiedSelectedCells === 1 ? '' : 's'}
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={exportWorkspace}>
              <FileDown aria-hidden="true" />
              Export JSON
            </Button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(event) => void importWorkspace(event)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => importInputRef.current?.click()}
            >
              <FileUp aria-hidden="true" />
              Import JSON
            </Button>
            <Button
              type="button"
              onClick={() => void downloadRows()}
              disabled={!canDownload}
            >
              {downloadBusy ? (
                <LoaderCircle aria-hidden="true" className="animate-spin" />
              ) : (
                <Download aria-hidden="true" />
              )}
              {downloadBusy ? 'Downloading…' : 'Download selected originals'}
            </Button>
            {!connection && (
              <p className="basis-full text-xs text-muted-foreground">
                Connect with a token to download originals.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
