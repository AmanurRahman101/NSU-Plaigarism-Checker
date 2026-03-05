import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import type { AuthState, TokenResponse } from "../types";
import api from "../api/client";

interface AuthContextValue extends AuthState {
  login: (data: TokenResponse) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isCentralAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => {
    const stored = localStorage.getItem("user");
    if (stored) {
      try {
        // legacy storage may still have `isOwner` or `is_owner`
        const parsed = JSON.parse(stored) as any;
        if (parsed.isOwner && !parsed.isCentralAdmin) {
          parsed.isCentralAdmin = parsed.isOwner;
        }
        if (parsed.is_owner && !parsed.isCentralAdmin) {
          parsed.isCentralAdmin = parsed.is_owner;
        }
        return parsed as AuthState;
      } catch {
        /* ignore */
      }
    }
    return { token: null, userId: null, nsuId: null, fullName: null, email: null, role: null, isCentralAdmin: false };
  });

  useEffect(() => {
    if (auth.token) {
      localStorage.setItem("token", auth.token);
      localStorage.setItem("user", JSON.stringify(auth));
    } else {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
  }, [auth]);

  useEffect(() => {
    if (!auth.token) return;

    let cancelled = false;

    const syncAuthFromServer = async () => {
      try {
        const { data } = await api.get<{ role: string; is_central_admin?: boolean; is_owner?: boolean }>("/auth/me");
        if (cancelled) return;

        setAuth((prev) => {
          const nextCentralAdmin = data.is_central_admin ?? data.is_owner ?? false;
          if (prev.role === data.role && prev.isCentralAdmin === nextCentralAdmin) {
            return prev;
          }
          return {
            ...prev,
            role: data.role,
            isCentralAdmin: nextCentralAdmin,
          };
        });
      } catch {
        // keep local auth if sync fails
      }
    };

    syncAuthFromServer();

    const handleFocus = () => {
      syncAuthFromServer();
    };
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(syncAuthFromServer, 30000);

    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
    };
  }, [auth.token]);

  const login = (data: TokenResponse) => {
    setAuth({
      token: data.access_token,
      userId: data.user_id,
      nsuId: data.nsu_id,
      fullName: data.full_name,
      email: data.email,
      role: data.role,
      // backend still sends `is_owner` for now; map it to central admin flag
      isCentralAdmin: data.is_central_admin ?? data.is_owner ?? false,
    });
  };

  const logout = () => {
    setAuth({ token: null, userId: null, nsuId: null, fullName: null, email: null, role: null, isCentralAdmin: false });
  };

  return (
    <AuthContext.Provider
      value={{
        ...auth,
        login,
        logout,
        isAuthenticated: !!auth.token,
        isAdmin: auth.role === "admin",
        isCentralAdmin: auth.isCentralAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
