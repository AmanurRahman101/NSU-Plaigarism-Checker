import { useEffect, useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, FileText, Folder, Minus } from "lucide-react";
import type { RefFile } from "../../types";
import {
  buildRefTree,
  getSelectionState,
  normalizeRefPath,
  type RefTreeFile,
  type RefTreeFolder,
} from "../../utils/refFileTree";

interface Props {
  files: RefFile[];
  filesLoading: boolean;
  selectedFiles: string[];
  onSelectedFilesChange: (files: string[]) => void;
  color: "purple" | "emerald" | "blue";
}

interface Theme {
  selectedRow: string;
  summaryText: string;
  countBadge: string;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

function buildTheme(color: Props["color"]): Theme {
  if (color === "emerald") {
    return {
      selectedRow: "bg-emerald-50/80 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/40",
      summaryText: "text-emerald-700 dark:text-emerald-300",
      countBadge: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
    };
  }

  if (color === "purple") {
    return {
      selectedRow: "bg-purple-50/80 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800/40",
      summaryText: "text-purple-700 dark:text-purple-300",
      countBadge: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
    };
  }

  return {
    selectedRow: "bg-blue-50/80 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800/40",
    summaryText: "text-blue-700 dark:text-blue-300",
    countBadge: "bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300",
  };
}

function pluralize(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

export default function ReferenceFileTreePicker({
  files,
  filesLoading,
  selectedFiles,
  onSelectedFilesChange,
  color,
}: Props) {
  const tree = useMemo(() => buildRefTree(files), [files]);

  const selectedSet = useMemo(() => {
    const next = new Set<string>();
    for (const path of selectedFiles) {
      const normalized = normalizeRefPath(path);
      if (normalized !== "Unknown") next.add(normalized);
    }
    return next;
  }, [selectedFiles]);

  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

  const topLevelFolderKey = useMemo(
    () => tree.folders.map((folder) => folder.path).join("|"),
    [tree.folders],
  );

  useEffect(() => {
    setExpandedFolders(new Set(tree.folders.map((folder) => folder.path)));
  }, [topLevelFolderKey, tree.folders]);

  const theme = buildTheme(color);

  const applySelection = (nextSelection: Set<string>) => {
    const ordered = tree.allFilePaths.filter((path) => nextSelection.has(path));
    onSelectedFilesChange(ordered);
  };

  const toggleExpand = (folderPath: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const toggleFile = (filePath: string) => {
    const next = new Set(selectedSet);
    if (next.has(filePath)) next.delete(filePath);
    else next.add(filePath);
    applySelection(next);
  };

  const toggleFolderSelection = (folder: RefTreeFolder) => {
    const next = new Set(selectedSet);
    const state = getSelectionState(folder.descendantFilePaths, selectedSet);
    if (state.allSelected) {
      for (const filePath of folder.descendantFilePaths) next.delete(filePath);
    } else {
      for (const filePath of folder.descendantFilePaths) next.add(filePath);
    }
    applySelection(next);
  };

  const renderFile = (file: RefTreeFile, depth: number) => {
    const isSelected = selectedSet.has(file.path);
    return (
      <div
        key={file.path}
        className={cx(
          "flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors",
          "border-slate-200 dark:border-white/10",
          isSelected ? theme.selectedRow : "bg-white dark:bg-zinc-900/40",
        )}
        style={{ marginLeft: `${depth * 0.9}rem` }}
      >
        <button
          type="button"
          onClick={() => toggleFile(file.path)}
          className={cx("selection-toggle", `selection-toggle--${color}`, isSelected && "is-active")}
          aria-label={isSelected ? `Deselect ${file.path}` : `Select ${file.path}`}
        >
          <span className="selection-indicator">{isSelected ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}</span>
        </button>

        <FileText className="h-4 w-4 text-slate-400 dark:text-zinc-500" />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-700 dark:text-zinc-200">{file.name}</p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">{file.path}</p>
        </div>

        <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", theme.countBadge)}>
          {pluralize(file.chunks, "chunk")}
        </span>
      </div>
    );
  };

  const renderFolder = (folder: RefTreeFolder, depth: number) => {
    const expanded = expandedFolders.has(folder.path);
    const state = getSelectionState(folder.descendantFilePaths, selectedSet);

    return (
      <div key={folder.path} className="space-y-1">
        <div
          className={cx(
            "flex items-center gap-2 rounded-xl border px-3 py-2 transition-colors",
            "border-slate-200 dark:border-white/10 bg-slate-50/90 dark:bg-zinc-800/50",
            state.allSelected && theme.selectedRow,
          )}
          style={{ marginLeft: `${depth * 0.9}rem` }}
        >
          <button
            type="button"
            onClick={() => toggleExpand(folder.path)}
            className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-200 dark:text-zinc-400 dark:hover:bg-zinc-700"
            aria-label={expanded ? `Collapse ${folder.path}` : `Expand ${folder.path}`}
          >
            {expanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => toggleFolderSelection(folder)}
            className={cx("selection-toggle", `selection-toggle--${color}`, state.allSelected && "is-active")}
            aria-label={state.allSelected ? `Deselect folder ${folder.path}` : `Select folder ${folder.path}`}
          >
            <span className="selection-indicator">
              {state.allSelected ? (
                <Check className="h-3.5 w-3.5" strokeWidth={3} />
              ) : state.partiallySelected ? (
                <Minus className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-300" strokeWidth={3} />
              ) : null}
            </span>
          </button>

          <Folder className="h-4 w-4 text-slate-500 dark:text-zinc-300" />

          <button
            type="button"
            onClick={() => toggleExpand(folder.path)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-sm font-semibold text-slate-700 dark:text-zinc-200">{folder.name}</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">{folder.path}</p>
          </button>

          <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", theme.countBadge)}>
            {state.selectedCount}/{state.totalCount}
          </span>
        </div>

        {expanded && (
          <div className="space-y-1">
            {folder.files.map((file) => renderFile(file, depth + 1))}
            {folder.folders.map((child) => renderFolder(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const globalState = getSelectionState(tree.allFilePaths, selectedSet);

  if (filesLoading) {
    return (
      <div className="space-y-2">
        <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 shimmer" />
        <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 shimmer" />
        <div className="h-12 rounded-xl bg-slate-100 dark:bg-zinc-800 shimmer" />
      </div>
    );
  }

  if (tree.totalFiles === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-zinc-800/50 p-4 text-sm text-slate-500 dark:text-zinc-400">
        No files available in this dataset.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-zinc-900/40 px-3 py-2">
        <p className={cx("text-sm font-medium", theme.summaryText)}>
          {globalState.selectedCount} of {tree.totalFiles} files selected
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectedFilesChange(tree.allFilePaths)}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => onSelectedFilesChange([])}
            className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-100 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Clear
          </button>
        </div>
      </div>

      <div className="max-h-[22rem] space-y-1 overflow-y-auto pr-1">
        {tree.files.map((file) => renderFile(file, 0))}
        {tree.folders.map((folder) => renderFolder(folder, 0))}
      </div>
    </div>
  );
}
