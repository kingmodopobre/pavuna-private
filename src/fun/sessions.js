import { randomUUID } from "node:crypto";

export function createSessions({ now = Date.now, maximum = 1000 } = {}) {
  const groups = new Map();
  const key = (group, type) => `${group}\0${type}`;
  const prune = () => {
    for (const [id, session] of groups) if (session.expires <= now()) groups.delete(id);
  };
  return {
    prune,
    list(group) { prune(); return [...groups.values()].filter((session) => !group || session.group === group); },
    get(group, type) { prune(); return groups.get(key(group, type)); },
    start(group, type, state, duration = 120_000) {
      prune();
      if (groups.has(key(group, type))) throw new Error("Já existe uma rodada desse jogo no grupo. Termine ou desista antes de iniciar outra.");
      if (groups.size >= maximum) throw new Error("Há muitas partidas ativas agora. Tente novamente em instantes.");
      const session = { ...state, id: randomUUID(), group, type, duration, expires: now() + duration };
      groups.set(key(group, type), session); return session;
    },
    touch(session) { session.expires = now() + session.duration; },
    end(group, type) { const session = groups.get(key(group, type)); groups.delete(key(group, type)); return session; },
    clearGroup(group) { for (const [id, session] of groups) if (session.group === group) groups.delete(id); },
    size() { prune(); return groups.size; },
  };
}
export const sessions = createSessions();
const cleanup = setInterval(() => sessions.prune(), 30_000);
cleanup.unref();
