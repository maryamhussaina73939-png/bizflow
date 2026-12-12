import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { AnimatePresence, motion } from "motion/react";
import { Banknote, Bell, ChevronDown, FileText, LayoutDashboard, LogOut, Menu, Package, PiggyBank, Receipt, ShieldCheck, ShoppingCart, Truck, Users, X } from "lucide-react";
import { Role, useAuth } from "../auth";
import { API_ORIGIN, api } from "../lib/api";
import { cn } from "../lib/utils";
import { Logo } from "./Logo";
import { useToast } from "./toast";

const ALL: Role[] = ["OWNER", "MANAGER", "EMPLOYEE", "INVESTOR"];
const STAFF: Role[] = ["OWNER", "MANAGER", "EMPLOYEE"];
const MGMT: Role[] = ["OWNER", "MANAGER"];
const NAV = [
  { group: "", to: "/", label: "Dashboard", icon: LayoutDashboard, roles: ALL },
  { group: "Operations", to: "/sales", label: "Sales", icon: ShoppingCart, roles: STAFF },
  { group: "Operations", to: "/products", label: "Products", icon: Package, roles: STAFF },
  { group: "Operations", to: "/purchasing", label: "Purchasing", icon: Truck, roles: MGMT },
  { group: "Operations", to: "/contacts", label: "Contacts", icon: Users, roles: STAFF },
  { group: "Finance", to: "/invoices", label: "Invoices", icon: FileText, roles: STAFF },
  { group: "Finance", to: "/expenses", label: "Expenses", icon: Receipt, roles: MGMT },
  { group: "Finance", to: "/payroll", label: "Payroll", icon: Banknote, roles: ["OWNER"] as Role[] },
  { group: "Finance", to: "/investors", label: "Investors", icon: PiggyBank, roles: ["OWNER", "INVESTOR"] as Role[] },
  { group: "Admin", to: "/team", label: "Team & audit", icon: ShieldCheck, roles: ["OWNER"] as Role[] },
];

