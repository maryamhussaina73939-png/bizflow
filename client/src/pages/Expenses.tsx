import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money, shortDate } from "../lib/utils";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Expense { id: string; category: string; description: string | null; amount: string; incurredAt: string }
const CATS = ["Rent", "Utilities", "Marketing", "Supplies", "Transport", "Maintenance", "Software", "Other"];
const today = () => new Date().toISOString().slice(0, 10);

export default function Expenses() {
  const { businessId: b, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [open, setOpen] = useState(false); const [error, setError] = useState("");
  const [f, setF] = useState({ category: "Rent", description: "", amount: "", incurredAt: today() });
  const { data, isLoading } = useQuery({ queryKey: ["expenses", b], queryFn: () => api<Expense[]>(`/businesses/${b}/expenses`) });
  const add = useMutation({
    mutationFn: () => api(`/businesses/${b}/expenses`, { method: "POST", body: { category: f.category, description: f.description || undefined, amount: Number(f.amount), incurredAt: new Date(f.incurredAt).toISOString() } }),
    onSuccess: () => { ["expenses", "monthly"].forEach((k) => qc.invalidateQueries({ queryKey: [k, b] })); qc.invalidateQueries({ queryKey: ["pnl"] }); setOpen(false); setF({ category: "Rent", description: "", amount: "", incurredAt: today() }); toast("Expense recorded"); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const total = (data ?? []).reduce((s, e) => s + Number(e.amount), 0);
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); add.mutate(); };

  return (
    <>
      <PageHeader title="Expenses" subtitle="Everything the business spends, in one list." actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add expense</Button>} />
      <Card className="mb-6 p-5"><p className="text-sm text-slate-500">Total shown</p><p className="mt-1 text-2xl font-semibold tracking-tight">{money(total, currency)}</p></Card>
      <Card>
        {isLoading ? <div className="p-4"><Skeleton className="h-32" /></div> : !data?.length ? <Empty title="No expenses yet" hint="Record rent, utilities and other costs so profit is accurate." action={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" />Add expense</Button>} /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px]">
              <thead className="bg-slate-50/60"><tr><th className={th}>Date</th><th className={th}>Category</th><th className={th}>Description</th><th className={`${th} text-right`}>Amount</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {data.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/60">
                    <td className={td}>{shortDate(e.incurredAt)}</td><td className={td}><Badge>{e.category}</Badge></td>
                    <td className={`${td} text-slate-500`}>{e.description ?? "—"}</td><td className={`${td} text-right font-medium`}>{money(e.amount, currency)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add expense">
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Category"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATS.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Amount"><Input required type="number" min="0.01" step="0.01" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus /></Field>
            <Field label="Date"><Input required type="date" value={f.incurredAt} max={today()} onChange={(e) => setF({ ...f, incurredAt: e.target.value })} /></Field>
          </div>
          <Field label="Note (optional)"><Input value={f.description} maxLength={200} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          <div className="flex justify-end gap-2 pt-1"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={add.isPending}>Save expense</Button></div>
        </form>
      </Modal>
    </>
  );
}
