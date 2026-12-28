/* L20 · 15 ETS-aligned blocks — lab.js
 * Teacher-led default. Microphone only in Speaking blocks (11–15), and recording is optional —
 * Listen → speak aloud → next works without mic. Private keys live in _review_pack.json
 * (gitignored). Loaded by default so the teacher view is complete locally; file is absent on
 * any deployed copy.
 */
(() => {
"use strict";

const qs  = (s, el=document) => el.querySelector(s);
const qsa = (s, el=document) => Array.from(el.querySelectorAll(s));
const el  = (tag, attrs={}, kids=[]) => {
  const n = document.createElement(tag);
  for (const [k,v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else if (v === false || v == null) continue;
    else if (v === true) n.setAttribute(k, "");
    else n.setAttribute(k, v);
  }
  for (const c of [].concat(kids)) if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return n;
};

const STORE_KEY = "l20:v3:progress";
const loadProgress = () => { try { return JSON.parse(localStorage.getItem(STORE_KEY) || "{}"); } catch { return {}; } };
const saveProgress = (p) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(p)); } catch {} };

let DATA = null, REVIEW = null, ROUTE = 90;
let micStream = null, micAttempted = false;

const audioUrl = (id) => `${DATA.audio_base}/${DATA.audio[id] || id}`;

