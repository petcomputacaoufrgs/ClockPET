"use client";

import { useEffect, useState } from "react";
import AppShell from "@/components/AppShell";
import { api, Entry, formatDurationMs, Project, User } from "@/lib/api";

export default function EntriesPage() {
 const [projects, setProjects] = useState<Project[]>([]);
 const [entries, setEntries] = useState<Entry[]>([]);
 const [activeActivities, setActiveActivities] = useState<Entry[]>([]);
 const [user, setUser] = useState<User>();
 const [timer, setTimer] = useState<Entry | null>();
 const [projectId, setProjectId] = useState("");
 const [description, setDescription] = useState("");
 const [startTime, setStartTime] = useState("09:00");
 const [endTime, setEndTime] = useState("10:00");
 const [message, setMessage] = useState("");
 const [deletingId, setDeletingId] = useState<number | null>(null);
 const [selectedActivityKeys, setSelectedActivityKeys] = useState<string[]>([]);
 const [isGrouping, setIsGrouping] = useState(false);
 const [groupDuration, setGroupDuration] = useState("01:00");

 const refresh = () => {
   api<Project[]>("/projects").then(setProjects);
   api<Entry[]>("/time-entries").then(setEntries);
   api<Entry[]>("/timer/active").then(setActiveActivities).catch(() => setActiveActivities([]));
   api<Entry>("/timer/current").then(setTimer).catch(() => setTimer(null));
   api<User>("/auth/me").then(setUser).catch(() => setUser(undefined));
 };

 const activeGroups = Array.from(activeActivities.reduce((acc, activity) => {
   const key = activity.activityId ?? `legacy:${activity.projectId}:${(activity.description || "").trim().toLowerCase()}`;
   const group = acc.get(key) ?? { projectId: activity.projectId, projectName: activity.projectName, projectColor: activity.projectColor || "#4F46E5", description: activity.description, startedAt: activity.startTime, members: [] as Entry[] };
   group.members.push(activity);
   group.startedAt = group.startedAt < activity.startTime ? group.startedAt : activity.startTime;
   acc.set(key, group);
   return acc;
 }, new Map<string, { projectId: number; projectName: string; projectColor: string; description: string; startedAt: string; members: Entry[] }>()).values());
 const historyGroups = Array.from(entries.filter(entry => entry.endTime).reduce((acc, entry) => {
   const key = entry.activityId ?? `entry:${entry.id}`;
   const group = acc.get(key) ?? { key, projectId: entry.projectId, projectName: entry.projectName, projectColor: entry.projectColor || "#4F46E5", description: entry.description, entries: [] as Entry[] };
   group.entries.push(entry);
   acc.set(key, group);
   return acc;
 }, new Map<string, { key: string; projectId: number; projectName: string; projectColor: string; description: string; entries: Entry[] }>()).values());
 const selectedGroups = historyGroups.filter(group => selectedActivityKeys.includes(group.key));

 useEffect(refresh, []);

 async function joinActivity(activityId: number) {
   try {
     await api("/timer/join", { method: "POST", body: JSON.stringify({ id: activityId }) });
     setMessage("Você entrou na atividade em andamento.");
     refresh();
   } catch (e) {
     setMessage(e instanceof Error ? e.message : "Erro ao participar da atividade.");
   }
 }

 async function deleteActivity(entry: Entry) {
   if (!window.confirm(`Deletar a atividade "${entry.description}"?`)) return;

   try {
     setDeletingId(entry.id);
     await api(`/time-entries/${entry.id}`, { method: "DELETE" });
     setMessage("Atividade deletada.");
     refresh();
   } catch (e) {
     setMessage(e instanceof Error ? e.message : "Erro ao deletar a atividade.");
   } finally {
     setDeletingId(null);
   }

 }

 function toggleActivity(key: string) {
   setSelectedActivityKeys(current => current.includes(key) ? current.filter(value => value !== key) : [...current, key]);
 }

 async function groupActivities(e: React.FormEvent) {
   e.preventDefault();
   try {
     if (selectedGroups.length < 2) throw new Error("Selecione pelo menos duas atividades.");
     if (new Set(selectedGroups.map(group => group.projectId)).size !== 1) throw new Error("As atividades devem pertencer ao mesmo projeto.");
     const [hours, minutes] = groupDuration.split(":").map(Number);
     if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || minutes < 0 || minutes > 59 || (hours === 0 && minutes === 0)) throw new Error("Informe uma duração válida.");
     await api("/time-entries/group", {
       method: "POST",
       body: JSON.stringify({
         timeEntryIds: selectedGroups.flatMap(group => group.entries.map(entry => entry.id)),
         totalDurationMinutes: hours * 60 + minutes
       })
     });
     setMessage("Atividades juntadas com sucesso.");
     setSelectedActivityKeys([]);
     setIsGrouping(false);
     refresh();
   } catch (error) {
     setMessage(error instanceof Error ? error.message : "Erro ao juntar atividades.");
   }
 }

 async function timerAction() {
   try {
     if (timer) await api("/timer/stop", { method: "POST", body: JSON.stringify({ id: timer.id }) });
     else await api("/timer/start", { method: "POST", body: JSON.stringify({ projectId: Number(projectId), description }) });
     setDescription("");
     setMessage("Timer atualizado.");
     refresh();
   } catch (e) {
     setMessage(e instanceof Error ? e.message : "Erro.");
   }
 }

 async function manual(e: React.FormEvent) {
   e.preventDefault();
   try {
     if (!startTime || !endTime) throw new Error("Informe o horário de início e fim.");

     const [startHour, startMinute] = startTime.split(":").map(Number);
     const [endHour, endMinute] = endTime.split(":").map(Number);
     const startDate = new Date();
     startDate.setHours(startHour, startMinute, 0, 0);

     const endDate = new Date(startDate);
     endDate.setHours(endHour, endMinute, 0, 0);
     if (endDate <= startDate) endDate.setDate(endDate.getDate() + 1);

     const durationHours = (endDate.getTime() - startDate.getTime()) / 3600000;
     if (durationHours <= 0 || durationHours > 24) throw new Error("O intervalo deve ter até 24 horas e ser maior que zero.");

     await api("/time-entries", { method: "POST", body: JSON.stringify({ projectId: Number(projectId), description, startTime: startDate.toISOString(), endTime: endDate.toISOString() }) });
     setMessage("Registro manual criado.");
     setStartTime("09:00");
     setEndTime("10:00");
     setDescription("");
     refresh();
   } catch (e) {
     setMessage(e instanceof Error ? e.message : "Erro.");
   }
 }

 return (
   <AppShell>
     <h1 className="mb-6 text-2xl font-bold">Registro de horas</h1>

     <section className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
       <h2 className="mb-4 font-semibold">
         {timer ? (
           <span className="inline-flex items-center gap-2">
             <span className="h-3 w-3 rounded-full" style={{ backgroundColor: timer.projectColor }} />
             <span>Timer: {timer.projectName}</span>
           </span>
         ) : (
           "Iniciar timer"
         )}
       </h2>

       {!timer && (
         <div className="grid gap-3 sm:grid-cols-2">
           <select value={projectId} onChange={e => setProjectId(e.target.value)} required>
             <option value="">Selecione o projeto</option>
             {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
           </select>
           <input placeholder="Descrição do trabalho" value={description} onChange={e => setDescription(e.target.value)} />
         </div>
       )}

       <button disabled={!timer && !projectId} onClick={timerAction} className={`mt-4 text-white ${timer ? "bg-red-600" : "bg-indigo-600"}`}>
         {timer ? "Parar timer" : "Iniciar timer"}
       </button>
       {message && <p className="mt-3 text-sm text-slate-600">{message}</p>}
     </section>

     <form onSubmit={manual} className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
       <h2 className="mb-4 font-semibold">Registro manual</h2>
       <div className="grid gap-3 md:grid-cols-4">
         <select value={projectId} onChange={e => setProjectId(e.target.value)} required>
           <option value="">Projeto</option>
           {projects.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
         </select>
         <label className="flex flex-col gap-1 text-sm text-slate-600">
           <span>Início</span>
           <input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} required />
         </label>
         <label className="flex flex-col gap-1 text-sm text-slate-600">
           <span>Fim</span>
           <input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} required />
         </label>
         <input placeholder="Descrição" value={description} onChange={e => setDescription(e.target.value)} required />
       </div>
       <button className="mt-4 bg-slate-800 text-white">Salvar registro</button>
     </form>

     {!timer && activeGroups.length > 0 && (
       <section className="mb-6 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
         <h2 className="mb-4 font-semibold">Participar de atividade em andamento</h2>
         <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
           {activeGroups.map(activity => {
             const members = activity.members;
             const isCurrentUser = members.some(member => member.userId === user?.id);
             const canJoin = !isCurrentUser && !timer;
             const activityId = members[0]?.id;
             return (
               <div key={`${activity.projectId}:${activity.description}`} className="rounded-xl border border-sky-200 bg-sky-50 p-3">
                 <div className="flex items-center justify-between gap-2">
                   <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-700">
                     <span className="h-3 w-3 rounded-full" style={{ backgroundColor: activity.projectColor }} />
                     {activity.projectName}
                   </span>
                   <span className="text-xs text-slate-500">{members.length} membro{members.length > 1 ? "s" : ""}</span>
                 </div>
                 <p className="mt-2 text-sm text-slate-600">{activity.description}</p>
                 <div className="mt-3 rounded-lg bg-white p-2">
                   <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-sky-700">Participantes</p>
                   <div className="flex flex-wrap gap-1">
                     {members.map(member => (
                       <span key={`${member.id}-${member.userId}`} className="rounded-full bg-sky-50 px-2 py-1 text-xs text-slate-700 ring-1 ring-sky-200">{member.username || "Usuário"}</span>
                     ))}
                   </div>
                 </div>
                 <div className="mt-3 flex items-center justify-between gap-2">
                   <span className="text-xs font-medium text-sky-700">Iniciada há {formatDurationMs(Math.max(0, Date.now() - new Date(activity.startedAt).getTime()))}</span>
                   {canJoin && activityId && (
                     <button type="button" onClick={() => joinActivity(activityId)} className="rounded bg-sky-600 px-2 py-1 text-xs font-medium text-white">
                       Participar
                     </button>
                   )}
                 </div>
               </div>
             );
           })}
         </div>
       </section>
     )}

     <section className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
       <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
         <div>
           <h2 className="font-semibold">Histórico</h2>
         </div>
         {user?.role === "Admin" && (
           <button type="button" onClick={() => setIsGrouping(value => !value)} className="bg-indigo-600 text-white">
             {isGrouping ? "Cancelar" : "Juntar atividades"}
           </button>
         )}
       </div>
       <p className="mb-4 text-sm text-slate-500">Últimas 100 atividades</p>
       {user?.role === "Admin" && isGrouping && (
         <div className="mb-5 rounded-lg border border-indigo-100 bg-indigo-50 p-4">
           <p className="mb-3 text-sm text-indigo-900">Selecione atividades encerradas do mesmo projeto.</p>
           <div className="grid gap-2 md:grid-cols-2">
             {historyGroups.map(group => (
               <label key={group.key} className="flex cursor-pointer items-start gap-3 rounded-lg bg-white p-3 ring-1 ring-indigo-100">
                 <input type="checkbox" checked={selectedActivityKeys.includes(group.key)} onChange={() => toggleActivity(group.key)} className="mt-1" />
                 <span className="min-w-0 text-sm">
                   <span className="flex items-center gap-2 font-medium text-slate-700"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: group.projectColor }} />{group.projectName}</span>
                   <span className="mt-1 block truncate text-slate-600">{group.description}</span>
                   <span className="mt-1 block text-xs text-slate-500">{group.entries.length} registro{group.entries.length > 1 ? "s" : ""} · {group.entries.map(entry => entry.username || "Usuário").join(", ")}</span>
                 </span>
               </label>
             ))}
           </div>
           {selectedGroups.length >= 2 && (
             <form onSubmit={groupActivities} className="mt-4 flex flex-col gap-3 border-t border-indigo-200 pt-4 sm:flex-row sm:items-end">
               <label className="flex flex-col gap-1 text-sm text-slate-700">
                 <span>Hora total da atividade</span>
                 <input
                   type="text"
                   inputMode="numeric"
                   placeholder="hh:mm"
                   maxLength={6}
                   pattern="([0-9]{1,2}):([0-5][0-9])"
                   value={groupDuration}
                   onChange={event => setGroupDuration(event.target.value)}
                   required
                 />
                 <span className="text-xs text-slate-500">Informe uma duração, por exemplo 02:30.</span>
               </label>
               <button type="submit" className="bg-indigo-700 text-white">Confirmar junção</button>
             </form>
           )}
         </div>
       )}
       <div className="overflow-x-auto">
         <table className="w-full text-left text-sm">
           <thead className="border-b text-slate-500">
             <tr>
               <th className="p-2">Usuário</th>
               <th className="p-2">Data</th>
               <th className="p-2">Projeto</th>
               <th className="p-2">Descrição</th>
               <th className="p-2">Duração</th>
               {user?.role === "Admin" && <th className="p-2">Ações</th>}
             </tr>
           </thead>
           <tbody>
             {entries.map(e => (
               <tr key={e.id} className="border-b">
                 <td className="p-2">{e.username || "—"}</td>
                 <td className="p-2">{new Date(e.startTime).toLocaleDateString("pt-BR")}</td>
                 <td className="p-2">
                   <span className="inline-flex items-center gap-2">
                     <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: e.projectColor }} />
                     <span>{e.projectName}</span>
                   </span>
                 </td>
                 <td className="p-2">{e.description}</td>
                 <td className="p-2">{e.endTime ? formatDurationMs(new Date(e.endTime).getTime() - new Date(e.startTime).getTime()) : "Em curso"}</td>
                 {user?.role === "Admin" && (
                   <td className="p-2">
                     <button
                       type="button"
                       onClick={() => deleteActivity(e)}
                       disabled={deletingId === e.id}
                       className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white disabled:cursor-not-allowed disabled:bg-slate-300"
                     >
                       {deletingId === e.id ? "Deletando..." : "Deletar"}
                     </button>
                   </td>
                 )}
               </tr>
             ))}
           </tbody>
         </table>
       </div>
     </section>
   </AppShell>
 );
}