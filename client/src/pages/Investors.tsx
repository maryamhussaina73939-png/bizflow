import { FormEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coins, Plus } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { money, shortDate } from "../lib/utils";
import { Button, Card, Empty, ErrorBox, Field, Input, Modal, PageHeader, Select, Skeleton, StatCard, td, th } from "../components/ui";
import { useToast } from "../components/toast";

interface Investor { id: string; name: string; email: string | null; invested: string; ownershipPct: string }
interface Dist { id: string; period: string; amount: string; createdAt: string; investor: { name: string } }
interface Result { period: string; netProfit: string; distributed: string; shares: { investor: string; amount: string }[] }
interface Mine { id: string; name: string; investments: { id: string; amount: string; investedAt: string }[]; distributions: { id: string; period: string; amount: string }[] }
const lastMonth = () => { const d = new Date(); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); };

function MyInvestments() {
  const { businessId: b, currency } = useAuth();
  const { data, isLoading } = useQuery({ queryKey: ["mine", b], queryFn: () => api<Mine[]>(`/businesses/${b}/my-investments`) });
  const invested = (data ?? []).flatMap((i) => i.investments).reduce((s, x) => s + Number(x.amount), 0);
  const received = (data ?? []).flatMap((i) => i.distributions).reduce((s, x) => s + Number(x.amount), 0);
  const dists = (data ?? []).flatMap((i) => i.distributions);
  return (
    <>
      <PageHeader title="My investments" subtitle="Your capital and the profit paid out to you." />
      {isLoading ? <Skeleton className="h-40" /> : !data?.length ? (
        <Card><Empty title="No investor record found" hint="Ask the business owner to add you as an investor using the same email you signed up with." /></Card>
      ) : (
        <>
          <div className="mb-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Capital invested" value={money(invested, currency)} /><StatCard label="Profit received" value={money(received, currency)} />
            <StatCard label="Return" value={invested ? `${((received / invested) * 100).toFixed(1)}%` : "—"} />
          </div>
          <Card>{!dists.length ? <Empty title="No payouts yet" hint="Profit distributions will appear here." /> : (
            <table className="w-full"><thead className="bg-slate-50/60"><tr><th className={th}>Period</th><th className={`${th} text-right`}>Amount</th></tr></thead>
              <tbody className="divide-y divide-slate-100">{dists.map((d) => <tr key={d.id}><td className={td}>{d.period}</td><td className={`${td} text-right font-medium`}>{money(d.amount, currency)}</td></tr>)}</tbody></table>
          )}</Card>
        </>
      )}
    </>
  );
}

