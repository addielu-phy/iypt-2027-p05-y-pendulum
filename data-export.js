/* Public-safe CSV and parameter export helpers. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.BowditchExport = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const PARAMETER_KEYS = [
    "frequencyMode", "modelMode", "gravity", "mass", "lowerLength", "upperLength", "supportSpacing",
    "ampX", "ampY", "phase", "gammaX", "gammaY", "manualP", "manualQ", "maxDenominator", "ratioTolerance",
  ];

  function parameterRecord(params) {
    const out = {};
    for (const key of PARAMETER_KEYS) {
      const value = params[key];
      if (typeof value === "number") out[key] = Number.isFinite(value) ? value : null;
      else if (typeof value === "string") out[key] = value;
      else out[key] = value ?? null;
    }
    return out;
  }

  function csvEscape(value) {
    const text = String(value ?? "");
    return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
  }

  function samplesToCsv(samples, params) {
    const parameters = JSON.stringify(parameterRecord(params));
    const mode = params.modelMode || "linear";
    const lines = ["time_s,x_m,y_m,z_m,vx_m_s,vy_m_s,mode,parameters"];
    for (const sample of samples) {
      lines.push([
        Number(sample.t).toFixed(6),
        Number(sample.x).toFixed(8),
        Number(sample.y).toFixed(8),
        Number(sample.z).toFixed(8),
        Number(sample.vx).toFixed(8),
        Number(sample.vy).toFixed(8),
        csvEscape(mode),
        csvEscape(parameters),
      ].join(","));
    }
    return "\ufeff" + lines.join("\r\n") + "\r\n";
  }

  function triggerDownload(blob, filename) {
    if (typeof document === "undefined") throw new Error("Downloads require a browser document.");
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1200);
  }

  return { PARAMETER_KEYS, parameterRecord, csvEscape, samplesToCsv, triggerDownload };
});
