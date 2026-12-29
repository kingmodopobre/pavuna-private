import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { DATABASE_DIR } from "../config.js";
import { MusicError } from "./errors.js";

export function createMusicUsage({ file = path.join(DATABASE_DIR, "jamendo-usage.json"), maximum = Math.min(35000, Math.max(1, Number(process.env.JAMENDO_MONTHLY_LIMIT) || 30000)), now = Date.now } = {}) {
  return {
    reserve() {
      const month = new Date(now()).toISOString().slice(0, 7);
      let usage;
      try { usage = JSON.parse(fs.readFileSync(file, "utf8")); }
      catch (error) { if (error.code !== "ENOENT") throw new MusicError("UNAVAILABLE", { stage: "usage" }); }
      if (!usage || usage.month !== month) usage = { month, requests: 0 };
      if (!Number.isSafeInteger(usage.requests) || usage.requests < 0) throw new MusicError("UNAVAILABLE", { stage: "usage" });
      if (usage.requests >= maximum) throw new MusicError("RATE_LIMITED");
      usage.requests++;
      fs.mkdirSync(path.dirname(file), { recursive: true });
      const temporary = `${file}.${randomUUID()}.tmp`;
      try { fs.writeFileSync(temporary, JSON.stringify(usage), { mode: 0o600, flag: "wx" }); fs.renameSync(temporary, file); }
      finally { fs.rmSync(temporary, { force: true }); }
      return usage.requests;
    },
  };
}
