import { useCallback, useState } from 'react'

import { clearCredentials, saveCredentials } from '#/lib/persistence'
import {
  describeImmichError,
  normalizeServerUrl,
  searchImages,
} from '#/lib/immich'
import type { ImmichAsset, ImmichConnection } from '#/lib/immich'
import type { StoredCredentials } from '#/lib/persistence'

const SEARCH_PAGE_SIZE = 100

type CredentialDraft = {
  serverUrl: string
  apiToken: string
}

type ConnectResult = {
  connection: ImmichConnection
  credentialsPersisted: boolean
}

export function useImmichLibrary() {
  const [connection, setConnection] = useState<ImmichConnection | null>(null)
  const [credentialDraft, setCredentialDraft] = useState<CredentialDraft>({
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

  const restoreCredentials = useCallback(
    (credentials: StoredCredentials) => {
      const restoredConnection = {
        serverUrl: credentials.serverUrl,
        apiToken: credentials.apiToken,
      }
      setCredentialDraft(credentials)
      setConnection(restoredConnection)
      void loadPage(restoredConnection, 1, true).catch(() => undefined)
    },
    [loadPage],
  )

  const connect = useCallback(
    async (
      serverUrlInput: string,
      apiTokenInput: string,
    ): Promise<ConnectResult> => {
      const serverUrl = normalizeServerUrl(serverUrlInput)
      const apiToken = apiTokenInput.trim()
      if (!apiToken) throw new Error('Enter an Immich API token.')

      const nextConnection = { serverUrl, apiToken }
      setConnectionBusy(true)
      try {
        await loadPage(nextConnection, 1, true)
        setConnection(nextConnection)
        setCredentialDraft(nextConnection)
        return {
          connection: nextConnection,
          credentialsPersisted: saveCredentials(nextConnection),
        }
      } finally {
        setConnectionBusy(false)
      }
    },
    [loadPage],
  )

  const disconnect = useCallback(() => {
    const previousConnection = connection
    setConnection(null)
    setCatalog([])
    setPage(0)
    setHasMore(false)
    setAssetError(null)
    if (previousConnection) {
      setCredentialDraft({
        serverUrl: previousConnection.serverUrl,
        apiToken: '',
      })
    }
    clearCredentials()
    return previousConnection
  }, [connection])

  const persistCredentialDraft = useCallback(
    (serverUrlInput: string, apiToken: string) => {
      setCredentialDraft({ serverUrl: serverUrlInput, apiToken })
      try {
        saveCredentials({
          serverUrl: normalizeServerUrl(serverUrlInput),
          apiToken,
        })
      } catch {
        // Keep the form usable while the user is still entering a URL.
      }
    },
    [],
  )

  return {
    connection,
    credentialDraft,
    setCredentialDraft,
    catalog,
    page,
    hasMore,
    loadingAssets,
    loadingMore,
    assetError,
    connectionBusy,
    loadPage,
    restoreCredentials,
    connect,
    disconnect,
    persistCredentialDraft,
  }
}
