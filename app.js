"use strict";

(async function () {
  const P = window.BowditchPhysics;
  const Exporter = window.BowditchExport;
  const Codec = window.BowditchStateCodec;
  if (!P || !Exporter || !Codec) throw new Error("Physics/export/state modules failed to load.");

  const $ = (id) => document.getElementById(id);
  const ids = [
    "presetSelect","playPause","stepOnce","resetSim","clearTrail","resetView","toggleTrail","toggleGhosts","toggleHelpers","toggleTheory",
    "downloadCsv","exportPng","copySummary","frequencyMode","manualRatioPanel","manualP","manualQ","manualModeBadge","modelMode",
    "maxDenominator","ratioTolerance","supportSpacing","upperLength","lowerLength","mass","ampX","ampY","phase","gammaX","gammaY",
    "gravity","playbackSpeed","trailLength","seriesMode","traceCanvas","seriesCanvas","threeMount","theoryPanel","statusRegion",
    "modelNotice","largeAngleWarning","constraintWarning","geometryError","traceScale","traceNote","seriesDescription","timeVal",
    "aVal","spacingVal","upperLengthVal","lowerLengthVal","depthVal","effectiveXVal","effectiveYVal","massVal","omegaXVal","omegaYVal",
    "frequencyXVal","frequencyYVal","ratioVal","ratioHint","closureVal","closureHint","currentXVal","currentYVal","currentZVal","constraintMaxVal",
  ];
  const el = Object.fromEntries(ids.map((id) => [id, $(id)]));
  const rad = (degrees) => Number(degrees) * Math.PI / 180;
  const deg = (radians) => Number(radians) * 180 / Math.PI;
  const finite = (value, fallback = 0) => Number.isFinite(Number(value)) ? Number(value) : fallback;
  const format = (value, digits = 3) => Number.isFinite(value) ? value.toFixed(digits) : "—";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  let createPendulumScene = null;
  let three = null;
  try {
    ({ createPendulumScene } = await import("./three-scene.js"));
  } catch (error) {
    console.error("Three.js scene load failed", error);
    el.threeMount.innerHTML = '<p class="field-error">Three.js CDN載入失敗；請檢查網路後重新整理。其餘物理圖仍可使用。</p>';
  }
  if (createPendulumScene) {
    try {
      three = createPendulumScene(el.threeMount);
    } catch (error) {
      console.error("Three.js scene construction failed", error);
      el.threeMount.innerHTML = '<p class="field-error">此裝置無法建立WebGL場景；其餘物理圖仍可使用。</p>';
    }
  }

  const presets = {
    geometry32: { frequencyMode:"geometry", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:4.43, phase:90, gammaX:0, gammaY:0, manualP:3, manualQ:2, maxDenominator:10, ratioTolerance:.0015, trailLength:20, playbackSpeed:1, seriesMode:"displacement" },
    geometryDamped: { frequencyMode:"geometry", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:6, phase:70, gammaX:.025, gammaY:.06, manualP:3, manualQ:2, maxDenominator:10, ratioTolerance:.0015, trailLength:30, playbackSpeed:1, seriesMode:"displacement" },
    nonlinear: { frequencyMode:"geometry", modelMode:"nonlinear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:25, ampY:21, phase:60, gammaX:0, gammaY:0, manualP:3, manualQ:2, maxDenominator:10, ratioTolerance:.0015, trailLength:35, playbackSpeed:1, seriesMode:"displacement" },
    circle: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:4.43, phase:90, gammaX:0, gammaY:0, manualP:1, manualQ:1, maxDenominator:10, ratioTolerance:.0015, trailLength:12, playbackSpeed:1, seriesMode:"displacement", equalDisplacement:true },
    line: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:4.43, phase:0, gammaX:0, gammaY:0, manualP:1, manualQ:1, maxDenominator:10, ratioTolerance:.0015, trailLength:12, playbackSpeed:1, seriesMode:"displacement", equalDisplacement:true },
    manual21: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:7, phase:90, gammaX:0, gammaY:0, manualP:2, manualQ:1, maxDenominator:10, ratioTolerance:.0015, trailLength:12, playbackSpeed:.5, seriesMode:"displacement" },
    manual32: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:8, phase:90, gammaX:0, gammaY:0, manualP:3, manualQ:2, maxDenominator:10, ratioTolerance:.0015, trailLength:16, playbackSpeed:.5, seriesMode:"displacement" },
    manual43: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:8, phase:45, gammaX:0, gammaY:0, manualP:4, manualQ:3, maxDenominator:10, ratioTolerance:.0015, trailLength:20, playbackSpeed:.5, seriesMode:"displacement" },
    manual54: { frequencyMode:"manual", modelMode:"linear", lowerLength:.4, upperLength:.583095, supportSpacing:.6, mass:.25, gravity:9.81, ampX:10, ampY:8, phase:90, gammaX:0, gammaY:0, manualP:5, manualQ:4, maxDenominator:10, ratioTolerance:.0015, trailLength:24, playbackSpeed:.5, seriesMode:"displacement" },
  };

  let params = null;
  let currentState = null;
  let nonlinearState = null;
  let nonlinearAccumulator = 0;
  let simTime = 0;
  let trail = [];
  let series = [];
  let running = !reducedMotion;
  let lastTimestamp = null;
  let lastSampleTime = -Infinity;
  let trailVisible = true;
  let ghostsVisible = true;
  let helpersVisible = true;

  const outputFormatters = {
    supportSpacing: (v) => `${Number(v).toFixed(2)} m`, upperLength: (v) => `${Number(v).toFixed(3)} m`, lowerLength: (v) => `${Number(v).toFixed(2)} m`,
    mass: (v) => `${Number(v).toFixed(2)} kg`, ampX: (v) => `${Number(v).toFixed(1)}°`, ampY: (v) => `${Number(v).toFixed(1)}°`, phase: (v) => `${Math.round(Number(v))}°`,
    gammaX: (v) => `${Number(v).toFixed(3)} s⁻¹`, gammaY: (v) => `${Number(v).toFixed(3)} s⁻¹`, gravity: (v) => `${Number(v).toFixed(2)} m/s²`,
    trailLength: (v) => `${Math.round(Number(v))} s`, maxDenominator: (v) => `${Math.round(Number(v))}`, ratioTolerance: (v) => `${(Number(v)*100).toFixed(2)}%`,
  };

  function announce(message) { el.statusRegion.textContent = message; }

  function refreshOutputs() {
    for (const [id, formatter] of Object.entries(outputFormatters)) {
      const output = $(`${id}Out`);
      if (output && el[id]) output.textContent = formatter(el[id].value);
    }
  }

  function setAmplitudeBounds() {
    const max = el.modelMode.value === "nonlinear" ? 30 : 15;
    for (const input of [el.ampX, el.ampY]) {
      input.max = String(max);
      if (Number(input.value) > max) input.value = String(max);
    }
  }

  function normalizeModeCombination(changedId = "") {
    const manualOption = el.frequencyMode.querySelector('option[value="manual"]');
    const nonlinearOption = el.modelMode.querySelector('option[value="nonlinear"]');
    if (el.frequencyMode.value === "manual" && el.modelMode.value === "nonlinear") {
      if (changedId === "frequencyMode") el.modelMode.value = "linear";
      else el.frequencyMode.value = "geometry";
    }
    manualOption.disabled = el.modelMode.value === "nonlinear";
    nonlinearOption.disabled = el.frequencyMode.value === "manual";
  }

  function keepGeometryValid(changedId = "") {
    let spacing = finite(el.supportSpacing.value, .6);
    let upper = finite(el.upperLength.value, .583);
    const maximumSpacing = Math.min(Number(el.supportSpacing.max), 2 * upper * .995);
    let corrected = false;
    if (spacing >= 2 * upper) {
      if (changedId === "upperLength") {
        spacing = maximumSpacing;
        el.supportSpacing.value = String(spacing);
      } else {
        upper = Math.min(Number(el.upperLength.max), spacing / 2 + .005);
        el.upperLength.value = String(upper);
        if (spacing >= 2 * upper) {
          spacing = Math.min(Number(el.supportSpacing.max), 2 * upper * .995);
          el.supportSpacing.value = String(spacing);
        }
      }
      corrected = true;
    }
    el.geometryError.hidden = !corrected;
    el.geometryError.textContent = corrected ? "已自動限制參數以滿足 Lu > a（亦即 s < 2Lu）；未產生無效平方根。" : "";
  }

  function readParams(changedId = "") {
    normalizeModeCombination(changedId);
    setAmplitudeBounds();
    keepGeometryValid(changedId);
    const lowerLength = finite(el.lowerLength.value, .4);
    const upperLength = finite(el.upperLength.value, .583095);
    const supportSpacing = finite(el.supportSpacing.value, .6);
    const geometry = P.deriveGeometry({ lowerLength, upperLength, supportSpacing });
    return {
      geometry,
      lowerLength, upperLength, supportSpacing,
      gravity: finite(el.gravity.value, 9.81), mass: finite(el.mass.value, .25),
      amplitudeX: rad(el.ampX.value), amplitudeY: rad(el.ampY.value),
      ampX: finite(el.ampX.value), ampY: finite(el.ampY.value), phase: finite(el.phase.value),
      phaseRadians: rad(el.phase.value),
      betaX: finite(el.gammaX.value), betaY: finite(el.gammaY.value), gammaX: finite(el.gammaX.value), gammaY: finite(el.gammaY.value),
      frequencyMode: el.frequencyMode.value, manualP: Math.max(1, Math.round(finite(el.manualP.value, 1))), manualQ: Math.max(1, Math.round(finite(el.manualQ.value, 1))),
      modelMode: el.modelMode.value, maxDenominator: Math.max(2, Math.round(finite(el.maxDenominator.value, 10))), ratioTolerance: finite(el.ratioTolerance.value, .0015),
      playbackSpeed: finite(el.playbackSpeed.value, 1), trailLength: finite(el.trailLength.value, 20), seriesMode: el.seriesMode.value,
      phase: rad(el.phase.value),
    };
  }

  function stateForModel() {
    return params.modelMode === "nonlinear" ? P.nonlinearView(nonlinearState, params) : P.linearState(params, simTime);
  }

  function appendSample(state, force = false) {
    if (!force && state.t - lastSampleTime < 1 / 90) return;
    const sample = { t:state.t, x:state.x, y:state.y, z:state.z, vx:state.vx, vy:state.vy, thetaX:state.thetaX, thetaY:state.thetaY, thetaDotX:state.thetaDotX, thetaDotY:state.thetaDotY, envelopeX:state.envelopeX, envelopeY:state.envelopeY, junction:state.junction };
    trail.push(sample); series.push(sample); lastSampleTime = state.t;
    const trailCutoff = state.t - params.trailLength;
    const seriesCutoff = state.t - Math.min(16, params.trailLength);
    while (trail.length > 2 && trail[0].t < trailCutoff) trail.shift();
    while (series.length > 2 && series[0].t < seriesCutoff) series.shift();
    if (trail.length > 7000) trail.splice(0, trail.length - 7000);
    if (series.length > 2200) series.splice(0, series.length - 2200);
  }

  function setRunning(next) {
    running = Boolean(next);
    el.playPause.setAttribute("aria-pressed", String(running));
    el.playPause.querySelector("span").textContent = running ? "Ⅱ" : "▶";
    el.playPause.querySelector("b").textContent = running ? "暫停" : "播放";
    lastTimestamp = null;
  }

  function resetSimulation({ keepRunning = true, resetCamera = false, changedId = "" } = {}) {
    params = readParams(changedId);
    simTime = 0; nonlinearAccumulator = 0; lastSampleTime = -Infinity;
    nonlinearState = P.createNonlinearState(params);
    currentState = stateForModel();
    trail = []; series = [];
    appendSample(currentState, true);
    if (!keepRunning) setRunning(false);
    refreshOutputs();
    updateFrequencyModeUI();
    updateDiagnostics(true);
    drawAll(resetCamera);
    syncHash();
  }

  function advanceBy(delta) {
    if (params.modelMode === "linear") {
      simTime += delta;
      currentState = P.linearState(params, simTime);
    } else {
      nonlinearAccumulator += delta;
      let guard = 0;
      while (nonlinearAccumulator >= P.FIXED_DT && guard < 3000) {
        nonlinearState = P.advanceNonlinear(nonlinearState, params, P.FIXED_DT);
        nonlinearAccumulator -= P.FIXED_DT;
        guard += 1;
      }
      simTime = nonlinearState.t;
      currentState = P.nonlinearView(nonlinearState, params);
    }
    appendSample(currentState);
  }

  function resizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(280, Math.round(rect.width));
    const height = Math.max(180, Math.round(rect.height));
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (canvas.width !== Math.round(width*dpr) || canvas.height !== Math.round(height*dpr)) {
      canvas.width = Math.round(width*dpr); canvas.height = Math.round(height*dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr,0,0,dpr,0,0); ctx.lineCap = "round"; ctx.lineJoin = "round";
    return { ctx, width, height };
  }

  function drawGrid(ctx, width, height, spacing = 36) {
    ctx.save(); ctx.strokeStyle = "rgba(170,195,215,.075)"; ctx.lineWidth = 1;
    for (let x=spacing;x<width;x+=spacing){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,height);ctx.stroke();}
    for (let y=spacing;y<height;y+=spacing){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(width,y);ctx.stroke();}
    ctx.restore();
  }
  function stroke(ctx,a,b,color,width=1){ctx.save();ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();ctx.restore();}

  function traceTransform(width,height){
    const pad=Math.max(34,Math.min(width,height)*.09);
    const ax=params.geometry.lowerLength*Math.sin(params.amplitudeX);
    const ay=params.geometry.longLength*Math.sin(params.amplitudeY);
    const extent=Math.max(.03,Math.abs(ax),Math.abs(ay))*1.17;
    const scale=Math.min((width-2*pad)/(2*extent),(height-2*pad)/(2*extent));
    return {pad,extent,scale,map:(x,y)=>({x:width/2+x*scale,y:height/2-y*scale})};
  }

  function drawTrace(){
    const {ctx,width,height}=resizeCanvas(el.traceCanvas);
    ctx.fillStyle="#070c14";ctx.fillRect(0,0,width,height);drawGrid(ctx,width,height,Math.max(32,Math.round(width/14)));
    const tr=traceTransform(width,height);const origin=tr.map(0,0);
    stroke(ctx,{x:tr.pad,y:origin.y},{x:width-tr.pad,y:origin.y},"rgba(37,217,248,.45)",1.2);
    stroke(ctx,{x:origin.x,y:tr.pad},{x:origin.x,y:height-tr.pad},"rgba(241,91,181,.45)",1.2);
    if(params.modelMode==="linear"){
      const f=P.modeFrequencies(params.geometry,params.gravity,params);const closure=P.closureMetrics(f,params.maxDenominator,params.ratioTolerance);
      const duration=closure.closes&&closure.closureTime<60?closure.closureTime:Math.min(32,params.trailLength*1.5);const count=Math.min(2200,Math.max(500,Math.round(duration*100)));
      ctx.save();ctx.strokeStyle="rgba(203,220,230,.20)";ctx.setLineDash([4,5]);ctx.lineWidth=1;ctx.beginPath();
      for(let i=0;i<=count;i++){const s=P.linearState(params,duration*i/count);const q=tr.map(s.x,s.y);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);}ctx.stroke();ctx.restore();
    }
    if(trailVisible&&trail.length>1){
      for(let i=1;i<trail.length;i++){const a=tr.map(trail[i-1].x,trail[i-1].y);const b=tr.map(trail[i].x,trail[i].y);const u=i/trail.length;ctx.strokeStyle=`rgba(${Math.round(241-204*u)},${Math.round(91+126*u)},${Math.round(181+67*u)},${.12+.8*u})`;ctx.lineWidth=1+1.4*u;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke();}
    }
    const now=tr.map(currentState.x,currentState.y);ctx.save();ctx.shadowColor="#ffffff";ctx.shadowBlur=14;ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(now.x,now.y,4.5,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.font="11px monospace";ctx.fillStyle="#25d9f8";ctx.fillText("x",width-tr.pad+7,origin.y+4);ctx.fillStyle="#f15bb5";ctx.fillText("y",origin.x+7,tr.pad-7);
    el.traceScale.textContent=`±${tr.extent.toFixed(3)} m`;
  }

  function drawSeries(){
    const {ctx,width,height}=resizeCanvas(el.seriesCanvas);ctx.fillStyle="#070c14";ctx.fillRect(0,0,width,height);drawGrid(ctx,width,height,Math.max(34,Math.round(width/28)));
    const visible=series.slice();if(visible.length<2)return;const mode=params.seriesMode;
    if(mode==="phase"){drawPhase(ctx,width,height,visible);return;}
    const pad={l:52,r:20,t:22,b:30};const start=visible[0].t,end=Math.max(start+.01,visible.at(-1).t);
    const keys=mode==="velocity"?["vx","vy"]:["x","y"];let max=Math.max(.001,...visible.flatMap(s=>keys.map(k=>Math.abs(s[k]||0))))*1.15;
    const map=(t,v)=>({x:pad.l+(t-start)/(end-start)*(width-pad.l-pad.r),y:height/2-v/max*(height-pad.t-pad.b)/2});
    const draw=(key,color)=>{ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();visible.forEach((s,i)=>{const q=map(s.t,s[key]||0);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.stroke();};
    draw(keys[0],"#25d9f8");draw(keys[1],"#f15bb5");stroke(ctx,{x:pad.l,y:height/2},{x:width-pad.r,y:height/2},"rgba(255,255,255,.22)");
    if(mode==="displacement"&&params.modelMode==="linear"){
      const drawEnvelope=(key,sign,color)=>{ctx.save();ctx.strokeStyle=color;ctx.setLineDash([5,5]);ctx.beginPath();visible.forEach((s,i)=>{const q=map(s.t,sign*(s[key]||0));i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.stroke();ctx.restore();};
      drawEnvelope("envelopeX",1,"rgba(37,217,248,.35)");drawEnvelope("envelopeX",-1,"rgba(37,217,248,.35)");drawEnvelope("envelopeY",1,"rgba(241,91,181,.3)");drawEnvelope("envelopeY",-1,"rgba(241,91,181,.3)");
    }
    ctx.font="11px monospace";ctx.fillStyle="rgba(210,225,235,.7)";ctx.fillText(`+${max.toFixed(3)} ${mode==="velocity"?"m/s":"m"}`,6,pad.t);ctx.fillText(`${start.toFixed(1)} s`,pad.l,height-8);ctx.fillText(`${end.toFixed(1)} s`,width-60,height-8);
    el.seriesDescription.textContent=mode==="velocity"?"vx(t)、vy(t)速度序列":"x(t)、y(t)與振幅包絡";
  }

  function drawPhase(ctx,width,height,visible){
    const panels=[{x:0,w:width/2,key:"x",v:"vx",color:"#25d9f8",label:"x–vx"},{x:width/2,w:width/2,key:"y",v:"vy",color:"#f15bb5",label:"y–vy"}];
    panels.forEach(panel=>{const pad=32;const maxQ=Math.max(.001,...visible.map(s=>Math.abs(s[panel.key])));const maxV=Math.max(.001,...visible.map(s=>Math.abs(s[panel.v])));const map=s=>({x:panel.x+panel.w/2+s[panel.key]/maxQ*(panel.w/2-pad),y:height/2-s[panel.v]/maxV*(height/2-pad)});stroke(ctx,{x:panel.x+pad,y:height/2},{x:panel.x+panel.w-pad,y:height/2},"rgba(255,255,255,.18)");stroke(ctx,{x:panel.x+panel.w/2,y:pad},{x:panel.x+panel.w/2,y:height-pad},"rgba(255,255,255,.18)");ctx.strokeStyle=panel.color;ctx.lineWidth=2;ctx.beginPath();visible.forEach((s,i)=>{const q=map(s);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y);});ctx.stroke();ctx.fillStyle=panel.color;ctx.font="11px monospace";ctx.fillText(panel.label,panel.x+12,18);});
    el.seriesDescription.textContent="左：x–vx；右：y–vy相位軌跡";
  }

  function updateFrequencyModeUI(){
    const manual=params.frequencyMode==="manual";el.manualRatioPanel.hidden=!manual;el.manualModeBadge.hidden=!manual;
  }

  function updateDiagnostics(force=false){
    if(!currentState||!params)return;const g=params.geometry;const f=P.modeFrequencies(g,params.gravity,params);const closure=P.closureMetrics(f,params.maxDenominator,params.ratioTolerance);const errors=P.constraintErrors(g,currentState);
    el.aVal.textContent=`${g.halfSpacing.toFixed(3)} m`;el.spacingVal.textContent=`${g.supportSpacing.toFixed(3)} m`;el.upperLengthVal.textContent=`${g.upperLength.toFixed(3)} m`;el.lowerLengthVal.textContent=`${g.lowerLength.toFixed(3)} m`;el.depthVal.textContent=`${g.junctionDepth.toFixed(3)} m`;el.effectiveXVal.textContent=`${g.shortLength.toFixed(3)} m`;el.effectiveYVal.textContent=`${g.longLength.toFixed(3)} m`;el.massVal.textContent=`${params.mass.toFixed(2)} kg`;
    el.omegaXVal.textContent=`${f.omegaX.toFixed(4)} rad/s`;el.omegaYVal.textContent=`${f.omegaY.toFixed(4)} rad/s`;el.frequencyXVal.textContent=`${f.frequencyX.toFixed(4)} Hz`;el.frequencyYVal.textContent=`${f.frequencyY.toFixed(4)} Hz`;el.ratioVal.textContent=f.ratio.toFixed(6);el.ratioHint.textContent=f.manual?"手動指定":"幾何推導";
    el.closureVal.textContent=closure.closes?`${closure.p}:${closure.q}`:"無近閉合";el.closureHint.textContent=closure.closes?`誤差 ${(closure.relativeError*100).toFixed(4)}% · ${closure.closureTime.toFixed(3)} s`:`誤差 ${(closure.relativeError*100).toFixed(3)}%`;
    el.timeVal.textContent=`${currentState.t.toFixed(3)} s`;el.currentXVal.textContent=`${currentState.x.toFixed(5)} m`;el.currentYVal.textContent=`${currentState.y.toFixed(5)} m`;el.currentZVal.textContent=`${currentState.z.toFixed(5)} m`;el.constraintMaxVal.textContent=`${errors.max.toExponential(2)} m`;
    const big=Math.max(params.ampX,params.ampY)>10;el.largeAngleWarning.hidden=!big;el.constraintWarning.hidden=!currentState.geometryClamped;
    if(params.modelMode==="nonlinear") el.modelNotice.innerHTML=`<strong>解耦非線性近似：</strong>兩個幾何有效擺長各自以固定dt=${P.FIXED_DT.toFixed(6)} s的RK4積分；手動頻率比在此模式停用。本模式不是完整含質量結點、繩張力耦合與三維約束的精確模型。`;
    else if(f.manual) el.modelNotice.innerHTML=`<strong>教學探索模式：</strong>ωx:ωy=${params.manualP}:${params.manualQ}由使用者指定，不一定對應目前Y形幾何；位移以線性解析式計算，因此非線性選項在此模式停用。`;
    else el.modelNotice.innerHTML=`<strong>小振幅幾何模式：</strong>Lx=Ll、Ly=h+Ll，頻率比由對稱Y形幾何推導；質量m在理想頻率中消去。`;
    el.traceNote.textContent=params.modelMode==="nonlinear"?"亮線為RK4數值軌跡；閉合候選只顯示小振幅頻率基準。":params.betaX||params.betaY?"相位可能重複，但阻尼使振幅衰減，不會精確回到同一條曲線。":"亮線為播放累積軌跡；虛線為線性理論預覽。";
    if(force)updateFrequencyModeUI();
  }

  function drawAll(resetCamera=false){
    if(!currentState||!params)return;drawTrace();drawSeries();if(three)three.update(currentState,params.geometry,trail,{mass:params.mass,trail:trailVisible,ghosts:ghostsVisible,helpers:helpersVisible,resetCamera});
  }

  function stateObject(){return {frequencyMode:params.frequencyMode,modelMode:params.modelMode,gravity:params.gravity,mass:params.mass,lowerLength:params.lowerLength,upperLength:params.upperLength,supportSpacing:params.supportSpacing,ampX:params.ampX,ampY:params.ampY,phase:deg(params.phase),gammaX:params.gammaX,gammaY:params.gammaY,manualP:params.manualP,manualQ:params.manualQ,maxDenominator:params.maxDenominator,ratioTolerance:params.ratioTolerance,playbackSpeed:params.playbackSpeed,trailLength:params.trailLength,seriesMode:params.seriesMode};}
  function syncHash(){const encoded=Codec.encodeState(stateObject());history.replaceState(null,"",`${location.pathname}${location.search}#${encoded}`);}

  function setControl(id,value){if(el[id]!==undefined&&el[id]!==null)el[id].value=String(value);}
  function applyPreset(name) {
    const preset = presets[name] || presets.geometry32;
    // Set the model first: nonlinear mode expands the angle range to 30°.
    if (preset.modelMode) setControl("modelMode", preset.modelMode);
    setAmplitudeBounds();
    for (const [key, value] of Object.entries(preset)) {
      if (el[key] && key !== "equalDisplacement" && key !== "modelMode") setControl(key, value);
    }
    if (preset.equalDisplacement) {
      const geometry = P.deriveGeometry({
        lowerLength: Number(el.lowerLength.value),
        upperLength: Number(el.upperLength.value),
        supportSpacing: Number(el.supportSpacing.value),
      });
      const ay = deg(Math.asin(geometry.lowerLength / geometry.longLength * Math.sin(rad(el.ampX.value))));
      el.ampY.value = String(ay);
    }
    refreshOutputs();
    resetSimulation({ resetCamera: true });
    announce(`已套用預設：${el.presetSelect.selectedOptions[0]?.textContent || name}`);
  }

  function applyDecodedState(decoded) {
    if (decoded.modelMode) {
      el.modelMode.value = decoded.modelMode;
      setAmplitudeBounds();
    }
    for (const [key, value] of Object.entries(decoded)) {
      if (key === "modelMode") continue;
      const input = el[key];
      if (!input) continue;
      if (input.type === "range" || input.type === "number") {
        const min = finite(input.min, -Infinity);
        const max = finite(input.max, Infinity);
        input.value = String(P.clamp(value, min, max));
      } else {
        input.value = String(value);
      }
    }
    setAmplitudeBounds();
    refreshOutputs();
  }

  function buildExportSamples(){const f=P.modeFrequencies(params.geometry,params.gravity,params);const closure=P.closureMetrics(f,params.maxDenominator,params.ratioTolerance);const duration=Math.min(40,closure.closes&&closure.closureTime?Math.max(6,closure.closureTime):12);const samples=[];if(params.modelMode==="linear"){for(let t=0;t<=duration+1e-9;t+=1/120)samples.push(P.linearState(params,t));}else{let state=P.createNonlinearState(params);samples.push(P.nonlinearView(state,params));let n=0;while(state.t<duration){state=P.advanceNonlinear(state,params,P.FIXED_DT);n++;if(n%2===0)samples.push(P.nonlinearView(state,params));}}return samples;}
  function downloadCsv(){const csv=Exporter.samplesToCsv(buildExportSamples(),stateObject());Exporter.triggerDownload(new Blob([csv],{type:"text/csv;charset=utf-8"}),"iypt-2027-p05-bowditch-trajectory.csv");announce("CSV已產生：包含time、x/y/z、vx/vy、模式與完整參數。");}
  function exportPng(){const out=document.createElement("canvas");out.width=1800;out.height=1180;const ctx=out.getContext("2d");ctx.fillStyle="#070c14";ctx.fillRect(0,0,out.width,out.height);ctx.fillStyle="#f2f6f8";ctx.font="500 42px sans-serif";ctx.fillText("IYPT 2027 P05 · Y形擺 Bowditch Pendulum",48,62);ctx.fillStyle="#94a4b4";ctx.font="20px monospace";const f=P.modeFrequencies(params.geometry,params.gravity,params);ctx.fillText(`ωx/ωy=${f.ratio.toFixed(6)} · t=${currentState.t.toFixed(3)} s · ${params.frequencyMode}/${params.modelMode}`,48,98);const threeCanvas=three?.getCanvas();if(threeCanvas)ctx.drawImage(threeCanvas,45,130,820,620);ctx.drawImage(el.traceCanvas,935,130,820,620);ctx.drawImage(el.seriesCanvas,45,800,1710,300);ctx.fillStyle="#748596";ctx.font="16px sans-serif";ctx.fillText("Generated locally · no experimental data embedded",48,1150);out.toBlob(blob=>{if(blob){Exporter.triggerDownload(blob,"iypt-2027-p05-bowditch-trajectory.png");announce("PNG已匯出。");}else announce("PNG匯出失敗：Canvas未產生影像。");},"image/png");}
  async function copySummary(){const f=P.modeFrequencies(params.geometry,params.gravity,params);const c=P.closureMetrics(f,params.maxDenominator,params.ratioTolerance);const text=Codec.summaryText(stateObject(),{ratio:f.ratio.toFixed(6),closure:c.closes?`${c.p}:${c.q}, ${c.closureTime.toFixed(3)} s`:"無"});try{await navigator.clipboard.writeText(text);}catch{const area=document.createElement("textarea");area.value=text;document.body.appendChild(area);area.select();document.execCommand("copy");area.remove();}announce("參數摘要與可重現網址已複製。");}

  function frame(timestamp){if(running&&lastTimestamp!==null){const wall=Math.min(.05,Math.max(0,(timestamp-lastTimestamp)/1000));advanceBy(wall*params.playbackSpeed);updateDiagnostics();drawAll();}else if(three)three.render();lastTimestamp=timestamp;requestAnimationFrame(frame);}

  el.playPause.addEventListener("click",()=>{setRunning(!running);announce(running?"模擬播放中。":"模擬已暫停。");});
  el.stepOnce.addEventListener("click",()=>{setRunning(false);advanceBy(1/60);updateDiagnostics(true);drawAll();announce("已前進1/60秒。");});
  el.resetSim.addEventListener("click",()=>{resetSimulation({resetCamera:false});announce("模擬已重設。");});
  el.clearTrail.addEventListener("click",()=>{trail=[];series=[];lastSampleTime=-Infinity;appendSample(currentState,true);drawAll();announce("軌跡已清除。");});
  el.resetView.addEventListener("click",()=>{three?.resetView();announce("3D視角已重設。");});
  for(const [id,key]of [["toggleTrail","trail"],["toggleGhosts","ghosts"],["toggleHelpers","helpers"]])el[id].addEventListener("click",()=>{const next=el[id].getAttribute("aria-pressed")!=="true";el[id].setAttribute("aria-pressed",String(next));if(key==="trail")trailVisible=next;if(key==="ghosts")ghostsVisible=next;if(key==="helpers")helpersVisible=next;drawAll();});
  el.toggleTheory.addEventListener("click",()=>{const next=el.toggleTheory.getAttribute("aria-pressed")!=="true";el.toggleTheory.setAttribute("aria-pressed",String(next));el.theoryPanel.hidden=!next;});
  el.downloadCsv.addEventListener("click",downloadCsv);el.exportPng.addEventListener("click",exportPng);el.copySummary.addEventListener("click",()=>void copySummary());
  el.presetSelect.addEventListener("change",()=>applyPreset(el.presetSelect.value));

  const resettingIds=["frequencyMode","manualP","manualQ","modelMode","maxDenominator","ratioTolerance","supportSpacing","upperLength","lowerLength","gravity","ampX","ampY","phase","gammaX","gammaY"];
  for(const id of resettingIds)el[id].addEventListener("input",()=>{setAmplitudeBounds();refreshOutputs();resetSimulation({changedId:id});});
  for(const id of ["mass","playbackSpeed","trailLength","seriesMode"])el[id].addEventListener("input",()=>{params=readParams(id);refreshOutputs();updateDiagnostics(true);drawAll();syncHash();});
  window.addEventListener("resize",drawAll,{passive:true});document.addEventListener("visibilitychange",()=>{lastTimestamp=null;});
  document.addEventListener("keydown",event=>{if(event.target instanceof HTMLInputElement||event.target instanceof HTMLSelectElement)return;if(event.code==="Space"){event.preventDefault();el.playPause.click();}if(event.key.toLowerCase()==="r")el.resetSim.click();if(event.key.toLowerCase()==="v")el.resetView.click();});

  if (window.matchMedia("(max-width: 760px)").matches) {
    document.querySelectorAll(".control-rail details").forEach((details) => { details.open = false; });
  }

  const decoded=Codec.decodeState(location.hash);if(Object.keys(decoded).length)applyDecodedState(decoded);else applyDecodedState(presets.geometry32);
  refreshOutputs();resetSimulation({resetCamera:true});setRunning(!reducedMotion);if(reducedMotion)announce("偵測到減少動態偏好，模擬預設暫停。");requestAnimationFrame(frame);
})();
