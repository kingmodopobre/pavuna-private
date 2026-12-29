import fs from "node:fs/promises";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { TEMP_DIR } from "../config.js";
import { WarningError } from "../errors/index.js";
import { safeRequest, readLimitedBody, parsePublicURL } from "../services/httpMedia.js";
import { choose } from "./content.js";
import { participants, author, targets, label, mentionIds } from "./identity.js";
import { fetchJSON, USER_AGENT } from "./apis.js";
import { funStore } from "./store.js";

// Categoria, aliases e ação usada nas mensagens. Todas as categorias são GIFs
// confirmados na documentação Nekos.best, incluindo carry/peck/blowkiss.
export const interactions = [
  ["kiss", "beijar beijo beija kiss", "mandou um beijo para", "💋"],
  ["hug", "abracar abraco abraca abracos", "deu um abraço em", "🫂"],
  ["slap", "tapa", "deu um tapa de mentirinha em", "😂"],
  ["punch", "soco socar soca socao", "mandou um soquinho de desenho para", "🥊"],
  ["kick", "chutar", "deu um chute de faz de conta em", "💨"],
  ["bite", "morder", "deu uma mordidinha de desenho em", "😬"],
  ["pat", "carinho cafune", "fez carinho em", "💖"],
  ["tickle", "cosquinha", "fez cosquinha em", "🤣"],
  ["poke", "cutucar beliscar", "cutucou", "👉"],
  ["cuddle", "agarrar", "chegou para um abraço apertado em", "🤗"],
  ["handhold", "maosdadas", "segurou a mão de", "🤝"],
  ["carry", "carregar", "carregou no colo de desenho", "🫶"],
  ["peck", "selinho", "mandou um selinho de desenho para", "💌"],
  ["blowkiss", "mandarbeijo", "jogou um beijo para", "😘"],
  ["handshake", "cumprimentar", "cumprimentou", "🤝"],
  ["highfive", "tocaqui", "bateu aqui com", "🙌"],
  ["feed", "alimentar", "dividiu um lanchinho com", "🍙"],
  ["stare", "encarar", "ficou encarando", "👀"],
  ["bonk", "bonk", "deu um bonk de desenho em", "🔨"],
  ["dance", "dancar", "entrou no passinho", "💃", true],
  ["cry", "chorar", "abriu a torneirinha de lágrimas", "😭", true],
  ["laugh", "rir", "não conseguiu segurar a risada", "🤣", true],
  ["smile", "sorrir", "distribuiu um sorriso", "😁", true],
  ["sleep", "dormir", "ativou o modo soneca", "😴", true],
  ["run", "correr", "saiu correndo feito personagem", "🏃", true],
  ["nom", "comer", "foi cuidar do lanchinho", "🍜", true],
  ["think", "pensar", "colocou os neurônios para conversar", "🤔", true],
  ["wink", "piscar", "mandou aquela piscadinha", "😉", true],
  ["blush", "vergonha", "ficou da cor do balão", "☺️", true],
  ["angry", "bravo", "ficou bravinho de desenho", "😤", true],
  ["happy", "feliz", "transbordou alegria", "🥳", true],
  ["confused", "confuso", "ficou com um ponto de interrogação na testa", "❔", true],
  ["shocked", "chocado", "travou na surpresa", "😲", true],
  ["bored", "entediado", "ficou olhando o tempo passar", "🥱", true],
  ["clap", "aplaudir", "puxou uma salva de palmas", "👏", true],
  ["yawn", "bocejar", "deu um bocejo daqueles", "🥱", true],
  ["facepalm", "facepalm", "levou a mão ao rosto", "🤦", true],
  ["wave", "acenar", "passou para dar um oi", "👋", true],
  ["tableflip", "revirarmesa", "virou uma mesa imaginária", "┻━┻", true],
];
export const interactionMap = new Map(interactions.flatMap((entry) => entry[1].split(" ").map((alias) => [alias, entry])));

