// Save em localStorage (versão web/Pages, sem servidor).
const KEY = "shadow-of-sivion-save";
export const api = {
  async getSave(_args: Record<string, never>): Promise<{ payload: string | null; updatedAt: string | null }> {
    try { return { payload: localStorage.getItem(KEY), updatedAt: null }; }
    catch { return { payload: null, updatedAt: null }; }
  },
  async saveGame(args: { payload: string }): Promise<{ ok: boolean }> {
    try { localStorage.setItem(KEY, args.payload); } catch { /* sem espaço */ }
    return { ok: true };
  },
  async resetSave(_args: Record<string, never>): Promise<{ ok: boolean }> {
    try { localStorage.removeItem(KEY); } catch { /* ok */ }
    return { ok: true };
  },
};
