// L19 · TOEFL Speaking Lab — app logic (v2 · methodical rework)
(() => {
  const D = window.L19_DATA;
  const LSK = "l19_progress_v2";
  const AUDIO_BASE = "assets/audio/";

  /* ─── Progress store with error typology ─── */
  const P = JSON.parse(localStorage.getItem(LSK) || "{}");
  if (!P.errorBank) P.errorBank = { article:0, preposition:0, auxiliary:0, ending:0, "word-order":0, modal:0, "relative-clause":0, substitution:0, omission:0, number:0 };
  const saveP = () => localStorage.setItem(LSK, JSON.stringify(P));
  const touch = (k, v) => { P[k] = v; saveP(); };
  const push  = (bucket, entry) => { (P[bucket] = P[bucket] || []).push({ ...entry, t: Date.now() }); saveP(); };
  const logErr = (tag) => { P.errorBank[tag] = (P.errorBank[tag]||0) + 1; saveP(); };

  /* ─── Tabs ─── */
  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b === btn));
      const id = btn.dataset.tab;
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.toggle("active", p.id === id));
      if (id === "progress") renderDash();
      if (id === "route") renderRoute();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  /* ─── Audio helpers ─── */
  const fileFor = (scenId, idx, voice) => `${AUDIO_BASE}${scenId}_${String(idx).padStart(2, "0")}_${voice}.mp3`;
  const fileForInterview = (intId, idx, voice) => `${AUDIO_BASE}${intId}_q${String(idx).padStart(2, "0")}_${voice}.mp3`;
  const fileForFree = (slug, voice) => `${AUDIO_BASE}free_${slug}_${voice}.mp3`;

  const playAudio = (url, rate=1) => new Promise((resolve) => {
    const a = new Audio(url);
    a.playbackRate = rate;
    a.onended = resolve;
    a.onerror = () => { console.warn("audio missing", url); resolve(); };
    a.play().catch(() => resolve());
  });

  /* ─── Simple word-level diff to catch omissions/substitutions ─── */
  const diffWords = (ref, got) => {
    const r = ref.toLowerCase().replace(/[^\w\s']/g, "").split(/\s+/);
    const g = got.toLowerCase().replace(/[^\w\s']/g, "").split(/\s+/);
    const miss = r.filter(w => !g.includes(w));
    const extra = g.filter(w => !r.includes(w));
    const commonFn = ["the","a","an","to","of","for","in","on","at","by","is","are","was","were","has","have","had","been","will","would","could","should"];
    const tags = [];
    if (miss.some(w => commonFn.includes(w))) tags.push("article/preposition");
    if (miss.some(w => /(^|\s)(ed|ing|s)$/.test(w))) tags.push("ending");
    if (miss.length > extra.length + 2) tags.push("omission");
    if (extra.length > miss.length + 2) tags.push("addition");
    return { miss, extra, tags };
  };

  /* ─── Mic recorder ─── */
  class MicRec {
    constructor() { this.chunks = []; this.rec = null; this.stream = null; }
    async start() {
      if (!this.stream) {
        try { this.stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
        catch(e) { alert("Нет доступа к микрофону. Разреши доступ или открой через https."); throw e; }
      }
      this.chunks = [];
      this.rec = new MediaRecorder(this.stream);
      this.rec.ondataavailable = e => this.chunks.push(e.data);
      this.rec.start();
    }
    stop() {
      return new Promise(res => {
        if (!this.rec || this.rec.state === "inactive") return res(null);
        this.rec.onstop = () => res(URL.createObjectURL(new Blob(this.chunks, { type:"audio/webm" })));
        this.rec.stop();
      });
    }
  }
  const mic = new MicRec();

  const makeRecorderUI = (onDone) => {
    const host = document.createElement("div"); host.className = "player";
    host.innerHTML = `<button class="btn rec">🎤 Record</button>
      <audio controls style="flex:1;max-width:100%" class="hidden"></audio>
      <span class="timer">0.0s</span>`;
    const btn = host.querySelector(".btn");
    const audio = host.querySelector("audio");
    const timer = host.querySelector(".timer");
    let t0, tick, recording = false;
    btn.addEventListener("click", async () => {
      if (!recording) {
        try { await mic.start(); } catch(e) { return; }
        recording = true; btn.classList.add("active"); btn.textContent = "⏹ Stop";
        t0 = Date.now(); tick = setInterval(() => { timer.textContent = ((Date.now()-t0)/1000).toFixed(1)+"s"; }, 100);
      } else {
        clearInterval(tick);
        const url = await mic.stop();
        recording = false; btn.classList.remove("active"); btn.textContent = "🎤 Record again";
        if (url) { audio.src = url; audio.classList.remove("hidden"); }
        onDone && onDone({ url, dur: (Date.now()-t0)/1000 });
      }
    });
    return host;
  };

  const transcriptEl = (text) => { const el = document.createElement("div"); el.className = "transcript"; el.textContent = text; el.style.display = "none"; return el; };

  /* ================================================================ */
  /* LEAD-IN · How memory works                                        */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("lead-in-ui");
    if (!host) return;
    const L = D.leadIn;

    const head = document.createElement("div");
    head.innerHTML = `<h3 style="margin:0 0 4px">${L.title}</h3><div class="section-sub">${L.subtitle}</div>`;
    host.appendChild(head);

    L.paragraphs.forEach((p, i) => {
      const row = document.createElement("div"); row.className = "row"; row.style.alignItems = "flex-start"; row.style.margin = "10px 0";
      const play = document.createElement("button"); play.className = "btn ghost"; play.textContent = "▶";
      play.style.flex = "none"; play.style.marginTop = "2px";
      play.addEventListener("click", () => playAudio(fileForFree(`lead_p${i}`, L.voice)));
      const txt = document.createElement("div"); txt.textContent = p; txt.style.fontSize = "15.5px"; txt.style.lineHeight = "1.65";
      row.append(play, txt); host.appendChild(row);
    });

    const vh = document.createElement("h4"); vh.textContent = "Active vocabulary · 12 collocations"; vh.style.margin = "16px 0 6px"; host.appendChild(vh);
    const vlist = document.createElement("div"); vlist.style.display = "grid"; vlist.style.gridTemplateColumns = "repeat(auto-fill,minmax(260px,1fr))"; vlist.style.gap = "6px";
    L.vocab.forEach((v, i) => {
      const row = document.createElement("div"); row.className = "card"; row.style.margin = "0";
      row.innerHTML = `<div class="row"><button class="btn ghost" style="flex:none;padding:6px 10px" data-i="${i}">▶</button>
        <div style="flex:1"><b>${v.term}</b><div style="color:var(--mute);font-size:13px">${v.gloss}</div></div></div>`;
      row.querySelector("button").addEventListener("click", () => playAudio(fileForFree(`lead_v${i}`, L.voice)));
      vlist.appendChild(row);
    });
    host.appendChild(vlist);

    const qh = document.createElement("h4"); qh.textContent = "Comprehension · 5 questions"; qh.style.margin = "16px 0 6px"; host.appendChild(qh);
    L.comprehension.forEach((c, i) => {
      const card = document.createElement("div"); card.className = "card";
      card.innerHTML = `<div class="row"><button class="btn ghost" style="flex:none;padding:6px 10px">▶</button>
        <b style="flex:1">Q${i+1}. ${c.q}</b>
        <button class="btn ghost" data-reveal>👁 Model</button></div>
        <div class="transcript reveal hidden" style="margin-top:10px">${c.model}</div>`;
      card.querySelector(".btn.ghost").addEventListener("click", () => playAudio(fileForFree(`lead_q${i}`, L.voice)));
      card.querySelector("[data-reveal]").addEventListener("click", () => {
        card.querySelector(".transcript").classList.toggle("hidden");
      });
      card.appendChild(makeRecorderUI(() => {}));
      host.appendChild(card);
    });
  })();

  /* ================================================================ */
  /* 01 · Diagnostic  (text hidden until "Reveal transcript")          */
  /* ================================================================ */
  const makeDiagnostic = (hostId, bucket, picks) => {
    const host = document.getElementById(hostId); if (!host) return;
    let idx = 0;
    host.innerHTML = "";
    const step = document.createElement("div"); step.className = "step"; host.appendChild(step);
    const player = document.createElement("div"); player.className = "player"; host.appendChild(player);
    const tr = transcriptEl(""); host.appendChild(tr);
    const controls = document.createElement("div"); controls.className = "row"; controls.style.marginTop = "12px"; host.appendChild(controls);

    const score = document.createElement("div"); score.className = "row"; score.style.marginTop = "10px";
    score.innerHTML = `<span style="font-size:13px;color:var(--mute)">Self-rate 0–5:</span>` +
      [5,4,3,2,1,0].map(n => `<button class="btn ghost" data-sc="${n}" style="padding:6px 12px">${n}</button>`).join("");
    host.appendChild(score);

    const reveal = document.createElement("button"); reveal.className = "btn ghost"; reveal.textContent = "👁 Reveal transcript";
    const next = document.createElement("button"); next.className = "btn primary"; next.textContent = "Next ▶";
    controls.append(reveal, next);

    const render = async () => {
      if (idx >= picks.length) {
        step.innerHTML = `<div class="focus">✅ ${bucket === 'diagnostic_runs' ? 'Baseline' : 'Re-diagnostic'} complete. ${picks.length}/${picks.length}.</div>`;
        player.innerHTML = ""; tr.style.display = "none"; controls.style.display = "none"; score.style.display = "none";
        if (bucket === 'rediag_runs' && P.diagnostic_scores && P.rediag_scores) {
          const a = (P.diagnostic_scores.reduce((s,x)=>s+x,0)/P.diagnostic_scores.length).toFixed(2);
          const b = (P.rediag_scores.reduce((s,x)=>s+x,0)/P.rediag_scores.length).toFixed(2);
          const diff = (b - a).toFixed(2);
          const better = diff > 0;
          step.innerHTML += `<div class="scene-desc" style="margin-top:12px">
            Baseline average: <b>${a}/5</b> · Re-diagnostic: <b>${b}/5</b> · Δ <b style="color:${better?'var(--ok)':'var(--bad)'}">${better?'+':''}${diff}</b></div>`;
        }
        push(bucket, { items: picks.map(c => c.id || c.text.slice(0,30)) });
        return;
      }
      const c = picks[idx];
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / ${picks.length} · hidden transcript</div><div class="focus">🎧 Listen once. Repeat out loud. Rate yourself 0–5.</div>`;
      tr.textContent = c.text; tr.style.display = "none";
      player.innerHTML = "";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play";
      play.addEventListener("click", () => playAudio(c.file || fileForFree(`rediag_${idx}`, c.voice)));
      player.appendChild(play);
      player.appendChild(makeRecorderUI(({ dur }) => { push(bucket+"_recordings", { idx, dur }); }));
    };

    reveal.addEventListener("click", () => { tr.style.display = tr.style.display === "none" ? "block" : "none"; });
    next.addEventListener("click", () => { idx++; render(); });
    score.querySelectorAll("[data-sc]").forEach(b => b.addEventListener("click", () => {
      const n = +b.dataset.sc;
      const key = bucket === 'diagnostic_runs' ? 'diagnostic_scores' : 'rediag_scores';
      P[key] = P[key] || []; P[key][idx] = n; saveP();
      b.style.background = "var(--orange)"; b.style.color = "#fff";
    }));
    render();
  };

  // Build 7-sentence stratified pick for baseline
  {
    const pool = [];
    D.scenarios.forEach(s => s.items.forEach((t, i) => pool.push({ id: `${s.id}_${i+1}`, voice: s.voice, text: t, file: fileFor(s.id, i+1, s.voice) })));
    const sorted = [...pool].sort((a, b) => a.text.split(/\s+/).length - b.text.split(/\s+/).length);
    const chosen = Array.from({ length: 7 }, (_, b) => sorted[Math.floor((b + .5) / 7 * sorted.length)]);
    makeDiagnostic("diag-ui", "diagnostic_runs", chosen);
  }

  /* ================================================================ */
  /* 02 · Function Word Detective · FIXED                              */
  /*     - Random pick (A or B) · played only · text HIDDEN            */
  /*     - User picks A or B after hearing it                          */
  /*     - Reveals result + repeats                                    */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("fwd-ui"); if (!host) return;
    const pairs = D.functionWordPairs;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= pairs.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ All ${pairs.length} pairs done.</div></div>`;
        return;
      }
      const [a, b] = pairs[idx];
      // which one is played is RANDOM and HIDDEN
      const played = Math.random() < .5 ? 0 : 1;
      const playedFile = fileForFree(`fwd_${idx}_${played}`, "en-US-JennyNeural");

      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">Pair ${idx+1} / ${pairs.length}</div>
        <div class="focus">🎧 Listen. Then choose which sentence you heard.</div>
        <div class="scene-desc">Both variants are hidden until you answer.</div>`;
      host.appendChild(step);

      const playRow = document.createElement("div"); playRow.className = "row"; playRow.style.justifyContent = "center"; playRow.style.margin = "10px 0";
      const playBtn = document.createElement("button"); playBtn.className = "btn primary"; playBtn.textContent = "▶ Play (hidden)";
      playBtn.addEventListener("click", () => playAudio(playedFile));
      const replayBtn = document.createElement("button"); replayBtn.className = "btn ghost"; replayBtn.textContent = "🔁 Replay";
      replayBtn.addEventListener("click", () => playAudio(playedFile));
      playRow.append(playBtn, replayBtn);
      host.appendChild(playRow);

      const opts = document.createElement("div"); opts.className = "fw-pair"; opts.style.marginTop = "14px";
      [a, b].forEach((text, i) => {
        const opt = document.createElement("div"); opt.className = "opt";
        opt.innerHTML = `<span style="font-weight:700;color:var(--mute);min-width:18px">${i === 0 ? "A" : "B"}</span><span>${"— hidden —"}</span>`;
        opt.dataset.i = i;
        opt.addEventListener("click", () => {
          if (opts.classList.contains("locked")) return;
          opts.classList.add("locked");
          // reveal both texts now
          opts.querySelectorAll(".opt").forEach((o, j) => {
            o.querySelector("span:last-child").textContent = j === 0 ? a : b;
          });
          const correct = played;
          const picked = i;
          opts.querySelectorAll(".opt")[correct].classList.add("ok");
          if (picked !== correct) opts.querySelectorAll(".opt")[picked].classList.add("bad");
          push("fwd_answers", { idx, correct: picked === correct });
          if (picked !== correct) logErr("article/preposition".split("/")[0]);

          // reveal + repeat step
          const repeat = document.createElement("div"); repeat.className = "card"; repeat.style.marginTop = "12px";
          repeat.innerHTML = `<div><b>Now repeat the correct version out loud:</b> "${[a,b][correct]}"</div>`;
          repeat.appendChild(makeRecorderUI(() => {}));
          host.appendChild(repeat);
        });
        opts.appendChild(opt);
      });
      host.appendChild(opts);

      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.style.marginTop = "14px"; nxt.textContent = "Next pair ▶";
      nxt.addEventListener("click", () => { idx++; render(); });
      host.appendChild(nxt);
    };
    render();
  })();

  /* ================================================================ */
  /* 03 · Chunking · 4 STAGES                                          */
  /*   Stage 1: each chunk separately                                  */
  /*   Stage 2: combine chunks pairwise                                */
  /*   Stage 3: whole sentence with text visible                       */
  /*   Stage 4: whole sentence, text HIDDEN, one playback              */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("chk-ui"); if (!host) return;
    const items = D.chunking;
    let idx = 0, stage = 1;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ All ${items.length} chunk-blocks completed in 4 stages.</div></div>`;
        return;
      }
      const { chunks } = items[idx];
      const full = chunks.join(" ");
      const step = document.createElement("div"); step.className = "step";
      const stageLabels = {
        1: "Stage 1 / 4 — repeat each chunk",
        2: "Stage 2 / 4 — combine chunks pairwise",
        3: "Stage 3 / 4 — whole sentence · text visible",
        4: "Stage 4 / 4 — whole sentence · text HIDDEN · one playback"
      };
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / ${items.length} · ${stageLabels[stage]}</div><div class="focus">🎧 Listen · repeat · hold the structure.</div>`;
      host.appendChild(step);

      // 📋 Sentence index — jump to any of the ${items.length} sentences from any stage
      const listWrap = document.createElement("details");
      listWrap.className = "chk-list";
      listWrap.style.cssText = "margin:10px 0 14px;padding:10px 14px;border:1px solid var(--line, rgba(255,255,255,.14));border-radius:10px;background:rgba(255,255,255,.03)";
      const summary = document.createElement("summary");
      summary.style.cssText = "cursor:pointer;font-weight:700;font-size:13px;letter-spacing:.04em;color:var(--mute, #c2b7cd);user-select:none";
      summary.textContent = `📋 All ${items.length} sentences — jump to any`;
      listWrap.appendChild(summary);
      const listBody = document.createElement("div");
      listBody.style.cssText = "display:grid;gap:4px;margin-top:10px";
      items.forEach((it, j) => {
        const sentence = it.chunks.join(" ");
        const row = document.createElement("button");
        row.type = "button";
        const isCur = j === idx;
        row.style.cssText = `display:grid;grid-template-columns:34px 1fr;gap:10px;align-items:start;text-align:left;padding:7px 10px;border-radius:8px;border:1px solid ${isCur ? "var(--accent, #ff9b2f)" : "transparent"};background:${isCur ? "rgba(255,155,47,.08)" : "transparent"};color:inherit;font:inherit;cursor:pointer;line-height:1.4`;
        row.innerHTML = `<span style="font-family:var(--mono, monospace);font-size:11px;font-weight:700;color:${isCur ? "var(--accent, #ff9b2f)" : "var(--mute, #8f7daa)"};padding-top:2px">${String(j+1).padStart(2,"0")}</span><span style="font-size:14px">${sentence}</span>`;
        row.addEventListener("mouseenter", () => { if (!isCur) row.style.background = "rgba(255,255,255,.04)"; });
        row.addEventListener("mouseleave", () => { if (!isCur) row.style.background = "transparent"; });
        row.addEventListener("click", () => { idx = j; stage = 1; render(); host.scrollIntoView({ behavior: "smooth", block: "start" }); });
        listBody.appendChild(row);
      });
      listWrap.appendChild(listBody);
      host.appendChild(listWrap);

      if (stage === 1) {
        chunks.forEach((ch, i) => {
          const row = document.createElement("div"); row.className = "row"; row.style.margin = "6px 0";
          const b = document.createElement("button"); b.className = "btn primary"; b.textContent = `▶ chunk ${i+1}`;
          const txt = document.createElement("div"); txt.textContent = ch; txt.style.flex = "1"; txt.style.fontSize = "15px";
          b.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_c${i}`, "en-US-JennyNeural")));
          row.append(b, txt); host.appendChild(row);
        });
      } else if (stage === 2) {
        for (let i = 0; i < chunks.length - 1; i++) {
          const combo = chunks[i] + " " + chunks[i+1];
          const row = document.createElement("div"); row.className = "row"; row.style.margin = "6px 0";
          const b = document.createElement("button"); b.className = "btn primary"; b.textContent = `▶ ${i+1}–${i+2}`;
          const txt = document.createElement("div"); txt.textContent = combo; txt.style.flex = "1"; txt.style.fontSize = "15px";
          b.addEventListener("click", async () => {
            await playAudio(fileForFree(`chk_${idx}_c${i}`, "en-US-JennyNeural"));
            await new Promise(r => setTimeout(r, 200));
            await playAudio(fileForFree(`chk_${idx}_c${i+1}`, "en-US-JennyNeural"));
          });
          row.append(b, txt); host.appendChild(row);
        }
      } else if (stage === 3) {
        const row = document.createElement("div"); row.className = "card";
        row.innerHTML = `<div style="font-size:16px;font-weight:600;margin-bottom:8px">${full}</div>`;
        const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play whole sentence";
        play.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_full`, "en-US-JennyNeural")));
        row.appendChild(play); host.appendChild(row);
      } else if (stage === 4) {
        const row = document.createElement("div"); row.className = "card";
        row.innerHTML = `<div style="font-size:16px;font-weight:600;color:var(--mute);text-align:center">— text hidden —</div>`;
        const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ One playback — repeat from memory";
        play.disabled = false;
        play.addEventListener("click", () => { playAudio(fileForFree(`chk_${idx}_full`, "en-US-JennyNeural")); play.disabled = true; play.textContent = "▶ Played — recording time"; });
        row.appendChild(play); host.appendChild(row);
      }

      host.appendChild(makeRecorderUI(() => {}));

      const nav = document.createElement("div"); nav.className = "row"; nav.style.marginTop = "12px";
      const nxt = document.createElement("button"); nxt.className = "btn primary";
      nxt.textContent = stage < 4 ? `Next stage ▶ (stage ${stage+1}/4)` : "Next sentence ▶";
      nxt.addEventListener("click", () => {
        if (stage < 4) stage++;
        else { stage = 1; idx++; }
        render();
      });
      nav.append(nxt);
      host.appendChild(nav);
    };
    render();
  })();

  /* ================================================================ */
  /* 04 · Memory Ladder · with difficulty tags per ladder              */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("ml-ui"); if (!host) return;
    const ladders = D.memoryLadders;
    let li = 0, step = 0;

    const render = () => {
      host.innerHTML = "";
      if (li >= ladders.length) { host.innerHTML = `<div class="step"><div class="focus">✅ All ${ladders.length} ladders complete.</div></div>`; return; }
      const L = ladders[li];
      const type = D.memoryLadderTypes[li] || "Mixed";
      const s = L.levels[step];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Ladder ${li+1} · ${L.theme} · <b>${type}</b> · Level ${step+1}/${L.levels.length} · ${s.split(/\s+/).length}w</div>
                      <div class="focus">🎧 Listen once · repeat from memory.</div>`;
      host.appendChild(el);
      const player = document.createElement("div"); player.className = "player";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play (one playback)";
      let played = false;
      play.addEventListener("click", () => { if (!played) { playAudio(fileForFree(`ml_${li}_${step}`, "en-US-JennyNeural")); played = true; play.textContent = "▶ Replay (penalty)"; } else { playAudio(fileForFree(`ml_${li}_${step}`, "en-US-JennyNeural")); push("ml_replays", { li, step }); } });
      player.appendChild(play);
      host.appendChild(player);
      host.appendChild(makeRecorderUI(({dur}) => push("ml_recordings", {ladder: li, step, dur})));

      const tr = transcriptEl(s);
      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "10px";
      const reveal = document.createElement("button"); reveal.className = "btn ghost"; reveal.textContent = "👁 Reveal";
      reveal.addEventListener("click", () => { tr.style.display = tr.style.display === "none" ? "block" : "none"; });
      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => {
        if (step + 1 < L.levels.length) step++;
        else { li++; step = 0; }
        render();
      });
      row.append(reveal, nxt);
      host.append(row, tr);
    };
    render();
  })();

  /* ================================================================ */
  /* 05 · Backward Build-up                                            */
  /* ================================================================ */
  const makeBuildUp = (hostId, items, slugPrefix, direction) => {
    const host = document.getElementById(hostId); if (!host) return;
    let idx = 0, step = 0;
    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) { host.innerHTML = `<div class="step"><div class="focus">✅ ${direction} build-up complete.</div></div>`; return; }
      const it = items[idx], s = it.steps[step];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">${direction} · Sentence ${idx+1} · Step ${step+1} / ${it.steps.length}</div>
                      <div class="focus">${s}</div>
                      <div class="scene-desc">🎧 Listen · repeat — keep the ${direction === 'Backward' ? 'ending' : 'start'} anchored.</div>`;
      host.appendChild(el);
      const row = document.createElement("div"); row.className = "row";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play";
      play.addEventListener("click", () => playAudio(fileForFree(`${slugPrefix}_${idx}_${step}`, "en-US-JennyNeural")));
      const nxt = document.createElement("button"); nxt.className = "btn"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => {
        if (step + 1 < it.steps.length) step++;
        else { idx++; step = 0; }
        render();
      });
      row.append(play, nxt); host.appendChild(row);
      host.appendChild(makeRecorderUI(() => {}));
    };
    render();
  };
  makeBuildUp("bb-ui", D.backwardBuildups, "bb", "Backward");
  makeBuildUp("fb-ui", D.forwardBuildUps || [], "fb", "Forward");

  /* ================================================================ */
  /* 06 · Sentence Reconstruction · hide after correct assembly        */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("sr-ui"); if (!host) return;
    const items = D.chunking;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) { host.innerHTML = `<div class="step"><div class="focus">✅ ${items.length} reconstructions done.</div></div>`; return; }
      const { chunks } = items[idx];
      const shuffled = [...chunks].map(x => ({ x, r: Math.random() })).sort((a,b)=>a.r-b.r).map(o => o.x);

      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / ${items.length}</div><div class="focus">🎧 Listen → arrange blocks → check → text will hide → repeat from memory.</div>`;
      host.appendChild(step);

      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play (one playback)";
      play.style.margin = "0 auto 10px"; play.style.display = "block";
      play.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_full`, "en-US-JennyNeural")));
      host.appendChild(play);

      const slots = document.createElement("div"); slots.className = "chunk-slots";
      const bank = document.createElement("div"); bank.className = "chunks"; bank.style.marginTop = "12px";
      let order = [];
      const paint = () => {
        slots.innerHTML = "";
        order.forEach((ch, i) => {
          const el = document.createElement("div"); el.className = "chunk"; el.textContent = ch;
          el.addEventListener("click", () => { order = order.filter(x => x !== ch); paint(); });
          slots.appendChild(el);
        });
        bank.innerHTML = "";
        shuffled.filter(c => !order.includes(c)).forEach(c => {
          const el = document.createElement("div"); el.className = "chunk"; el.textContent = c;
          el.addEventListener("click", () => { order.push(c); paint(); });
          bank.appendChild(el);
        });
      };
      paint();
      host.append(slots, bank);

      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "10px";
      const chk = document.createElement("button"); chk.className = "btn"; chk.textContent = "Check";
      const stat = document.createElement("span"); stat.className = "badge";
      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.textContent = "Next ▶";
      row.append(chk, stat, nxt); host.appendChild(row);

      const recHost = document.createElement("div"); recHost.style.marginTop = "12px"; host.appendChild(recHost);

      chk.addEventListener("click", () => {
        const right = order.length === chunks.length && order.every((v, i) => v === chunks[i]);
        stat.textContent = right ? "✓ correct order — text will hide in 2s" : "✗ check again";
        stat.className = "badge " + (right ? "ok" : "bad");
        push("sr_answers", { idx, right });
        if (right) {
          setTimeout(() => {
            slots.innerHTML = `<div style="color:var(--mute);width:100%;text-align:center;font-weight:600">— text hidden — repeat from memory —</div>`;
            bank.style.display = "none";
            recHost.appendChild(makeRecorderUI(() => {}));
          }, 2000);
        }
      });
      nxt.addEventListener("click", () => { idx++; render(); });
    };
    render();
  })();

  /* ================================================================ */
  /* 07 · Delayed Recall · ADAPTIVE                                    */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("dr-ui"); if (!host) return;
    const pool = D.scenarios.flatMap(s => s.items.map((t, i) => ({ text: t, file: fileFor(s.id, i+1, s.voice) })))
                             .sort((a,b) => a.text.split(/\s+/).length - b.text.split(/\s+/).length);
    let idx = 0;
    // Adaptive state: start at 2s delay, increase on success (self-rated), decrease on fail
    let delay = 2; let fails = 0, successes = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= 12) { host.innerHTML = `<div class="step"><div class="focus">✅ Delayed-recall complete. Final delay: ${delay}s.</div></div>`; return; }
      // Pick sentence of adaptive length: short when fails are many
      const bucketSize = pool.length / 12;
      const lengthIdx = Math.min(pool.length-1, Math.floor(idx * bucketSize + Math.max(0, successes - fails)));
      const p = pool[lengthIdx];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Item ${idx+1} / 12 · delay <b>${delay}s</b> · adaptive</div>
                      <div class="focus">🎧 Listen · wait ${delay}s · then repeat.</div>
                      <div class="scene-desc">Pass → delay +2s · Fail → delay −2s or shorter sentence next time.</div>`;
      host.appendChild(el);

      const play = document.createElement("button"); play.className = "btn primary";
      play.style.margin = "10px 0"; play.textContent = `▶ Play then wait ${delay}s`;
      play.addEventListener("click", async () => {
        play.disabled = true;
        await playAudio(p.file);
        if (delay > 0) {
          play.textContent = `… wait ${delay}s`;
          await new Promise(res => setTimeout(res, delay * 1000));
        }
        play.textContent = "🎤 Repeat now";
      });
      host.appendChild(play);
      host.appendChild(makeRecorderUI(() => {}));

      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "10px";
      const pass = document.createElement("button"); pass.className = "btn primary"; pass.textContent = "✓ Passed";
      const fail = document.createElement("button"); fail.className = "btn"; fail.textContent = "✗ Lost words";
      pass.addEventListener("click", () => {
        successes++;
        delay = Math.min(10, delay + 2);
        push("dr_results", { idx, delay, pass: true });
        idx++; render();
      });
      fail.addEventListener("click", () => {
        fails++;
        delay = Math.max(0, delay - 2);
        push("dr_results", { idx, delay, pass: false });
        logErr("omission");
        idx++; render();
      });
      row.append(pass, fail); host.appendChild(row);

      const tr = transcriptEl(p.text);
      const rev = document.createElement("button"); rev.className = "btn ghost"; rev.textContent = "👁 Reveal"; rev.style.marginTop = "6px";
      rev.addEventListener("click", () => { tr.style.display = tr.style.display === "none" ? "block" : "none"; });
      host.append(rev, tr);
    };
    render();
  })();

  /* ================================================================ */
  /* 08 · Error Correction (unchanged — grammar focus)                 */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("ec-ui"); if (!host) return;
    const items = D.errorCorrection;
    let idx = 0;
    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) { host.innerHTML = `<div class="step"><div class="focus">✅ Accuracy Lab complete.</div></div>`; return; }
      const it = items[idx];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Error ${idx+1} / ${items.length} · <span class="badge">${it.tag}</span></div>
                      <div class="focus">🎧 Listen → find the error → say the correct version.</div>`;
      host.appendChild(el);
      const row = document.createElement("div"); row.className = "row";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play (with error)";
      play.addEventListener("click", () => playAudio(fileForFree(`ec_${idx}_prompt`, "en-US-JennyNeural")));
      const fix = document.createElement("button"); fix.className = "btn ghost"; fix.textContent = "▶ Play correct";
      fix.addEventListener("click", () => playAudio(fileForFree(`ec_${idx}_fix`, "en-US-JennyNeural")));
      const nxt = document.createElement("button"); nxt.className = "btn"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => { logErr(it.tag.split(" ")[0]); idx++; render(); });
      row.append(play, fix, nxt); host.appendChild(row);
      const tr1 = document.createElement("div"); tr1.className = "transcript"; tr1.style.display="none";
      tr1.innerHTML = `❌ <s>${it.prompt}</s><br>✅ ${it.fix}`;
      const reveal = document.createElement("button"); reveal.className = "btn ghost"; reveal.textContent = "👁 Show both"; reveal.style.marginTop="10px";
      reveal.addEventListener("click", () => tr1.style.display = tr1.style.display === "none" ? "block" : "none");
      host.append(reveal, tr1);
      host.appendChild(makeRecorderUI(() => {}));
    };
    render();
  })();

  /* ================================================================ */
  /* 09 · Spot the Difference · NEW                                    */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("spot-ui"); if (!host) return;
    const items = D.spotTheDifference || [];
    let idx = 0;
    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) { host.innerHTML = `<div class="step"><div class="focus">✅ Spot the Difference complete.</div></div>`; return; }
      const it = items[idx];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Pair ${idx+1} / ${items.length}</div>
                      <div class="focus">🎧 Listen to the ORIGINAL → then to a WRONG repetition → find what's missing or changed.</div>`;
      host.appendChild(el);
      const row = document.createElement("div"); row.className = "row";
      const play1 = document.createElement("button"); play1.className = "btn primary"; play1.textContent = "▶ Original";
      play1.addEventListener("click", () => playAudio(fileForFree(`spot_${idx}_o`, "en-US-JennyNeural")));
      const play2 = document.createElement("button"); play2.className = "btn"; play2.textContent = "▶ Wrong repetition";
      play2.addEventListener("click", () => playAudio(fileForFree(`spot_${idx}_b`, "en-US-JennyNeural")));
      const reveal = document.createElement("button"); reveal.className = "btn ghost"; reveal.textContent = "👁 Show differences";
      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => { idx++; render(); });
      row.append(play1, play2, reveal, nxt); host.appendChild(row);
      const tr = document.createElement("div"); tr.className = "transcript"; tr.style.display = "none";
      tr.innerHTML = `✅ ${it.orig}<br>❌ ${it.bad}<br><br><b>Diffs:</b> ${it.diffs.map(d=>`<span class="badge bad">${d}</span>`).join(" ")}`;
      reveal.addEventListener("click", () => tr.style.display = tr.style.display === "none" ? "block" : "none");
      host.appendChild(tr);
      const prompt = document.createElement("div"); prompt.className = "card"; prompt.style.marginTop = "12px";
      prompt.innerHTML = `<b>Now reproduce the ORIGINAL out loud:</b>`;
      prompt.appendChild(makeRecorderUI(() => {}));
      host.appendChild(prompt);
    };
    render();
  })();

  /* ================================================================ */
  /* 10 · Pronunciation Lab · NEW                                      */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("pron-ui"); if (!host) return;
    const PL = D.pronunciationLab;
    if (!PL) return;

    PL.blocks.forEach((b, bi) => {
      const card = document.createElement("div"); card.className = "card"; card.style.margin = "14px 0";
      card.innerHTML = `<h4 style="margin:0 0 4px">${b.title}</h4><div class="section-sub">${b.subtitle}</div>`;
      b.items.forEach((it, i) => {
        const row = document.createElement("div"); row.className = "row"; row.style.margin = "8px 0";
        const play = document.createElement("button"); play.className = "btn primary"; play.style.flex = "none"; play.textContent = "▶";
        play.addEventListener("click", () => playAudio(fileForFree(`pron_${b.id}_${i}`, PL.voice)));
        const txt = document.createElement("div"); txt.style.flex = "1"; txt.style.fontSize = "14.5px";

        // Render each block type
        if (b.id === "weak-forms") txt.innerHTML = `<b>strong:</b> ${it.strong}<br><b>weak:</b> <code>${it.weak}</code> · <span class="badge">${it.focus}</span>`;
        else if (b.id === "contractions") txt.innerHTML = `${it.full} <span class="badge info">→</span> <b>${it.contracted}</b>`;
        else if (b.id === "endings") txt.innerHTML = `❌ ${it.base}<br>✅ <b>${it.target}</b> <span class="badge">${it.kind}</span>`;
        else if (b.id === "linking") txt.innerHTML = `<code>${it.text}</code> <span class="badge info">→</span> <b>${it.model}</b> · <span class="badge">${it.link}</span>`;
        else if (b.id === "sentence-stress") txt.innerHTML = it.marked.replace(/\*\*([^*]+)\*\*/g, '<b style="color:var(--orange)">$1</b>');
        else if (b.id === "speech-rate") {
          txt.innerHTML = `<b>${it.text}</b>`;
          row.querySelector(".btn").remove();
          ["slow","mid","fast"].forEach(r => {
            const b2 = document.createElement("button"); b2.className = "btn ghost"; b2.style.flex = "none"; b2.textContent = `▶ ${r}`;
            const rate = r === "slow" ? 0.7 : r === "mid" ? 1.0 : 1.3;
            b2.addEventListener("click", () => playAudio(fileForFree(`pron_${b.id}_${i}`, PL.voice), rate));
            row.insertBefore(b2, txt);
          });
        }
        else if (b.id === "shadowing") txt.innerHTML = `<b>${it.text}</b>`;
        else if (b.id === "accent-recognition") {
          txt.innerHTML = `<b>${it.text}</b>`;
          row.querySelector(".btn").remove();
          it.voices.forEach((v, vi) => {
            const b2 = document.createElement("button"); b2.className = "btn ghost"; b2.style.flex = "none";
            b2.textContent = v.split("-").slice(1,2)[0];
            b2.addEventListener("click", () => playAudio(fileForFree(`pron_${b.id}_${i}_${vi}`, v)));
            row.insertBefore(b2, txt);
          });
        }
        row.append(play, txt); card.appendChild(row);

        if (b.id === "shadowing" || b.id === "linking" || b.id === "endings" || b.id === "weak-forms" || b.id === "contractions") {
          const rec = makeRecorderUI(() => {}); rec.style.margin = "4px 0 10px"; card.appendChild(rec);
        }
      });
      host.appendChild(card);
    });
  })();

  /* ================================================================ */
  /* 11 · Re-diagnostic · at the end                                   */
  /* ================================================================ */
  if (D.rediagItems) {
    const picks = D.rediagItems.map((it, i) => ({ id: `rediag_${i}`, voice: it.voice, text: it.text, file: fileForFree(`rediag_${i}`, it.voice) }));
    makeDiagnostic("rediag-ui", "rediag_runs", picks);
  }

  /* ================================================================ */
  /* TAB · Memory-themed Interviews (new, obligatory)                  */
  /* ================================================================ */
  (() => {
    const grid = document.getElementById("mi-grid"); if (!grid) return;
    const runner = document.getElementById("mi-runner");
    const palette = ["#E8542B","#F4C84B","#2d9a57","#2563eb"];
    (D.memoryInterviews || []).forEach((it, i) => {
      const c = document.createElement("div"); c.className = "scen-card";
      c.innerHTML = `<div class="hero-strip" style="background:linear-gradient(135deg,${palette[i]} 0%,${palette[(i+2)%palette.length]} 100%)">${it.theme}</div>
        <div class="ttl">${it.theme}</div><div class="meta">4 questions · 45s each · ${D.voices[it.voice]}</div>`;
      c.addEventListener("click", () => runInterview(it, runner));
      grid.appendChild(c);
    });
  })();

  function runInterview(it, runner) {
    runner.classList.remove("hidden"); runner.scrollIntoView({ behavior: "smooth" });
    let idx = 0; const recordings = [];
    const render = () => {
      runner.innerHTML = "";
      if (idx >= it.questions.length) {
        runner.innerHTML = `<div class="step"><div class="prog">${it.theme} · complete</div><div class="focus">✅ 4/4 answered.</div></div>`;
        const list = document.createElement("div"); list.style="margin-top:14px";
        it.questions.forEach((q, i) => {
          const row = document.createElement("div"); row.className="card";
          row.innerHTML = `<div><b>Q${i+1}.</b> ${q}</div>`;
          if (recordings[i]) { const audio = document.createElement("audio"); audio.controls = true; audio.src = recordings[i]; audio.style="width:100%;margin-top:8px"; row.appendChild(audio); }
          list.appendChild(row);
        });
        runner.appendChild(list);
        push("interview_history", { theme: it.theme });
        return;
      }
      const q = it.questions[idx];
      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">${it.theme} · Question ${idx+1} / 4</div>
                        <div class="focus">🎙 ${q}</div>
                        <div class="scene-desc">45 секунд. Без подготовки, без обязательного чек-листа.</div>`;
      runner.appendChild(step);
      const play = document.createElement("button"); play.className = "btn ghost"; play.textContent = "▶ Hear question";
      play.addEventListener("click", () => playAudio(fileForInterview(it.id, idx+1, it.voice)));
      const go = document.createElement("button"); go.className = "btn primary"; go.textContent = "🎤 Start 45s";
      go.addEventListener("click", async () => {
        go.disabled = true;
        await mic.start();
        const tmr = document.createElement("div"); tmr.className = "timer"; tmr.style.fontSize = "36px"; tmr.textContent = "45s";
        step.appendChild(tmr);
        let left = 45;
        const t = setInterval(() => { left--; tmr.textContent = left + "s"; if (left<=0) clearInterval(t); }, 1000);
        setTimeout(async () => { const url = await mic.stop(); recordings[idx] = url; idx++; render(); }, 45000);
      });
      const row = document.createElement("div"); row.className = "row"; row.append(play, go);
      runner.appendChild(row);
    };
    render();
  }

  /* ================================================================ */
  /* TAB · Exam Simulator (unchanged)                                  */
  /* ================================================================ */
  (() => {
    const grid = document.getElementById("scen-grid"); if (!grid) return;
    const runner = document.getElementById("exam-runner");
    const bank = P.exam_runs || {};
    const palette = ["#E8542B","#F4C84B","#2d9a57","#2563eb","#8b5cf6","#e11d48","#0ea5e9","#f97316","#14b8a6","#a855f7","#f59e0b","#06b6d4","#84cc16","#ec4899","#6366f1"];
    D.scenarios.forEach((s, i) => {
      const c = document.createElement("div"); c.className = "scen-card";
      if (bank[s.id]?.done) c.classList.add("done");
      c.innerHTML = `<div class="hero-strip" style="background:linear-gradient(135deg,${palette[i]} 0%,${palette[(i+3)%palette.length]} 100%)">${s.title}</div>
        <div class="ttl">Set ${i+1} · ${s.title}</div><div class="meta">${s.items.length} sentences · ${D.voices[s.voice]}</div>`;
      c.addEventListener("click", () => runExam(s, runner, bank));
      grid.appendChild(c);
    });
  })();

  function runExam(s, runner, bank) {
    runner.classList.remove("hidden"); runner.scrollIntoView({ behavior: "smooth" });
    let idx = 0; const recordings = [];
    const el = () => {
      runner.innerHTML = "";
      if (idx >= s.items.length) {
        runner.innerHTML = `<div class="step"><div class="prog">${s.title} · complete</div><div class="focus">✅ All 7 recorded.</div></div>`;
        const list = document.createElement("div"); list.style="margin-top:14px";
        s.items.forEach((t, i) => {
          const row = document.createElement("div"); row.className = "card";
          row.innerHTML = `<div class="row" style="gap:12px">
            <b>#${i+1}</b>
            <button class="btn ghost" data-play="${fileFor(s.id, i+1, s.voice)}">▶ Model</button>
            <span style="flex:1;font-size:14px">${t}</span>
            <select class="score-${i}" style="padding:6px 10px;border-radius:8px;border:1.5px solid var(--line)">
              <option value="">— score —</option>${[5,4,3,2,1,0].map(n=>`<option value="${n}">${n}</option>`).join("")}
            </select></div>`;
          if (recordings[i]) { const audio = document.createElement("audio"); audio.controls = true; audio.src = recordings[i]; audio.style="width:100%;margin-top:8px"; row.appendChild(audio); }
          list.appendChild(row);
        });
        runner.appendChild(list);
        list.querySelectorAll("[data-play]").forEach(b => b.addEventListener("click", () => playAudio(b.dataset.play)));
        const save = document.createElement("button"); save.className = "btn primary"; save.textContent = "💾 Save results";
        save.addEventListener("click", () => {
          const scores = s.items.map((_, i) => +list.querySelector(".score-"+i).value || 0);
          const total = scores.reduce((a,b)=>a+b, 0);
          const best = Math.max(total, bank[s.id]?.best || 0);
          touch("exam_runs", { ...bank, [s.id]: { done: true, scores, total, best, last: Date.now() } });
          push("exam_history", { scen: s.id, scores, total });
          alert(`Saved. Total: ${total}/${s.items.length*5}. Best: ${best}.`);
          runner.classList.add("hidden");
          document.querySelector(".tab[data-tab='exam']").click();
        });
        runner.appendChild(save);
        return;
      }
      const t = s.items[idx];
      const words = t.split(/\s+/).length;
      const wait = Math.min(12, Math.max(8, Math.round(words * 0.6)));
      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">${s.title} · ${idx+1} / 7 · one playback · hidden transcript</div>
        <div class="focus">${idx === 0 ? "🎧 " + s.intro : "🎧 Listen once. Repeat after the beep."}</div>`;
      runner.appendChild(step);
      const go = document.createElement("button"); go.className = "btn primary"; go.textContent = "▶ Play & record";
      go.addEventListener("click", async () => {
        go.disabled = true;
        await playAudio(fileFor(s.id, idx+1, s.voice));
        try { new Audio("data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YSAAAAAA////AAD//wAA//8AAP//AAD//wAA//8AAP//AAD//wAA").play(); } catch(e){}
        await mic.start();
        const tmr = document.createElement("div"); tmr.className = "timer"; tmr.textContent = wait+"s"; tmr.style.fontSize="30px";
        step.appendChild(tmr);
        let left = wait;
        const tt = setInterval(() => { left--; tmr.textContent = left+"s"; if (left<=0) clearInterval(tt); }, 1000);
        setTimeout(async () => { const url = await mic.stop(); recordings[idx] = url; idx++; el(); }, wait * 1000);
      });
      runner.appendChild(go);
    };
    el();
  }

  /* ================================================================ */
  /* TAB · 60-min route — curated sequence                             */
  /* ================================================================ */
  function renderRoute() {
    const host = document.getElementById("route-ui"); if (!host) return;
    host.innerHTML = "";
    const title = document.createElement("h3"); title.textContent = "Обязательный маршрут · 60 минут"; title.style.margin = "0 0 10px";
    host.appendChild(title);
    const sub = document.createElement("div"); sub.className = "section-sub";
    sub.textContent = "Этот порядок — методический скелет одного живого занятия. Расширенный тренажёр — вкладка Guided Training, для самостоятельной ежедневной практики.";
    host.appendChild(sub);
    D.lessonRoute.forEach((r, i) => {
      const card = document.createElement("div"); card.className = "card";
      card.innerHTML = `<div class="row"><b style="min-width:50px">${r.mins} мин</b><span style="flex:1">${i+1}. ${r.title}</span>
        <a class="btn ghost" href="${r.target}" data-nav="${r.target.replace('#','')}">Open block</a></div>`;
      card.querySelector("[data-nav]").addEventListener("click", (e) => {
        e.preventDefault();
        document.querySelector(".tab[data-tab='train']").click();
        setTimeout(() => {
          const el = document.getElementById(r.target.replace("#",""));
          el && el.scrollIntoView({ behavior: "smooth" });
        }, 150);
      });
      host.appendChild(card);
    });
  }

  /* ================================================================ */
  /* Dashboard · breakpoint by length + error bank + homework          */
  /* ================================================================ */
  function renderDash() {
    const dash = document.getElementById("dash"); if (!dash) return;
    const exam = P.exam_runs || {};
    const examHist = P.exam_history || [];
    const diag = (P.diagnostic_runs || []).length;
    const intHist = (P.interview_history || []);
    const totalDone = Object.values(exam).filter(x => x.done).length;
    const avgScore = examHist.length ? (examHist.reduce((s,r)=>s+r.total,0)/examHist.length).toFixed(1) : "—";
    const bestSet = examHist.reduce((m,r)=>r.total>m.total?r:m, {total:0, scen:"—"});

    const byLen = {};
    examHist.forEach(r => r.scores.forEach((sc, i) => {
      const t = D.scenarios.find(s => s.id === r.scen)?.items[i]; if (!t) return;
      const w = t.split(/\s+/).length;
      const b = w <= 7 ? "5–7" : w <= 12 ? "8–12" : w <= 17 ? "13–17" : w <= 21 ? "18–21" : "22+";
      byLen[b] = byLen[b] || { n:0, sum:0 }; byLen[b].n++; byLen[b].sum += sc;
    }));

    const errRows = Object.entries(P.errorBank).filter(([,v]) => v>0).sort((a,b)=>b[1]-a[1]);

    dash.innerHTML = `
      <div class="kpis">
        <div class="kpi"><div class="v">${totalDone}/${D.scenarios.length}</div><div class="l">Scenarios</div></div>
        <div class="kpi"><div class="v">${avgScore}</div><div class="l">Avg total /35</div></div>
        <div class="kpi"><div class="v">${bestSet.total}</div><div class="l">Best set</div></div>
        <div class="kpi"><div class="v">${diag}</div><div class="l">Diagnostics</div></div>
        <div class="kpi"><div class="v">${intHist.length}</div><div class="l">Interviews</div></div>
      </div>

      <h3 style="margin-top:22px">Accuracy by sentence length</h3>
      ${Object.keys(byLen).length ? Object.entries(byLen).map(([b,v]) => {
        const avg = (v.sum/v.n).toFixed(2); const pct = Math.round((v.sum/(v.n*5))*100);
        return `<div style="margin:8px 0"><div class="row"><b style="width:80px">${b}w</b><span style="flex:1">avg ${avg}/5 · ${v.n} items</span><span class="badge">${pct}%</span></div><div class="progress-bar"><span style="width:${pct}%"></span></div></div>`;
      }).join("") : `<p style="color:var(--mute)">Нет данных — пройди Exam Simulator.</p>`}

      <h3 style="margin-top:22px">Error bank · по типам потерь</h3>
      ${errRows.length ? errRows.map(([t, n]) => `<div class="row"><b style="width:160px">${t}</b><div class="progress-bar" style="flex:1"><span style="width:${Math.min(100, n*10)}%"></span></div><span class="badge bad">${n}</span></div>`).join("") : `<p style="color:var(--mute)">Ошибок не зафиксировано — хороший знак или мало практики.</p>`}

      <h3 style="margin-top:22px">Personalised homework · 10–15 min/day</h3>
      <div class="card">${buildHomework(byLen, errRows)}</div>

      <h3 style="margin-top:22px">Recommendation</h3>
      <div class="card">${recommend(byLen)}</div>
    `;
  }

  function buildHomework(byLen, errRows) {
    const picks = [];
    if (errRows.length) {
      const top = errRows[0][0];
      picks.push(`<b>Фокус-ошибка:</b> ${top} — пройди повторно <a href="#ec">Error Correction</a> + <a href="#spot">Spot the Difference</a>`);
    }
    const weakest = Object.entries(byLen).reduce((m, [b,v]) => (v.sum/v.n) < (m.avg || 5) ? { b, avg: v.sum/v.n } : m, {});
    if (weakest.b) picks.push(`<b>Breakpoint:</b> длина ${weakest.b} слов — <a href="#chk">Chunking</a> 2 цикла + <a href="#ml">Memory Ladder</a> 3 ladder'а подряд`);
    picks.push(`<b>Ежедневно 10 мин:</b> 1 Listen&Repeat set + 1 Interview на 4 вопроса`);
    return picks.length ? "<ul>" + picks.map(p => `<li style="margin:6px 0">${p}</li>`).join("") + "</ul>" : "Пройди Diagnostic + 1 exam set, затем вернись.";
  }

  function recommend(byLen) {
    const entries = Object.entries(byLen);
    if (!entries.length) return "Пройди Diagnostic + 2–3 экзам-сета, затем вернись за рекомендацией.";
    const weakest = entries.reduce((m, [b,v]) => (v.sum/v.n) < (m.avg || 5) ? { b, avg: v.sum/v.n } : m, {});
    if (!weakest.b) return "Отличная стабильность. Переходи к Interview-тренажёру.";
    return `Breakpoint на <b>${weakest.b} слов</b> (avg ${weakest.avg.toFixed(2)}/5). Следующее занятие: Chunking + Backward/Forward Build-up на этой длине, затем 2 новых exam-сета.`;
  }

  /* ─── Export / Reset ─── */
  const bind = (sel, fn) => { const el = document.getElementById(sel); el && el.addEventListener("click", fn); };
  bind("export-json", () => {
    const blob = new Blob([JSON.stringify(P, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `varya-l19-progress-${new Date().toISOString().slice(0,10)}.json`; a.click();
  });
  bind("reset-all", () => { if (confirm("Сбросить ВСЁ накопленное?")) { localStorage.removeItem(LSK); location.reload(); } });

})();
