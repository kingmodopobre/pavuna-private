import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DATABASE_DIR } from "../config.js";

export function createFunStore(file = path.join(DATABASE_DIR, "brincadeiras.json")) {
  function read() {
    try {
      const data = JSON.parse(fs.readFileSync(file, "utf8"));
      if (data.version !== 1 || !data.groups || typeof data.groups !== "object") throw new Error("Invalid data");
      return data;
    } catch (error) {
      if (error.code === "ENOENT") return { version: 1, groups: {} };
      throw new Error("Não foi possível ler os dados das brincadeiras. O arquivo foi preservado para conferência.");
    }
  }
  function ensure(data, group) {
    if (typeof group !== "string" || !group.endsWith("@g.us") || group.length > 128) throw new Error("Use este recurso em um grupo.");
    return data.groups[group] ||= { enabled: false, volunteers: [], couples: [], proposals: {}, scores: {}, completed: [], history: {} };
  }
  function write(data) {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    const temporary = `${file}.${randomUUID()}.tmp`;
    try {
      fs.writeFileSync(temporary, JSON.stringify(data), { mode: 0o600, flag: "wx" });
      fs.renameSync(temporary, file);
    } finally { fs.rmSync(temporary, { force: true }); }
  }
  return {
    group(group) { return structuredClone(ensure(read(), group)); },
    change(group, mutate) {
      // A transação é síncrona, sem await entre leitura e gravação.
      const data = read(); const state = ensure(data, group);
      for (const [target, proposal] of Object.entries(state.proposals)) {
        if (proposal.expires <= Date.now()) delete state.proposals[target];
      }
      const result = mutate(state);
      if (result?.then) throw new Error("Transações de brincadeiras devem ser síncronas.");
      write(data); return result;
    },
    enabled(group) { return this.group(group).enabled === true; },
    award(group, gameId, results) {
      return this.change(group, (state) => {
        if (state.completed.includes(gameId)) return false;
        state.completed.push(gameId); state.completed = state.completed.slice(-2000);
        for (const { jid, result, points = 0, correct = 0 } of results) {
          const score = state.scores[jid] ||= { points: 0, wins: 0, losses: 0, draws: 0, played: 0, correct: 0, streak: 0 };
          score.played++; score.points += points; score.correct += correct;
          if (result === "win") { score.wins++; score.streak++; }
          else { score.streak = 0; if (result === "draw") score.draws++; else score.losses++; }
        }
        return true;
      });
    },
  };
}
export const funStore = createFunStore();
