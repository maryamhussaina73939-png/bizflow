import { ReactNode } from "react";
import { Link, Navigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, BarChart3, Briefcase, Check, Crown, FileText, PiggyBank, ShieldCheck, ShoppingCart, Sparkles, Truck } from "lucide-react";
import { useAuth } from "../auth";
import { Logo } from "../components/Logo";
import { DashboardMock } from "../components/Illustrations";
import { SHOW_DEMO } from "../lib/config";

const Reveal = ({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) => (
  <motion.div className={className} initial={{ opacity: 0, y: 28 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.55, delay }}>{children}</motion.div>
);

const features = [
  { icon: ShoppingCart, t: "Sales & POS", d: "Ring up sales in seconds. Stock updates instantly and can never go negative.", c: "from-indigo-500 to-violet-500" },
  { icon: Truck, t: "Inventory & suppliers", d: "Purchase orders, stock receiving and low-stock alerts in one flow.", c: "from-sky-500 to-cyan-500" },
  { icon: BarChart3, t: "Live profit & loss", d: "Revenue, cost of goods, expenses and payroll rolled into one clear margin.", c: "from-emerald-500 to-teal-500" },
  { icon: FileText, t: "Invoices as PDF", d: "Branded invoices from any sale, with payment tracking and overdue flags.", c: "from-amber-500 to-orange-500" },
  { icon: PiggyBank, t: "Investor payouts", d: "Record capital and split monthly profit exactly, to the cent.", c: "from-pink-500 to-rose-500" },
  { icon: ShieldCheck, t: "Roles & audit log", d: "Everyone sees only what they should, and every change is recorded.", c: "from-slate-600 to-slate-800" },
];
const roles = [
  { icon: Crown, t: "Owner", d: "Everything, including payroll, investors and the audit log." },
  { icon: Briefcase, t: "Manager", d: "Stock, purchasing, expenses and financial reports." },
  { icon: ShoppingCart, t: "Employee", d: "A fast point-of-sale and product lookup, nothing more." },
  { icon: PiggyBank, t: "Investor", d: "A read-only view of their capital and payouts." },
];
const steps = [["Create your business", "Sign up and set your currency. Takes under a minute."], ["Add products & stock", "Build your catalog, then receive stock from suppliers."], ["Sell, track, grow", "Every sale feeds your live profit dashboard automatically."]];

export default function Landing() {
  const { me } = useAuth();
  if (me) return <Navigate to="/" replace />;
  return (
    <div className="min-h-screen bg-white">
      <header className="sticky top-0 z-30 border-b border-slate-100 bg-white/80 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-3.5">
          <Logo />
          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex"><a href="#features" className="hover:text-slate-900">Features</a><a href="#how" className="hover:text-slate-900">How it works</a><a href="#roles" className="hover:text-slate-900">Roles</a></nav>
          <div className="flex items-center gap-2">
            <Link to="/login" className="rounded-xl px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">Sign in</Link>
            <Link to="/register" className="rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-sm shadow-indigo-500/30 transition hover:from-indigo-600 hover:to-indigo-700">Get started</Link>
          </div>
        </div>
      </header>

      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 -z-0">
          <div className="absolute -top-40 left-1/2 h-[620px] w-[1000px] -translate-x-1/2 rounded-full bg-gradient-to-b from-indigo-100 via-violet-50 to-transparent blur-3xl" />
          <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2e8f033_1px,transparent_1px),linear-gradient(to_bottom,#e2e8f033_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        </div>
        <div className="relative mx-auto max-w-4xl px-6 pt-16 text-center sm:pt-24">
          <motion.span initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="inline-flex items-center gap-1.5 rounded-full border border-indigo-100 bg-indigo-50 px-3.5 py-1.5 text-xs font-medium text-indigo-700"><Sparkles className="h-3.5 w-3.5" />Built for small businesses</motion.span>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="mt-6 text-4xl font-bold tracking-tight text-slate-900 sm:text-6xl sm:leading-[1.05]">
            Your whole business, <span className="bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600 bg-clip-text text-transparent">in one place.</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600">Sales, inventory, expenses, payroll, investors and invoices. No more juggling spreadsheets, and you always know exactly how much profit you made.</motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="mt-9 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="group inline-flex h-12 items-center gap-2 rounded-xl bg-gradient-to-b from-indigo-500 to-indigo-600 px-7 font-medium text-white shadow-lg shadow-indigo-500/30 transition hover:from-indigo-600 hover:to-indigo-700">Create free account <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>
            {SHOW_DEMO && <Link to="/login?demo=1" className="inline-flex h-12 items-center rounded-xl border border-slate-200 bg-white px-7 font-medium text-slate-700 shadow-sm transition hover:bg-slate-50">Try the live demo</Link>}
          </motion.div>
          <p className="mt-5 flex items-center justify-center gap-4 text-sm text-slate-500"><span className="flex items-center gap-1"><Check className="h-4 w-4 text-emerald-500" />No credit card</span><span className="flex items-center gap-1"><Check className="h-4 w-4 text-emerald-500" />Set up in minutes</span></p>
        </div>
        <div className="relative px-6 pb-24 pt-16"><DashboardMock /></div>
      </section>

      <section id="features" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center"><p className="text-sm font-semibold text-indigo-600">Everything you need</p><h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">One platform instead of five spreadsheets</h2></Reveal>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((f, i) => (
            <Reveal key={f.t} delay={i * 0.06}>
              <div className="group h-full rounded-2xl border border-slate-200 bg-white p-6 transition duration-300 hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-500/5">
                <div className={`mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br ${f.c} text-white shadow-lg`}><f.icon className="h-6 w-6" /></div>
                <h3 className="text-lg font-semibold">{f.t}</h3><p className="mt-2 leading-relaxed text-slate-600">{f.d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      <section id="how" className="scroll-mt-20 bg-slate-50 py-20">
        <div className="mx-auto max-w-5xl px-6">
          <Reveal className="text-center"><p className="text-sm font-semibold text-indigo-600">How it works</p><h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Up and running in three steps</h2></Reveal>
          <div className="mt-14 grid gap-8 md:grid-cols-3">
            {steps.map(([t, d], i) => (
              <Reveal key={t} delay={i * 0.1}><div className="relative rounded-2xl bg-white p-7 shadow-sm ring-1 ring-slate-200">
                <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white">{i + 1}</span>
                <h3 className="mt-5 text-lg font-semibold">{t}</h3><p className="mt-2 text-slate-600">{d}</p></div></Reveal>
            ))}
          </div>
        </div>
      </section>

      <section id="roles" className="mx-auto max-w-6xl scroll-mt-20 px-6 py-20">
        <Reveal className="mx-auto max-w-2xl text-center"><p className="text-sm font-semibold text-indigo-600">Built for teams</p><h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">The right access for everyone</h2><p className="mt-4 text-slate-600">Staff, managers and investors each see only what they need. Salaries and payouts stay private.</p></Reveal>
        <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {roles.map((r, i) => (
            <Reveal key={r.t} delay={i * 0.07}><div className="h-full rounded-2xl border border-slate-200 p-6 text-center transition hover:border-indigo-200 hover:shadow-lg">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-indigo-50 text-indigo-600"><r.icon className="h-6 w-6" /></div>
              <h3 className="mt-4 font-semibold">{r.t}</h3><p className="mt-1.5 text-sm text-slate-600">{r.d}</p></div></Reveal>
          ))}
        </div>
      </section>

      <section className="px-6 pb-24">
        <Reveal><div className="relative mx-auto max-w-5xl overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-violet-800 px-8 py-16 text-center text-white shadow-2xl shadow-indigo-500/20">
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-3xl" /><div className="pointer-events-none absolute -bottom-24 -left-10 h-72 w-72 rounded-full bg-fuchsia-400/20 blur-3xl" />
          <h2 className="relative text-3xl font-bold tracking-tight sm:text-4xl">Ready to see your real numbers?</h2>
          <p className="relative mx-auto mt-4 max-w-xl text-indigo-100">Create your business in under a minute{SHOW_DEMO ? ", or explore the live demo with six months of sample data" : ""}.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link to="/register" className="inline-flex h-12 items-center rounded-xl bg-white px-7 font-semibold text-indigo-700 shadow-lg transition hover:bg-indigo-50">Get started free</Link>
            {SHOW_DEMO && <Link to="/login?demo=1" className="inline-flex h-12 items-center rounded-xl border border-white/30 px-7 font-medium text-white transition hover:bg-white/10">Explore the demo</Link>}
          </div>
        </div></Reveal>
      </section>

      <footer className="border-t border-slate-100 py-10"><div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6"><Logo /><p className="text-sm text-slate-500">© {new Date().getFullYear()} BizFlow. Built with React, Node.js and PostgreSQL.</p></div></footer>
    </div>
  );
}
