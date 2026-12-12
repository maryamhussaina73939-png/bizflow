import { ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertTriangle, ArrowRight, DollarSign, Percent, TrendingUp, Wallet } from "lucide-react";
import { api } from "../lib/api";
import { useAuth } from "../auth";
import { cn, money, monthLabel } from "../lib/utils";
import { Badge, Card, Skeleton } from "../components/ui";
import CountUp from "../components/CountUp";

interface Pnl { revenue: number; cogs: number; grossProfit: number; expenses: number; salaries: number; netProfit: number; margin: number }
interface Product { id: string; name: string; sku: string; stock: number; reorderLevel: number }

function Kpi({ label, num, fmt, icon, tone, loading }: { label: string; num: number; fmt: (n: number) => string; icon: ReactNode; tone: string; loading: boolean }) {
  return (
    <Card className="p-5 transition duration-200 hover:-translate-y-0.5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <div className={cn("grid h-9 w-9 place-items-center rounded-xl", tone)}>{icon}</div>
      </div>
      {loading ? <Skeleton className="mt-3 h-8 w-32" /> : <p className="mt-3 text-2xl font-semibold tracking-tight"><CountUp value={num} format={fmt} /></p>}
    </Card>
  );
}

export default function Dashboard() {
  const { me, role, membership, businessId: b, currency } = useAuth();
  const canReports = role !== "EMPLOYEE";
  const canOps = role !== "INVESTOR";
  const from = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString();
  const pnl = useQuery({ queryKey: ["pnl", b, from], enabled: canReports, queryFn: () => api<Pnl>(`/businesses/${b}/reports/pnl?from=${encodeURIComponent(from)}`) });
  const monthly = useQuery({ queryKey: ["monthly", b], enabled: canReports, queryFn: () => api<{ month: string; revenue: number; expenses: number }[]>(`/businesses/${b}/reports/monthly`) });
  const top = useQuery({ queryKey: ["top", b], enabled: canReports, queryFn: () => api<{ name: string; units: number; revenue: number }[]>(`/businesses/${b}/reports/top-products`) });
  const low = useQuery({ queryKey: ["products", b, "low"], enabled: canOps, queryFn: () => api<Product[]>(`/businesses/${b}/products?lowStock=true`) });
  const h = new Date().getHours();
  const greet = h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  const p = pnl.data;

  return (
    <>
      <div className="relative mb-8 overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-700 p-7 text-white shadow-lg shadow-indigo-500/20 sm:p-9">
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" /><div className="pointer-events-none absolute -bottom-20 left-1/3 h-56 w-56 rounded-full bg-fuchsia-400/20 blur-3xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm text-indigo-200">{new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}</p>
            <h1 className="mt-1 text-3xl font-semibold tracking-tight">{greet}, {me?.name.split(" ")[0]} 👋</h1>
            <p className="mt-2 max-w-md text-indigo-100">Here's how {membership?.business.name ?? "your business"} is doing this month.</p>
          </div>
          {canOps && <Link to="/sales" className="inline-flex h-10 items-center rounded-xl bg-white px-5 text-sm font-semibold text-indigo-700 shadow transition hover:bg-indigo-50">New sale</Link>}
        </div>
      </div>

      {canReports && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Revenue" loading={pnl.isLoading} num={p?.revenue ?? 0} fmt={(n) => money(n, currency)} icon={<DollarSign className="h-[18px] w-[18px] text-indigo-600" />} tone="bg-indigo-50" />
            <Kpi label="Net profit" loading={pnl.isLoading} num={p?.netProfit ?? 0} fmt={(n) => money(n, currency)} icon={<TrendingUp className="h-[18px] w-[18px] text-emerald-600" />} tone="bg-emerald-50" />
            <Kpi label="Expenses + salaries" loading={pnl.isLoading} num={(p?.expenses ?? 0) + (p?.salaries ?? 0)} fmt={(n) => money(n, currency)} icon={<Wallet className="h-[18px] w-[18px] text-amber-600" />} tone="bg-amber-50" />
            <Kpi label="Profit margin" loading={pnl.isLoading} num={p?.margin ?? 0} fmt={(n) => `${n.toFixed(1)}%`} icon={<Percent className="h-[18px] w-[18px] text-violet-600" />} tone="bg-violet-50" />
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-3">
            <Card className="p-6 lg:col-span-2">
              <div className="mb-4 flex items-center justify-between">
                <div><h2 className="font-semibold">Revenue vs expenses</h2><p className="text-sm text-slate-500">Last 12 months</p></div>
                <div className="flex gap-4 text-xs text-slate-500">
                  <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-indigo-500" />Revenue</span>
                  <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amber-400" />Expenses</span>
                </div>
              </div>
              {monthly.isLoading ? <Skeleton className="h-72" /> : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={monthly.data} margin={{ left: -12, right: 4, top: 8 }}>
                      <defs>
                        <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6366f1" stopOpacity={0.3} /><stop offset="100%" stopColor="#6366f1" stopOpacity={0} /></linearGradient>
                        <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#fbbf24" stopOpacity={0.3} /><stop offset="100%" stopColor="#fbbf24" stopOpacity={0} /></linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="month" tickFormatter={monthLabel} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#64748b" }} />
                      <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: "#64748b" }} tickFormatter={(v: number) => (v >= 1000 ? `${v / 1000}k` : String(v))} />
                      <Tooltip formatter={(v) => money(Number(v), currency)} labelFormatter={(l) => monthLabel(String(l))} contentStyle={{ borderRadius: 12, border: "1px solid #e2e8f0", fontSize: 13 }} />
                      <Area type="monotone" dataKey="revenue" name="Revenue" stroke="#6366f1" strokeWidth={2.5} fill="url(#gRev)" />
                      <Area type="monotone" dataKey="expenses" name="Expenses" stroke="#fbbf24" strokeWidth={2.5} fill="url(#gExp)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card className="p-6">
              <h2 className="font-semibold">Top products</h2><p className="mb-4 text-sm text-slate-500">By revenue, all time</p>
              {top.isLoading ? <Skeleton className="h-48" /> : top.data?.length ? (
                <ul className="space-y-4">
                  {top.data.map((t, i) => (
                    <li key={t.name} className="flex items-center gap-3">
                      <span className="grid h-7 w-7 place-items-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">{i + 1}</span>
                      <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{t.name}</p><p className="text-xs text-slate-500">{t.units} sold</p></div>
                      <span className="text-sm font-semibold">{money(t.revenue, currency)}</span>
                    </li>
                  ))}
                </ul>
              ) : <p className="py-10 text-center text-sm text-slate-500">No sales yet. Your best sellers will show up here.</p>}
            </Card>
          </div>
        </>
      )}

      {canOps && (
        <Card className="mt-6 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold"><AlertTriangle className="h-4 w-4 text-amber-500" />Low stock</h2>
            <Link to="/products" className="flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">All products <ArrowRight className="h-4 w-4" /></Link>
          </div>
          {low.isLoading ? <Skeleton className="h-16" /> : low.data?.length ? (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {low.data.slice(0, 6).map((p) => (
                <div key={p.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3">
                  <div className="min-w-0"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-slate-500">{p.sku}</p></div>
                  <Badge tone={p.stock === 0 ? "red" : "amber"}>{p.stock === 0 ? "Out of stock" : `${p.stock} left`}</Badge>
                </div>
              ))}
            </div>
          ) : <p className="text-sm text-slate-500">Everything is well stocked. 🎉</p>}
        </Card>
      )}
    </>
  );
}
