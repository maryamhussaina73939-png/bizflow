import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { api, ApiError } from "../lib/api";
import { useAuth } from "../auth";
import { Button, Card, ErrorBox, Field, Input, Select, Spinner } from "../components/ui";

const CURRENCIES = ["USD", "EUR", "GBP", "MYR", "SGD", "INR", "AUD", "CAD", "AED", "PKR"];

export default function Onboarding() {
  const { me, loading, logout } = useAuth(); const qc = useQueryClient(); const nav = useNavigate();
  const [name, setName] = useState(""); const [currency, setCurrency] = useState("USD");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  if (loading) return <Spinner />;
  if (!me) return <Navigate to="/login" replace />;
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await api("/businesses", { method: "POST", body: { name, currency } }); await qc.invalidateQueries({ queryKey: ["me"] }); nav("/"); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Could not create business"); } finally { setBusy(false); }
  }
  return (
    <div className="grid min-h-screen place-items-center bg-gradient-to-br from-slate-50 to-indigo-50 px-4">
      <Card className="w-full max-w-md p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Set up your business</h1>
        <p className="mb-6 mt-1.5 text-sm text-slate-500">Hi {me.name.split(" ")[0]}, let's create your first workspace. You'll be its owner.</p>
        <form onSubmit={submit} className="space-y-4">
          {error && <ErrorBox message={error} />}
          <Field label="Business name"><Input required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Sunrise Bakery" /></Field>
          <Field label="Currency"><Select value={currency} onChange={(e) => setCurrency(e.target.value)}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</Select></Field>
          <Button type="submit" loading={busy} className="w-full">Create business</Button>
        </form>
        <button onClick={logout} className="mt-5 w-full text-center text-sm text-slate-500 hover:text-slate-700">Sign out</button>
      </Card>
    </div>
  );
}
