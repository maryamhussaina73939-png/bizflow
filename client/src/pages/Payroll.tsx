import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Play } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money, shortDate } from "../lib/utils";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Skeleton, StatCard, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Employee { id: string; name: string; position: string; monthlySalary: string; active: boolean }
interface Salary { id: string; amount: string; period: string; paidAt: string; employee: { name: string; position: string } }
const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function Payroll() {
  const { businessId: b, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [period, setPeriod] = useState(thisMonth()); const [open, setOpen] = useState(false); const [error, setError] = useState("");
  const [f, setF] = useState({ name: "", position: "", monthlySalary: "" });
  const emps = useQuery({ queryKey: ["employees", b], queryFn: () => api<Employee[]>(`/businesses/${b}/employees`) });
  const paid = useQuery({ queryKey: ["salaries", b, period], enabled: !!period, queryFn: () => api<Salary[]>(`/businesses/${b}/salaries?period=${period}`) });
  const monthly = (emps.data ?? []).filter((e) => e.active).reduce((s, e) => s + Number(e.monthlySalary), 0);

  const add = useMutation({
    mutationFn: () => api(`/businesses/${b}/employees`, { method: "POST", body: { ...f, monthlySalary: Number(f.monthlySalary) } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["employees", b] }); setOpen(false); setF({ name: "", position: "", monthlySalary: "" }); toast("Employee added"); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const toggle = useMutation({
    mutationFn: (e: Employee) => api(`/businesses/${b}/employees/${e.id}`, { method: "PATCH", body: { active: !e.active } }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["employees", b] }), onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", "err"),
  });
  const run = useMutation({
    mutationFn: () => api<{ paid: number; skipped: number }>(`/businesses/${b}/payroll/run`, { method: "POST", body: { period } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["salaries", b] }); qc.invalidateQueries({ queryKey: ["pnl"] }); toast(r.paid ? `Paid ${r.paid} employee${r.paid > 1 ? "s" : ""}${r.skipped ? ` (${r.skipped} already paid)` : ""}` : "Everyone was already paid for this month"); },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", "err"),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); add.mutate(); };

  return (
    <>
      <PageHeader title="Payroll" subtitle="Employees and monthly salary payments. Visible to owners only." actions={<Button onClick={() => { setError(""); setOpen(true); }}><Plus className="h-4 w-4" />Add employee</Button>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Active employees" value={String((emps.data ?? []).filter((e) => e.active).length)} />
        <StatCard label="Monthly payroll" value={money(monthly, currency)} />
        <StatCard label={`Paid for ${period}`} value={money((paid.data ?? []).reduce((s, x) => s + Number(x.amount), 0), currency)} />
      </div>
      <Card className="mb-6">
        {emps.isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : !emps.data?.length ? <Empty title="No employees yet" hint="Add your team to run payroll." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[560px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Name</th><th className={th}>Position</th><th className={`${th} text-right`}>Monthly salary</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-slate-100">{emps.data.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50/60"><td className={`${td} font-medium text-slate-900`}>{e.name}</td><td className={td}>{e.position}</td><td className={`${td} text-right`}>{money(e.monthlySalary, currency)}</td>
                <td className={td}><Badge tone={e.active ? "green" : "slate"}>{e.active ? "active" : "inactive"}</Badge></td>
                <td className={`${td} text-right`}><Button size="sm" variant="ghost" onClick={() => toggle.mutate(e)}>{e.active ? "Deactivate" : "Reactivate"}</Button></td></tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>

      <Card className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div><h2 className="font-semibold">Run payroll</h2><p className="text-sm text-slate-500">Pays every active employee once for the month. Already-paid employees are skipped.</p></div>
          <div className="flex items-end gap-2"><Field label="Month"><Input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="w-40" /></Field>
            <Button loading={run.isPending} disabled={!period || !(emps.data ?? []).some((e) => e.active)} onClick={() => window.confirm(`Pay all active employees for ${period}?`) && run.mutate()}><Play className="h-4 w-4" />Run payroll</Button></div>
        </div>
        {!!paid.data?.length && (
          <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[480px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Employee</th><th className={th}>Paid on</th><th className={`${th} text-right`}>Amount</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{paid.data.map((s) => <tr key={s.id}><td className={td}>{s.employee.name}</td><td className={td}>{shortDate(s.paidAt)}</td><td className={`${td} text-right font-medium`}>{money(s.amount, currency)}</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>

      <Modal open={open} onClose={() => setOpen(false)} title="Add employee">
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Full name"><Input required autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Position"><Input required value={f.position} onChange={(e) => setF({ ...f, position: e.target.value })} /></Field>
          <Field label="Monthly salary"><Input required type="number" min="0.01" step="0.01" value={f.monthlySalary} onChange={(e) => setF({ ...f, monthlySalary: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={add.isPending}>Save</Button></div>
        </form>
      </Modal>
    </>
  );
}
