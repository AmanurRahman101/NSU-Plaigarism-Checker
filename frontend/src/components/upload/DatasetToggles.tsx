import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Database, FolderHeart, Settings, Loader2, FileText, X } from "lucide-react";
import type { RefFile } from "../../types";

interface Props {
  checkAdmin: boolean;
  checkPrivate: boolean;
  onToggleAdmin: (v: boolean) => void;
  onTogglePrivate: (v: boolean) => void;
  adminFiles: RefFile[];
  privateFiles: RefFile[];
  adminFilesLoading: boolean;
  privateFilesLoading: boolean;
  selectedAdminFiles: string[];
  selectedPrivateFiles: string[];
  onSelectedAdminFilesChange: (files: string[]) => void;
  onSelectedPrivateFilesChange: (files: string[]) => void;
}

<<<<<<< HEAD
=======
type ToggleColor = "purple" | "emerald" | "blue";

const getToggleTheme = (color: ToggleColor) => {
  if (color === "emerald") {
    return {
      accent: "text-emerald-600 dark:text-emerald-400",
      accentBg: "bg-emerald-50 dark:bg-emerald-900/20",
      iconBg: "bg-emerald-100 dark:bg-emerald-900/30",
      checkboxChecked: "bg-emerald-500 border-emerald-500",
      btnPrimary: "bg-emerald-600 hover:bg-emerald-700 text-white",
      selectedRow: "bg-emerald-50/70 dark:bg-emerald-900/15",
      borderChecked: "border-emerald-500",
      bgChecked: "bg-emerald-50/50 dark:bg-emerald-900/10",
      iconChecked: "text-emerald-600 dark:text-emerald-400",
      boxChecked: "bg-emerald-500",
      gearBtn: "text-emerald-500 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30",
    };
  }

  if (color === "purple") {
    return {
      accent: "text-purple-600 dark:text-purple-400",
      accentBg: "bg-purple-50 dark:bg-purple-900/20",
      iconBg: "bg-purple-100 dark:bg-purple-900/30",
      checkboxChecked: "bg-purple-500 border-purple-500",
      btnPrimary: "bg-purple-600 hover:bg-purple-700 text-white",
      selectedRow: "bg-purple-50/70 dark:bg-purple-900/15",
      borderChecked: "border-purple-500",
      bgChecked: "bg-purple-50/50 dark:bg-purple-900/10",
      iconChecked: "text-purple-600 dark:text-purple-400",
      boxChecked: "bg-purple-500",
      gearBtn: "text-purple-500 dark:text-purple-400 hover:bg-purple-100 dark:hover:bg-purple-900/30",
    };
  }

  return {
    accent: "text-blue-600 dark:text-blue-400",
    accentBg: "bg-blue-50 dark:bg-blue-900/20",
    iconBg: "bg-blue-100 dark:bg-blue-900/30",
    checkboxChecked: "bg-blue-500 border-blue-500",
    btnPrimary: "bg-blue-600 hover:bg-blue-700 text-white",
    selectedRow: "bg-blue-50/70 dark:bg-blue-900/15",
    borderChecked: "border-blue-500",
    bgChecked: "bg-blue-50/50 dark:bg-blue-900/10",
    iconChecked: "text-blue-600 dark:text-blue-400",
    boxChecked: "bg-blue-500",
    gearBtn: "text-blue-500 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30",
  };
};

>>>>>>> origin/amanur
/* ── File-picker overlay modal ─────────────────────────────────── */

