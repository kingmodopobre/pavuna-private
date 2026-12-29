import { formatPavunaMessage } from "./branding.js";

export const welcomeMessage = formatPavunaMessage("╭─ *ENTRADA REGISTRADA*\n╰─ @member, boas-vindas ao grupo.");
export const exitMessage = formatPavunaMessage("╭─ *SAÍDA REGISTRADA*\n╰─ @member saiu do grupo.");

export function clearChat() {
  return formatPavunaMessage("╭─ *MARCADOR DA CONVERSA*\n╰─ A conversa continua daqui.");
}