function NotificationBell() {
  const qc = useQueryClient(); const toast = useToast(); const [open, setOpen] = useState(false);
  const { data } = useQuery({ queryKey: ["notifications"], queryFn: () => api<{ unread: number; items: { id: string; message: string; read: boolean; createdAt: string }[] }>("/notifications"), refetchInterval: 60_000 });
  useEffect(() => {
    const s = io(API_ORIGIN || undefined, { withCredentials: true });
    s.on("notification", (n: { message: string }) => { toast(n.message); qc.invalidateQueries({ queryKey: ["notifications"] }); });
    return () => { s.disconnect(); };
  }, [qc, toast]);
  const readAll = async () => { await api("/notifications/read-all", { method: "POST" }); qc.invalidateQueries({ queryKey: ["notifications"] }); };
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label="Notifications" className="relative rounded-xl p-2.5 text-slate-500 transition hover:bg-slate-100">
        <Bell className="h-5 w-5" />
        {!!data?.unread && <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-rose-500 px-1 text-[10px] font-semibold text-white">{data.unread}</span>}
      </button>
      {open && (<>
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div className="absolute right-0 z-40 mt-2 w-80 max-w-[85vw] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3"><span className="text-sm font-semibold">Notifications</span>{!!data?.unread && <button onClick={readAll} className="text-xs font-medium text-indigo-600 hover:underline">Mark all read</button>}</div>
          <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
            {data?.items.length ? data.items.map((n) => (
              <div key={n.id} className={cn("px-4 py-3 text-sm", !n.read && "bg-indigo-50/50")}><p className="text-slate-700">{n.message}</p><p className="mt-0.5 text-xs text-slate-400">{new Date(n.createdAt).toLocaleString()}</p></div>
            )) : <p className="px-4 py-8 text-center text-sm text-slate-500">You're all caught up.</p>}
          </div>
        </div>
      </>)}
    </div>
  );
}

function UserMenu() {
  const { me, role, logout } = useAuth(); const [open, setOpen] = useState(false); const [busy, setBusy] = useState(false);
  return (
    <div className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-2 rounded-xl py-1.5 pl-1.5 pr-2.5 transition hover:bg-slate-100">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-semibold text-white">{me?.name[0]?.toUpperCase()}</span>
        <span className="hidden text-left sm:block"><span className="block text-sm font-medium leading-tight">{me?.name}</span><span className="block text-xs capitalize text-slate-500">{role?.toLowerCase()}</span></span>
        <ChevronDown className="h-4 w-4 text-slate-400" />
      </button>
      {open && (<>
        <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
          <div className="border-b border-slate-100 px-4 py-3"><p className="truncate text-sm font-semibold">{me?.name}</p><p className="truncate text-xs text-slate-500">{me?.email}</p></div>
          <button role="menuitem" disabled={busy} onClick={() => { setBusy(true); logout(); }} className="flex w-full items-center gap-2.5 px-4 py-3 text-sm font-medium text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"><LogOut className="h-4 w-4" />{busy ? "Logging out…" : "Log out"}</button>
        </div>
      </>)}
    </div>
  );
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const { me, role, businessId, setActiveId, logout } = useAuth();
  return (
    <div className="flex h-full flex-col bg-slate-950 text-slate-300">
      <div className="px-5 py-5"><Logo light /></div>
      {me && me.memberships.length > 1 && (
        <div className="px-4 pb-3"><select value={businessId} onChange={(e) => setActiveId(e.target.value)} aria-label="Switch business" className="h-10 w-full rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-indigo-500">
          {me.memberships.map((m) => <option key={m.business.id} value={m.business.id} className="text-slate-900">{m.business.name}</option>)}</select></div>
      )}
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
        {NAV.filter((n) => role && n.roles.includes(role)).map((n, i, arr) => (
          <div key={n.to}>
            {n.group && n.group !== arr[i - 1]?.group && <p className="mb-1 mt-6 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">{n.group}</p>}
            <NavLink to={n.to} end={n.to === "/"} onClick={onNavigate}
              className={({ isActive }) => cn("mt-0.5 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                isActive ? "bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-lg shadow-indigo-900/40" : "text-slate-400 hover:bg-white/5 hover:text-white")}>
              <n.icon className="h-[18px] w-[18px]" />{n.to === "/investors" && role === "INVESTOR" ? "My investments" : n.label}
            </NavLink>
          </div>
        ))}
      </nav>
      <div className="border-t border-white/10 p-4">
        <button onClick={logout} className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 px-3 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"><LogOut className="h-4 w-4" />Log out</button>
      </div>
    </div>
  );
}

export default function Layout() {
  const [drawer, setDrawer] = useState(false); const { pathname } = useLocation(); const { membership } = useAuth();
  useEffect(() => setDrawer(false), [pathname]);
  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block"><Sidebar /></aside>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <motion.div className="absolute inset-0 bg-slate-900/50" onClick={() => setDrawer(false)} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            <motion.aside className="absolute inset-y-0 left-0 w-72 shadow-xl" initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ type: "tween", duration: 0.2 }}>
              <button onClick={() => setDrawer(false)} aria-label="Close menu" className="absolute right-3 top-4 z-10 rounded-lg p-2 text-slate-400 hover:text-white"><X className="h-5 w-5" /></button>
              <Sidebar onNavigate={() => setDrawer(false)} />
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/80 px-4 backdrop-blur-lg sm:px-8">
          <div className="flex items-center gap-3">
            <button onClick={() => setDrawer(true)} aria-label="Open menu" className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"><Menu className="h-5 w-5" /></button>
            <p className="text-sm font-medium text-slate-500">{membership?.business.name}</p>
          </div>
          <div className="flex items-center gap-1"><NotificationBell /><UserMenu /></div>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
          <motion.div key={pathname} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}><Outlet /></motion.div>
        </main>
      </div>
    </div>
  );
}
