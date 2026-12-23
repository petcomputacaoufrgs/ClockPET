"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, Entry, User } from "@/lib/api";
import { useRouter } from "next/navigation";

function formatElapsed(startTime: string) {
  const diffMs = Math.max(0, Date.now() - new Date(startTime).getTime());
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes.toString().padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${seconds.toString().padStart(2, "0")}s`;
  return `${seconds}s`;
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>();
  const [activeTimers, setActiveTimers] = useState<Entry[]>([]);
  const [joiningId, setJoiningId] = useState<number | null>(null);
  const [joinMessage, setJoinMessage] = useState("");
  const router = useRouter();

  const loadActiveTimers = async () => {
   try {
     const timers = await api<Entry[]>("/timer/active");
     setActiveTimers(timers);
   } catch {
     setActiveTimers([]);
   }
  };

  useEffect(() => {
   if (!user) return;
   loadActiveTimers();
   const interval = setInterval(loadActiveTimers, 15000);
   return () => clearInterval(interval);
  }, [user]);

  useEffect(() => { api<User>("/auth/me").then(setUser).catch(() => router.replace("/login")); }, [router]);

  async function joinTimer(timerId: number) {
   try {
     setJoiningId(timerId);
     setJoinMessage("");
     await api("/timer/join", { method: "POST", body: JSON.stringify({ id: timerId }) });
     window.location.reload();
   } catch (e) {
     setJoinMessage(e instanceof Error ? e.message : "Não foi possível participar dessa atividade.");
   } finally {
     setJoiningId(null);
   }
  }

  async function logout() { await api("/auth/logout", { method: "POST" }); router.replace("/login"); }
  if (!user) return <main className="grid min-h-screen place-items-center text-slate-500">Carregando…</main>;
  const links = [["/dashboard", "Dashboard"], ["/time-entries", "Horas"], ["/projects", "Projetos"], ["/reports", "Relatórios"]];
  if (user.role === "Admin") links.push(["/admin/users", "Usuários"], ["/analytics", "Analytics"]);
  const userHasActiveTimer = activeTimers.some(timer => timer.userId === user.id);
  const activeGroups = Array.from(activeTimers.reduce((acc, timer) => {
    const key = timer.activityId ?? `legacy:${timer.projectId}:${(timer.description || "").trim().toLowerCase()}`;
    const activity = acc.get(key) ?? { projectId: timer.projectId, projectName: timer.projectName, projectColor: timer.projectColor || "#4F46E5", description: timer.description, startedAt: timer.startTime, members: [] as Entry[] };
    activity.members.push(timer);
    activity.startedAt = activity.startedAt < timer.startTime ? activity.startedAt : timer.startTime;
    acc.set(key, activity);
    return acc;
  }, new Map<string, { projectId: number; projectName: string; projectColor: string; description: string; startedAt: string; members: Entry[] }>()).values());

  return <div className="min-h-screen"><header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3"><Link href="/dashboard" className="text-lg font-bold text-indigo-700">ClockPET</Link><nav className="flex flex-1 gap-1 overflow-x-auto">{links.map(([href, label]) => <Link key={href} href={href} className="whitespace-nowrap rounded px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">{label}</Link>)}</nav><span className="hidden text-sm text-slate-500 sm:block">{user.username}</span><button onClick={logout} className="text-slate-600 hover:bg-slate-100">Sair</button></div></header>{activeGroups.length > 0 && <div className="border-b bg-sky-50"><div className="mx-auto max-w-6xl px-4 py-4"><div className="flex items-center justify-between gap-3"><h2 className="text-sm font-semibold uppercase tracking-wide text-sky-800">Atividades em andamento</h2><span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-medium text-sky-800">{activeGroups.length}</span></div>{joinMessage && <p className="mt-3 text-sm text-red-600">{joinMessage}</p>}<div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">{activeGroups.map(activity => { const members = activity.members.filter(Boolean); const isCurrentUserInGroup = members.some(member => member.userId === user.id); const activityId = activity.members[0]?.id; const canJoin = !isCurrentUserInGroup && !userHasActiveTimer; return <div key={`${activity.projectId}:${activity.description}`} className="rounded-xl border border-sky-200 bg-white p-3 shadow-sm"><div className="flex items-center justify-between gap-2"><span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700"><span className="h-3 w-3 rounded-full" style={{ backgroundColor: activity.projectColor }} />{activity.projectName}</span><span className="text-xs text-slate-500">{members.length} membro{members.length > 1 ? "s" : ""}</span></div><p className="mt-2 text-sm text-slate-600">{activity.description}</p><div className="mt-3 rounded-lg bg-sky-50 p-2"><p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-sky-700">Participantes</p><div className="flex flex-wrap gap-1">{members.map(member => <span key={`${member.id}-${member.userId}`} className="rounded-full bg-white px-2 py-1 text-xs text-slate-700 ring-1 ring-sky-200">{member.username || "Usuário"}</span>)}</div></div><div className="mt-3 flex items-center justify-between gap-2"><p className="text-xs font-medium text-sky-700">Há {formatElapsed(activity.startedAt)}</p>{canJoin && activityId && <button type="button" disabled={joiningId === activityId} onClick={() => joinTimer(activityId)} className="rounded bg-sky-600 px-2 py-1 text-xs font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300">{joiningId === activityId ? "Participando..." : "Participar"}</button>}</div></div>; })}</div></div></div>}{children}</div>;
}
