import { describeImmichError, fetchAssetBlob } from './immich'
import type { ImmichConnection } from './immich'
import type { WorkspaceState } from './grid-state'

export type DownloadFailure = {
  rowId: string
  column: number
  message: string
}

function safeFileName(name: string | undefined, assetId: string): string {
  const cleaned = (name ?? '')
    .split('')
    .filter((character) => {
      const code = character.charCodeAt(0)
      return code >= 0x20 && code !== 0x7f
    })
    .join('')
    .replace(/[\\/:*?"<>|]/g, '_')
    .trim()
  return cleaned || `asset-${assetId}`
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export async function downloadSelectedRows(
  workspace: WorkspaceState,
  connection: ImmichConnection,
): Promise<{ completed: number; failed: DownloadFailure[] }> {
  let completed = 0
  const failed: DownloadFailure[] = []

  for (let rowIndex = 0; rowIndex < workspace.rows.length; rowIndex += 1) {
    const row = workspace.rows[rowIndex]
    if (!row.selected) continue

    for (let column = 0; column < row.cells.length; column += 1) {
      const assetId = row.cells[column]
      if (!assetId) continue

      if (!(assetId in workspace.assets)) {
        failed.push({
          rowId: row.id,
          column,
          message: `Missing metadata for asset ${assetId}.`,
        })
        continue
      }
      const asset = workspace.assets[assetId]

      try {
        const blob = await fetchAssetBlob(connection, assetId, 'original')
        const filename = `row-${rowIndex + 1}-col-${column + 1}-${safeFileName(asset.originalFileName, assetId)}`
        triggerDownload(blob, filename)
        completed += 1
      } catch (error) {
        failed.push({
          rowId: row.id,
          column,
          message: describeImmichError(error),
        })
      }
    }
  }

  return { completed, failed }
}
