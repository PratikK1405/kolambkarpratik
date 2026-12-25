import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import {
  ApiRequestError,
  api,
  clearSessionTokens,
  loginWithPassword,
  logoutRequest,
  refreshSession,
  setSessionTokens,
} from "../lib/api";

interface AdminUser {
  id: string;
  email: string;
}

type AuthStatus = "idle" | "booting" | "authenticated" | "guest" | "error";

interface AuthContextValue {
  status: AuthStatus;
  user: AdminUser | null;
  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  changePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  markGuest: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const location = useLocation();
  const [status, setStatus] = useState<AuthStatus>("idle");
  const [user, setUser] = useState<AdminUser | null>(null);
  const bootedRef = useRef(false);

  const bootstrap = useCallback(async () => {
    setStatus("booting");
    try {
      const restored = await refreshSession();
      if (!restored) {
        setUser(null);
        setStatus("guest");
        return;
      }
      const me = await api.get<AdminUser>("/auth/me");
      setUser(me);
      setStatus("authenticated");
    } catch (error) {
      if (
        error instanceof ApiRequestError &&
        (error.status === 401 || error.status === 403)
      ) {
        clearSessionTokens();
        setUser(null);
        setStatus("guest");
      } else {
        setStatus("error");
      }
    }
  }, []);

  // Bootstrap only for admin routes, once per page load.
  useEffect(() => {
    if (bootedRef.current) return;
    if (
      location.pathname.startsWith("/admin") &&
      location.pathname !== "/admin/login"
    ) {
      const timer = window.setTimeout(() => {
        if (bootedRef.current) return;
        bootedRef.current = true;
        void bootstrap();
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [location.pathname, bootstrap]);

  useEffect(() => {
    const handler = () => {
      clearSessionTokens();
      setUser(null);
      setStatus("guest");
    };
    window.addEventListener("pk:session-expired", handler);
    return () => window.removeEventListener("pk:session-expired", handler);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await loginWithPassword(email, password);
    const me = await api.get<AdminUser>("/auth/me");
    bootedRef.current = true;
    setUser(me);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(async () => {
    try {
      await logoutRequest();
    } finally {
      clearSessionTokens();
      setUser(null);
      setStatus("guest");
    }
  }, []);

  const logoutAll = useCallback(async () => {
    try {
      await api.post("/auth/logout-all");
    } finally {
      clearSessionTokens();
      setUser(null);
      setStatus("guest");
    }
  }, []);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const session = await api.post<{
        accessToken: string;
        csrfToken: string;
      }>("/auth/change-password", {
        currentPassword,
        newPassword,
      });
      setSessionTokens(session);
    },
    [],
  );

  const markGuest = useCallback(() => {
    bootedRef.current = true;
    clearSessionTokens();
    setUser(null);
    setStatus("guest");
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      bootstrap,
      login,
      logout,
      logoutAll,
      changePassword,
      markGuest,
    }),
    [
      status,
      user,
      bootstrap,
      login,
      logout,
      logoutAll,
      changePassword,
      markGuest,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider");
  return context;
}
