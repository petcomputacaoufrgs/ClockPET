"use client";
import { useEffect, useState } from "react"; import AppShell from "@/components/AppShell"; import { api, User } from "@/lib/api";
type Participant = { userId?: string; username?: string; hours: number; weekHours?: number; semesterHours?: number; yearHours?: number };
type Row = { projectId?: number; projectName?: string; projectColor?: string; userId?: string; username?: string; hours: number; weekHours?: number; semesterHours?: number; yearHours?: number; participants?: Participant[] };

const formatHours = (value?: number) => `${(value ?? 0).toFixed(1)}h`;

export default function ReportsPage() {
  const [projects, setProjects] = useState<Row[]>([]);
  const [users, setUsers] = useState<Row[]>([]);
  const [me, setMe] = useState<User>();

  useEffect(() => {
    api<Row[]>("/reports/projects").then(setProjects);
    api<User>("/auth/me").then(u => {
      setMe(u);
      if (u.role === "Admin") api<Row[]>("/reports/users").then(setUsers);
    });
  }, []);

  const list = (title: string, rows: Row[], key: "projectName" | "username") => (
    <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-500">Sem dados</p>
      ) : (
        rows.map(r => (
          <div key={r.projectId ?? r.userId ?? `${title}-${r[key]}`} className="border-b py-3 text-sm last:border-b-0">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2">
                {key === "projectName" && (
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: r.projectColor || "#4F46E5" }} />
                )}
                <span>{r[key]}</span>
              </span>
              <div className="text-right">
                <div className="font-semibold">{r.hours.toFixed(1)} h</div>
                {(key === "username" || key === "projectName") && (
                  <div className="mt-1 flex flex-wrap justify-end gap-2 text-[11px] text-slate-500">
                    <span>Semana {formatHours(r.weekHours)}</span>
                    <span>Semestre {formatHours(r.semesterHours)}</span>
                    <span>Ano {formatHours(r.yearHours)}</span>
                  </div>
                )}
              </div>
            </div>
            {key === "projectName" && r.participants?.length ? (
              <div className="mt-3 space-y-2 pl-5 text-xs text-slate-600">
                {r.participants.map(p => (
                  <div key={p.userId ?? p.username} className="flex items-start justify-between gap-3 rounded-md bg-slate-50 px-2 py-1.5">
                    <span>{p.username}</span>
                    <div className="text-right">
                      <div className="font-medium text-slate-800">{p.hours.toFixed(1)} h</div>
                      <div className="mt-1 flex flex-wrap justify-end gap-2 text-[10px] text-slate-500">
                        <span>Semana {formatHours(p.weekHours)}</span>
                        <span>Semestre {formatHours(p.semesterHours)}</span>
                        <span>Ano {formatHours(p.yearHours)}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))
      )}
    </section>
  );

  return (
    <AppShell>
      <h1 className="mb-6 text-2xl font-bold">Relatórios</h1>
      <div className="grid gap-6 md:grid-cols-2">
        {list("Horas por projeto", projects, "projectName")}
        {me?.role === "Admin" && list("Horas por usuário", users, "username")}
      </div>
    </AppShell>
  );
}
