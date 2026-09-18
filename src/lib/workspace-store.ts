import { Store } from '@tanstack/store'

import {
  addAssetToCanvas,
  addRowAtTop,
  bringCanvasItemToFront,
  createInitialWorkspace,
  moveCanvasItem,
  removeCanvasItem,
  resetItemAspectRatio,
  updateCanvasItem,
} from './grid-state'
import type {
  CanvasItemPatch,
  CanvasLayerMove,
  WorkspaceAsset,
  WorkspaceState,
} from './grid-state'

export const workspaceStore = new Store<WorkspaceState>(
  createInitialWorkspace(),
)

export const workspaceActions = {
  replace(next: WorkspaceState) {
    workspaceStore.setState(() => next)
  },

  setServerUrl(serverUrl: string) {
    workspaceStore.setState((current) => ({
      ...current,
      serverUrl,
    }))
  },

  addAsset(asset: WorkspaceAsset, position?: { x: number; y: number }) {
    const result = addAssetToCanvas(workspaceStore.state, asset, position)

    if (result.placed) workspaceStore.setState(() => result.state)

    return result
  },

  updateItem(itemId: string, patch: CanvasItemPatch) {
    workspaceStore.setState((current) =>
      updateCanvasItem(current, itemId, patch),
    )
  },

  resetItem(itemId: string) {
    workspaceStore.setState((current) => resetItemAspectRatio(current, itemId))
  },

  removeItem(itemId: string) {
    workspaceStore.setState((current) => removeCanvasItem(current, itemId))
  },

  selectItem(itemId: string, additive: boolean) {
    workspaceStore.setState((current) => {
      const target = current.items.find((item) => item.id === itemId)
      if (!target) return current

      const items = current.items.map((item) => {
        const selected = item.id === itemId || (additive && item.selected)
        if (item.selected === selected) return item
        return { ...item, selected }
      })

      return { ...current, items }
    })
  },

  clearSelection() {
    workspaceStore.setState((current) => {
      const items = current.items.map((item) => {
        if (!item.selected) return item
        return { ...item, selected: false }
      })

      return { ...current, items }
    })
  },

  bringToFront(itemId: string) {
    workspaceStore.setState((current) =>
      bringCanvasItemToFront(current, itemId),
    )
  },

  moveLayer(itemId: string, direction: CanvasLayerMove) {
    workspaceStore.setState((current) =>
      moveCanvasItem(current, itemId, direction),
    )
  },

  addRow() {
    workspaceStore.setState((current) => addRowAtTop(current))
  },
}
