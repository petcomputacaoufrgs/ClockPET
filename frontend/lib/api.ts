export type User = { id: string; username: string; role: "Admin" | "User"; active: boolean };
export type Project = { id: number; name: string; description?: string; active: boolean };
export type Entry = { id: number; projectId: number; projectName: string; startTime: string; endTime?: string; description: string; username: string };
export async function api<T>(path: string, options: RequestInit = {}): Promise<T> { const res = await fetch(`/api${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...options.headers }, ...options }); if (!res.ok) { const body = await res.json().catch(() => ({})); throw new Error(body.message || "Não foi possível concluir a operação."); } return res.status === 204 ? undefined as T : res.json(); }
