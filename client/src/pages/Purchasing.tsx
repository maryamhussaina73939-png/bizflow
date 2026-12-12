import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PackageCheck, Plus, Trash2, X } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money, shortDate } from "../lib/utils";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, td, th } from "../components/ui";
import { useToast } from "../components/toast";
import type { Product } from "./Products";

interface PO { id: string; status: "DRAFT" | "ORDERED" | "RECEIVED" | "CANCELLED"; createdAt: string; supplier: { name: string }; items: { productId: string; quantity: number; unitCost: string }[] }
const tone = { DRAFT: "slate", ORDERED: "indigo", RECEIVED: "green", CANCELLED: "red" } as const;
type Line = { productId: string; quantity: string; unitCost: string };

export default function Purchasing() {
  const { businessId: b, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [open, setOpen] = useState(false); const [error, setError] = useState("");
  const [supplierId, setSupplierId] = useState(""); const [lines, setLines] = useState<Line[]>([{ productId: "", quantity: "1", unitCost: "" }]);
  const pos = useQuery({ queryKey: ["pos", b], queryFn: () => api<PO[]>(`/businesses/${b}/purchase-orders`) });
  const suppliers = useQuery({ queryKey: ["suppliers", b], queryFn: () => api<{ id: string; name: string }[]>(`/businesses/${b}/suppliers`) });
  const products = useQuery({ queryKey: ["products", b], queryFn: () => api<Product[]>(`/businesses/${b}/products`) });
  const name = (id: string) => products.data?.find((p) => p.id === id)?.name ?? "Unknown product";
  const refresh = () => { qc.invalidateQueries({ queryKey: ["pos", b] }); qc.invalidateQueries({ queryKey: ["products", b] }); };

  const create = useMutation({
    mutationFn: () => api(`/businesses/${b}/purchase-orders`, { method: "POST", body: { supplierId, items: lines.map((l) => ({ productId: l.productId, quantity: Number(l.quantity), unitCost: Number(l.unitCost) })) } }),
    onSuccess: () => { refresh(); setOpen(false); setSupplierId(""); setLines([{ productId: "", quantity: "1", unitCost: "" }]); toast("Purchase order placed"); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const act = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: "receive" | "cancel" }) => api(`/businesses/${b}/purchase-orders/${id}/${kind}`, { method: "POST" }),
    onSuccess: (_d, v) => { refresh(); toast(v.kind === "receive" ? "Stock received and added to inventory" : "Order cancelled"); },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", "err"),
  });
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); if (new Set(lines.map((l) => l.productId)).size !== lines.length) return setError("Each product can only appear once."); create.mutate(); };
  const total = (po: PO) => po.items.reduce((s, i) => s + i.quantity * Number(i.unitCost), 0);

  return (
    <>
      <PageHeader title="Purchasing" subtitle="Order stock from suppliers and receive it into inventory." actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />New order</Button>} />
      <Card>
        {pos.isLoading ? <div className="p-4"><Skeleton className="h-32" /></div> : !pos.data?.length ? <Empty title="No purchase orders" hint="Create an order, then mark it received to add stock to your products." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />New order</Button>} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Date</th><th className={th}>Supplier</th><th className={th}>Items</th><th className={`${th} text-right`}>Total</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {pos.data.map((po) => (
                <tr key={po.id} className="hover:bg-slate-50/60">
                  <td className={td}>{shortDate(po.createdAt)}</td><td className={`${td} font-medium text-slate-900`}>{po.supplier.name}</td>
                  <td className={`${td} max-w-xs truncate`}>{po.items.map((i) => `${i.quantity}× ${name(i.productId)}`).join(", ")}</td>
                  <td className={`${td} text-right`}>{money(total(po), currency)}</td><td className={td}><Badge tone={tone[po.status]}>{po.status.toLowerCase()}</Badge></td>
                  <td className={`${td} text-right`}>
                    {(po.status === "ORDERED" || po.status === "DRAFT") && (
                      <div className="flex justify-end gap-2">
                        <Button size="sm" loading={act.isPending && act.variables?.id === po.id && act.variables.kind === "receive"} onClick={() => window.confirm("Mark as received and add this stock to inventory?") && act.mutate({ id: po.id, kind: "receive" })}><PackageCheck className="h-3.5 w-3.5" />Receive</Button>
                        <Button size="sm" variant="ghost" onClick={() => window.confirm("Cancel this order?") && act.mutate({ id: po.id, kind: "cancel" })}>Cancel</Button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="New purchase order">
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          {suppliers.data && !suppliers.data.length && <ErrorBox message="You have no suppliers yet. Add one in Contacts first." />}
          <Field label="Supplier"><Select required value={supplierId} onChange={(e) => setSupplierId(e.target.value)}><option value="">Select supplier…</option>{suppliers.data?.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
          <div className="space-y-3">
            <span className="text-sm font-medium text-slate-700">Items</span>
            {lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[1fr_72px_88px_auto] items-center gap-2">
                <Select required aria-label="Product" value={l.productId} onChange={(e) => setLine(i, { productId: e.target.value, unitCost: products.data?.find((p) => p.id === e.target.value)?.cost ?? "" })}>
                  <option value="">Product…</option>{products.data?.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</Select>
                <Input required aria-label="Quantity" type="number" min="1" step="1" value={l.quantity} onChange={(e) => setLine(i, { quantity: e.target.value })} />
                <Input required aria-label="Unit cost" type="number" min="0.01" step="0.01" placeholder="Cost" value={l.unitCost} onChange={(e) => setLine(i, { unitCost: e.target.value })} />
                <button type="button" aria-label="Remove line" disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))} className="p-1 text-slate-400 hover:text-rose-500 disabled:opacity-30"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
            <Button type="button" size="sm" variant="secondary" onClick={() => setLines((ls) => [...ls, { productId: "", quantity: "1", unitCost: "" }])}><Plus className="h-3.5 w-3.5" />Add item</Button>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <span className="text-sm text-slate-500">Total <b className="ml-1 text-slate-900">{money(lines.reduce((s, l) => s + Number(l.quantity || 0) * Number(l.unitCost || 0), 0), currency)}</b></span>
            <div className="flex gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}><X className="h-4 w-4" />Close</Button><Button type="submit" loading={create.isPending}>Place order</Button></div>
          </div>
        </form>
      </Modal>
    </>
  );
}
