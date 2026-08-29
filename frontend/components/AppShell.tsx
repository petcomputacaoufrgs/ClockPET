"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, User } from "@/lib/api";
import { useRouter } from "next/navigation";
export default function AppShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(); const router = useRouter();
  useEffect(() => { api<User>("/auth/me").then(setUser).catch(() => router.replace("/login")); }, [router]);
  async function logout() { await api("/auth/logout", { method: "POST" }); router.replace("/login"); }
  if (!user) return <main className="grid min-h-screen place-items-center text-slate-500">Carregando…</main>;
  const links = [["/dashboard", "Dashboard"], ["/time-entries", "Horas"], ["/projects", "Projetos"], ["/reports", "Relatórios"]];
  if (user.role === "Admin") links.push(["/admin/users", "Usuários"], ["/admin/time-entries", "Administração"]);
  return <div className="min-h-screen"><header className="border-b bg-white"><div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3"><Link href="/dashboard" className="text-lg font-bold text-indigo-700">ClockPET</Link><nav className="flex flex-1 gap-1 overflow-x-auto">{links.map(([href, label]) => <Link key={href} href={href} className="whitespace-nowrap rounded px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">{label}</Link>)}</nav><span className="hidden text-sm text-slate-500 sm:block">{user.username}</span><button onClick={logout} className="text-slate-600 hover:bg-slate-100">Sair</button></div></header><main className="mx-auto max-w-6xl p-4 md:p-6">{children}</main></div>;
}

