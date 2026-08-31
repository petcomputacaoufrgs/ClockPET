"use client";
import { useEffect, useState } from "react"; import AppShell from "@/components/AppShell"; import { api, Entry, formatHoursMinutes } from "@/lib/api";
type Dashboard = { todayHours: number; weekHours: number; monthHours: number; projects: { projectId: number; projectName: string; projectColor: string; hours: number }[] };
const hours = (n: number) => formatHoursMinutes(n);
export default function DashboardPage() { const [data, setData] = useState<Dashboard>(); const [timer, setTimer] = useState<Entry | null>();
  useEffect(() => {
    const offsetMinutes = -new Date().getTimezoneOffset();
    const refreshDashboard = async () => {
      const [dashboardResult, timerResult] = await Promise.allSettled([
        api<Dashboard>(`/reports/dashboard?timezoneOffsetMinutes=${offsetMinutes}`),
        api<Entry>("/timer/current")
      ]);

      if (dashboardResult.status === "fulfilled") setData(dashboardResult.value);
      if (timerResult.status === "fulfilled") setTimer(timerResult.value);
      else setTimer(null);
    };

    refreshDashboard();
    const interval = setInterval(refreshDashboard, 15000);
    return () => clearInterval(interval);
  }, []);

  return <AppShell><h1 className="mb-6 text-2xl font-bold">Dashboard</h1><div className="mb-6 grid gap-4 sm:grid-cols-3">{[["Hoje", data?.todayHours], ["Esta semana", data?.weekHours], ["Este mês", data?.monthHours]].map(([label, value]) => <div key={String(label)} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value === undefined ? "—" : hours(Number(value))}</p></div>)}</div>{timer && <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4"><b>Timer ativo:</b> {timer.projectName} — iniciado às {new Date(timer.startTime).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</div>}<section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><h2 className="mb-4 font-semibold">Horas por projeto</h2>{data?.projects.length ? <ul className="space-y-3">{data.projects.map(p => <li key={p.projectId} className="flex items-center justify-between border-b pb-2"><span className="inline-flex items-center gap-2"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.projectColor || "#4F46E5" }} /><span>{p.projectName}</span></span><b>{hours(p.hours)}</b></li>)}</ul> : <p className="text-sm text-slate-500">Ainda não há horas registradas.</p>}</section></AppShell>;
}
