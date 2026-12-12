import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { BASE, api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money, shortDate } from "../lib/utils";
import { Badge, Button, Card, Empty, PageHeader, Skeleton, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Invoice { id: string; number: string; status: "DRAFT" | "SENT" | "PAID" | "VOID"; total: string; issuedAt: string; dueAt: string | null; customer: { name: string } | null }
const tone = { DRAFT: "slate", SENT: "indigo", PAID: "green", VOID: "red" } as const;

export default function Invoices() {
  const { businessId: b, role, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const canEdit = role === "OWNER" || role === "MANAGER";
  const { data, isLoading } = useQuery({ queryKey: ["invoices", b], queryFn: () => api<Invoice[]>(`/businesses/${b}/invoices`) });
  const setStatus = useMutation({
    mutationFn: (v: { id: string; status: "SENT" | "PAID" | "VOID" }) => api(`/businesses/${b}/invoices/${v.id}/status`, { method: "PATCH", body: { status: v.status } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["invoices", b] }); toast("Invoice updated"); },
    onError: (e) => toast(e instanceof ApiError ? e.message : "Failed", "err"),
  });
  const overdue = (i: Invoice) => (i.status === "DRAFT" || i.status === "SENT") && i.dueAt && new Date(i.dueAt) < new Date();
  const outstanding = (data ?? []).filter((i) => i.status === "DRAFT" || i.status === "SENT").reduce((s, i) => s + Number(i.total), 0);

  return (
    <>
      <PageHeader title="Invoices" subtitle="Create invoices from the Sales page, then track payment here." />
      {!!data?.length && <Card className="mb-6 p-5"><p className="text-sm text-slate-500">Outstanding</p><p className="mt-1 text-2xl font-semibold tracking-tight">{money(outstanding, currency)}</p></Card>}
      <Card>
        {isLoading ? <div className="p-4"><Skeleton className="h-32" /></div> : !data?.length ? <Empty title="No invoices yet" hint="On the Sales page, click “Invoice” next to a completed sale." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Number</th><th className={th}>Customer</th><th className={th}>Issued</th><th className={th}>Due</th><th className={`${th} text-right`}>Total</th><th className={th}>Status</th><th className={th} /></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {data.map((i) => (
                <tr key={i.id} className="hover:bg-slate-50/60">
                  <td className={`${td} font-mono text-xs font-medium text-slate-900`}>{i.number}</td><td className={td}>{i.customer?.name ?? <span className="text-slate-400">Walk-in</span>}</td>
                  <td className={td}>{shortDate(i.issuedAt)}</td><td className={td}>{i.dueAt ? shortDate(i.dueAt) : "—"}</td>
                  <td className={`${td} text-right font-medium`}>{money(i.total, currency)}</td>
                  <td className={td}><div className="flex items-center gap-1.5"><Badge tone={tone[i.status]}>{i.status.toLowerCase()}</Badge>{overdue(i) && <Badge tone="amber">overdue</Badge>}</div></td>
                  <td className={`${td} text-right`}>
                    <div className="flex justify-end gap-2">
                      {canEdit && i.status === "DRAFT" && <Button size="sm" variant="secondary" onClick={() => setStatus.mutate({ id: i.id, status: "SENT" })}>Mark sent</Button>}
                      {canEdit && (i.status === "DRAFT" || i.status === "SENT") && <Button size="sm" onClick={() => setStatus.mutate({ id: i.id, status: "PAID" })}>Mark paid</Button>}
                      {canEdit && (i.status === "DRAFT" || i.status === "SENT") && <Button size="sm" variant="ghost" onClick={() => window.confirm("Void this invoice? This cannot be undone.") && setStatus.mutate({ id: i.id, status: "VOID" })}>Void</Button>}
                      <a href={`${BASE}/businesses/${b}/invoices/${i.id}/pdf`} target="_blank" rel="noreferrer" aria-label={`Download ${i.number}`}><Button size="sm" variant="secondary" type="button"><Download className="h-3.5 w-3.5" />PDF</Button></a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}
