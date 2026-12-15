// Daftar tujuan pemindahan (folder) untuk `MoveDialog`.
// Dipindah apa adanya dari `AdminExplorerClient.tsx` (buildMoveTargets).

import type { AnyExplorerNode, ExplorerFolder } from '@/types/explorer';
import type { MoveTarget } from './components/MoveDialog';

export function buildMoveTargets(
  allNodes: AnyExplorerNode[],
  nodeToMove: AnyExplorerNode
): MoveTarget[] {
  const folders = allNodes.filter((node): node is ExplorerFolder => node.type === 'folder');
  const folderMap = new Map(folders.map((folder) => [folder.id, folder]));

  const isDescendant = (folderId: string) => {
    let current = folderMap.get(folderId);
    let depth = 0;
    while (current && depth < 100) {
      if (current.parentId === nodeToMove.id) return true;
      current = current.parentId ? folderMap.get(current.parentId) : undefined;
      depth++;
    }
    return false;
  };

  const labelFor = (folder: ExplorerFolder) => {
    const parts = [folder.name];
    let current = folder.parentId ? folderMap.get(folder.parentId) : undefined;
    let depth = 0;
    while (current && depth < 100) {
      parts.unshift(current.name);
      current = current.parentId ? folderMap.get(current.parentId) : undefined;
      depth++;
    }
    return parts.join(' / ');
  };

  return [
    { id: null, label: 'Root' },
    ...folders
      .filter((folder) => {
        if (folder.id === nodeToMove.id) return false;
        if (nodeToMove.type === 'folder' && isDescendant(folder.id)) return false;
        return true;
      })
      .map((folder) => ({ id: folder.id, label: labelFor(folder) }))
      .sort((a, b) => a.label.localeCompare(b.label)),
  ];
}
