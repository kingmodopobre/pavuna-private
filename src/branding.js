import path from "node:path";
import { existsSync } from "node:fs";
import { ASSETS_DIR, BOT_NAME } from "./config.js";

export const MENU_BANNER_PATH = path.join(ASSETS_DIR, "local", "menu-banner.jpg");
export function getMenuBannerPath() {
  return existsSync(MENU_BANNER_PATH)
    ? MENU_BANNER_PATH
    : path.join(ASSETS_DIR, "images", "pavuna-private-banner.jpg");
}
export const AVATAR_PATH = path.join(ASSETS_DIR, "images", "pavuna-private-avatar.jpg");
export const PAVUNA_HEADER = [
  "╔═━☠『 *" + BOT_NAME.toLowerCase() + "* 』═━☠",
  "╚═━══━☠",
].join("\n");

const socketBranding = Symbol("pavuna-message-branding");

export function emphasizeMessageLine(line) {
  if (!line.trim() || /^[\s╭╮╰╯┏┓┗┛┣┫╔╗╚╝╠╣═─━┈┉┊┋│┃║⋆☠☆★✧˚｡°∘·]+$/u.test(line)) return line;
  if (/[*_~`]/.test(line)) return line;
  if (/(?:https?:\/\/|www\.|@\d)/i.test(line)) {
    return line.replace(/^([^:]{1,45}:)(?=\s)/, "*$1*");
  }
  const [, lead, body] = /^(\s*[│┃║]?\s*)(.*)$/.exec(line);
  return body.trim() ? `${lead}*${body}*` : line;
}

export function formatPavunaMessage(text) {
  const original = String(text ?? "");
  if (!/[^\s\u200B-\u200D\uFEFF]/u.test(original)) return original;
  const body = original.trim();
  if (body.startsWith(PAVUNA_HEADER)) return body;
  const alreadyFramed = /^\s*[╭╔┏]/m.test(body);
  let codeBlock = false;
  const lines = body.split("\n").map((line) => {
    if (/^\s*```/.test(line)) {
      codeBlock = !codeBlock;
      return line;
    }
    if (codeBlock) return line;
    const formatted = emphasizeMessageLine(line);
    return alreadyFramed ? formatted : formatted ? `┃ ${formatted}` : "┃";
  });
  const content = alreadyFramed ? lines.join("\n") : [
    "║╭━━━━──────━━━━╮",
    ...lines,
    "║╰━━━━──────━━━━╯",
    "╚═━═━═━ *" + BOT_NAME.toLowerCase() + "* ━═━═━☠",
  ].join("\n");
  return PAVUNA_HEADER + "\n\n" + content;
}

export function decorateOutgoingContent(content) {
  if (!content || typeof content !== "object") return content;
  let result = content;
  for (const field of ["text", "caption"]) {
    if (typeof content[field] !== "string") continue;
    const formatted = formatPavunaMessage(content[field]);
    if (formatted !== content[field]) {
      if (result === content) result = { ...content };
      result[field] = formatted;
    }
  }
  return result;
}

export function installMessageBranding(socket) {
  if (!socket || typeof socket.sendMessage !== "function" || socket[socketBranding]) return;
  const send = socket.sendMessage;
  socket.sendMessage = function (jid, content, ...options) {
    return send.call(this, jid, decorateOutgoingContent(content), ...options);
  };
  Object.defineProperty(socket, socketBranding, { value: true });
}
