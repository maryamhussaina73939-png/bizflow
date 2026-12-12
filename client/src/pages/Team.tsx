import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { Badge, Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, Tabs, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Member { id: string; role: string; user: { id: string; name: string; email: string } }
interface Log { id: string; action: string; entity: string; entityId: string | null; userId: string | null; createdAt: string; meta: Record<string, unknown> | null }

export default function Team() {
  const { businessId: b, me } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [tab, setTab] = useState<"members" | "audit">("members"); const [open, setOpen] = useState(false); const [error, setError] = useState("");
  const [f, setF] = useState({ email: "", role: "EMPLOYEE" });
  const members = useQuery({ queryKey: ["members", b], queryFn: () => api<Member[]>(`/businesses/${b}/members`) });
  const logs = useQuery({ queryKey: ["audit", b], enabled: tab === "audit", queryFn: () => api<Log[]>(`/businesses/${b}/audit-logs`) });
  const nameOf = (id: string | null) => members.data?.find((m) => m.user.id === id)?.user.name ?? (id ? "Unknown" : "System");
  const add = useMutation({
    mutationFn: () => api(`/businesses/${b}/members`, { method: "POST", body: f }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["members", b] }); setOpen(false); setF({ email: "", role: "EMPLOYEE" }); toast("Member saved"); },
    onError: (e) => setError(e instanceof ApiError ? e.message : "Failed"),
  });
  const submit = (e: FormEvent) => { e.preventDefault(); setError(""); add.mutate(); };

  return (
    <>
      <PageHeader title="Team & audit" subtitle="Who can access this business, and a record of what they did."
        actions={tab === "members" ? <Button onClick={() => { setError(""); setOpen(true); }}><UserPlus className="h-4 w-4" />Add member</Button> : undefined} />
      <div className="mb-4"><Tabs value={tab} onChange={setTab} items={[{ id: "members", label: "Members" }, { id: "audit", label: "Audit log" }]} /></div>
      <Card>
        {tab === "members" ? (members.isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px]"><thead className="bg-slate-50/60"><tr><th className={th}>Name</th><th className={th}>Email</th><th className={th}>Role</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{members.data?.map((m) => <tr key={m.id}><td className={`${td} font-medium text-slate-900`}>{m.user.name}{m.user.id === me?.id && <span className="ml-2 text-xs text-slate-400">(you)</span>}</td><td className={td}>{m.user.email}</td><td className={td}><Badge tone={m.role === "OWNER" ? "indigo" : "slate"}>{m.role.toLowerCase()}</Badge></td></tr>)}</tbody></table></div>
        )) : logs.isLoading ? <div className="p-4"><Skeleton className="h-32" /></div> : !logs.data?.length ? <Empty title="No activity yet" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[640px]"><thead className="bg-slate-50/60"><tr><th className={th}>When</th><th className={th}>Who</th><th className={th}>Action</th><th className={th}>Record</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{logs.data.map((l) => <tr key={l.id} className="hover:bg-slate-50/60"><td className={`${td} whitespace-nowrap text-slate-500`}>{new Date(l.createdAt).toLocaleString()}</td><td className={td}>{nameOf(l.userId)}</td><td className={td}><Badge>{l.action.toLowerCase().replace(/_/g, " ")}</Badge></td><td className={td}>{l.entity}</td></tr>)}</tbody></table></div>
        )}
      </Card>
      <Modal open={open} onClose={() => setOpen(false)} title="Add or update member">
        <form onSubmit={submit} className="space-y-4">{error && <ErrorBox message={error} />}
          <Field label="Email" hint="They must have registered a BizFlow account first."><Input required autoFocus type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          <Field label="Role"><Select value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="MANAGER">Manager: products, purchasing, expenses, reports</option><option value="EMPLOYEE">Employee: sales and products</option><option value="INVESTOR">Investor: reports and own returns</option></Select></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" loading={add.isPending}>Save</Button></div></form>
      </Modal>
    </>
  );
}
