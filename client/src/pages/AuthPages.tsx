import { FormEvent, ReactNode, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "motion/react";
import { CheckCircle2, Eye, EyeOff, KeyRound, MailCheck, Rocket, ShieldCheck, TrendingUp, XCircle } from "lucide-react";
import { api, ApiError } from "../lib/api";
import { Button, ErrorBox, Field, Input, Spinner } from "../components/ui";
import { Logo } from "../components/Logo";
import { ChartArt, FloatChip } from "../components/Illustrations";
import { SHOW_DEMO } from "../lib/config";

function Shell({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <div className="relative hidden overflow-hidden bg-slate-950 p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-indigo-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-24 h-[28rem] w-[28rem] rounded-full bg-violet-600/30 blur-3xl" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,#ffffff08_1px,transparent_1px),linear-gradient(to_bottom,#ffffff08_1px,transparent_1px)] bg-[size:44px_44px]" />
        <Link to="/welcome" className="relative"><Logo light /></Link>
        <div className="relative">
          <motion.h2 initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="max-w-md text-4xl font-bold leading-tight tracking-tight">Know exactly how your business is doing.</motion.h2>
          <p className="mt-4 max-w-md text-slate-400">Sales, stock, payroll and profit, live in one dashboard.</p>
          <div className="relative mt-10 max-w-md">
            <div className="rounded-2xl border border-white/10 bg-white/95 p-5 shadow-2xl">
              <div className="mb-2 flex items-center justify-between text-slate-900"><span className="text-sm font-semibold">Revenue</span><span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700"><TrendingUp className="h-3 w-3" />+12%</span></div>
              <ChartArt className="h-32 w-full" />
            </div>
            <FloatChip className="-bottom-7 -right-4" delay={0.3}><span className="grid h-8 w-8 place-items-center rounded-full bg-indigo-100 text-indigo-600"><ShieldCheck className="h-4 w-4" /></span><span><b className="block text-slate-900">Secure by design</b><span className="text-xs text-slate-500">Roles & audit log</span></span></FloatChip>
          </div>
        </div>
        <p className="relative text-sm text-slate-500">Sales · Inventory · Payroll · Investors · Invoices</p>
      </div>
      <div className="flex items-center justify-center bg-white px-6 py-12">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
          <Link to="/welcome" className="mb-8 block lg:hidden"><Logo /></Link>
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mb-7 mt-1.5 text-sm text-slate-500">{subtitle}</p>
          {children}
        </motion.div>
      </div>
    </div>
  );
}

function PasswordInput(p: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input {...p} type={show ? "text" : "password"} className="pr-10" />
      <button type="button" onClick={() => setShow((s) => !s)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
    </div>
  );
}

const DEMO = { email: "owner@demo.bizflow.app", password: "Demo1234!" };

export function Login() {
  const qc = useQueryClient(); const nav = useNavigate(); const [params] = useSearchParams();
  const prefill = SHOW_DEMO && !!params.get("demo");
  const [email, setEmail] = useState(prefill ? DEMO.email : ""); const [password, setPassword] = useState(prefill ? DEMO.password : "");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [needsVerify, setNeedsVerify] = useState(false); const [info, setInfo] = useState("");
  async function signIn(e: string, p: string) {
    setError(""); setInfo(""); setNeedsVerify(false); setBusy(true);
    try { await api("/auth/login", { method: "POST", body: { email: e, password: p } }); await qc.invalidateQueries({ queryKey: ["me"] }); nav("/"); }
    catch (err) { const m = err instanceof ApiError ? err.message : "Login failed"; setError(m); setNeedsVerify(err instanceof ApiError && err.status === 403); } finally { setBusy(false); }
  }
  async function resend() { try { await api("/auth/resend-verification", { method: "POST", body: { email } }); setError(""); setNeedsVerify(false); setInfo("Verification email sent. Check your inbox (and spam)."); } catch (e) { setError(e instanceof ApiError ? e.message : "Could not resend"); } }
  return (
    <Shell title="Welcome back" subtitle="Sign in to your BizFlow account.">
      <form onSubmit={(ev: FormEvent) => { ev.preventDefault(); signIn(email, password); }} className="space-y-4">
        {error && <ErrorBox message={error} />}
        {info && <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-700">{info}</div>}
        {needsVerify && <button type="button" onClick={resend} className="text-sm font-medium text-indigo-600 hover:underline">Resend verification email</button>}
        <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></Field>
        <Field label="Password"><PasswordInput required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="flex justify-end"><Link to="/forgot-password" className="text-sm font-medium text-indigo-600 hover:underline">Forgot password?</Link></div>
        <Button type="submit" loading={busy} className="w-full">Sign in</Button>
      </form>
      {SHOW_DEMO && (<>
      <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />or<span className="h-px flex-1 bg-slate-200" /></div>
      <Button type="button" variant="secondary" className="w-full" disabled={busy} onClick={() => signIn(DEMO.email, DEMO.password)}><Rocket className="h-4 w-4" />Explore with demo account</Button>
      </>)}
      <p className="mt-6 text-center text-sm text-slate-500">New to BizFlow? <Link to="/register" className="font-medium text-indigo-600 hover:underline">Create an account</Link></p>
    </Shell>
  );
}

export function Register() {
  const [f, setF] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [instant, setInstant] = useState(false); const [sent, setSent] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try { const r = await api<{ verified?: boolean }>("/auth/register", { method: "POST", body: f }); setInstant(!!r.verified); setDone(true); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Registration failed"); } finally { setBusy(false); }
  }
  async function resend() { try { await api("/auth/resend-verification", { method: "POST", body: { email: f.email } }); setSent(true); } catch { /* ignore */ } }
  if (done && instant) return (
    <Shell title="Account created" subtitle="You're all set.">
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"><CheckCircle2 className="mb-2 h-6 w-6" />Your account <b>{f.email}</b> is ready. You can sign in now.</div>
      <Link to="/login"><Button className="mt-6 w-full">Continue to sign in</Button></Link>
    </Shell>
  );
  if (done) return (
    <Shell title="Check your inbox" subtitle="One more step before you can sign in.">
      <div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5 text-sm text-indigo-900"><MailCheck className="mb-2 h-6 w-6 text-indigo-600" />We sent a verification link to <b>{f.email}</b>. Click it to activate your account. It can take a minute, and it may land in spam.</div>
      <Button variant="secondary" className="mt-5 w-full" onClick={resend} disabled={sent}>{sent ? "Sent. Check your inbox" : "Resend email"}</Button>
      <Link to="/login" className="mt-5 block text-center text-sm font-medium text-indigo-600 hover:underline">Back to sign in</Link>
    </Shell>
  );
  return (
    <Shell title="Create your account" subtitle="Start managing your business in minutes.">
      <form onSubmit={submit} className="space-y-4">
        {error && <ErrorBox message={error} />}
        <Field label="Full name"><Input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" /></Field>
        <Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" /></Field>
        <Field label="Password" hint="At least 8 characters."><PasswordInput required minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="new-password" /></Field>
        <Button type="submit" loading={busy} className="w-full">Create account</Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">Already registered? <Link to="/login" className="font-medium text-indigo-600 hover:underline">Sign in</Link></p>
    </Shell>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState(""); const [busy, setBusy] = useState(false); const [done, setDone] = useState(false); const [error, setError] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault(); setError(""); setBusy(true);
    try { await api("/auth/forgot-password", { method: "POST", body: { email } }); setDone(true); } catch (err) { setError(err instanceof ApiError ? err.message : "Something went wrong"); } finally { setBusy(false); }
  }
  return (
    <Shell title="Forgot your password?" subtitle="Enter your email and we'll send you a reset link.">
      {done ? (
        <div className="space-y-5"><div className="rounded-2xl border border-indigo-100 bg-indigo-50 p-5 text-sm text-indigo-900"><MailCheck className="mb-2 h-6 w-6 text-indigo-600" />If an account exists for <b>{email}</b>, a reset link is on its way. It's valid for 1 hour.</div><Link to="/login" className="block text-center text-sm font-medium text-indigo-600 hover:underline">Back to sign in</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">{error && <ErrorBox message={error} />}
          <Field label="Email"><Input type="email" required autoFocus value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" /></Field>
          <Button type="submit" loading={busy} className="w-full"><KeyRound className="h-4 w-4" />Send reset link</Button>
          <Link to="/login" className="block text-center text-sm font-medium text-slate-500 hover:text-slate-700">Back to sign in</Link>
        </form>
      )}
    </Shell>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams(); const token = params.get("token") ?? ""; const nav = useNavigate();
  const [pw, setPw] = useState(""); const [pw2, setPw2] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState(""); const [done, setDone] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault(); setError("");
    if (pw !== pw2) return setError("Passwords don't match");
    setBusy(true);
    try { await api("/auth/reset-password", { method: "POST", body: { token, password: pw } }); setDone(true); setTimeout(() => nav("/login"), 2000); }
    catch (err) { setError(err instanceof ApiError ? err.message : "Could not reset password"); } finally { setBusy(false); }
  }
  return (
    <Shell title="Choose a new password" subtitle="Pick something at least 8 characters long.">
      {done ? <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-800"><CheckCircle2 className="h-5 w-5" />Password updated. Taking you to sign in…</div> : !token ? (
        <div className="space-y-4"><ErrorBox message="This reset link is missing its token." /><Link to="/forgot-password" className="text-sm font-medium text-indigo-600 hover:underline">Request a new link</Link></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">{error && <ErrorBox message={error} />}
          <Field label="New password"><PasswordInput required minLength={8} autoFocus value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Confirm password"><PasswordInput required minLength={8} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
          <Button type="submit" loading={busy} className="w-full">Update password</Button>
        </form>
      )}
    </Shell>
  );
}

export function Verify() {
  const [params] = useSearchParams(); const token = params.get("token");
  const [state, setState] = useState<"loading" | "ok" | "err">(token ? "loading" : "err"); const [msg, setMsg] = useState("");
  const ran = useRef(false);
  useEffect(() => {
    if (!token || ran.current) return; ran.current = true; // StrictMode runs effects twice; tokens are single-use
    api("/auth/verify", { method: "POST", body: { token } }).then(() => setState("ok")).catch((e) => { setMsg(e.message); setState("err"); });
  }, [token]);
  return (
    <Shell title="Email verification" subtitle="Confirming your address.">
      {state === "loading" && <Spinner />}
      {state === "ok" && <div className="space-y-4"><div className="flex items-center gap-2 text-emerald-700"><CheckCircle2 className="h-5 w-5" />Your email is verified.</div><Link to="/login"><Button className="w-full">Continue to sign in</Button></Link></div>}
      {state === "err" && <div className="space-y-4"><div className="flex items-center gap-2 text-rose-700"><XCircle className="h-5 w-5" />{msg || "This link is invalid or has expired."}</div><Link to="/login"><Button variant="secondary" className="w-full">Back to sign in</Button></Link></div>}
    </Shell>
  );
}
