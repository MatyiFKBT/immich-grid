import { describeImmichError, fetchAssetBlob } from './immich'
import type { ImmichConnection } from './immich'
import type { WorkspaceState } from './grid-state'

export type DownloadFailure = {
  itemId: string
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

export async function downloadSelectedItems(
  workspace: WorkspaceState,
  connection: ImmichConnection,
): Promise<{ completed: number; failed: DownloadFailure[] }> {
  let completed = 0
  const failed: DownloadFailure[] = []
  const selectedItems = workspace.items
    .filter((item) => item.selected)
    .sort((left, right) => left.zIndex - right.zIndex)

  for (let index = 0; index < selectedItems.length; index += 1) {
    const item = selectedItems[index]
    if (!(item.assetId in workspace.assets)) {
      failed.push({
        itemId: item.id,
        message: `Missing metadata for asset ${item.assetId}.`,
      })
      continue
    }
    const asset = workspace.assets[item.assetId]

    try {
      const blob = await fetchAssetBlob(connection, item.assetId, 'original')
      const filename = `canvas-item-${index + 1}-${safeFileName(asset.originalFileName, item.assetId)}`
      triggerDownload(blob, filename)
      completed += 1
    } catch (error) {
      failed.push({ itemId: item.id, message: describeImmichError(error) })
    }
  }

  return { completed, failed }
}
