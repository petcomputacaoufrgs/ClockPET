"use client";
import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, User } from "@/lib/api";
export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("User");
  const [error, setError] = useState("");
  const reload = () =>
    api<User[]>("/users")
      .then(setUsers)
      .catch((e) => setError(e.message));
  useEffect(() => {
  reload();
}, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/users", {
        method: "POST",
        body: JSON.stringify({ username, password, role, active: true }),
      });
      setUsername("");
      setPassword("");
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro");
    }
  }
  async function disable(id: string) {
    await api(`/users/${id}`, { method: "DELETE" });
    reload();
  }
  return (
    <AppShell>
      <h1 className="mb-6 text-2xl font-bold">Usuários</h1>
      <form
        onSubmit={submit}
        className="mb-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 md:grid-cols-4"
      >
        <input
          placeholder="Usuário"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
        />
        <input
          placeholder="Senha (mín. 8)"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <select value={role} onChange={(e) => setRole(e.target.value)}>
          <option>User</option>
          <option>Admin</option>
        </select>
        <button className="bg-indigo-600 text-white">Criar usuário</button>
      </form>
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}
      <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
        <div className="space-y-2">
          {users.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between border-b py-2 text-sm"
            >
              <span>
                {u.username} <em className="ml-2 text-slate-500">{u.role}</em>
              </span>
              {u.active ? (
                <button
                  className="text-red-600 hover:bg-red-50"
                  onClick={() => disable(u.id)}
                >
                  Desativar
                </button>
              ) : (
                <span className="text-slate-400">Inativo</span>
              )}
            </div>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
