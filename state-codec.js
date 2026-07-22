/* Reproducible, allowlisted URL state codec. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.BowditchStateCodec = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const NUMERIC_KEYS = [
    "gravity", "mass", "lowerLength", "upperLength", "supportSpacing", "ampX", "ampY", "phase",
    "gammaX", "gammaY", "manualP", "manualQ", "maxDenominator", "ratioTolerance", "playbackSpeed", "trailLength",
  ];
  const ENUMS = {
    frequencyMode: new Set(["geometry", "manual"]),
    modelMode: new Set(["linear", "nonlinear"]),
    seriesMode: new Set(["displacement", "velocity", "phase"]),
  };
  const ORDER = ["frequencyMode", "modelMode", ...NUMERIC_KEYS, "seriesMode"];

  function encodeState(state) {
    const query = new URLSearchParams();
    for (const key of ORDER) {
      const value = state[key];
      if (NUMERIC_KEYS.includes(key)) {
        const number = Number(value);
        if (Number.isFinite(number)) query.set(key, String(number));
      } else if (ENUMS[key]?.has(String(value))) {
        query.set(key, String(value));
      }
    }
    return query.toString();
  }

  function decodeState(source) {
    const raw = String(source || "").replace(/^[#?]/, "");
    const query = new URLSearchParams(raw);
    const out = {};
    for (const key of NUMERIC_KEYS) {
      if (!query.has(key)) continue;
      const value = Number(query.get(key));
      if (Number.isFinite(value)) out[key] = value;
    }
    for (const [key, allowed] of Object.entries(ENUMS)) {
      const value = query.get(key);
      if (value !== null && allowed.has(value)) out[key] = value;
    }
    return out;
  }

  function summaryText(state, derived = {}) {
    const mode = state.frequencyMode === "manual" ? `教學手動 ${state.manualP}:${state.manualQ}` : "Y形幾何推導";
    return [
      "IYPT 2027 P05｜Y形擺參數摘要",
      `頻率模式：${mode}`,
      `動力模型：${state.modelMode === "nonlinear" ? "解耦非線性RK4近似" : "小振幅線性解析"}`,
      `幾何：s=${state.supportSpacing} m, Lu=${state.upperLength} m, Ll=${state.lowerLength} m`,
      `初始角：αx=${state.ampX}°, αy=${state.ampY}°, Δφ=${state.phase}°`,
      `阻尼：γx=${state.gammaX} s⁻¹, γy=${state.gammaY} s⁻¹`,
      derived.ratio ? `頻率比：${derived.ratio}` : "",
      derived.closure ? `閉合候選：${derived.closure}` : "",
      typeof location !== "undefined" ? `可重現網址：${location.href}` : "",
    ].filter(Boolean).join("\n");
  }

  return { NUMERIC_KEYS, ENUMS, ORDER, encodeState, decodeState, summaryText };
});
