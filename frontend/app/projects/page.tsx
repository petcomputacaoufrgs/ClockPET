"use client";
import { useEffect, useState } from "react"; import AppShell from "@/components/AppShell"; import { api, Project, User } from "@/lib/api";
export default function ProjectsPage() {
  const [items, setItems] = useState<Project[]>([]);
  const [me, setMe] = useState<User>();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [color, setColor] = useState("#4F46E5");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [editingDescription, setEditingDescription] = useState("");
  const [editingColor, setEditingColor] = useState("#4F46E5");

  const reload = () => api<Project[]>("/projects").then(setItems);

  useEffect(() => {
    reload();
    api<User>("/auth/me").then(setMe);
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    await api("/projects", { method: "POST", body: JSON.stringify({ name, description, color, active: true }) });
    setName("");
    setDescription("");
    setColor("#4F46E5");
    reload();
  }

  async function saveEdit(project: Project) {
    await api(`/projects/${project.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: editingName, description: editingDescription, color: editingColor, active: project.active })
    });
    setEditingId(null);
    reload();
  }

  async function setProjectActive(project: Project, active: boolean) {
    await api(`/projects/${project.id}`, {
      method: "PUT",
      body: JSON.stringify({ name: project.name, description: project.description ?? "", color: project.color, active })
    });
    reload();
  }

  return (
    <AppShell>
      <h1 className="mb-6 text-2xl font-bold">Projetos</h1>

      {me?.role === "Admin" && (
        <form onSubmit={create} className="mb-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200 sm:grid-cols-4">
          <input placeholder="Nome do projeto" value={name} onChange={e => setName(e.target.value)} required />
          <input placeholder="Descrição" value={description} onChange={e => setDescription(e.target.value)} />
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-600">
            <span>Cor</span>
            <input type="color" value={color} onChange={e => setColor(e.target.value)} className="h-9 w-12 cursor-pointer border-0 bg-transparent p-0" />
          </label>
          <button className="bg-indigo-600 text-white">Criar projeto</button>
        </form>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {items.map(p => {
          const isEditing = editingId === p.id;
          return (
            <article key={p.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm" style={{ borderLeft: `4px solid ${p.color}` }}>
              {isEditing ? (
                <div className="space-y-3">
                  <input value={editingName} onChange={e => setEditingName(e.target.value)} className="w-full rounded-lg border px-3 py-2" required />
                  <input value={editingDescription} onChange={e => setEditingDescription(e.target.value)} className="w-full rounded-lg border px-3 py-2" placeholder="Descrição" />
                  <label className="flex items-center gap-2 text-sm text-slate-600">
                    <span>Cor</span>
                    <input type="color" value={editingColor} onChange={e => setEditingColor(e.target.value)} className="h-9 w-12 cursor-pointer border-0 bg-transparent p-0" />
                  </label>
                  <div className="flex gap-2">
                    <button type="button" onClick={() => saveEdit(p)} className="bg-indigo-600 px-3 py-2 text-sm text-white">Salvar</button>
                    <button type="button" onClick={() => setEditingId(null)} className="bg-slate-200 px-3 py-2 text-sm text-slate-700">Cancelar</button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="h-3 w-3 rounded-full" style={{ backgroundColor: p.color }} />
                      <h2 className="font-semibold">{p.name}</h2>
                    </div>
                    {me?.role === "Admin" && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setEditingId(p.id); setEditingName(p.name); setEditingDescription(p.description ?? ""); setEditingColor(p.color); }} className="rounded bg-slate-100 px-2 py-1 text-xs text-slate-700">Editar</button>
                        {p.active ? (
                          <button type="button" onClick={() => setProjectActive(p, false)} className="rounded bg-red-100 px-2 py-1 text-xs text-red-700">Desativar</button>
                        ) : (
                          <button type="button" onClick={() => setProjectActive(p, true)} className="rounded bg-emerald-100 px-2 py-1 text-xs text-emerald-700">Reativar</button>
                        )}
                      </div>
                    )}
                  </div>
                  <p className="mt-2 text-sm text-slate-500">{p.description || "Sem descrição"}</p>
                  {!p.active && <span className="mt-3 inline-block text-xs text-amber-700">Inativo</span>}
                </>
              )}
            </article>
          );
        })}
      </div>
    </AppShell>
  );
}
