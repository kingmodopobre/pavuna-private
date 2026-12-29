import { formatPavunaMessage } from "./branding.js";

export const welcomeMessage = formatPavunaMessage("╭─ ⋆｡°✩\n│ @member chegou!\n│ Fica à vontade por aqui.\n╰────── ☠");
export const exitMessage = formatPavunaMessage("╭─ ⋆｡°✩\n│ @member saiu do grupo.\n╰────── ✧");

export function clearChat() {
  return formatPavunaMessage("      ☆  ·  ☠  ·  ☆\n━━━━━━━━━━━━━━━━\n      segue o papo\n━━━━━━━━━━━━━━━━\n      ☆  ·  ☠  ·  ☆");
}