let running = 0;
const blockedCategories = new Map();
export function createInteractionMedia({ request = safeRequest, run = promisify(execFile), temporary = TEMP_DIR } = {}) {
  return async (category, consume) => {
    if (!interactions.some((entry) => entry[0] === category)) throw new Error("INVALID_CATEGORY");
    if ((blockedCategories.get(category) || 0) > Date.now()) throw new WarningError("Essa animação precisa de um intervalo. Tente novamente em instantes. ☠");
    if (running >= 2) throw new WarningError("Já tem animações sendo preparadas. Espere um instante. ☠");
    running++;
    let directory;
    try {
      const result = await fetchJSON(`https://nekos.best/api/v2/${category}`, { request, onHeaders: (headers) => {
        if (headers["x-rate-limit-remaining"] === "0") blockedCategories.set(category, Math.max(Date.now() + 1000, Date.parse(headers["x-rate-limit-reset"]) || Date.now() + 60_000));
      } });
      const url = parsePublicURL(result?.results?.[0]?.url);
      if (url.hostname !== "nekos.best" && !url.hostname.endsWith(".nekos.best")) throw new Error("INVALID_MEDIA");
      const response = await request(url.href, { timeoutMs: 15_000, headers: { "User-Agent": USER_AGENT } });
      if (response.status !== 200) { response.body.destroy(); throw new Error("MEDIA_UNAVAILABLE"); }
      const buffer = await readLimitedBody(response, 16 * 1024 * 1024);
      if (!["GIF87a", "GIF89a"].includes(buffer.toString("ascii", 0, 6))) throw new Error("INVALID_GIF");
      await fs.mkdir(temporary, { recursive: true });
      directory = await fs.mkdtemp(path.join(temporary, "interacao-"));
      const input = path.join(directory, "animation.gif"); const output = path.join(directory, "animation.mp4");
      await fs.writeFile(input, buffer, { mode: 0o600 });
      await run("ffmpeg", ["-nostdin", "-v", "error", "-threads", "1", "-filter_threads", "1", "-i", input,
        "-t", "15", "-vf", "scale=w=512:h=512:force_original_aspect_ratio=decrease:force_divisible_by=2",
        "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", "-fs", "8388608", output],
      { timeout: 30_000, maxBuffer: 64 * 1024 });
      const size = (await fs.stat(output)).size;
      if (!size || size > 8 * 1024 * 1024) throw new Error("INVALID_SIZE");
      return await consume(output);
    } catch (error) {
      if (error.httpStatus === 429) blockedCategories.set(category, Date.now() + Math.max(60, error.retryAfter || 0) * 1000);
      throw error;
    } finally {
      running--;
      if (directory) await fs.rm(directory, { recursive: true, force: true });
    }
  };
}
export const interactionMedia = createInteractionMedia();

export async function handleInteraction(context, media = interactionMedia) {
  const entry = interactionMap.get(context.commandName);
  if (!entry) throw new WarningError("Essa interação não foi encontrada.");
  const [category, , action, emoji, solo] = entry;
  const list = await participants(context);
  const from = author(context, list); const [target] = targets(context, list);
  if (!solo && !target) throw new WarningError(`Marque alguém ou responda à mensagem dessa pessoa.\nExemplo: ${context.prefix}${entry[1].split(" ")[0]} @pessoa`);
  const fromLabel = label(from, list); const targetLabel = target ? label(target, list) : "";
  const variants = solo ? [
    `${fromLabel} ${action}! ${emoji}`, `${emoji} Olha só: ${fromLabel} ${action}.`,
    `${fromLabel} apareceu e ${action}. O grupo ganhou uma cena! ${emoji}`,
    `Cena do dia: ${fromLabel} ${action}. ${emoji}`, `☠ Câmera ligada: ${fromLabel} ${action}! ${emoji}`,
  ] : [
    `${fromLabel} ${action} ${targetLabel}! ${emoji}`,
    `☠ De repente, ${fromLabel} ${action} ${targetLabel}. O grupo viu! ${emoji}`,
    `${fromLabel} chegou sem fazer barulho e ${action} ${targetLabel}. ${emoji}`,
    `Cena de desenho: ${fromLabel} ${action} ${targetLabel}. Cadê a pipoca? ${emoji}`,
    `${fromLabel} ${action} ${targetLabel}. Essa foi para o álbum do grupo! ${emoji}`,
  ];
  const text = target?.jid === from.jid ? `${fromLabel} resolveu interagir com o próprio reflexo. Autoestima em dia! ${emoji}` :
    funStore.change(context.remoteJid, (state) => {
      const history = state.history[`interaction-${category}`] ||= [];
      const available = variants.filter((text) => !history.includes(text));
      const selected = choose(available.length ? available : variants);
      state.history[`interaction-${category}`] = [...history, selected].slice(-4); return selected;
    });
  const mentions = mentionIds(from, target);
  await context.sendWaitReact();
  try {
    await media(category, async (file) => context.socket.sendMessage(context.remoteJid,
      { video: { url: file }, gifPlayback: true, mimetype: "video/mp4", caption: text, mentions }, { quoted: context.webMessage }));
  } catch (error) {
    if (error instanceof WarningError) throw error;
    throw new WarningError("A animação não ficou pronta agora. Tente novamente em instantes. ☠");
  }
}
