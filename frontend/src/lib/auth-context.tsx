import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api, ApiError, AUTH_EXPIRED_EVENT, getStoredToken, storeToken } from "./api.ts";
import type {
  AuthResponse,
  LoginPayload,
  MyClubsResponse,
  RegisterPayload,
  Role,
  User,
} from "@/types/api.ts";

type AuthStatus = "loading" | "anonymous" | "authenticated";

type AuthState = {
  status: AuthStatus;
  user: User | null;
  /** Server-derived permission for organizer screens, never a client guess. */
  canManage: boolean;
};

type AuthContextValue = AuthState & {
  login: (payload: LoginPayload) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  logout: () => void;
  /** Swaps in the user returned by a profile save; the token stays as it is. */
  replaceUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

const ANONYMOUS: AuthState = { status: "anonymous", user: null, canManage: false };

/**
 * Manager access comes from API data: STAFF is a server-side role, and a
 * student is a manager if they hold an ACTIVE OWNER/OFFICER club membership
 * or are assigned as an event co-manager (/me/events). ADMIN gets no
 * automatic override.
 */
async function resolveCanManage(role: Role): Promise<boolean> {
  if (role === "STAFF") {
    return true;
  }
  if (role !== "STUDENT") {
    return false;
  }

  const [clubsResult, eventsResult] = await Promise.allSettled([
    api<MyClubsResponse>("/me/clubs"),
    api<{ data: unknown[] }>("/me/events?limit=1"),
  ]);

  if (
    clubsResult.status === "fulfilled" &&
    clubsResult.value.data.some(
      (membership) =>
        membership.status === "ACTIVE" &&
        (membership.position === "OWNER" || membership.position === "OFFICER"),
    )
  ) {
    return true;
  }

  if (eventsResult.status === "fulfilled" && eventsResult.value.data.length > 0) {
    return true;
  }

  return false;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    ...ANONYMOUS,
    status: getStoredToken() ? "loading" : "anonymous",
  }));

  // Restore the session on load: a stored token is only trusted after /auth/me.
  useEffect(() => {
    if (!getStoredToken()) {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const response = await api<{ data: User }>("/auth/me");
        const canManage = await resolveCanManage(response.data.role);
        if (!cancelled) {
          setState({ status: "authenticated", user: response.data, canManage });
        }
      } catch (error) {
        if (cancelled) {
          return;
        }
        const isAuthFailure =
          error instanceof ApiError &&
          (error.status === 401 ||
            error.code === "UNAUTHENTICATED" ||
            error.code === "TOKEN_EXPIRED");
        if (isAuthFailure) {
          storeToken(null);
        }
        setState(ANONYMOUS);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // api.ts already cleared the token when it saw an expired one.
  useEffect(() => {
    const handler = () => setState(ANONYMOUS);
    window.addEventListener(AUTH_EXPIRED_EVENT, handler);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, handler);
  }, []);

  const login = useCallback(async (payload: LoginPayload) => {
    const response = await api<AuthResponse>("/auth/login", { method: "POST", body: payload });
    storeToken(response.data.accessToken);
    const canManage = await resolveCanManage(response.data.user.role);
    setState({ status: "authenticated", user: response.data.user, canManage });
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    const response = await api<AuthResponse>("/auth/register", { method: "POST", body: payload });
    storeToken(response.data.accessToken);
    const canManage = await resolveCanManage(response.data.user.role);
    setState({ status: "authenticated", user: response.data.user, canManage });
  }, []);

  const logout = useCallback(() => {
    storeToken(null);
    setState(ANONYMOUS);
  }, []);

  const replaceUser = useCallback((user: User) => {
    setState((current) => (current.status === "authenticated" ? { ...current, user } : current));
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout, replaceUser }),
    [state, login, register, logout, replaceUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}