function OwnerView() {
  const { businessId: b, currency } = useAuth(); const qc = useQueryClient(); const toast = useToast();
  const [modal, setModal] = useState<"" | "investor" | "invest" | "dist">(""); const [error, setError] = useState(""); const [result, setResult] = useState<Result | null>(null);
  const [inv, setInv] = useState({ name: "", email: "" }); const [put, setPut] = useState({ investorId: "", amount: "" }); const [d, setD] = useState({ period: lastMonth(), percent: "100" });
  const investors = useQuery({ queryKey: ["investors", b], queryFn: () => api<Investor[]>(`/businesses/${b}/investors`) });
  const dists = useQuery({ queryKey: ["dists", b], queryFn: () => api<Dist[]>(`/businesses/${b}/distributions`) });
  const close = () => { setModal(""); setError(""); };
  const fail = (e: unknown) => setError(e instanceof ApiError ? e.message : "Failed");
  const total = (investors.data ?? []).reduce((s, i) => s + Number(i.invested), 0);

  const addInvestor = useMutation({ mutationFn: () => api(`/businesses/${b}/investors`, { method: "POST", body: { name: inv.name, email: inv.email || undefined } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["investors", b] }); close(); setInv({ name: "", email: "" }); toast("Investor added"); }, onError: fail });
  const invest = useMutation({ mutationFn: () => api(`/businesses/${b}/investors/${put.investorId}/investments`, { method: "POST", body: { amount: Number(put.amount) } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["investors", b] }); close(); setPut({ investorId: "", amount: "" }); toast("Investment recorded"); }, onError: fail });
  const distribute = useMutation({ mutationFn: () => api<Result>(`/businesses/${b}/distributions`, { method: "POST", body: { period: d.period, percent: Number(d.percent) } }),
    onSuccess: (r) => { qc.invalidateQueries({ queryKey: ["dists", b] }); setResult(r); toast("Profit distributed"); }, onError: fail });
  const on = (fn: () => void) => (e: FormEvent) => { e.preventDefault(); setError(""); fn(); };

  return (
    <>
      <PageHeader title="Investors" subtitle="Capital contributions and profit sharing."
        actions={<><Button variant="secondary" onClick={() => setModal("investor")}><Plus className="h-4 w-4" />Add investor</Button>
          <Button variant="secondary" disabled={!investors.data?.length} onClick={() => setModal("invest")}>Record investment</Button>
          <Button disabled={!investors.data?.length || total === 0} onClick={() => { setResult(null); setModal("dist"); }}><Coins className="h-4 w-4" />Distribute profit</Button></>} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2"><StatCard label="Total capital" value={money(total, currency)} /><StatCard label="Investors" value={String(investors.data?.length ?? 0)} /></div>
      <Card className="mb-6">
        {investors.isLoading ? <div className="p-4"><Skeleton className="h-24" /></div> : !investors.data?.length ? <Empty title="No investors yet" hint="Add an investor, record their contribution, then distribute profit." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[520px]">
            <thead className="bg-slate-50/60"><tr><th className={th}>Investor</th><th className={th}>Email</th><th className={`${th} text-right`}>Invested</th><th className={`${th} text-right`}>Ownership</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{investors.data.map((i) => <tr key={i.id} className="hover:bg-slate-50/60"><td className={`${td} font-medium text-slate-900`}>{i.name}</td><td className={td}>{i.email ?? "—"}</td><td className={`${td} text-right`}>{money(i.invested, currency)}</td><td className={`${td} text-right`}>{i.ownershipPct}%</td></tr>)}</tbody>
          </table></div>
        )}
      </Card>
      <h2 className="mb-3 text-lg font-semibold">Distribution history</h2>
      <Card>
        {!dists.data?.length ? <Empty title="No distributions yet" /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[480px]"><thead className="bg-slate-50/60"><tr><th className={th}>Period</th><th className={th}>Investor</th><th className={th}>Date</th><th className={`${th} text-right`}>Amount</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{dists.data.map((x) => <tr key={x.id}><td className={td}>{x.period}</td><td className={td}>{x.investor.name}</td><td className={td}>{shortDate(x.createdAt)}</td><td className={`${td} text-right font-medium`}>{money(x.amount, currency)}</td></tr>)}</tbody></table></div>
        )}
      </Card>

      <Modal open={modal === "investor"} onClose={close} title="Add investor">
        <form onSubmit={on(() => addInvestor.mutate())} className="space-y-4">{error && <ErrorBox message={error} />}
          <Field label="Name"><Input required autoFocus value={inv.name} onChange={(e) => setInv({ ...inv, name: e.target.value })} /></Field>
          <Field label="Email (optional)" hint="If they have a BizFlow account with this email, they can view their own returns."><Input type="email" value={inv.email} onChange={(e) => setInv({ ...inv, email: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="submit" loading={addInvestor.isPending}>Save</Button></div></form>
      </Modal>
      <Modal open={modal === "invest"} onClose={close} title="Record investment">
        <form onSubmit={on(() => invest.mutate())} className="space-y-4">{error && <ErrorBox message={error} />}
          <Field label="Investor"><Select required value={put.investorId} onChange={(e) => setPut({ ...put, investorId: e.target.value })}><option value="">Select…</option>{investors.data?.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
          <Field label="Amount"><Input required type="number" min="0.01" step="0.01" value={put.amount} onChange={(e) => setPut({ ...put, amount: e.target.value })} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="submit" loading={invest.isPending}>Save</Button></div></form>
      </Modal>
      <Modal open={modal === "dist"} onClose={close} title="Distribute profit">
        {result ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Net profit for <b>{result.period}</b> was <b>{money(result.netProfit, currency)}</b>. Distributed <b>{money(result.distributed, currency)}</b>:</p>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">{result.shares.map((s) => <li key={s.investor} className="flex justify-between px-4 py-2.5 text-sm"><span>{s.investor}</span><b>{money(s.amount, currency)}</b></li>)}</ul>
            <Button className="w-full" onClick={close}>Done</Button>
          </div>
        ) : (
          <form onSubmit={on(() => window.confirm(`Distribute ${d.percent}% of ${d.period} profit? This can't be undone.`) && distribute.mutate())} className="space-y-4">{error && <ErrorBox message={error} />}
            <p className="text-sm text-slate-500">Net profit for the month is split between investors in proportion to their capital. A month can only be distributed once.</p>
            <Field label="Month"><Input required type="month" value={d.period} onChange={(e) => setD({ ...d, period: e.target.value })} /></Field>
            <Field label="Share of profit to distribute (%)"><Input required type="number" min="1" max="100" step="1" value={d.percent} onChange={(e) => setD({ ...d, percent: e.target.value })} /></Field>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={close}>Cancel</Button><Button type="submit" loading={distribute.isPending}>Distribute</Button></div></form>
        )}
      </Modal>
    </>
  );
}

export default function Investors() { return useAuth().role === "INVESTOR" ? <MyInvestments /> : <OwnerView />; }