async function sha256Hex(s) {
  const buf = new TextEncoder().encode((s || "").toLowerCase().trim());
  const hash = await crypto.subtle.digest("SHA-256", buf);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2,"0")).join("");
}
function fmtTime(sec) {
  sec = Math.max(0, Math.round(sec));
  const m = Math.floor(sec / 60), s = sec % 60;
  return `${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}
function playTone({ freq = 880, duration = 0.18, volume = 0.18 } = {}) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine"; osc.frequency.value = freq; g.gain.value = volume;
    osc.connect(g).connect(ctx.destination);
    osc.start();
    setTimeout(() => { osc.stop(); setTimeout(() => ctx.close(), 100); }, duration * 1000);
    return new Promise(r => setTimeout(r, duration * 1000 + 50));
  } catch { return Promise.resolve(); }
}

// ---------- audio ----------

function audioPlayer(audioKey, { label = null, allowReplay = true } = {}) {
  const row = el("div", { class: "player" });
  const btn = el("button", { class: "btn primary", type: "button", "aria-label": `Play ${audioKey}` }, ["▶ ", label || audioKey]);
  const replay = el("button", { class: "btn ghost", type: "button", disabled: true }, ["Replay"]);
  const status = el("span", { class: "status" }, [audioKey]);
  let a = null;
  btn.addEventListener("click", () => {
    if (a) { try { a.pause(); } catch {} }
    a = new Audio(audioUrl(audioKey));
    a.preload = "auto";
    a.addEventListener("ended", () => { status.textContent = "played"; replay.disabled = !allowReplay; });
    a.addEventListener("error", () => { status.textContent = "audio error"; });
    a.play().then(() => { status.textContent = "playing…"; }).catch(() => { status.textContent = "tap again"; });
    btn.disabled = !allowReplay;
  });
  replay.addEventListener("click", () => { if (!a) return; a.currentTime = 0; a.play(); });
  row.appendChild(btn);
  if (allowReplay) row.appendChild(replay);
  row.appendChild(status);
  return row;
}

async function requestMic() {
  if (micStream) return micStream;
  if (micAttempted) return null;
  micAttempted = true;
  try {
    micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    return micStream;
  } catch (ex) { console.warn("[mic] denied:", ex?.name); return null; }
}
function pickMime() {
  const cands = ["audio/webm;codecs=opus","audio/webm","audio/ogg;codecs=opus","audio/mp4"];
  for (const t of cands) if (window.MediaRecorder && MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) return t;
  return "";
}

class OptionalRecorder {
  constructor({ itemId, limitSec, label = "Record (optional)" } = {}) {
    this.itemId = itemId; this.limit = limitSec;
    this.chunks = []; this.rec = null; this.timerId = 0; this.deadline = 0; this.saved = false;
    this.root = el("div", { class: "player", "data-item": itemId });
    this.btn = el("button", { class: "btn rec", type: "button" }, ["● ", label]);
    this.stopBtn = el("button", { class: "btn ghost", type: "button", disabled: true }, ["Stop"]);
    this.timerEl = el("span", { class: "timer" }, ["00:00"]);
    this.statusEl = el("span", { class: "status" }, [`limit ${limitSec}s · optional`]);
    this.playbackEl = el("div", {});
    this.btn.addEventListener("click", () => this.start());
    this.stopBtn.addEventListener("click", () => this.stop());
    this.root.append(this.btn, this.stopBtn, this.timerEl, this.statusEl, this.playbackEl);
  }
  async start() {
    const stream = await requestMic();
    if (!stream) { this.statusEl.textContent = "mic unavailable · speak aloud and press Next"; this.btn.disabled = true; return; }
    this.chunks = []; this.saved = false;
    try { this.rec = new MediaRecorder(stream, pickMime() ? { mimeType: pickMime() } : {}); }
    catch { this.statusEl.textContent = "recorder failed"; return; }
    this.rec.ondataavailable = (e) => { if (e.data && e.data.size) this.chunks.push(e.data); };
    this.rec.onstop = () => this._commit();
    await playTone();
    this.rec.start();
    this.btn.classList.add("active"); this.btn.disabled = true; this.stopBtn.disabled = false;
    this.deadline = performance.now() + this.limit * 1000;
    const tick = () => {
      if (!this.rec || this.rec.state !== "recording") return;
      const left = Math.max(0, (this.deadline - performance.now()) / 1000);
      this.timerEl.textContent = fmtTime(left);
      if (left <= 0) { this.stop(); return; }
      this.timerId = requestAnimationFrame(tick);
    };
    tick();
  }
  stop() {
    if (this.timerId) cancelAnimationFrame(this.timerId);
    this.timerId = 0;
    if (this.rec && this.rec.state === "recording") { try { this.rec.stop(); } catch {} }
    this.btn.classList.remove("active"); this.stopBtn.disabled = true;
  }
  _commit() {
    if (this.saved) return;
    if (!this.chunks.length) { this.statusEl.textContent = "no audio captured"; this.btn.disabled = false; return; }
    this.saved = true;
    const blob = new Blob(this.chunks, { type: this.rec?.mimeType || "audio/webm" });
    const url = URL.createObjectURL(blob);
    this.playbackEl.innerHTML = "";
    this.playbackEl.appendChild(el("audio", { controls: true, src: url }));
    this.statusEl.textContent = "saved · local only";
    this.btn.disabled = false;
    const p = loadProgress(); p.rec = p.rec || {}; p.rec[this.itemId] = { ts: Date.now(), bytes: blob.size }; saveProgress(p);
  }
}

// ---------- MCQ helper ----------

function mcq(block, q, { reviewKey, onPick } = {}) {
  const wrap = el("div", { class: "mcq" });
  wrap.appendChild(el("div", { class: "mcq-head" }, [
    q.kind ? el("span", { class: "mcq-tag" }, [q.kind]) : null,
    el("span", { class: "mcq-text" }, [q.text])
  ]));
  const choices = el("div", { class: "mcq-choices" });
  const letters = ["A","B","C","D","E","F"];
  q.options.forEach((opt, i) => {
    const letter = letters[i];
    const btn = el("button", { class: "mcq-choice", type: "button", "data-letter": letter, "aria-label": `Option ${letter}` }, [
      el("span", { class: "mcq-letter" }, [letter]),
      el("span", { class: "mcq-opt" }, [opt])
    ]);
    btn.addEventListener("click", () => {
      qsa(".mcq-choice", choices).forEach(n => n.classList.remove("sel"));
      btn.classList.add("sel");
      const p = loadProgress(); p.answers = p.answers || {}; p.answers[q.id] = letter; saveProgress(p);
      if (reviewKey?.correct) {
        qsa(".mcq-choice", choices).forEach(n => n.classList.remove("ok","bad"));
        const correctBtn = qsa(".mcq-choice", choices).find(n => n.dataset.letter === reviewKey.correct);
        if (correctBtn) correctBtn.classList.add("ok");
        if (letter !== reviewKey.correct) btn.classList.add("bad");
        why.classList.remove("hidden");
        why.innerHTML = `<b>Key:</b> ${reviewKey.correct}. ${reviewKey.why || ""}`;
      }
      if (onPick) onPick(letter);
    });
    choices.appendChild(btn);
  });
  wrap.appendChild(choices);
  const why = el("div", { class: "mcq-why hidden" });
  wrap.appendChild(why);
  // restore
  const p = loadProgress();
  if (p.answers?.[q.id]) {
    const btn = qsa(".mcq-choice", choices).find(n => n.dataset.letter === p.answers[q.id]);
    if (btn) btn.click();
  }
  return wrap;
}

// ---------- renderers ----------

const RENDER = {};

RENDER.complete_words = (b) => {
  const box = el("div", {});
  if (b.intro) box.appendChild(el("p", { class: "cloze-para", style: "margin:0" }, [b.intro]));
  const para = el("p", { class: "cloze-para" });
  b.cloze.forEach(part => {
    if (part.text) para.appendChild(document.createTextNode(part.text));
    else if (part.blank) {
      const sp = el("span", { class: "suffix-box" });
      const inp = el("input", { type: "text", maxlength: String(part.blank), "aria-label": `blank · ${part.blank} letters`, name: part.id, "data-sha": part.sha });
      inp.addEventListener("input", async (e) => {
        e.target.classList.remove("ok","bad");
        const v = (e.target.value || "").toLowerCase().trim();
        if (v.length === part.blank && inp.dataset.sha) {
          const h = await sha256Hex(v);
          inp.classList.add(h === inp.dataset.sha ? "ok" : "bad");
          const p = loadProgress(); p.cloze = p.cloze || {}; p.cloze[part.id] = (h === inp.dataset.sha); saveProgress(p);
        }
      });
      sp.append(inp, el("span", { class: "cnt" }, [`·${part.blank}`]));
      para.appendChild(sp);
    }
  });
  box.appendChild(para);
  const K = REVIEW?.[b.id];
  if (K?.answers) {
    const d = el("details", { class: "collapsible" });
    d.appendChild(el("summary", {}, [`Teacher key · reveal full words after the student finishes`]));
    const list = el("div", { class: "key-list" });
    K.answers.forEach((w, i) => list.appendChild(el("div", { class: "key-item" }, [`${i+1}. `, el("b", {}, [w])])));
    d.appendChild(list);
    if (K.note) d.appendChild(el("div", { class: "note" }, [K.note]));
    box.appendChild(d);
  }
  if (b.oral) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Oral follow-up · "]), b.oral]));
  return box;
};

RENDER.read_daily_mcq = (b) => {
  const box = el("div", {});
  box.appendChild(el("div", { class: "passage-col single" }, [el("pre", { class: "daily-notice" }, [b.passage])]));
  const K = REVIEW?.[b.id]?.keys || [];
  const keyById = Object.fromEntries(K.map(k => [k.id, k]));
  const qs = el("div", { class: "mcq-list" });
  b.questions.forEach(q => qs.appendChild(mcq(b, q, { reviewKey: keyById[q.id] })));
  box.appendChild(qs);
  if (b.oral) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Oral follow-up · "]), b.oral]));
  return box;
};

RENDER.read_academic_mcq = (b) => {
  const box = el("div", {});
  const grid = el("div", { class: "reading-grid" });
  const passage = el("div", { class: "passage-col" });
  passage.appendChild(el("h3", { style: "margin:0 0 6px;font:800 16px Manrope" }, ["Reading passage"]));
  b.passage.forEach(p => {
    const para = el("p", { class: "passage-para" }, [el("span", { class: "para-id" }, [p.id]), p.text]);
    passage.appendChild(para);
  });
  grid.appendChild(passage);

  const K = REVIEW?.[b.id]?.keys || [];
  const keyById = Object.fromEntries(K.map(k => [k.id, k]));
  const qcol = el("div", { class: "q-col" });
  qcol.appendChild(el("h3", { style: "margin:0 0 6px;font:800 16px Manrope" }, ["Questions"]));
  b.questions.forEach(q => qcol.appendChild(mcq(b, q, { reviewKey: keyById[q.id] })));
  grid.appendChild(qcol);
  box.appendChild(grid);
  if (b.oral) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Oral follow-up · "]), b.oral]));
  return box;
};

RENDER.listen_choose_response = (b) => {
  const box = el("div", {});
  const K = REVIEW?.[b.id]?.keys || [];
  const keyById = Object.fromEntries(K.map(k => [k.id, k]));
  const Ts = REVIEW?.[b.id]?.transcripts || {};
  b.items.forEach((it, i) => {
    const wrap = el("div", { class: "lcr-item" });
    wrap.appendChild(el("div", { class: "lcr-head" }, [
      el("span", { class: "lcr-num" }, [`${i+1}`]),
      audioPlayer(it.audio, { label: `Play`, allowReplay: true })
    ]));
    if (Ts[it.audio]) wrap.appendChild(el("div", { class: "inline-script" }, [el("b", {}, ["Script · "]), Ts[it.audio]]));
    const q = { id: it.id, text: "Choose the best response.", options: it.options };
    wrap.appendChild(mcq(b, q, { reviewKey: keyById[it.id] }));
    box.appendChild(wrap);
  });
  if (b.oral) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Oral follow-up · "]), b.oral]));
  return box;
};

RENDER.listen_conversation_mcq = (b) => _listenMcq(b, "Conversation");
RENDER.listen_announcement_mcq = (b) => _listenMcq(b, "Announcement");
RENDER.listen_lecture_mcq = (b) => _listenMcq(b, "Academic talk");

function _listenMcq(b, label) {
  const box = el("div", {});
  const player = audioPlayer(b.audio, { label: `▶ Play ${label.toLowerCase()} (once)`, allowReplay: true });
  box.appendChild(player);
  if (REVIEW?.[b.id]?.transcript) {
    box.appendChild(el("div", { class: "script-panel" }, [
      el("div", { class: "script-head" }, [`Script · ${label.toLowerCase()}`]),
      el("pre", { class: "lecture-text" }, [REVIEW[b.id].transcript])
    ]));
  }
  const K = REVIEW?.[b.id]?.keys || [];
  const keyById = Object.fromEntries(K.map(k => [k.id, k]));
  const qs = el("div", { class: "mcq-list" });
  b.questions.forEach(q => qs.appendChild(mcq(b, q, { reviewKey: keyById[q.id] })));
  box.appendChild(qs);
  if (REVIEW?.[b.id]?.oral_summary_model) {
    box.appendChild(el("div", { class: "model-panel" }, [
      el("div", { class: "model-head" }, ["Teacher model · oral summary"]),
      el("div", { class: "model-body" }, [REVIEW[b.id].oral_summary_model])
    ]));
  }
  if (b.oral) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Oral follow-up · "]), b.oral]));
  return box;
}

RENDER.build_sentence = (b) => {
  const box = el("div", {});
  b.items.forEach(item => {
    const wrap = el("div", { class: "bs-item" });
    wrap.appendChild(el("div", { class: "bs-prompt" }, [el("b", {}, [`Q${item.id.replace("b10-","")}. `]), item.prompt]));
    const pool = el("div", { class: "bs-pool" });
    const line = el("div", { class: "bs-line" });
    // show frame prefix as locked
    (item.frame || []).forEach(w => line.appendChild(el("span", { class: "bs-tile locked" }, [w])));
    // shuffle the tiles
    const tiles = item.tiles.slice().sort(() => Math.random() - 0.5);
    tiles.forEach(w => {
      const tile = el("button", { class: "bs-tile", type: "button" }, [w]);
      tile.addEventListener("click", () => {
        if (tile.parentElement === pool) line.appendChild(tile);
        else pool.appendChild(tile);
        tile.classList.toggle("placed");
        saveOrder();
      });
      pool.appendChild(tile);
    });
    (item.after || []).forEach(w => line.appendChild(el("span", { class: "bs-tile locked" }, [w])));
    wrap.appendChild(el("div", { class: "bs-label" }, ["Your sentence:"]));
    wrap.appendChild(line);
    wrap.appendChild(el("div", { class: "bs-label" }, ["Tiles (click to move):"]));
    wrap.appendChild(pool);
    function saveOrder() {
      const order = qsa(".bs-tile", line).filter(t => !t.classList.contains("locked")).map(t => t.textContent);
      const p = loadProgress(); p.bs = p.bs || {}; p.bs[item.id] = order; saveProgress(p);
    }
    const act = el("div", { class: "row", style: "margin-top:8px" }, [
      el("button", { class: "btn ghost", type: "button", onclick: () => {
        const d = wrap.querySelector(".bs-key");
        d.classList.toggle("hidden");
      } }, ["Reveal key"])
    ]);
    wrap.appendChild(act);
    const keyWrap = el("div", { class: "bs-key hidden" });
    const sol = (item.solution || []).join(" ");
    keyWrap.appendChild(el("div", { class: "transcript reveal" }, [sol]));
    if (item.gloss) keyWrap.appendChild(el("div", { class: "note" }, [item.gloss]));
    wrap.appendChild(keyWrap);
    box.appendChild(wrap);
  });
  if (REVIEW?.b10?.notes) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Teacher notes · "]), REVIEW.b10.notes]));
  return box;
};

RENDER.speaking_lnr = (b) => {
  const box = el("div", {});
  if (b.scenario) box.appendChild(el("div", { class: "note" }, [b.scenario]));
  // Mode switch per block
  const modeRow = el("div", { class: "run-mode-switch", role: "radiogroup", "aria-label": "Mode" }, [
    el("button", { class: "on", type: "button", "data-mode": "practice", "aria-pressed": "true" }, ["Practice · text visible"]),
    el("button", { type: "button", "data-mode": "mock", "aria-pressed": "false" }, ["Mock · text hidden"])
  ]);
  box.appendChild(el("div", { class: "row", style: "margin:8px 0" }, [modeRow]));
  let mode = "practice";
  const list = el("div", {});
  function render() {
    list.innerHTML = "";
    b.items.forEach((it, i) => {
      const wrap = el("div", { class: "lnr-item" });
      wrap.appendChild(el("div", { class: "lnr-head" }, [
        el("span", { class: "lnr-num" }, [`${i+1}/${b.items.length}`]),
        el("span", { class: "pill" }, [`${it.rec_sec}s`]),
        audioPlayer(it.audio, { label: "Listen", allowReplay: mode === "practice" })
      ]));
      if (mode === "practice") {
        wrap.appendChild(el("div", { class: "lnr-text" }, [it.text]));
      } else {
        wrap.appendChild(el("div", { class: "lnr-text hidden-text" }, ["(text hidden · mock)"]));
      }
      wrap.appendChild(new OptionalRecorder({ itemId: `${b.id}:${it.id}:${mode}`, limitSec: it.rec_sec, label: `Record (optional · ${it.rec_sec}s)` }).root);
      list.appendChild(wrap);
    });
  }
  render();
  qsa("button", modeRow).forEach(btn => btn.addEventListener("click", () => {
    mode = btn.dataset.mode;
    qsa("button", modeRow).forEach(b => { b.classList.toggle("on", b === btn); b.setAttribute("aria-pressed", b === btn); });
    render();
  }));
  box.appendChild(list);
  if (b.criteria) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Criteria · "]), b.criteria]));
  return box;
};

RENDER.speaking_interview = (b) => {
  const box = el("div", {});
  box.appendChild(el("div", { class: "note" }, [
    el("b", {}, [`Topic · ${b.topic}`]), " · ",
    el("span", {}, [`progression: ${b.progression}`])
  ]));
  const K = REVIEW?.[b.id] || {};
  b.items.forEach((q, i) => {
    const wrap = el("div", { class: "lnr-item" });
    wrap.appendChild(el("div", { class: "lnr-head" }, [
      el("span", { class: "lnr-num" }, [`Q${i+1}/4`]),
      el("span", { class: "pill int" }, [`${q.rec_sec}s · no prep`]),
      audioPlayer(q.audio, { label: "Play question", allowReplay: true })
    ]));
    wrap.appendChild(el("div", { class: "lnr-text int" }, [q.text]));
    wrap.appendChild(new OptionalRecorder({ itemId: `${b.id}:${q.id}`, limitSec: q.rec_sec, label: `Answer (optional · ${q.rec_sec}s)` }).root);
    const model = K.model_answers?.[q.id];
    if (model) {
      wrap.appendChild(el("div", { class: "model-panel" }, [
        el("div", { class: "model-head" }, [`Teacher model answer · ${q.id}`]),
        el("div", { class: "model-body" }, [model])
      ]));
    }
    box.appendChild(wrap);
  });
  if (K.rubric) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Rubric · "]), K.rubric]));
  if (b.criteria) box.appendChild(el("div", { class: "oral-task" }, [el("b", {}, ["Criteria · "]), b.criteria]));
  return box;
};

// ---------- scaffold ----------

function blockInRoute(b) {
  const route = DATA.routes[String(ROUTE)] || [];
  return route.includes(b.id);
}

function renderAll() {
  const host = qs("#blocks");
  host.innerHTML = "";
  let lastGroup = null;
  DATA.blocks.forEach(b => {
    if (b.group !== lastGroup) {
      host.appendChild(el("div", { class: "block-divider" }, [
        el("div", { class: "line" }),
        el("div", { class: "tag" }, [`${b.group} SECTION`]),
        el("div", { class: "line" })
      ]));
      lastGroup = b.group;
    }
    const inR = blockInRoute(b);
    const sec = el("section", { class: "section block-card" + (inR ? "" : " off-route"), id: `b-${b.id}`, "data-kind": b.kind });
    const head = el("div", { class: "block-head" }, [
      el("div", { class: "block-num" }, [b.num]),
      el("div", { class: "block-title-col" }, [
        el("div", { class: "block-title" }, [b.title]),
        el("div", { class: "block-sub" }, [`${b.ets_type} · ${b.mins} мин`])
      ]),
      el("a", { class: "block-source", href: b.source.url, target: "_blank", rel: "noopener" }, [`Source · ${b.source.label} ↗`])
    ]);
    sec.appendChild(head);
    if (!inR) sec.appendChild(el("div", { class: "off-note" }, [`Not in the ${ROUTE}-min route — switch above to include.`]));
    if (b.instruction) sec.appendChild(el("div", { class: "instruction" }, [b.instruction]));
    try {
      const body = (RENDER[b.kind] || (() => el("div", { class: "note" }, [`Unknown kind: ${b.kind}`])))(b);
      sec.appendChild(body);
    } catch (ex) {
      console.error("[render]", b.id, ex);
      sec.appendChild(el("div", { class: "note" }, [`Render error (${b.kind}): ${ex.message || ex}`]));
    }
    host.appendChild(sec);
  });
  renderTOC();
}

function renderTOC() {
  const ol = qs("#toc-list");
  ol.innerHTML = "";
  DATA.blocks.forEach(b => {
    const inR = blockInRoute(b);
    const a = el("a", { href: `#b-${b.id}`, class: inR ? "in-route" : "" }, [
      el("span", { class: "mins" }, [`${b.mins}m`]),
      el("span", {}, [`${b.num}. ${b.title}`])
    ]);
    ol.appendChild(el("li", {}, [a]));
  });
}

