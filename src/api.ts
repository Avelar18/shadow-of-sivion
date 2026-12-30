// Save local (localStorage) — versão standalone/GitHub Pages, sem servidor.
const KEY = "shadow-of-sivion-save";
export const api = {
  async getSave(_args: Record<string, never>): Promise<{ payload: string | null; updatedAt: string | null }> {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return { payload: null, updatedAt: null };
      const parsed = JSON.parse(raw) as { payload: string; updatedAt: string };
      return { payload: parsed.payload ?? null, updatedAt: parsed.updatedAt ?? null };
    } catch { return { payload: null, updatedAt: null }; }
  },
  async saveGame(args: { payload: string }): Promise<{ ok: boolean }> {
    try { localStorage.setItem(KEY, JSON.stringify({ payload: args.payload, updatedAt: new Date().toISOString() })); } catch { /* armazenamento cheio/bloqueado */ }
    return { ok: true };
  },
  async resetSave(_args: Record<string, never>): Promise<{ ok: boolean }> {
    try { localStorage.removeItem(KEY); } catch { /* ignore */ }
    return { ok: true };
  },
};
