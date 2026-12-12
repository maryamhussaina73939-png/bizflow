import { ReactNode } from "react";
import { motion } from "motion/react";
import { AlertTriangle, TrendingUp } from "lucide-react";

/** Animated line chart that draws itself. Pure SVG, no data needed. */
export function ChartArt({ className = "h-40 w-full" }: { className?: string }) {
  const rev = "M0 120 C60 110 90 80 140 85 S230 60 280 55 S380 70 430 40 S540 25 600 15";
  return (
    <svg viewBox="0 0 600 160" className={className} preserveAspectRatio="none" aria-hidden>
      <defs><linearGradient id="artFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6366f1" stopOpacity=".35" /><stop offset="1" stopColor="#6366f1" stopOpacity="0" /></linearGradient></defs>
      {[40, 80, 120].map((y) => <line key={y} x1="0" x2="600" y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 6" opacity=".6" />)}
      <motion.path d={`${rev} L600 160 L0 160 Z`} fill="url(#artFill)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8, duration: 1 }} />
      <motion.path d="M0 135 C80 130 120 120 180 122 S300 110 360 108 S480 100 600 96" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.6, delay: 0.2 }} />
      <motion.path d={rev} fill="none" stroke="#6366f1" strokeWidth="4" strokeLinecap="round" initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.6 }} />
    </svg>
  );
}

export function FloatChip({ children, className, delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  return (
    <motion.div className={`absolute flex items-center gap-2.5 rounded-2xl border border-white/60 bg-white/90 px-4 py-3 text-sm shadow-xl shadow-indigo-500/10 backdrop-blur ${className ?? ""}`}
      animate={{ y: [0, -9, 0] }} transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut", delay }}>{children}</motion.div>
  );
}

export function DashboardMock() {
  const kpis = [["Revenue", "$11,420", "+12%"], ["Net profit", "$3,180", "+8%"], ["Margin", "27.8%", "+2.1%"]];
  return (
    <div className="relative mx-auto w-full max-w-3xl">
      <div className="absolute -inset-8 rounded-[2.5rem] bg-gradient-to-tr from-indigo-400/30 via-violet-400/20 to-sky-300/30 blur-3xl" />
      <motion.div initial={{ opacity: 0, y: 40, rotateX: 8 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.9, ease: "easeOut" }}
        className="relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xl shadow-indigo-500/10">
        <div className="flex items-center gap-1.5 border-b border-slate-100 bg-slate-50 px-4 py-3">
          <i className="h-2.5 w-2.5 rounded-full bg-rose-300" /><i className="h-2.5 w-2.5 rounded-full bg-amber-300" /><i className="h-2.5 w-2.5 rounded-full bg-emerald-300" />
          <span className="ml-3 rounded-md bg-white px-3 py-0.5 text-[11px] text-slate-400 ring-1 ring-slate-200">app.bizflow.com/dashboard</span>
        </div>
        <div className="grid grid-cols-3 gap-3 p-5">
          {kpis.map(([l, v, d]) => (
            <div key={l} className="rounded-xl border border-slate-100 p-3.5">
              <p className="text-[11px] text-slate-500">{l}</p><p className="mt-1 text-lg font-semibold tracking-tight sm:text-xl">{v}</p>
              <span className="mt-1 inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"><TrendingUp className="h-2.5 w-2.5" />{d}</span>
            </div>
          ))}
        </div>
        <div className="px-5 pb-5"><ChartArt className="h-36 w-full sm:h-44" /></div>
      </motion.div>
      <FloatChip className="-left-3 top-[14.5rem] hidden sm:flex md:-left-12" delay={0.4}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-100 text-emerald-600">✓</span><span><b className="block text-slate-900">Sale completed</b><span className="text-xs text-slate-500">+$42.50 · 3 items</span></span>
      </FloatChip>
      <FloatChip className="-right-3 bottom-10 hidden sm:flex md:-right-10" delay={1.2}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-amber-100 text-amber-600"><AlertTriangle className="h-4 w-4" /></span><span><b className="block text-slate-900">Low stock</b><span className="text-xs text-slate-500">Baguette · 8 left</span></span>
      </FloatChip>
    </div>
  );
}
