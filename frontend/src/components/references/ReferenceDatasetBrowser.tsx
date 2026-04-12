import { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  Folder,
  Minus,
  Trash2,
} from "lucide-react";
import type { RefFile } from "../../types";
import {
  buildRefTree,
  getSelectionState,
  normalizeRefPath,
  type RefTreeFile,
  type RefTreeFolder,
} from "../../utils/refFileTree";

interface Props {
  refs: RefFile[];
  accent: "purple" | "emerald";
  selectedRefs: Set<string>;
  onToggleSelect: (filename: string) => void;
  onToggleSelectFolder: (folderPath: string, descendantPaths: string[]) => void;
  onRequestDelete: (path: string) => void;
  deleting: string | null;
}

interface Theme {
  selectedRow: string;
  iconText: string;
  folderBadge: string;
  deleteButton: string;
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

function buildTheme(accent: Props["accent"]): Theme {
  if (accent === "emerald") {
    return {
      selectedRow: "bg-emerald-50/80 dark:bg-emerald-900/20 border-emerald-200 dark:border-emerald-800/50",
      iconText: "text-emerald-600 dark:text-emerald-400",
      folderBadge: "bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300",
      deleteButton: "hover:bg-red-50 dark:hover:bg-red-900/20",
    };
  }

  return {
    selectedRow: "bg-purple-50/80 dark:bg-purple-900/20 border-purple-200 dark:border-purple-800/50",
    iconText: "text-purple-600 dark:text-purple-400",
    folderBadge: "bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300",
    deleteButton: "hover:bg-red-50 dark:hover:bg-red-900/20",
  };
}

function pluralize(value: number, noun: string): string {
  return `${value} ${noun}${value === 1 ? "" : "s"}`;
}

export default function ReferenceDatasetBrowser({
  refs,
  accent,
  selectedRefs,
  onToggleSelect,
  onToggleSelectFolder,
  onRequestDelete,
  deleting,
}: Props) {
  const theme = buildTheme(accent);
  const tree = useMemo(() => buildRefTree(refs), [refs]);

  const normalizedSelection = useMemo(() => {
    const next = new Set<string>();
    for (const path of selectedRefs) {
      const normalized = normalizeRefPath(path);
      if (normalized !== "Unknown") next.add(normalized);
    }
    return next;
  }, [selectedRefs]);

  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

  const topLevelFolderKey = useMemo(
    () => tree.folders.map((folder) => folder.path).join("|"),
    [tree.folders],
  );

  useEffect(() => {
    setExpandedFolders(new Set(tree.folders.map((folder) => folder.path)));
  }, [topLevelFolderKey, tree.folders]);

  const toggleExpand = (folderPath: string) => {
    setExpandedFolders((prev) => {
      const next = new Set(prev);
      if (next.has(folderPath)) next.delete(folderPath);
      else next.add(folderPath);
      return next;
    });
  };

  const renderFile = (file: RefTreeFile, depth: number) => {
    const isSelected = normalizedSelection.has(file.path);
    const isDeleting = deleting === file.path;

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
          onClick={() => onToggleSelect(file.path)}
          className={cx("selection-toggle", `selection-toggle--${accent}`, isSelected && "is-active")}
          aria-label={isSelected ? `Deselect ${file.path}` : `Select ${file.path}`}
        >
          <span className="selection-indicator">{isSelected ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}</span>
        </button>

        <FileText className={cx("h-4 w-4", theme.iconText)} />

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-700 dark:text-zinc-200">{file.name}</p>
          <p className="text-xs text-slate-500 dark:text-zinc-400">{file.path}</p>
        </div>

        <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", theme.folderBadge)}>
          {pluralize(file.chunks, "chunk")}
        </span>

        <button
          type="button"
          onClick={() => onRequestDelete(file.path)}
          disabled={Boolean(deleting)}
          className={cx(
            "rounded-lg p-2 text-slate-400 transition-colors hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-50",
            theme.deleteButton,
          )}
          aria-label={`Delete ${file.path}`}
        >
          {isDeleting ? (
            <span className="block h-4 w-4 animate-spin rounded-full border-2 border-red-300 border-t-red-500" />
          ) : (
            <Trash2 className="h-4 w-4" />
          )}
        </button>
      </div>
    );
  };

  const renderFolder = (folder: RefTreeFolder, depth: number) => {
    const expanded = expandedFolders.has(folder.path);
    const state = getSelectionState(folder.descendantFilePaths, normalizedSelection);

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
            onClick={() => onToggleSelectFolder(folder.path, folder.descendantFilePaths)}
            className={cx("selection-toggle", `selection-toggle--${accent}`, state.allSelected && "is-active")}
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

          <Folder className={cx("h-4 w-4", theme.iconText)} />

          <button
            type="button"
            onClick={() => toggleExpand(folder.path)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-sm font-semibold text-slate-700 dark:text-zinc-200">{folder.name}</p>
            <p className="text-xs text-slate-500 dark:text-zinc-400">{folder.path}</p>
          </button>

          <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", theme.folderBadge)}>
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

  const selectedStats = getSelectionState(tree.allFilePaths, normalizedSelection);

  return (
    <div className="space-y-3">
      <div className="rounded-xl border border-slate-200 bg-white/70 px-3 py-2 text-sm font-medium text-slate-600 dark:border-white/10 dark:bg-zinc-900/40 dark:text-zinc-300">
        {selectedStats.selectedCount} selected of {tree.totalFiles} file{tree.totalFiles === 1 ? "" : "s"}
      </div>

      <div className="max-h-[22rem] space-y-1 overflow-y-auto pr-1">
        {tree.files.map((file) => renderFile(file, 0))}
        {tree.folders.map((folder) => renderFolder(folder, 0))}
      </div>
    </div>
  );
}
