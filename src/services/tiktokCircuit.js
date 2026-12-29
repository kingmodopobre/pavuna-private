export function createProviderCircuit({ now = Date.now, threshold = 3, cooldownMs = 120_000, log = () => {} } = {}) {
  let failures = 0; let openUntil = 0; let probing = false;
  return {
    allow() {
      if (openUntil > now() || probing) return false;
      if (openUntil) probing = true;
      return true;
    },
    success() {
      if (openUntil || failures) log("Prioridade da API principal restaurada", { provider: "DrummerDuck" });
      failures = 0; openUntil = 0; probing = false;
    },
    failure(error) {
      probing = false;
      if (!["UPSTREAM_ERROR", "TIMEOUT", "RATE_LIMITED", "EXPIRED", "CORRUPT"].includes(error.code)) return;
      failures++;
      if (failures >= threshold || openUntil || error.code === "RATE_LIMITED") {
        openUntil = now() + Math.max(cooldownMs, error.retryAfter * 1000 || 0);
        log("API principal em pausa temporaria", { provider: "DrummerDuck", cooldownSeconds: Math.ceil((openUntil - now()) / 1000) });
      }
    },
    release() { probing = false; },
    state() { return { failures, openUntil, probing }; },
  };
}
