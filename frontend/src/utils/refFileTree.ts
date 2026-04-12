import type { RefFile } from "../types";

const UNKNOWN_PATH = "Unknown";

export interface RefTreeFile {
  kind: "file";
  name: string;
  path: string;
  chunks: number;
  parentPath: string | null;
}

export interface RefTreeFolder {
  kind: "folder";
  name: string;
  path: string;
  parentPath: string | null;
  folders: RefTreeFolder[];
  files: RefTreeFile[];
  descendantFilePaths: string[];
  fileCount: number;
  totalChunks: number;
}

export interface RefTree {
  folders: RefTreeFolder[];
  files: RefTreeFile[];
  allFilePaths: string[];
  totalFiles: number;
  totalChunks: number;
}

export interface SelectionState {
  selectedCount: number;
  totalCount: number;
  allSelected: boolean;
  partiallySelected: boolean;
}

interface MutableFolder {
  name: string;
  path: string;
  parentPath: string | null;
  folders: Map<string, MutableFolder>;
  files: RefTreeFile[];
}

function compareNames(a: string, b: string): number {
  return a.localeCompare(b, undefined, { sensitivity: "base" });
}

export function normalizeRefPath(rawPath: string): string {
  const value = String(rawPath ?? "")
    .replace(/\\/g, "/")
    .replace(/^file:\/\//i, "")
    .trim();

  if (!value) return UNKNOWN_PATH;

  const withoutDrive = value.replace(/^[A-Za-z]:\//, "");
  const withoutLeadingSlash = withoutDrive.replace(/^\/+/, "");

  const segments: string[] = [];
  for (const part of withoutLeadingSlash.split("/")) {
    const token = part.trim();
    if (!token || token === ".") continue;
    if (token === "..") {
      if (segments.length > 0) segments.pop();
      continue;
    }
    segments.push(token);
  }

  if (segments.length === 0) return UNKNOWN_PATH;
  return segments.join("/");
}

export function refPathLeafName(path: string): string {
  const normalized = normalizeRefPath(path);
  if (normalized === UNKNOWN_PATH) return normalized;
  const parts = normalized.split("/");
  return parts[parts.length - 1] ?? normalized;
}

function createFolder(name: string, path: string, parentPath: string | null): MutableFolder {
  return {
    name,
    path,
    parentPath,
    folders: new Map<string, MutableFolder>(),
    files: [],
  };
}

function finalizeFolder(folder: MutableFolder): RefTreeFolder {
  const folders = Array.from(folder.folders.values())
    .map(finalizeFolder)
    .sort((a, b) => compareNames(a.name, b.name));

  const files = [...folder.files].sort((a, b) => compareNames(a.name, b.name));

  const descendantFilePaths = [
    ...files.map((file) => file.path),
    ...folders.flatMap((child) => child.descendantFilePaths),
  ];

  const totalChunks =
    files.reduce((sum, file) => sum + file.chunks, 0) +
    folders.reduce((sum, child) => sum + child.totalChunks, 0);

  return {
    kind: "folder",
    name: folder.name,
    path: folder.path,
    parentPath: folder.parentPath,
    folders,
    files,
    descendantFilePaths,
    fileCount: descendantFilePaths.length,
    totalChunks,
  };
}

export function buildRefTree(refs: RefFile[]): RefTree {
  const chunksByPath = new Map<string, number>();
  for (const ref of refs) {
    const normalized = normalizeRefPath(ref.filename);
    if (!normalized || normalized === UNKNOWN_PATH) continue;
    chunksByPath.set(normalized, (chunksByPath.get(normalized) ?? 0) + ref.chunks);
  }

  const rootFolders = new Map<string, MutableFolder>();
  const rootFiles: RefTreeFile[] = [];

  for (const [path, chunks] of chunksByPath.entries()) {
    const segments = path.split("/");
    if (segments.length <= 1) {
      rootFiles.push({
        kind: "file",
        name: segments[0],
        path,
        chunks,
        parentPath: null,
      });
      continue;
    }

    const [first, ...rest] = segments;
    if (!first) continue;

    let current = rootFolders.get(first);
    if (!current) {
      current = createFolder(first, first, null);
      rootFolders.set(first, current);
    }

    for (let i = 0; i < rest.length - 1; i++) {
      const segment = rest[i];
      if (!segment) continue;
      const childPath = `${current.path}/${segment}`;
      let child = current.folders.get(segment);
      if (!child) {
        child = createFolder(segment, childPath, current.path);
        current.folders.set(segment, child);
      }
      current = child;
    }

    const filename = rest[rest.length - 1] ?? refPathLeafName(path);
    current.files.push({
      kind: "file",
      name: filename,
      path,
      chunks,
      parentPath: current.path,
    });
  }

  const folders = Array.from(rootFolders.values())
    .map(finalizeFolder)
    .sort((a, b) => compareNames(a.name, b.name));

  const files = [...rootFiles].sort((a, b) => compareNames(a.name, b.name));
  const allFilePaths = [...files.map((file) => file.path), ...folders.flatMap((folder) => folder.descendantFilePaths)];
  const totalChunks =
    files.reduce((sum, file) => sum + file.chunks, 0) +
    folders.reduce((sum, folder) => sum + folder.totalChunks, 0);

  return {
    folders,
    files,
    allFilePaths,
    totalFiles: allFilePaths.length,
    totalChunks,
  };
}

export function getSelectionState(paths: readonly string[], selectedPaths: ReadonlySet<string>): SelectionState {
  const totalCount = paths.length;
  if (totalCount === 0) {
    return {
      selectedCount: 0,
      totalCount: 0,
      allSelected: false,
      partiallySelected: false,
    };
  }

  let selectedCount = 0;
  for (const path of paths) {
    if (selectedPaths.has(path)) selectedCount += 1;
  }

  return {
    selectedCount,
    totalCount,
    allSelected: selectedCount === totalCount,
    partiallySelected: selectedCount > 0 && selectedCount < totalCount,
  };
}
