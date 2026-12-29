import { createInterface } from "node:readline/promises";
import "../src/localEnvironment.js";
import {
  getOwnerConfiguration,
  hasOwnerActivation,
  normalizeOwnerIdentity,
  setLocalOwner,
} from "../src/utils/ownerConfiguration.js";

const usage = "Uso: node scripts/configure-owner.mjs [número com DDI | JID | --status | --configured]";

async function main(args) {
  if (args.length > 1) {
    throw new Error(usage);
  }

  const [option] = args;
  if (option === "--help" || option === "-h") {
    console.log(usage);
    return;
  }

  if (option === "--status" || option === "--configured") {
    const owner = getOwnerConfiguration();
    if (!owner) {
      if (option === "--status") {
        console.log("O dono ainda não foi configurado.");
      }
      process.exitCode = 1;
      return;
    }
    if (option === "--status") {
      const origin = owner.source === "local" ? "cadastro local" : "PAVUNA_OWNER_LID";
      const state = hasOwnerActivation(owner) ? "ativado" : "aguardando king private no PV";
      console.log(`Dono configurado via ${origin}, ${state}.`);
    }
    return;
  }

  let identity = option;
  if (identity === undefined) {
    if (!process.stdin.isTTY) {
      throw new Error(usage);
    }
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    try {
      do {
        identity = normalizeOwnerIdentity(
          await prompt.question("Número com DDI ou JID do dono: "),
        );
        if (!identity) {
          console.error("Entrada inválida. Informe um número com DDI ou um JID do WhatsApp.");
        }
      } while (!identity);
    } finally {
      prompt.close();
    }
  }

  const updated = setLocalOwner(identity);
  console.log(updated ? "Dono cadastrado." : "Essa conta já está cadastrada.");
  if (!hasOwnerActivation(getOwnerConfiguration())) {
    console.log("Envie king private no privado do bot pela conta cadastrada.");
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
