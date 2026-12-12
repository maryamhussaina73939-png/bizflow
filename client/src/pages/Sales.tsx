import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Minus, Plus, Search, ShoppingCart, Trash2 } from "lucide-react";
import { BASE, api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { cn, money, shortDate } from "../lib/utils";
import { Button, Card, Empty, Input, PageHeader, Select, Skeleton, td, th } from "../components/ui";
import { useToast } from "../components/toast";
import ProductTile from "../components/ProductTile";
import type { Product } from "./Products";

interface Sale { id: string; total: string; createdAt: string; customer: { name: string } | null; items: { quantity: number; product: { name: string } }[] }

export default function Sales() {
  const { businessId: b, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [q, setQ] = useState(""); const [cart, setCart] = useState<Record<string, number>>({}); const [customerId, setCustomerId] = useState("");
  const products = useQuery({ queryKey: ["products", b], queryFn: () => api<Product[]>(`/businesses/${b}/products`) });
  const customers = useQuery({ queryKey: ["customers", b], queryFn: () => api<{ id: string; name: string }[]>(`/businesses/${b}/customers`) });
  const sales = useQuery({ queryKey: ["sales", b], queryFn: () => api<Sale[]>(`/businesses/${b}/sales`) });

  const byId = useMemo(() => new Map((products.data ?? []).map((p) => [p.id, p])), [products.data]);
  const lines = Object.entries(cart).map(([id, qty]) => ({ p: byId.get(id)!, qty })).filter((l) => l.p);
  const total = lines.reduce((s, l) => s + Number(l.p.price) * l.qty, 0);
  const shown = (products.data ?? []).filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase()));

  const add = (p: Product) => setCart((c) => ({ ...c, [p.id]: Math.min((c[p.id] ?? 0) + 1, p.stock) }));
  const setQty = (p: Product, n: number) => setCart((c) => { const x = { ...c }; if (n <= 0) delete x[p.id]; else x[p.id] = Math.min(n, p.stock); return x; });

  const checkout = useMutation({
    mutationFn: () => api(`/businesses/${b}/sales`, { method: "POST", body: { customerId: customerId || undefined, items: lines.map((l) => ({ productId: l.p.id, quantity: l.qty })) } }),
    onSuccess: () => { toast(`Sale completed: ${money(total, currency)}`); setCart({}); setCustomerId(""); ["products", "sales", "pnl", "monthly", "top"].forEach((k) => qc.invalidateQueries({ queryKey: [k, b] })); qc.invalidateQueries({ queryKey: ["pnl"] }); },
    onError: (e) => { toast(e instanceof ApiError ? e.message : "Sale failed", "err"); qc.invalidateQueries({ queryKey: ["products", b] }); },
  });

  async function openInvoice(saleId: string) {
    try {
      const base = `/businesses/${b}`;
      const list = await api<{ id: string; saleId: string | null }[]>(`${base}/invoices`);
      const inv = list.find((i) => i.saleId === saleId) ?? await api<{ id: string }>(`${base}/sales/${saleId}/invoice`, { method: "POST", body: {} });
      window.open(`${BASE}${base}/invoices/${inv.id}/pdf`, "_blank");
    } catch (e) { toast(e instanceof ApiError ? e.message : "Could not open invoice", "err"); }
  }

  return (
    <>
      <PageHeader title="Sales" subtitle="Ring up a sale. Stock updates the moment you complete it." />
      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <div className="border-b border-slate-100 p-4"><div className="relative max-w-xs"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input className="pl-9" placeholder="Search products" value={q} onChange={(e) => setQ(e.target.value)} /></div></div>
          {products.isLoading ? <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-24" />)}</div>
            : shown.length === 0 ? <Empty title="No products to sell" hint="Add products (and stock them) first." />
            : (
              <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((p) => {
                  const out = p.stock === 0; const inCart = cart[p.id] ?? 0;
                  return (
                    <button key={p.id} disabled={out || inCart >= p.stock} onClick={() => add(p)}
                      className={cn("rounded-xl border p-4 text-left transition", out ? "cursor-not-allowed border-slate-200 bg-slate-50 opacity-60" : "border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/40 hover:shadow-sm", inCart > 0 && "border-indigo-400 bg-indigo-50/60")}>
                      <ProductTile name={p.name} className="mb-3 h-12 w-12 text-2xl" /><p className="truncate font-medium">{p.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{out ? "Out of stock" : `${p.stock} in stock`}</p>
                      <div className="mt-3 flex items-center justify-between"><span className="font-semibold">{money(p.price, currency)}</span>{inCart > 0 && <span className="rounded-full bg-indigo-600 px-2 py-0.5 text-xs font-medium text-white">{inCart}</span>}</div>
                    </button>
                  );
                })}
              </div>
            )}
        </Card>

        <Card className="h-fit p-5 xl:sticky xl:top-24">
          <h2 className="mb-4 flex items-center gap-2 font-semibold"><ShoppingCart className="h-4 w-4" />Current sale</h2>
          {lines.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">Tap a product to add it.</p> : (
            <ul className="divide-y divide-slate-100">
              {lines.map(({ p, qty }) => (
                <li key={p.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{p.name}</p><p className="text-xs text-slate-500">{money(p.price, currency)} each</p></div>
                  <div className="flex items-center gap-1">
                    <button aria-label="Decrease" onClick={() => setQty(p, qty - 1)} className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50"><Minus className="h-3.5 w-3.5" /></button>
                    <span className="w-7 text-center text-sm font-medium">{qty}</span>
                    <button aria-label="Increase" disabled={qty >= p.stock} onClick={() => setQty(p, qty + 1)} className="rounded-lg border border-slate-200 p-1 hover:bg-slate-50 disabled:opacity-40"><Plus className="h-3.5 w-3.5" /></button>
                  </div>
                  <button aria-label="Remove" onClick={() => setQty(p, 0)} className="text-slate-400 hover:text-rose-500"><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 space-y-4 border-t border-slate-100 pt-4">
            <Select value={customerId} onChange={(e) => setCustomerId(e.target.value)} aria-label="Customer"><option value="">Walk-in customer</option>{customers.data?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            <div className="flex items-center justify-between"><span className="text-slate-500">Total</span><span className="text-2xl font-semibold tracking-tight">{money(total, currency)}</span></div>
            <Button className="w-full" disabled={!lines.length} loading={checkout.isPending} onClick={() => checkout.mutate()}>Complete sale</Button>
          </div>
        </Card>
      </div>

      <h2 className="mb-3 mt-10 text-lg font-semibold">Recent sales</h2>
      <Card>
        {sales.isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : !sales.data?.length ? <Empty title="No sales yet" hint="Completed sales appear here." /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px]">
              <thead className="bg-slate-50/60"><tr><th className={th}>Date</th><th className={th}>Customer</th><th className={th}>Items</th><th className={`${th} text-right`}>Total</th><th className={th} /></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {sales.data.slice(0, 15).map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/60">
                    <td className={td}>{shortDate(s.createdAt)}</td>
                    <td className={td}>{s.customer?.name ?? <span className="text-slate-400">Walk-in</span>}</td>
                    <td className={`${td} max-w-xs truncate`}>{s.items.map((i) => `${i.quantity}× ${i.product.name}`).join(", ")}</td>
                    <td className={`${td} text-right font-medium`}>{money(s.total, currency)}</td>
                    <td className={`${td} text-right`}><Button size="sm" variant="secondary" onClick={() => openInvoice(s.id)}><FileText className="h-3.5 w-3.5" />Invoice</Button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
