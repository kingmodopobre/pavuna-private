export const tiktokMessages = {
  INVALID_URL: "O link não é do TikTok! Envie um link válido ou responda à mensagem que contém o link.",
  NOT_FOUND: "Esse vídeo não foi encontrado. Ele pode ter sido removido.",
  NO_MEDIA: "Nenhum vídeo compatível encontrado nesse link!",
  PROTECTED: "Esse vídeo está privado ou protegido. Só consigo baixar vídeos públicos.",
  RATE_LIMITED: "O limite de downloads foi atingido. Aguarde um pouco e tente novamente.",
  UPSTREAM_ERROR: "O serviço de download está indisponível agora. Tente novamente mais tarde.",
  TIMEOUT: "O download demorou demais. Tente novamente em instantes.",
  SIZE_LIMIT: "O vídeo ultrapassa o limite de envio, mesmo nas qualidades disponíveis.",
  CORRUPT: "O serviço retornou um vídeo inválido. Tente outro link ou tente mais tarde.",
  EXPIRED: "O endereço do vídeo expirou ou está indisponível. Tente novamente.",
  BUSY: "Já existem muitos downloads em andamento. Tente novamente em instantes.",
};
export class TikTokError extends Error {
  constructor(code, retryAfter = 0, details = {}) {
    super(tiktokMessages[code] || tiktokMessages.UPSTREAM_ERROR);
    this.code = code; this.retryAfter = retryAfter;
    for (const key of ["provider", "stage", "httpStatus", "technical"]) if (details[key] !== undefined) this[key] = details[key];
  }
}
export function normalizeTikTokError(error, details = {}) {
  if (error instanceof TikTokError) {
    for (const [key, value] of Object.entries(details)) error[key] ??= value;
    return error;
  }
  return new TikTokError(["AbortError", "TimeoutError"].includes(error.name) ? "TIMEOUT" : "UPSTREAM_ERROR", 0, {
    ...details, technical: typeof error.code === "string" && /^[A-Z0-9_]{1,48}$/.test(error.code) ? error.code : error.name === "SyntaxError" ? "INVALID_JSON" : "REQUEST_FAILED",
  });
}
export function tiktokLog(event, details = {}) {
  const fields = {};
  // Lista fechada: nunca imprime erro bruto, token, título ou URL assinada.
  for (const key of ["provider", "stage", "httpStatus", "code", "technical", "ms", "quality", "bytes", "retryAfter", "cooldownSeconds"]) {
    if (details[key] !== undefined) {
      const value = String(details[key]);
      fields[key] = key === "quality"
        ? /^(?:\d{2,5}p|\d+(?:\.\d+)?k|HD|SD|normal|source|original)$/i.test(value) ? value : "desconhecida"
        : /^[a-zA-Z0-9_ .-]{1,80}$/.test(value) ? value : "omitido";
    }
  }
  console.info(`[TIKTOK] ${event} ${JSON.stringify(fields)}`);
}
