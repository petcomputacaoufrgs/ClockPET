export type User = { id: string; username: string; role: "Admin" | "User"; active: boolean };
export type Project = { id: number; name: string; description?: string; color: string; active: boolean };
export type Entry = { id: number; activityId?: string; activityDurationMinutes?: number; userId?: string; username?: string; projectId: number; projectName: string; projectColor: string; startTime: string; endTime?: string; description: string; };

export function formatHoursMinutes(value?: number): string {
  const totalMinutes = Math.max(0, Math.round((value ?? 0) * 60));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export function formatDurationMs(ms: number): string {
  const totalMinutes = Math.max(0, Math.round(ms / 60000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> { const res = await fetch(`/api${path}`, { credentials: "include", headers: { "Content-Type": "application/json", ...options.headers }, ...options }); if (!res.ok) { const body = await res.json().catch(() => ({})); throw new Error(body.message || "Não foi possível concluir a operação."); } return res.status === 204 ? undefined as T : res.json(); }
