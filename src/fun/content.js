import fs from "node:fs";
import { createHash } from "node:crypto";
import { funStore } from "./store.js";

const banks = new Map();
export const normalize = (text) => String(text).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]/g, "");
export function bank(type) {
  if (!/^[a-z]+$/.test(type)) throw new Error("Unknown content");
  if (!banks.has(type)) banks.set(type, JSON.parse(fs.readFileSync(new URL(`./content/${type}.json`, import.meta.url), "utf8")));
  return banks.get(type);
}
export function digest(...values) { return createHash("sha256").update(JSON.stringify(values)).digest("hex"); }
export const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
export function choose(list) { return list[Math.floor(Math.random() * list.length)]; }
export function nonRepeating(group, type, items = bank(type), store = funStore) {
  return store.change(group, (state) => {
    const history = state.history[type] ||= [];
    let candidates = items.filter((item) => !history.includes(digest(item)));
    if (!candidates.length) { history.length = 0; candidates = items; }
    const selected = choose(candidates);
    if (selected === undefined) throw new Error("Conteúdo indisponível para essa categoria.");
    history.push(digest(selected)); state.history[type] = history.slice(-Math.min(300, items.length));
    return selected;
  });
}
