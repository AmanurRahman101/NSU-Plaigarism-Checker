import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import api from "../api/client";
import { useUploadQueue } from "./UploadQueueContext";

export interface RefFile {
  filename: string;
  chunks: number;
}

interface ReferencesContextType {
  myRefs: RefFile[];
  globalRefs: RefFile[];
  myRefsLoading: boolean;
  globalRefsLoading: boolean;
  refreshMyRefs: () => Promise<void>;
  refreshGlobalRefs: () => Promise<void>;
}

const ReferencesContext = createContext<ReferencesContextType | undefined>(undefined);

export function ReferencesProvider({ children }: { children: ReactNode }) {
  const [myRefs, setMyRefs] = useState<RefFile[]>([]);
  const [globalRefs, setGlobalRefs] = useState<RefFile[]>([]);
  const [myRefsLoading, setMyRefsLoading] = useState(true);
  const [globalRefsLoading, setGlobalRefsLoading] = useState(true);

  const myFetched = useRef(false);
  const globalFetched = useRef(false);

  const refreshMyRefs = useCallback(async () => {
    if (!myFetched.current) setMyRefsLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/mine");
      setMyRefs(data);
    } catch {
      /* ignore — keep stale data */
    } finally {
      myFetched.current = true;
      setMyRefsLoading(false);
    }
  }, []);

  const refreshGlobalRefs = useCallback(async () => {
    if (!globalFetched.current) setGlobalRefsLoading(true);
    try {
      const { data } = await api.get<RefFile[]>("/references/global");
      setGlobalRefs(data);
    } catch {
      /* ignore — keep stale data */
    } finally {
      globalFetched.current = true;
      setGlobalRefsLoading(false);
    }
  }, []);

  // Initial fetch on mount
  useEffect(() => {
    refreshMyRefs();
    refreshGlobalRefs();
  }, [refreshMyRefs, refreshGlobalRefs]);

  // Auto-refresh when an upload batch completes.
  // Derive a stable key so this effect only fires when a batch actually
  // transitions to "completed", not on every poller tick.
  const { batches } = useUploadQueue();
  const completedKey = batches
    .filter(b => b.status === "completed")
    .map(b => `${b.id}:${b.source}`)
    .join(",");
  const prevCompletedKeyRef = useRef(completedKey);

  useEffect(() => {
    const prev = prevCompletedKeyRef.current;
    prevCompletedKeyRef.current = completedKey;
    if (prev === completedKey) return;

    if (completedKey.includes("admin")) refreshGlobalRefs();
    if (completedKey.includes("private")) refreshMyRefs();
  }, [completedKey, refreshMyRefs, refreshGlobalRefs]);

  return (
    <ReferencesContext.Provider
      value={{ myRefs, globalRefs, myRefsLoading, globalRefsLoading, refreshMyRefs, refreshGlobalRefs }}
    >
      {children}
    </ReferencesContext.Provider>
  );
}

export function useReferences() {
  const ctx = useContext(ReferencesContext);
  if (!ctx) throw new Error("useReferences must be used within a ReferencesProvider");
  return ctx;
}