function wireRoute() {
  qsa(".route-pick button[data-route]").forEach(btn => {
    btn.addEventListener("click", () => {
      ROUTE = parseInt(btn.dataset.route, 10);
      qsa(".route-pick button").forEach(b => { b.classList.toggle("on", b === btn); b.setAttribute("aria-pressed", b === btn); });
      const p = loadProgress(); p.route = ROUTE; saveProgress(p);
      renderAll();
    });
  });
}

async function boot() {
  try { DATA = await fetch("data.json").then(r => r.json()); }
  catch (ex) { document.body.innerHTML = `<div style="padding:40px;font:14px Inter"><b>L20 · can't load data.json</b><br>${ex?.message || ex}</div>`; return; }
  try { const r = await fetch("_review_pack.json", { cache: "no-store" }); if (r.ok) REVIEW = await r.json(); } catch { REVIEW = null; }
  const p = loadProgress();
  if (p.route && [60,75,90].includes(p.route)) ROUTE = p.route;
  else if (DATA.default_route) ROUTE = DATA.default_route;
  qsa(".route-pick button").forEach(b => { const on = parseInt(b.dataset.route, 10) === ROUTE; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
  wireRoute();
  renderAll();
  window.addEventListener("pagehide", () => { if (micStream) micStream.getTracks().forEach(t => t.stop()); });
}
boot();
})();
