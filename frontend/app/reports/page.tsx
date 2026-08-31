"use client";
import { useEffect, useState } from "react"; import AppShell from "@/components/AppShell"; import { api, User } from "@/lib/api";
type Row = { projectId?: number; projectName?: string; projectColor?: string; userId?: string; username?: string; hours: number; weekHours?: number; semesterHours?: number; yearHours?: number };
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
          <div key={r.projectId ?? r.userId ?? `${title}-${r[key]}`} className="flex items-center justify-between gap-3 border-b py-3 text-sm last:border-b-0">
            <span className="inline-flex items-center gap-2">
              {key === "projectName" && (
                <span className="h-3 w-3 rounded-full" style={{ backgroundColor: r.projectColor || "#4F46E5" }} />
              )}
              <span>{r[key]}</span>
            </span>
            <div className="text-right">
              <div className="font-semibold">{r.hours.toFixed(1)} h</div>
              {key === "username" && (
                <div className="mt-1 flex flex-wrap justify-end gap-2 text-[11px] text-slate-500">
                  <span>Semana {((r.weekHours ?? 0)).toFixed(1)}h</span>
                  <span>Semestre {((r.semesterHours ?? 0)).toFixed(1)}h</span>
                  <span>Ano {((r.yearHours ?? 0)).toFixed(1)}h</span>
                </div>
              )}
            </div>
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
