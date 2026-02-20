import { useCallback, useState, type DragEvent } from "react";

interface Props {
  /** Called once per file. Works for both single and multi-file modes. */
  onFile: (file: File) => void;
  accept?: string;
  label?: string;
  /** Allow selecting / dropping multiple files at once. Default: false */
  multiple?: boolean;
}

export default function UploadZone({
  onFile,
  accept = ".pdf",
  label = "Drag & drop a PDF here, or click to browse",
  multiple = false,
}: Props) {
  const [dragActive, setDragActive] = useState(false);

  const handleFiles = useCallback(
    (fileList: FileList | null) => {
      if (!fileList) return;
      const count = multiple ? fileList.length : 1;
      for (let i = 0; i < count; i++) {
        const f = fileList[i];
        if (f) onFile(f);
      }
    },
    [onFile, multiple]
  );

  const handleDrop = useCallback(
    (e: DragEvent) => {
      e.preventDefault();
      setDragActive(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setDragActive(true);
      }}
      onDragLeave={() => setDragActive(false)}
      onDrop={handleDrop}
      className={`
        flex flex-col items-center justify-center w-full h-36 sm:h-40 rounded-xl border-2 border-dashed cursor-pointer transition
        ${
          dragActive
            ? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
            : "border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-700/50 hover:border-blue-400 dark:hover:border-blue-500"
        }
      `}
    >
      <svg
        className="w-8 h-8 text-slate-400 dark:text-slate-500 mb-2"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
        />
      </svg>
      <span className="text-sm text-slate-500 dark:text-slate-400 text-center px-4">{label}</span>
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          handleFiles(e.target.files);
          // Reset so the same file(s) can be selected again if removed
          e.target.value = "";
        }}
      />
    </label>
  );
}
