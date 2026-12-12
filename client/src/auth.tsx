import { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "./lib/api";

export type Role = "OWNER" | "MANAGER" | "EMPLOYEE" | "INVESTOR";
export interface Membership { role: Role; business: { id: string; name: string; currency: string } }
export interface Me { id: string; name: string; email: string; memberships: Membership[] }

interface AuthCtx {
  me: Me | null; loading: boolean; membership: Membership | null; businessId: string; currency: string; role: Role | null;
  setActiveId: (id: string) => void; logout: () => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null!);
export const useAuth = () => useContext(Ctx);
const KEY = "bizflow.activeBusiness";

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const { data: me = null, isLoading } = useQuery({
    queryKey: ["me"], retry: false, staleTime: 60_000,
    queryFn: async () => { try { return await api<Me>("/auth/me"); } catch (e) { if (e instanceof ApiError && e.status === 401) return null; throw e; } },
  });
  const [activeId, setActive] = useState(() => localStorage.getItem(KEY) ?? "");
  const membership = useMemo(() => me?.memberships.find((m) => m.business.id === activeId) ?? me?.memberships[0] ?? null, [me, activeId]);
  useEffect(() => { if (membership) localStorage.setItem(KEY, membership.business.id); }, [membership]);

  const setActiveId = useCallback((id: string) => { setActive(id); qc.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" }); }, [qc]);
  // Always ends on the landing page with a clean slate, even if the server call fails (e.g. offline)
  const logout = useCallback(async () => { try { await api("/auth/logout", { method: "POST" }); } catch { /* cookie may already be gone */ } localStorage.removeItem(KEY); qc.clear(); window.location.assign("/welcome"); }, [qc]);

  return <Ctx.Provider value={{ me, loading: isLoading, membership, businessId: membership?.business.id ?? "", currency: membership?.business.currency ?? "USD", role: membership?.role ?? null, setActiveId, logout }}>{children}</Ctx.Provider>;
}
