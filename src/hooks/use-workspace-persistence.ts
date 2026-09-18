import { useCallback, useEffect, useState } from 'react'

import { workspaceActions } from '#/lib/workspace-store'
import { normalizeServerUrl } from '#/lib/immich'
import type { WorkspaceState } from '#/lib/grid-state'
import {
  loadLocalState,
  parseImportedWorkspace,
  saveWorkspace,
  serializeWorkspace,
} from '#/lib/persistence'
import type { StoredCredentials } from '#/lib/persistence'

type UseWorkspacePersistenceOptions = {
  workspace: WorkspaceState
  activeServerUrl: string | null
  onCredentialsRestored?: (credentials: StoredCredentials) => void
  onStorageUnavailable?: () => void
}

type ImportResult = {
  serverChanged: boolean
  serverUrl: string
}

export function useWorkspacePersistence({
  workspace,
  activeServerUrl,
  onCredentialsRestored,
  onStorageUnavailable,
}: UseWorkspacePersistenceOptions) {
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => {
    const local = loadLocalState()
    workspaceActions.replace(local.workspace)
    if (local.credentials) onCredentialsRestored?.(local.credentials)
    setHydrated(true)
  }, [onCredentialsRestored])

  useEffect(() => {
    if (!hydrated) return
    if (!saveWorkspace(workspace)) onStorageUnavailable?.()
  }, [hydrated, onStorageUnavailable, workspace])

  const exportWorkspace = useCallback(() => {
    const blob = new Blob([serializeWorkspace(workspace)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'immich-grid.json'
    link.click()
    URL.revokeObjectURL(url)
  }, [workspace])

  const importWorkspace = useCallback(
    async (file: File): Promise<ImportResult> => {
      const imported = parseImportedWorkspace(await file.text())
      workspaceActions.replace(imported)
      const activeServer = activeServerUrl
        ? normalizeServerUrl(activeServerUrl)
        : null
      return {
        serverChanged: activeServer !== imported.serverUrl,
        serverUrl: imported.serverUrl,
      }
    },
    [activeServerUrl],
  )

  return { exportWorkspace, importWorkspace }
}
