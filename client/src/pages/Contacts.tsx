import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Skeleton, Tabs, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Contact { id: string; name: string; email: string | null; phone: string | null }

export default function Contacts() {
  const { businessId: b } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [tab, setTab] = useState<"customers" | "suppliers">("customers");
  const [open, setOpen] = useState(false); const [error, setError] = useState(""); const [f, setF] = useState({ name: "", email: "", phone: "" });
  const { data, isLoading } = useQuery({ queryKey: [tab, b], queryFn: () => api<Contact[]>(`/businesses/${b}/${tab}`) });
  const add = useMutation({
    mutationFn: () => api(`/businesses/${b}/${tab}`, { method: "POST", body: { name: f.name, email: f.email || undefined, phone: f.phone || undefined } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: [tab, b] }); setOpen(false); setF({ name: "", email: "", phone: "" }); toast(`${tab === "customers" ? "Customer" : "Supplier"} added`); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); add.mutate(); };
  const one = tab === "customers" ? "customer" : "supplier";

  return (
    <>
      <PageHeader title="Contacts" subtitle="The people and companies you buy from and sell to." actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add {one}</Button>} />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} items={[{ id: "customers", label: "Customers" }, { id: "suppliers", label: "Suppliers" }]} /></div>
      <Card>
        {isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : !data?.length ? <Empty title={`No ${tab} yet`} hint={tab === "customers" ? "Add customers to attach them to sales and invoices." : "Add suppliers to place purchase orders."} /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Name</th><th className={th}>Email</th><th className={th}>Phone</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{data.map((c) => <tr key={c.id} className="hover:bg-slate-50/60"><td className={`${td} font-medium text-slate-900`}>{c.name}</td><td className={td}>{c.email ?? "—"}</td><td className={td}>{c.phone ?? "—"}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title={`Add ${one}`}>
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Name"><Input required autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Email (optional)"><Input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Phone (optional)"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={add.isPending}>Save</Button></div>
        </form>
      </Modal>
    </>
  );
}
