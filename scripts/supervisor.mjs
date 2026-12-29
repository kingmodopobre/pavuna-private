import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "../src/localEnvironment.js";
import { ensureDependencies, projectRoot } from "./dependencies.mjs";
import { applyUpdate, findUpdate } from "./git-update.mjs";

export async function runSupervisor({
  root = projectRoot,
  intervalMs = Math.max(30, Number(process.env.PAVUNA_UPDATE_INTERVAL_SECONDS) || 60) * 1000,
  autoUpdate = process.env.PAVUNA_AUTO_UPDATE !== "false",
  install = ensureDependencies,
  signal,
  restartDelayMs = 5000,
  log = console.log,
} = {}) {
  let stopping = signal?.aborted || false;
  let child;
  let exitPromise;
  let lastNotice = "";
  const lifecycle = new AbortController();
  const shutdown = () => {
    stopping = true;
    lifecycle.abort();
    if (child?.exitCode === null) child.kill("SIGINT");
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
  signal?.addEventListener("abort", shutdown);

  async function stopChild() {
    if (!child || child.exitCode !== null) return;
    child.kill("SIGINT");
    const timeout = setTimeout(() => { if (child?.exitCode === null) child.kill("SIGKILL"); }, 10000);
    timeout.unref();
    try { await exitPromise; } finally { clearTimeout(timeout); }
  }

  try {
    log(`[Pavuna] Atualizacao automatica ${autoUpdate ? `a cada ${intervalMs / 1000}s` : "desativada"}.`);
    while (!stopping) {
      try { await install(root); } catch (error) {
        log(`[Pavuna] ${error.message} Nova tentativa em 30s.`);
        await sleep(30000, undefined, { signal: lifecycle.signal }).catch(() => {});
        continue;
      }
      if (stopping) break;
      child = spawn(process.execPath, ["src/index.js"], { cwd: root, stdio: "inherit", windowsHide: true });
      exitPromise = new Promise((resolve) => {
        child.once("exit", (code, receivedSignal) => resolve({ code, signal: receivedSignal }));
        child.once("error", (error) => { log(`[Pavuna] ${error.message}`); resolve({ code: 1 }); });
      });

      while (!stopping && child.exitCode === null) {
        const timer = new AbortController();
        const event = await Promise.race([
          sleep(intervalMs, "tick", { signal: timer.signal }).catch(() => "cancelled"),
          exitPromise.then(() => "exit"),
        ]);
        timer.abort();
        if (stopping || event === "exit") break;
        if (!autoUpdate) continue;
        try {
          const plan = await findUpdate(root);
          if (stopping) break;
          if (plan.status !== "update") {
            if (plan.message && plan.message !== lastNotice) log(`[Pavuna] ${plan.message}`);
            lastNotice = plan.message || "";
            continue;
          }
          log(`[Pavuna] Nova versao ${plan.to.slice(0, 8)}. Reiniciando para atualizar...`);
          await stopChild();
          await applyUpdate(plan, { root, install });
          log("[Pavuna] Atualizacao concluida. Reiniciando com a sessao salva.");
          return 75; // termux.sh recarrega tambem o proprio supervisor.
        } catch (error) {
          const notice = `[Pavuna] Atualizacao adiada: ${error.message}`;
          if (notice !== lastNotice) log(notice);
          lastNotice = notice;
        }
      }
      await stopChild();
      if (!stopping) {
        log("[Pavuna] O processo do bot encerrou. Tentando iniciar novamente...");
        await sleep(restartDelayMs, undefined, { signal: lifecycle.signal }).catch(() => {});
      }
    }
    return 0;
  } finally {
    await stopChild();
    process.off("SIGINT", shutdown);
    process.off("SIGTERM", shutdown);
    signal?.removeEventListener("abort", shutdown);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSupervisor().then((code) => { process.exitCode = code; }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
