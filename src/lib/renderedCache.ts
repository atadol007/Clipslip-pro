export interface RenderedClipEntry {
  blob: Blob;
  ext: string;
  thumbnailDataUrl: string;
}

const cache = new Map<string, Map<number, RenderedClipEntry>>();

export function getRenderedClipsForProject(projectId: string): Map<number, RenderedClipEntry> {
  const existing = cache.get(projectId);
  return existing ? new Map(existing) : new Map();
}

export function setRenderedClip(projectId: string, clipIndex: number, entry: RenderedClipEntry) {
  let projMap = cache.get(projectId);
  if (!projMap) {
    projMap = new Map();
    cache.set(projectId, projMap);
  }
  projMap.set(clipIndex, entry);
}

export function setRenderedClipsForProject(projectId: string, map: Map<number, RenderedClipEntry>) {
  cache.set(projectId, new Map(map));
}

export function clearRenderedClipsForProject(projectId: string) {
  cache.delete(projectId);
}
