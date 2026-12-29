/**
 * Logs
 *
 * @author Dev Gui
 */
import pkg from "../../package.json" with { type: "json" };
import { BOT_NAME } from "../config.js";

const LOG_NAME = BOT_NAME.toUpperCase();

let consoleNoiseFilterInstalled = false;

export function installConsoleNoiseFilter() {
  if (consoleNoiseFilterInstalled) {
    return;
  }

  const originalConsoleInfo = console.info.bind(console);

  console.info = (...args) => {
    if (args[0] === "Closing session:") {
      warningLog(
        "O WhatsApp fechou uma sessão criptografada antiga para renovar as chaves. Isso é um aviso normal da conexão e não indica erro no bot.",
      );
      return;
    }

    if (args[0] === "Removing old closed session:") {
      warningLog(
        "O WhatsApp removeu uma sessão criptografada antiga já fechada. Isso é limpeza normal do histórico de chaves e não indica erro no bot.",
      );
      return;
    }

    originalConsoleInfo(...args);
  };

  consoleNoiseFilterInstalled = true;
}

export function sayLog(message) {
  console.log(`\x1b[36m[${LOG_NAME} | TALK]\x1b[0m`, message);
}

export function inputLog(message) {
  console.log(`\x1b[30m[${LOG_NAME} | INPUT]\x1b[0m`, message);
}

export function infoLog(message) {
  console.log(`\x1b[34m[${LOG_NAME} | INFO]\x1b[0m`, message);
}

export function successLog(message) {
  console.log(`\x1b[32m[${LOG_NAME} | SUCCESS]\x1b[0m`, message);
}

export function errorLog(message) {
  console.log(`\x1b[31m[${LOG_NAME} | ERROR]\x1b[0m`, message);
}

export function warningLog(message) {
  console.log(`\x1b[33m[${LOG_NAME} | WARNING]\x1b[0m`, message);
}

export function bannerLog() {
  console.log("\x1b[31m      ⋆        ✦        ⋆\x1b[0m");
  console.log("\x1b[31m╭─────── ⋆｡°✩ ─────────╮\x1b[0m");
  console.log("\x1b[1m     " + LOG_NAME + "\x1b[0m");
  console.log("\x1b[31m╰───────── ✦ ──────────╯\x1b[0m");
  console.log("       Versão " + pkg.version + "\n");
}
