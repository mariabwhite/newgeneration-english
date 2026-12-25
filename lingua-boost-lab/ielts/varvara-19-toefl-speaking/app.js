// L19 · TOEFL Speaking Lab — app logic
(() => {
  const D = window.L19_DATA;
  const LSK = "l19_progress_v1";
  const AUDIO_BASE = "assets/audio/";

  /* ─── Progress store ─── */
  const P = JSON.parse(localStorage.getItem(LSK) || "{}");
  const saveP = () => localStorage.setItem(LSK, JSON.stringify(P));
  const touch = (k, v) => { P[k] = v; saveP(); };
  const push = (bucket, entry) => {
    if (!P[bucket]) P[bucket] = [];
    P[bucket].push({ ...entry, t: Date.now() });
    saveP();
  };

  /* ─── Tabs ─── */
  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(b => b.classList.toggle("active", b === btn));
      const id = btn.dataset.tab;
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.toggle("active", p.id === id));
      if (id === "progress") renderDash();
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  /* ─── Audio helpers ─── */
  const fileFor = (scenId, idx, voice) =>
    `${AUDIO_BASE}${scenId}_${String(idx).padStart(2, "0")}_${voice.replace(/[^\w-]/g, "")}.mp3`;
  const fileForInterview = (intId, idx, voice) =>
    `${AUDIO_BASE}${intId}_q${String(idx).padStart(2, "0")}_${voice.replace(/[^\w-]/g, "")}.mp3`;
  const fileForFree = (slug, voice) =>
    `${AUDIO_BASE}free_${slug}_${voice.replace(/[^\w-]/g, "")}.mp3`;

  const playAudio = (url) => new Promise((resolve, reject) => {
    const a = new Audio(url);
    a.onended = resolve;
    a.onerror = () => { console.warn("audio missing", url); resolve(); };
    a.play().catch(reject);
  });

  /* ─── Mic recorder ─── */
  class MicRec {
    constructor() { this.chunks = []; this.rec = null; this.stream = null; }
    async start() {
      if (!this.stream) {
        this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      this.chunks = [];
      this.rec = new MediaRecorder(this.stream);
      this.rec.ondataavailable = e => this.chunks.push(e.data);
      this.rec.start();
    }
    stop() {
      return new Promise(res => {
        if (!this.rec || this.rec.state === "inactive") return res(null);
        this.rec.onstop = () => {
          const blob = new Blob(this.chunks, { type: "audio/webm" });
          res(URL.createObjectURL(blob));
        };
        this.rec.stop();
      });
    }
  }
  const mic = new MicRec();

  const makeRecorderUI = (onDone) => {
    const host = document.createElement("div");
    host.className = "player";
    host.innerHTML = `
      <button class="btn rec">🎤 Record</button>
      <audio controls style="flex:1;max-width:100%" class="hidden"></audio>
      <span class="timer">0.0s</span>
    `;
    const btn = host.querySelector(".btn");
    const audio = host.querySelector("audio");
    const timer = host.querySelector(".timer");
    let t0, tick, recording = false;
    btn.addEventListener("click", async () => {
      if (!recording) {
        try { await mic.start(); } catch(e) { alert("Нет доступа к микрофону"); return; }
        recording = true;
        btn.classList.add("active");
        btn.textContent = "⏹ Stop";
        t0 = Date.now();
        tick = setInterval(() => { timer.textContent = ((Date.now()-t0)/1000).toFixed(1) + "s"; }, 100);
      } else {
        clearInterval(tick);
        const url = await mic.stop();
        recording = false;
        btn.classList.remove("active");
        btn.textContent = "🎤 Record again";
        if (url) { audio.src = url; audio.classList.remove("hidden"); }
        const dur = (Date.now()-t0)/1000;
        onDone && onDone({ url, dur });
      }
    });
    return host;
  };

  /* ─── Small transcript widget ─── */
  const transcriptEl = (text) => {
    const el = document.createElement("div");
    el.className = "transcript";
    el.textContent = text;
    el.style.display = "none";
    return el;
  };

  /* ================================================================ */
  /* 01 · Diagnostic — pick 7 random exam sentences from various sets  */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("diag-ui");
    const pool = [];
    D.scenarios.forEach(s => s.items.forEach((t, i) => pool.push({ id: `${s.id}_${i+1}`, voice: s.voice, text: t, file: fileFor(s.id, i+1, s.voice) })));
    // pick 7 by stratified length (easy → hard)
    const sorted = [...pool].sort((a, b) => a.text.split(/\s+/).length - b.text.split(/\s+/).length);
    const buckets = 7;
    const chosen = Array.from({ length: buckets }, (_, b) => sorted[Math.floor((b + .5) / buckets * sorted.length)]);

    let idx = 0;
    const step = document.createElement("div");
    step.className = "step";
    host.appendChild(step);
    const player = document.createElement("div");
    player.className = "player";
    host.appendChild(player);
    const tr = transcriptEl("");
    host.appendChild(tr);
    const controls = document.createElement("div");
    controls.className = "row"; controls.style.marginTop = "12px";
    host.appendChild(controls);

    const reveal = document.createElement("button");
    reveal.className = "btn ghost"; reveal.textContent = "👁 Reveal transcript";
    const next = document.createElement("button");
    next.className = "btn primary"; next.textContent = "Next ▶";
    controls.append(reveal, next);

    const render = async () => {
      if (idx >= chosen.length) {
        step.innerHTML = `<div class="focus">✅ Baseline done. 7/7.</div><div class="scene-desc">Переходи ко вторму блоку — Function Word Detective.</div>`;
        player.innerHTML = ""; tr.style.display = "none"; controls.style.display = "none";
        push("diagnostic_runs", { items: chosen.map(c => c.id) });
        return;
      }
      const c = chosen[idx];
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / 7</div><div class="focus">🎧 Listen once. Repeat out loud.</div>`;
      tr.textContent = c.text; tr.style.display = "none";
      player.innerHTML = "";
      const play = document.createElement("button");
      play.className = "btn primary"; play.textContent = "▶ Play";
      play.addEventListener("click", () => playAudio(c.file));
      player.appendChild(play);
      player.appendChild(makeRecorderUI(({ dur }) => { push("diag_recordings", { id: c.id, dur }); }));
    };

    reveal.addEventListener("click", () => { tr.style.display = tr.style.display === "none" ? "block" : "none"; });
    next.addEventListener("click", () => { idx++; render(); });
    render();
  })();

  /* ================================================================ */
  /* 02 · Function Word Detective                                     */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("fwd-ui");
    const pairs = D.functionWordPairs;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= pairs.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ Все 20 пар пройдены.</div></div>`;
        push("fwd_runs", { total: pairs.length });
        return;
      }
      const [a, b] = pairs[idx];
      const correct = Math.random() < .5 ? 0 : 1;
      const first = correct === 0 ? a : b;
      const second = correct === 0 ? b : a;

      const step = document.createElement("div");
      step.className = "step";
      step.innerHTML = `<div class="prog">Pair ${idx+1} / ${pairs.length}</div><div class="focus">🎧 Слушай оба варианта. Выбери тот, что прозвучал первым.</div>`;
      host.appendChild(step);

      const pair = document.createElement("div");
      pair.className = "fw-pair";
      [a, b].forEach((text, i) => {
        const opt = document.createElement("div");
        opt.className = "opt";
        opt.innerHTML = `<button class="pbtn">▶</button><span>${text}</span>`;
        const file = fileForFree(`fwd_${idx}_${i}`, "en-US-JennyNeural");
        opt.querySelector(".pbtn").addEventListener("click", (e) => { e.stopPropagation(); playAudio(file); });
        opt.addEventListener("click", () => {
          const picked = i;
          pair.querySelectorAll(".opt").forEach(o => o.classList.remove("sel"));
          opt.classList.add("sel");
          const isRight = (picked === correct);
          pair.querySelectorAll(".opt")[correct].classList.add("ok");
          if (!isRight) opt.classList.add("bad");
          push("fwd_answers", { idx, correct: isRight });
          setTimeout(() => { idx++; render(); }, 1200);
        });
        pair.appendChild(opt);
      });
      host.appendChild(pair);

      // auto-play both in sequence
      const auto = document.createElement("button");
      auto.className = "btn ghost"; auto.textContent = "🔊 Play both (A → B)";
      auto.style.marginTop = "10px";
      auto.addEventListener("click", async () => {
        await playAudio(fileForFree(`fwd_${idx}_0`, "en-US-JennyNeural"));
        setTimeout(() => playAudio(fileForFree(`fwd_${idx}_1`, "en-US-JennyNeural")), 500);
      });
      host.appendChild(auto);
    };
    render();
  })();

  /* ================================================================ */
  /* 03 · Chunking                                                    */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("chk-ui");
    const items = D.chunking;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ Все 15 chunk-блоков разобраны.</div></div>`;
        return;
      }
      const { chunks } = items[idx];
      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / ${items.length} · ${chunks.length} chunks</div><div class="focus">🎧 Слушай по частям, потом целиком.</div>`;
      host.appendChild(step);

      const list = document.createElement("div");
      list.style = "display:flex;flex-direction:column;gap:8px;margin:12px 0";
      chunks.forEach((ch, i) => {
        const row = document.createElement("div"); row.className = "row";
        const b = document.createElement("button"); b.className = "btn ghost"; b.textContent = `▶ ${i+1}`;
        const txt = document.createElement("div"); txt.textContent = ch; txt.style.flex = "1";
        b.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_c${i}`, "en-US-JennyNeural")));
        row.append(b, txt); list.appendChild(row);
      });
      host.appendChild(list);

      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "8px";
      const full = document.createElement("button"); full.className = "btn primary";
      full.textContent = "▶ Play full sentence";
      full.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_full`, "en-US-JennyNeural")));
      const nextB = document.createElement("button"); nextB.className = "btn"; nextB.textContent = "Next ▶";
      nextB.addEventListener("click", () => { idx++; render(); });
      row.append(full, nextB);
      host.appendChild(row);
      host.appendChild(makeRecorderUI(() => {}));
    };
    render();
  })();

  /* ================================================================ */
  /* 04 · Memory Ladder                                               */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("ml-ui");
    const ladders = D.memoryLadders;
    let li = 0, step = 0;

    const render = () => {
      host.innerHTML = "";
      if (li >= ladders.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ Все 10 лестниц пройдены.</div></div>`;
        return;
      }
      const L = ladders[li];
      const s = L.levels[step];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Ladder ${li+1} · ${L.theme} · Level ${step+1} / ${L.levels.length} · ${s.split(/\s+/).length} words</div>
                      <div class="focus">🎧 Listen once · repeat out loud.</div>`;
      host.appendChild(el);

      const player = document.createElement("div"); player.className = "player";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play";
      play.addEventListener("click", () => playAudio(fileForFree(`ml_${li}_${step}`, "en-US-JennyNeural")));
      player.appendChild(play);
      host.appendChild(player);
      host.appendChild(makeRecorderUI(({dur}) => push("ml_recordings", {ladder: li, step, dur})));

      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "10px";
      const tr = transcriptEl(s);
      const reveal = document.createElement("button"); reveal.className = "btn ghost"; reveal.textContent = "👁 Reveal";
      reveal.addEventListener("click", () => { tr.style.display = tr.style.display === "none" ? "block" : "none"; });
      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => {
        if (step + 1 < L.levels.length) step++;
        else { li++; step = 0; }
        render();
      });
      row.append(reveal, nxt);
      host.appendChild(row);
      host.appendChild(tr);
    };
    render();
  })();

  /* ================================================================ */
  /* 05 · Backward Build-up                                           */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("bb-ui");
    const items = D.backwardBuildups;
    let idx = 0, step = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ Все 10 backward-build-up пройдены.</div></div>`;
        return;
      }
      const it = items[idx], s = it.steps[step];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Sentence ${idx+1} · Step ${step+1} / ${it.steps.length}</div>
                      <div class="focus">${s}</div>
                      <div class="scene-desc">🎧 Listen · repeat each step keeps the ending anchored.</div>`;
      host.appendChild(el);

      const row = document.createElement("div"); row.className = "row";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play";
      play.addEventListener("click", () => playAudio(fileForFree(`bb_${idx}_${step}`, "en-US-JennyNeural")));
      const nxt = document.createElement("button"); nxt.className = "btn"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => {
        if (step + 1 < it.steps.length) step++;
        else { idx++; step = 0; }
        render();
      });
      row.append(play, nxt);
      host.appendChild(row);
      host.appendChild(makeRecorderUI(() => {}));
    };
    render();
  })();

  /* ================================================================ */
  /* 06 · Sentence Reconstruction                                     */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("sr-ui");
    // Reuse chunking data — the full chunks from each sentence as drag targets
    const items = D.chunking;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ 15 reconstructions done.</div></div>`;
        return;
      }
      const { chunks } = items[idx];
      const shuffled = [...chunks].map(x => ({ x, r: Math.random() })).sort((a,b)=>a.r-b.r).map(o => o.x);

      const step = document.createElement("div"); step.className = "step";
      step.innerHTML = `<div class="prog">Sentence ${idx+1} / ${items.length}</div><div class="focus">🎧 Listen → arrange the chunks → repeat out loud.</div>`;
      host.appendChild(step);

      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play";
      play.style.margin = "0 auto 10px";
      play.addEventListener("click", () => playAudio(fileForFree(`chk_${idx}_full`, "en-US-JennyNeural")));
      host.appendChild(play);

      const slots = document.createElement("div"); slots.className = "chunk-slots";
      const bank = document.createElement("div"); bank.className = "chunks";
      bank.style.marginTop = "12px";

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
      host.appendChild(slots);
      host.appendChild(bank);

      const row = document.createElement("div"); row.className = "row"; row.style.marginTop = "10px";
      const chk = document.createElement("button"); chk.className = "btn"; chk.textContent = "Check";
      const nxt = document.createElement("button"); nxt.className = "btn primary"; nxt.textContent = "Next ▶";
      const stat = document.createElement("span"); stat.className = "badge";
      chk.addEventListener("click", () => {
        const right = order.length === chunks.length && order.every((v, i) => v === chunks[i]);
        stat.textContent = right ? "✓ correct order" : "✗ check again";
        stat.className = "badge " + (right ? "ok" : "bad");
        push("sr_answers", { idx, right });
      });
      nxt.addEventListener("click", () => { idx++; render(); });
      row.append(chk, nxt, stat);
      host.appendChild(row);
      host.appendChild(makeRecorderUI(() => {}));
    };
    render();
  })();

  /* ================================================================ */
  /* 07 · Delayed Recall                                              */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("dr-ui");
    // Pick 12 varied sentences from scenarios
    const pool = D.scenarios.flatMap(s => s.items.map((t, i) => ({ text: t, file: fileFor(s.id, i+1, s.voice) })));
    const picks = pool.filter((_, i) => i % 9 === 0).slice(0, 12);
    let idx = 0, delay = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= picks.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ All 12 delayed-recall done.</div></div>`;
        return;
      }
      const p = picks[idx];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Item ${idx+1} / ${picks.length} · delay ${delay}s</div>
                      <div class="focus">🎧 Listen · wait ${delay}s · then repeat.</div>`;
      host.appendChild(el);

      const row = document.createElement("div"); row.className = "row";
      [0,2,4,6].forEach(d => {
        const b = document.createElement("button");
        b.className = "btn " + (d === delay ? "primary" : "ghost");
        b.textContent = `${d}s delay`;
        b.addEventListener("click", () => { delay = d; render(); });
        row.appendChild(b);
      });
      host.appendChild(row);

      const play = document.createElement("button"); play.className = "btn primary";
      play.style.marginTop = "12px";
      play.textContent = `▶ Play then wait ${delay}s`;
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

      const nxt = document.createElement("button"); nxt.className = "btn"; nxt.textContent = "Next ▶";
      nxt.style.marginTop = "10px";
      nxt.addEventListener("click", () => { idx++; render(); });
      host.appendChild(nxt);
    };
    render();
  })();

  /* ================================================================ */
  /* 08 · Error Correction                                            */
  /* ================================================================ */
  (() => {
    const host = document.getElementById("ec-ui");
    const items = D.errorCorrection;
    let idx = 0;

    const render = () => {
      host.innerHTML = "";
      if (idx >= items.length) {
        host.innerHTML = `<div class="step"><div class="focus">✅ Accuracy Lab complete.</div></div>`;
        return;
      }
      const it = items[idx];
      const el = document.createElement("div"); el.className = "step";
      el.innerHTML = `<div class="prog">Error ${idx+1} / ${items.length} · ${it.tag}</div>
                      <div class="focus">🎧 Listen — find the error — say the correct version.</div>`;
      host.appendChild(el);

      const row = document.createElement("div"); row.className = "row";
      const play = document.createElement("button"); play.className = "btn primary"; play.textContent = "▶ Play (with error)";
      play.addEventListener("click", () => playAudio(fileForFree(`ec_${idx}_prompt`, "en-US-JennyNeural")));
      const fix = document.createElement("button"); fix.className = "btn ghost"; fix.textContent = "▶ Play correct";
      fix.addEventListener("click", () => playAudio(fileForFree(`ec_${idx}_fix`, "en-US-JennyNeural")));
      const nxt = document.createElement("button"); nxt.className = "btn"; nxt.textContent = "Next ▶";
      nxt.addEventListener("click", () => { idx++; render(); });
      row.append(play, fix, nxt);
      host.appendChild(row);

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
  /* TAB 2 · Exam Simulator                                           */
  /* ================================================================ */
  (() => {
    const grid = document.getElementById("scen-grid");
    const runner = document.getElementById("exam-runner");
    const bank = P.exam_runs || {};

    const palette = ["#E8542B","#F4C84B","#2d9a57","#2563eb","#8b5cf6","#e11d48","#0ea5e9","#f97316","#14b8a6","#a855f7","#f59e0b","#06b6d4","#84cc16","#ec4899","#6366f1"];

    D.scenarios.forEach((s, i) => {
      const c = document.createElement("div"); c.className = "scen-card";
      if (bank[s.id]?.done) c.classList.add("done");
      c.innerHTML = `
        <div class="hero-strip" style="background:linear-gradient(135deg,${palette[i]} 0%,${palette[(i+3)%palette.length]} 100%)">${s.title}</div>
        <div class="ttl">Set ${i+1} · ${s.title}</div>
        <div class="meta">${s.items.length} sentences · ${D.voices[s.voice]}</div>
      `;
      c.addEventListener("click", () => runExam(s));
      grid.appendChild(c);
    });

    function runExam(s) {
      runner.classList.remove("hidden");
      runner.scrollIntoView({ behavior: "smooth" });
      let idx = 0;
      const recordings = [];
      const el = () => {
        runner.innerHTML = "";
        if (idx >= s.items.length) {
          // Feedback
          const score = (bank[s.id]?.best || 0);
          runner.innerHTML = `<div class="step"><div class="prog">Set ${s.title} · complete</div>
            <div class="focus">✅ All 7 items recorded.</div>
            <div class="scene-desc">Теперь можно открыть эталоны и проставить оценки 0–5 по рубрике ETS.</div></div>`;
          const list = document.createElement("div"); list.style="margin-top:14px";
          s.items.forEach((t, i) => {
            const row = document.createElement("div"); row.className = "card";
            row.innerHTML = `<div class="row" style="gap:12px">
              <b>#${i+1}</b>
              <button class="btn ghost" data-play="${fileFor(s.id, i+1, s.voice)}">▶ Model</button>
              <span style="flex:1;font-size:14px">${t}</span>
              <select class="score-${i}" style="padding:6px 10px;border-radius:8px;border:1.5px solid var(--line)">
                <option value="">— score —</option>
                ${[5,4,3,2,1,0].map(n=>`<option value="${n}">${n}</option>`).join("")}
              </select>
            </div>`;
            if (recordings[i]) {
              const audio = document.createElement("audio"); audio.controls = true; audio.src = recordings[i]; audio.style="width:100%;margin-top:8px";
              row.appendChild(audio);
            }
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
            // refresh grid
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
          // beep
          try { new Audio("data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAIlYAAESsAAACABAAZGF0YSAAAAAA////AAD//wAA//8AAP//AAD//wAA//8AAP//AAD//wAA").play(); } catch(e){}
          await mic.start();
          const tmr = document.createElement("div"); tmr.className = "timer"; tmr.textContent = wait + "s"; tmr.style.fontSize="30px";
          step.appendChild(tmr);
          let left = wait;
          const tt = setInterval(() => { left--; tmr.textContent = left + "s"; if (left<=0) clearInterval(tt); }, 1000);
          setTimeout(async () => {
            const url = await mic.stop();
            recordings[idx] = url;
            idx++;
            el();
          }, wait * 1000);
        });
        runner.appendChild(go);
      };
      el();
    }
  })();

  /* ================================================================ */
  /* TAB 3 · Interviews                                               */
  /* ================================================================ */
  (() => {
    const grid = document.getElementById("int-grid");
    const runner = document.getElementById("int-runner");
    const palette = ["#E8542B","#F4C84B","#2d9a57","#2563eb","#8b5cf6","#e11d48","#0ea5e9","#f97316","#14b8a6","#a855f7"];

    D.interviews.forEach((it, i) => {
      const c = document.createElement("div"); c.className = "scen-card";
      c.innerHTML = `
        <div class="hero-strip" style="background:linear-gradient(135deg,${palette[i]} 0%,${palette[(i+2)%palette.length]} 100%)">${it.theme}</div>
        <div class="ttl">${it.theme}</div>
        <div class="meta">4 questions · 45s each · ${D.voices[it.voice]}</div>
      `;
      c.addEventListener("click", () => runInterview(it));
      grid.appendChild(c);
    });

    function runInterview(it) {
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
            if (recordings[i]) {
              const audio = document.createElement("audio"); audio.controls = true; audio.src = recordings[i]; audio.style="width:100%;margin-top:8px";
              row.appendChild(audio);
            }
            list.appendChild(row);
          });
          runner.appendChild(list);
          push("interview_history", { theme: it.theme, time: Date.now() });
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
          setTimeout(async () => {
            const url = await mic.stop();
            recordings[idx] = url;
            idx++; render();
          }, 45000);
        });
        const row = document.createElement("div"); row.className = "row"; row.append(play, go);
        runner.appendChild(row);
      };
      render();
    }
  })();

  /* ================================================================ */
  /* Dashboard                                                        */
  /* ================================================================ */
  function renderDash() {
    const dash = document.getElementById("dash");
    const exam = P.exam_runs || {};
    const examHist = P.exam_history || [];
    const diag = (P.diagnostic_runs || []).length;
    const intHist = (P.interview_history || []);

    const totalDone = Object.values(exam).filter(x => x.done).length;
    const avgScore = examHist.length ? (examHist.reduce((s,r)=>s+r.total,0)/examHist.length).toFixed(1) : "—";
    const bestSet = examHist.reduce((m,r)=>r.total>m.total?r:m, {total:0, scen:"—"});

    // Breakpoint by length
    const byLen = {};
    examHist.forEach(r => r.scores.forEach((sc, i) => {
      const t = D.scenarios.find(s => s.id === r.scen)?.items[i];
      if (!t) return;
      const w = t.split(/\s+/).length;
      const bucket = w <= 7 ? "5–7" : w <= 12 ? "8–12" : w <= 17 ? "13–17" : w <= 21 ? "18–21" : "22+";
      byLen[bucket] = byLen[bucket] || { n: 0, sum: 0 };
      byLen[bucket].n++; byLen[bucket].sum += sc;
    }));

    dash.innerHTML = `
      <div class="kpis">
        <div class="kpi"><div class="v">${totalDone}/${D.scenarios.length}</div><div class="l">Scenarios done</div></div>
        <div class="kpi"><div class="v">${avgScore}</div><div class="l">Avg total /35</div></div>
        <div class="kpi"><div class="v">${bestSet.total}</div><div class="l">Best set</div></div>
        <div class="kpi"><div class="v">${diag}</div><div class="l">Diagnostics</div></div>
        <div class="kpi"><div class="v">${intHist.length}</div><div class="l">Interviews taken</div></div>
      </div>

      <h3 style="margin-top:22px">Accuracy by sentence length</h3>
      ${Object.keys(byLen).length ? Object.entries(byLen).map(([b,v]) => {
        const avg = (v.sum/v.n).toFixed(2);
        const pct = Math.round((v.sum/(v.n*5))*100);
        return `<div style="margin:8px 0"><div class="row"><b style="width:80px">${b}w</b><span style="flex:1">avg ${avg} / 5 · ${v.n} items</span><span class="badge">${pct}%</span></div><div class="progress-bar"><span style="width:${pct}%"></span></div></div>`;
      }).join("") : `<p style="color:var(--mute)">Нет данных — пройди несколько экзаменационных комплектов.</p>`}

      <h3 style="margin-top:22px">Recommendation</h3>
      <div class="card">${recommend(byLen)}</div>
    `;
  }

  function recommend(byLen) {
    const entries = Object.entries(byLen);
    if (!entries.length) return "Пройди Diagnostic + 2–3 экзаменационных сета, затем вернись сюда за рекомендацией.";
    const weakest = entries.reduce((m, [b,v]) => (v.sum/v.n) < (m.avg || 5) ? { b, avg: v.sum/v.n } : m, {});
    if (!weakest.b) return "Отличная стабильность. Переходи к interview-тренажёру.";
    return `Breakpoint на длине <b>${weakest.b} слов</b> (avg ${weakest.avg.toFixed(2)}/5). Следующая сессия — Chunking + Backward Build-up на фразах этой длины, затем 2 новых сета exam-симулятора.`;
  }

  /* ─── Export / Reset ─── */
  const bind = (sel, fn) => { const el = document.getElementById(sel); el && el.addEventListener("click", fn); };
  bind("export-json", () => {
    const blob = new Blob([JSON.stringify(P, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
    a.download = `varya-l19-progress-${new Date().toISOString().slice(0,10)}.json`;
    a.click();
  });
  bind("reset-all", () => {
    if (confirm("Сбросить ВСЁ накопленное? Это нельзя отменить.")) {
      localStorage.removeItem(LSK);
      location.reload();
    }
  });

})();
