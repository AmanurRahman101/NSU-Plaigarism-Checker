import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from "react";
import type { AuthState, TokenResponse } from "../types";

interface AuthContextValue extends AuthState {
  login: (data: TokenResponse) => void;
  logout: () => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isOwner: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>(() => {
    const stored = localStorage.getItem("user");
    if (stored) {
      try {
        return JSON.parse(stored) as AuthState;
      } catch {
        /* ignore */
      }
    }
    return { token: null, userId: null, nsuId: null, fullName: null, email: null, role: null, isOwner: false };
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

  const login = (data: TokenResponse) => {
    setAuth({
      token: data.access_token,
      userId: data.user_id,
      nsuId: data.nsu_id,
      fullName: data.full_name,
      email: data.email,
      role: data.role,
      isOwner: data.is_owner,
    });
  };

  const logout = () => {
    setAuth({ token: null, userId: null, nsuId: null, fullName: null, email: null, role: null, isOwner: false });
  };

  return (
    <AuthContext.Provider
      value={{
        ...auth,
        login,
        logout,
        isAuthenticated: !!auth.token,
        isAdmin: auth.role === "admin",
        isOwner: auth.isOwner,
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
