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
export const PAVUNA_HEADER = "╾━┫ *" + BOT_NAME.toUpperCase() + "* ┣━╼";

export function formatPavunaMessage(text) {
  const body = String(text ?? "").trim();
  if (!body) return PAVUNA_HEADER;
  if (body.startsWith(PAVUNA_HEADER)) return body;

  // Mantém URLs, menções e mensagens já formatadas legíveis no WhatsApp.
  const isPlainLine = !/[\n\r*_~`]/.test(body) && !/https?:\/\/|@\d/i.test(body);
  const content = isPlainLine ? "*" + body + "*" : body;
  return PAVUNA_HEADER + "\n⛧ " + content;
}
