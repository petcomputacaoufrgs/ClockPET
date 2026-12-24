"use client";

import { useEffect, useMemo, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, formatHoursMinutes } from "@/lib/api";

type RecordRow = {
  user: string;
  project: string;
  date: string;
  hours: number;
  note: string;
  activityId?: string;
  activityDurationMinutes?: number;
  startedAt?: string;
  endedAt?: string;
  participants?: string[];
};
type AnalyticsData = { records: RecordRow[]; projectTotals: Record<string, number>; hasActivityMetadata: boolean; source: string };

const number = (value: number) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 }).format(value);
const dayLabel = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(".", "");

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData>();
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [user, setUser] = useState("");
  const [project, setProject] = useState("");
  const [query, setQuery] = useState("");

  useEffect(() => {
    api<AnalyticsData>("/reports/analytics").then(result => {
      setData(result);
      const dates = result.records.map(row => row.date).sort();
      setFrom(dates[0] || "");
      setTo(dates.at(-1) || "");
    }).catch(reason => setError(reason instanceof Error ? reason.message : "Não foi possível carregar os dados."));
  }, []);

  const records = data?.records ?? [];
  const activityRecords = useMemo(() => {
    const joinedGroups = new Map<string, RecordRow[]>();
    const consolidated: RecordRow[] = [];
    for (const row of records) {
      if (data?.hasActivityMetadata && row.activityId && row.activityDurationMinutes != null) {
        const key = `${row.project}:${row.activityId}`;
        joinedGroups.set(key, [...(joinedGroups.get(key) ?? []), row]);
      } else {
        consolidated.push({ ...row, participants: [row.user] });
      }
    }
    for (const group of joinedGroups.values()) {
      const latest = group.reduce((newest, row) => Date.parse(row.startedAt ?? row.date) > Date.parse(newest.startedAt ?? newest.date) ? row : newest, group[0]);
      const participants = [...new Set(group.map(row => row.user))];
      const durationMinutes = group.find(row => row.activityDurationMinutes != null)?.activityDurationMinutes;
      consolidated.push({
        ...latest,
        user: participants.length === 1 ? participants[0] : participants.join(", "),
        participants,
        hours: durationMinutes != null ? durationMinutes / 60 : group.reduce((total, row) => total + row.hours, 0),
      });
    }
    return consolidated;
  }, [records, data?.hasActivityMetadata]);
  const users = useMemo(() => [...new Set(activityRecords.flatMap(row => row.participants ?? [row.user]))].sort((a, b) => a.localeCompare(b, "pt-BR")), [activityRecords]);
  const projects = useMemo(() => [...new Set(activityRecords.map(row => row.project))].sort((a, b) => a.localeCompare(b, "pt-BR")), [activityRecords]);
  const filtered = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return activityRecords.filter(row => (!from || row.date >= from) && (!to || row.date <= to) && (!user || (row.participants ?? [row.user]).includes(user)) && (!project || row.project === project) && (!term || `${row.user} ${row.project} ${row.note}`.toLocaleLowerCase("pt-BR").includes(term)));
  }, [activityRecords, from, to, user, project, query]);
  const filteredRecords = useMemo(() => {
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return records.filter(row => (!from || row.date >= from) && (!to || row.date <= to) && (!user || row.user === user) && (!project || row.project === project) && (!term || `${row.user} ${row.project} ${row.note}`.toLocaleLowerCase("pt-BR").includes(term)));
  }, [records, from, to, user, project, query]);

  const stats = useMemo(() => {
    const byActivity = new Map<string, RecordRow[]>();
    const byUser = new Map<string, number>();
    const byProject = new Map<string, number>();
    const byWeek = new Map<string, number>();
    for (const row of filtered) {
      if (data?.hasActivityMetadata && row.activityId) {
        const key = `${row.project}:${row.activityId}`;
        byActivity.set(key, [...(byActivity.get(key) ?? []), row]);
      }
    }
    // Reports sum the original duration of each time entry for each user.
    for (const row of filteredRecords) {
      const date = new Date(`${row.date}T12:00:00`);
      date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
      const monday = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
      byUser.set(row.user, (byUser.get(row.user) ?? 0) + row.hours);
      byWeek.set(monday, (byWeek.get(monday) ?? 0) + row.hours);
    }
    let activityHours: number | null = 0;
    if (user) {
      for (const row of filteredRecords) {
        activityHours += row.hours;
        byProject.set(row.project, (byProject.get(row.project) ?? 0) + row.hours);
      }
    } else if (data?.hasActivityMetadata) {
      for (const group of byActivity.values()) {
        const first = group[0];
        const hours = first.activityDurationMinutes != null
          ? first.activityDurationMinutes / 60
        : group.every(row => row.startedAt && row.endedAt)
          ? (Math.max(...group.map(row => Date.parse(row.endedAt!))) - Math.min(...group.map(row => Date.parse(row.startedAt!)))) / 3600000
          : group.reduce((total, row) => total + row.hours, 0);
        activityHours += Math.max(0, hours);
        byProject.set(first.project, (byProject.get(first.project) ?? 0) + Math.max(0, hours));
      }
    } else {
      const dates = records.map(row => row.date).sort();
      const completeDateRange = !query.trim() && from === (dates[0] || "") && to === (dates.at(-1) || "");
      if (completeDateRange) {
        activityHours = 0;
        for (const [name, hours] of Object.entries(data?.projectTotals ?? {})) {
          if (!project || project === name) {
            byProject.set(name, hours);
            activityHours += hours;
          }
        }
      } else {
        activityHours = null;
      }
    }
    return { activityHours, byUser, byProject, byWeek };
  }, [filtered, filteredRecords, user, data, records, query, from, to, project]);

  function exportCsv() {
    const quote = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const csv = ["Data,Integrante,Projeto,Duração,Atividade", ...filtered.map(row => [row.date, row.user, row.project, row.hours.toFixed(2), row.note].map(quote).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "horas-clockpet.csv"; link.click(); URL.revokeObjectURL(url);
  }

  const card = (label: string, value: string, caption: string) => <article className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold text-slate-900">{value}</p><p className="mt-1 text-xs text-slate-500">{caption}</p></article>;
  const bars = (title: string, values: Map<string, number>) => {
    const sorted = [...values].sort((a, b) => b[1] - a[1]);
    const max = sorted[0]?.[1] || 1;
    return <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><h2 className="mb-4 font-semibold">{title}</h2>{sorted.length ? <div className="space-y-3">{sorted.map(([label, hours]) => <div key={label} className="grid grid-cols-[minmax(90px,1fr)_2fr_58px] items-center gap-3 text-sm"><span className="truncate" title={label}>{label}</span><span className="h-2 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-indigo-600" style={{ width: `${Math.max(2, hours / max * 100)}%` }} /></span><span className="text-right text-xs font-medium">{number(hours)} h</span></div>)}</div> : <p className="text-sm text-slate-500">Sem dados neste período.</p>}</section>;
  };

  return <AppShell><main className="mx-auto max-w-6xl space-y-5 px-4 py-6">
    <header className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">ClockPET · acompanhamento</p><h1 className="mt-1 text-2xl font-bold">Analytics</h1><p className="mt-1 text-sm text-slate-500">Visão da equipe com dados da planilha de horas mais recente.</p></div><button type="button" onClick={exportCsv} disabled={!data} className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">↓ Exportar CSV</button></header>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>}
    {!data && !error && <p className="rounded-lg bg-white p-5 text-sm text-slate-500 shadow-sm">Carregando os dados atuais…</p>}
    {data && <>
      <section aria-label="Filtros" className="grid gap-3 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200 sm:grid-cols-2 lg:grid-cols-6">
        <label className="grid gap-1 text-xs font-medium text-slate-500">De<input type="date" value={from} onChange={event => setFrom(event.target.value)} className="rounded-md border border-slate-200 px-2 py-2 text-sm text-slate-800" /></label>
        <label className="grid gap-1 text-xs font-medium text-slate-500">Até<input type="date" value={to} onChange={event => setTo(event.target.value)} className="rounded-md border border-slate-200 px-2 py-2 text-sm text-slate-800" /></label>
        <label className="grid gap-1 text-xs font-medium text-slate-500">Integrante<select value={user} onChange={event => setUser(event.target.value)} className="rounded-md border border-slate-200 px-2 py-2 text-sm text-slate-800"><option value="">Todos</option>{users.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-slate-500">Projeto<select value={project} onChange={event => setProject(event.target.value)} className="rounded-md border border-slate-200 px-2 py-2 text-sm text-slate-800"><option value="">Todos</option>{projects.map(value => <option key={value}>{value}</option>)}</select></label>
        <label className="grid gap-1 text-xs font-medium text-slate-500 sm:col-span-2">Buscar nos registros<input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Atividade, integrante ou projeto" className="rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-800" /></label>
      </section>
      <section aria-label="Indicadores" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{card("Horas de atividade", stats.activityHours == null ? "—" : formatHoursMinutes(stats.activityHours), user ? `Horas de ${user}, conforme Relatórios` : stats.activityHours == null ? "Resumo oficial disponível no período completo" : "Atividades contabilizadas uma vez")}{card("Atividades", number(filtered.length), "Atividades no recorte")}{card("Integrantes ativos", number(stats.byUser.size), "Com horas no período")}{card("Projetos ativos", number(stats.byProject.size), "Com horas no período")}</section>
      <section className="grid gap-4 lg:grid-cols-2">{stats.activityHours == null ? <section className="rounded-xl bg-white p-5 text-sm text-slate-600 shadow-sm ring-1 ring-slate-200"><h2 className="mb-2 font-semibold text-slate-900">Horas de atividade por projeto</h2>Este recorte não pode ser deduplicado porque a planilha não inclui IDs das atividades. O resumo oficial fica disponível no período completo ou ao filtrar um integrante.</section> : bars(user ? "Horas do integrante por projeto" : "Horas de atividade por projeto", stats.byProject)}{bars("Horas registradas por integrante", stats.byUser)}</section>
      <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200"><h2 className="mb-1 font-semibold">Evolução semanal</h2><p className="mb-4 text-xs text-slate-500">Horas registradas pelos integrantes por semana</p><div className="flex h-48 items-end gap-2 overflow-x-auto border-b border-slate-100 px-1">{[...stats.byWeek].sort((a, b) => a[0].localeCompare(b[0])).map(([week, hours]) => { const max = Math.max(...stats.byWeek.values(), 1); return <div key={week} className="flex h-full min-w-10 flex-1 flex-col items-center justify-end gap-2"><span className="text-[10px] text-slate-500">{number(hours)}</span><div title={`${dayLabel(week)}: ${number(hours)} horas`} className="w-6 max-w-full rounded-t bg-indigo-600" style={{ height: `${Math.max(2, hours / max * 75)}%` }} /><span className="pb-1 text-[10px] text-slate-500">{dayLabel(week)}</span></div>; })}{stats.byWeek.size === 0 && <p className="m-auto text-sm text-slate-500">Sem dados neste período.</p>}</div></section>
      <section className="overflow-hidden rounded-xl bg-white shadow-sm ring-1 ring-slate-200"><div className="flex items-center justify-between px-5 py-4"><div><h2 className="font-semibold">Registros de atividade</h2><p className="text-xs text-slate-500">Atividades juntadas aparecem uma vez, com participantes únicos.</p></div><span className="text-xs text-slate-500">{filtered.length} atividade{filtered.length === 1 ? "" : "s"}</span></div><div className="max-h-[480px] overflow-auto"><table className="w-full min-w-[680px] border-collapse text-left text-sm"><thead className="sticky top-0 bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Data</th><th className="px-4 py-3">Integrante(s)</th><th className="px-4 py-3">Projeto</th><th className="px-4 py-3">Duração</th><th className="px-4 py-3">Atividade</th></tr></thead><tbody>{[...filtered].sort((a, b) => b.date.localeCompare(a.date) || b.hours - a.hours).map((row, index) => <tr key={`${row.activityId}:${row.user}:${index}`} className="border-t border-slate-100"><td className="whitespace-nowrap px-4 py-3">{new Date(`${row.date}T12:00:00`).toLocaleDateString("pt-BR")}</td><td className="px-4 py-3">{(row.participants?.length ?? 0) > 1 ? <details><summary className="cursor-pointer text-indigo-700">Ver {row.participants!.length} participantes</summary><ul className="mt-2 space-y-1 rounded border bg-white p-2 text-xs text-slate-700">{row.participants!.map(name => <li key={name}>{name}</li>)}</ul></details> : row.participants?.[0] ?? row.user}</td><td className="px-4 py-3">{row.project}</td><td className="whitespace-nowrap px-4 py-3 font-medium">{formatHoursMinutes(row.hours)}</td><td className="max-w-sm truncate px-4 py-3 text-slate-600" title={row.note}>{row.note || "—"}</td></tr>)}</tbody></table>{filtered.length === 0 && <p className="p-8 text-center text-sm text-slate-500">Nenhum registro corresponde aos filtros selecionados.</p>}</div></section>
      <p className="text-right text-xs text-slate-400">Fonte: {data.source}</p>
    </>}
  </main></AppShell>;
}