const FilePickerModal = ({
  open,
  onClose,
  title,
  icon: Icon,
  color,
  files,
  filesLoading,
  selectedFiles,
  onSelectedFilesChange,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  icon: React.ElementType;
<<<<<<< HEAD
  color: string;
=======
  color: ToggleColor;
>>>>>>> origin/amanur
  files: RefFile[];
  filesLoading: boolean;
  selectedFiles: string[];
  onSelectedFilesChange: (files: string[]) => void;
}) => {
<<<<<<< HEAD
  const isBlue = color === "blue";
  const theme = {
    accent: isBlue ? "text-blue-600 dark:text-blue-400" : "text-emerald-600 dark:text-emerald-400",
    accentBg: isBlue ? "bg-blue-50 dark:bg-blue-900/20" : "bg-emerald-50 dark:bg-emerald-900/20",
    iconBg: isBlue ? "bg-blue-100 dark:bg-blue-900/30" : "bg-emerald-100 dark:bg-emerald-900/30",
    checkboxChecked: isBlue ? "bg-blue-500 border-blue-500" : "bg-emerald-500 border-emerald-500",
    btnPrimary: isBlue
      ? "bg-blue-600 hover:bg-blue-700 text-white"
      : "bg-emerald-600 hover:bg-emerald-700 text-white",
    selectedRow: isBlue
      ? "bg-blue-50/70 dark:bg-blue-900/15"
      : "bg-emerald-50/70 dark:bg-emerald-900/15",
  };
=======
  const theme = getToggleTheme(color);
>>>>>>> origin/amanur

  const allSelected = files.length > 0 && selectedFiles.length === files.length;

  const handleToggleFile = (filename: string) => {
    if (selectedFiles.includes(filename)) {
      onSelectedFilesChange(selectedFiles.filter((f) => f !== filename));
    } else {
      onSelectedFilesChange([...selectedFiles, filename]);
    }
  };

  const handleSelectAll = () => {
    if (allSelected) {
      onSelectedFilesChange([]);
    } else {
      onSelectedFilesChange(files.map((f) => f.filename));
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          {/* Backdrop */}
          <motion.div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="glass-strong rounded-t-3xl sm:rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden"
              initial={{ scale: 0.98, opacity: 0, y: 40 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.98, opacity: 0, y: 40 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="p-6 pb-4 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-xl ${theme.iconBg} flex items-center justify-center`}>
                      <Icon className={`w-5 h-5 ${theme.accent}`} />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-800 dark:text-zinc-100">
                        Configure {title}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-zinc-400">
                        Select which files to include in the check
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={onClose}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 text-slate-400 dark:text-zinc-500 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <div className="p-6">
                {filesLoading ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400 dark:text-zinc-500">
                    <Loader2 className="w-6 h-6 animate-spin" />
                    <p className="text-sm">Loading reference files…</p>
                  </div>
                ) : files.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400 dark:text-zinc-500">
                    <FileText className="w-8 h-8" />
                    <p className="text-sm">No reference files uploaded yet.</p>
                  </div>
                ) : (
                  <>
                    {/* Select All bar */}
                    <div className="flex items-center justify-between mb-3">
                      <button
                        onClick={handleSelectAll}
                        className={`text-sm font-medium ${theme.accent} hover:opacity-80 transition-opacity`}
                      >
                        {allSelected ? "Deselect All" : "Select All"}
                      </button>
                      <span className="text-sm text-slate-400 dark:text-zinc-500">
                        {selectedFiles.length} of {files.length} selected
                      </span>
                    </div>

                    {/* File list */}
                    <div className="max-h-72 overflow-y-auto space-y-1 pr-1 -mr-1 custom-scrollbar">
                      {files.map((f) => {
                        const isSelected = selectedFiles.includes(f.filename);
                        return (
                          <label
                            key={f.filename}
                            className={`flex items-center gap-3 px-4 py-3 rounded-xl cursor-pointer transition-all ${
                              isSelected
                                ? theme.selectedRow
                                : "hover:bg-slate-50 dark:hover:bg-zinc-800/50"
                            }`}
                          >
                            <div
                              className={`w-5 h-5 rounded-md flex items-center justify-center flex-shrink-0 transition-all border-2 ${
                                isSelected
                                  ? theme.checkboxChecked
                                  : "border-slate-300 dark:border-zinc-600 bg-white dark:bg-zinc-700"
                              }`}
                            >
                              {isSelected && (
                                <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24">
                                  <path
                                    stroke="currentColor"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth={3}
                                    d="M5 13l4 4L19 7"
                                  />
                                </svg>
                              )}
                            </div>
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={isSelected}
                              onChange={() => handleToggleFile(f.filename)}
                            />
                            <div className="flex-1 min-w-0 flex items-center gap-2">
                              <FileText className={`w-4 h-4 flex-shrink-0 ${isSelected ? theme.accent : "text-slate-400 dark:text-zinc-500"}`} />
                              <span className="text-sm text-slate-700 dark:text-zinc-300 truncate">
                                {f.filename}
                              </span>
                            </div>
                            <span className="text-xs text-slate-400 dark:text-zinc-500 flex-shrink-0 tabular-nums">
                              {f.chunks} chunks
                            </span>
                          </label>
                        );
                      })}
                    </div>

                    {selectedFiles.length === 0 && (
                      <p className="text-xs text-amber-600 dark:text-amber-400 mt-3 text-center">
                        No files selected — this dataset will not be used in the check.
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Footer */}
              <div className="flex gap-3 p-6 pt-0">
                <motion.button
                  onClick={onClose}
                  className={`flex-1 px-4 py-2.5 rounded-xl ${theme.btnPrimary} font-medium transition-colors`}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                >
                  Done
                </motion.button>
              </div>
            </motion.div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

/* ── Toggle card with gear icon ────────────────────────────────── */

const ToggleCard = ({
  checked,
  onChange,
  icon: Icon,
  title,
  description,
  color,
  files,
  filesLoading,
  selectedFiles,
  onSelectedFilesChange,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  icon: React.ElementType;
  title: string;
  description: string;
<<<<<<< HEAD
  color: string;
=======
  color: ToggleColor;
>>>>>>> origin/amanur
  files: RefFile[];
  filesLoading: boolean;
  selectedFiles: string[];
  onSelectedFilesChange: (files: string[]) => void;
}) => {
  const [modalOpen, setModalOpen] = useState(false);
<<<<<<< HEAD

  const theme =
    color === "blue"
      ? {
          borderChecked: "border-blue-500",
          bgChecked: "bg-blue-50/50 dark:bg-blue-900/10",
          iconChecked: "text-blue-600 dark:text-blue-400",
          boxChecked: "bg-blue-500",
          gearBtn: "text-blue-500 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/30",
        }
      : {
          borderChecked: "border-emerald-500",
          bgChecked: "bg-emerald-50/50 dark:bg-emerald-900/10",
          iconChecked: "text-emerald-600 dark:text-emerald-400",
          boxChecked: "bg-emerald-500",
          gearBtn: "text-emerald-500 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/30",
        };

  const customized = files.length > 0 && selectedFiles.length < files.length;

=======
  const theme = getToggleTheme(color);

  const customized = files.length > 0 && selectedFiles.length < files.length;

>>>>>>> origin/amanur
  return (
    <>
      <motion.button
        onClick={() => onChange(!checked)}
        className={`relative flex items-start gap-4 p-4 rounded-xl border-2 text-left transition-all duration-200 w-full ${
          checked
            ? `${theme.borderChecked} ${theme.bgChecked}`
            : "border-slate-200 dark:border-white/10 bg-white dark:bg-zinc-800 hover:border-slate-300 dark:hover:border-white/20"
        }`}
        whileHover={{ scale: 1.01 }}
        whileTap={{ scale: 0.99 }}
      >
        {/* Checkbox */}
        <div
          className={`w-6 h-6 rounded-lg flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
            checked ? `${theme.boxChecked}` : "bg-slate-200 dark:bg-zinc-700 border-2 border-slate-300 dark:border-white/10"
          }`}
        >
          {checked && (
            <motion.svg
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              className="w-4 h-4 text-white"
              fill="none"
              viewBox="0 0 24 24"
            >
              <path
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={3}
                d="M5 13l4 4L19 7"
              />
            </motion.svg>
          )}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <Icon className={`w-4 h-4 ${checked ? `${theme.iconChecked}` : "text-slate-400"}`} />
            <span className={`font-semibold ${checked ? "text-slate-800 dark:text-zinc-100" : "text-slate-600 dark:text-zinc-400"}`}>
              {title}
            </span>
          </div>
          <p className="text-sm text-slate-500 dark:text-zinc-500 mt-1">
            {description}
          </p>
          {checked && customized && (
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
              {selectedFiles.length} of {files.length} files selected
            </p>
          )}
        </div>

        {/* Gear icon (only when checked) */}
        {checked && (
          <div
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              setModalOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.stopPropagation();
                setModalOpen(true);
              }
            }}
            className={`p-1.5 rounded-lg transition-colors flex-shrink-0 ${theme.gearBtn}`}
            title={`Configure ${title}`}
          >
            <Settings className={`w-4 h-4 ${customized ? "animate-none" : ""}`} />
          </div>
        )}
      </motion.button>

      {/* File picker overlay */}
      <FilePickerModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={title}
        icon={Icon}
        color={color}
        files={files}
        filesLoading={filesLoading}
        selectedFiles={selectedFiles}
        onSelectedFilesChange={onSelectedFilesChange}
      />
    </>
  );
};

export default function DatasetToggles({
  checkAdmin,
  checkPrivate,
  onToggleAdmin,
  onTogglePrivate,
  adminFiles,
  privateFiles,
  adminFilesLoading,
  privateFilesLoading,
  selectedAdminFiles,
  selectedPrivateFiles,
  onSelectedAdminFilesChange,
  onSelectedPrivateFilesChange,
}: Props) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-slate-700 dark:text-zinc-300 mb-3">
        Select datasets to check against:
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <ToggleCard
          checked={checkAdmin}
          onChange={onToggleAdmin}
          icon={Database}
          title="Admin Global Dataset"
          description="Reference papers uploaded by administrators"
<<<<<<< HEAD
          color="blue"
=======
          color="purple"
>>>>>>> origin/amanur
          files={adminFiles}
          filesLoading={adminFilesLoading}
          selectedFiles={selectedAdminFiles}
          onSelectedFilesChange={onSelectedAdminFilesChange}
        />
        <ToggleCard
          checked={checkPrivate}
          onChange={onTogglePrivate}
          icon={FolderHeart}
          title="My Private Dataset"
          description="Your personal reference collection"
          color="emerald"
          files={privateFiles}
          filesLoading={privateFilesLoading}
          selectedFiles={selectedPrivateFiles}
          onSelectedFilesChange={onSelectedPrivateFilesChange}
        />
      </div>
    </div>
  );
}
