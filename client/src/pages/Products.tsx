import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Search, SlidersHorizontal } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money } from "../lib/utils";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Skeleton, td, th } from "../components/ui";
import { useToast } from "../components/toast";
import ProductTile from "../components/ProductTile";

export interface Product { id: string; sku: string; name: string; price: string; cost: string; stock: number; reorderLevel: number }
const blankAdj = { quantity: "", note: "" };
const blank = { sku: "", name: "", price: "", cost: "", reorderLevel: "5" };

export default function Products() {
  const { businessId: b, role, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const canEdit = role === "OWNER" || role === "MANAGER";
  const [q, setQ] = useState(""); const [open, setOpen] = useState(false); const [f, setF] = useState(blank); const [error, setError] = useState("");
  const { data, isLoading, error: loadErr } = useQuery({ queryKey: ["products", b], queryFn: () => api<Product[]>(`/businesses/${b}/products`) });
  const create = useMutation({
    mutationFn: () => api(`/businesses/${b}/products`, { method: "POST", body: { ...f, price: Number(f.price), cost: Number(f.cost), reorderLevel: Number(f.reorderLevel) } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products", b] }); setOpen(false); setF(blank); toast("Product added"); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const [adj, setAdj] = useState<Product | null>(null); const [a, setA] = useState(blankAdj); const [adjErr, setAdjErr] = useState("");
  const adjust = useMutation({
    mutationFn: () => api(`/businesses/${b}/products/${adj!.id}/adjust`, { method: "POST", body: { quantity: Number(a.quantity), note: a.note || undefined } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["products", b] }); setAdj(null); setA(blankAdj); toast("Stock updated"); },
    onError: (e) => setAdjErr(e instanceof ApiError ? e.message : "Failed"),
  });
  const rows = (data ?? []).filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(q.toLowerCase()));
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); create.mutate(); };
  const set = (k: keyof typeof blank) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Products" subtitle="Your catalog and live stock levels."
        actions={canEdit ? <Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add product</Button> : undefined} />
      <Card>
        <div className="border-b border-slate-100 p-4">
          <div className="relative max-w-xs"><Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" /><Input className="pl-9" placeholder="Search name or SKU" value={q} onChange={(e) => setQ(e.target.value)} /></div>
        </div>
        {loadErr ? <div className="p-6"><ErrorBox message={(loadErr as Error).message} /></div>
          : isLoading ? <div className="space-y-3 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
          : rows.length === 0 ? <Empty title={data?.length ? "No matches" : "No products yet"} hint={data?.length ? "Try a different search." : "Add your first product to start selling."} action={canEdit && !data?.length ? <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add product</Button> : undefined} />
          : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead className="bg-slate-50/60"><tr><th className={th}>Product</th><th className={th}>SKU</th><th className={`${th} text-right`}>Price</th>{canEdit && <th className={`${th} text-right`}>Cost</th>}<th className={`${th} text-right`}>Stock</th>{canEdit && <th className={th} />}</tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className={`${td} font-medium text-slate-900`}><div className="flex items-center gap-3"><ProductTile name={p.name} className="h-9 w-9 text-lg" />{p.name}</div></td>
                      <td className={`${td} font-mono text-xs text-slate-500`}>{p.sku}</td>
                      <td className={`${td} text-right`}>{money(p.price, currency)}</td>
                      {canEdit && <td className={`${td} text-right text-slate-500`}>{money(p.cost, currency)}</td>}
                      <td className={`${td} text-right`}><Badge tone={p.stock === 0 ? "red" : p.stock <= p.reorderLevel ? "amber" : "green"}>{p.stock}</Badge></td>
                      {canEdit && <td className={`${td} text-right`}><Button size="sm" variant="ghost" onClick={() => { setAdjErr(""); setAdj(p); }}><SlidersHorizontal className="h-3.5 w-3.5" />Adjust</Button></td>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add product">
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Name"><Input required value={f.name} onChange={set("name")} autoFocus /></Field>
          <Field label="SKU" hint="A unique code for this product."><Input required value={f.sku} onChange={set("sku")} /></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Selling price"><Input required type="number" min="0" step="0.01" value={f.price} onChange={set("price")} /></Field>
            <Field label="Unit cost"><Input required type="number" min="0" step="0.01" value={f.cost} onChange={set("cost")} /></Field>
          </div>
          <Field label="Low-stock alert at" hint="Warn when stock falls to this number."><Input required type="number" min="0" step="1" value={f.reorderLevel} onChange={set("reorderLevel")} /></Field>
          <p className="text-xs text-slate-500">Stock starts at 0. Add stock with “Adjust” or by receiving a purchase order.</p>
          <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={create.isPending}>Save product</Button></div>
        </form>
      </Modal>
      <Modal open={!!adj} onClose={() => setAdj(null)} title={`Adjust stock: ${adj?.name ?? ""}`}>
        <form onSubmit={(e) => { e.preventDefault(); setAdjErr(""); adjust.mutate(); }} className="space-y-4">
          {adjErr && <ErrorBox message={adjErr} />}
          <p className="text-sm text-slate-500">Currently <b>{adj?.stock}</b> in stock. Use a positive number to add and a negative number to remove (damage, loss, count correction).</p>
          <Field label="Change"><Input required autoFocus type="number" step="1" value={a.quantity} onChange={(e) => setA({ ...a, quantity: e.target.value })} placeholder="e.g. 20 or -3" /></Field>
          <Field label="Reason (optional)"><Input maxLength={200} value={a.note} onChange={(e) => setA({ ...a, note: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setAdj(null)}>Cancel</Button><Button type="submit" loading={adjust.isPending} disabled={!Number(a.quantity)}>Update stock</Button></div>
        </form>
      </Modal>
    </>
  );
}
