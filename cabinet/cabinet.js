/**
 * NG English · cabinet · MVP v2 (2026-05-16)
 *
 * Single module that replaces the old zoo:
 *   app.js, core.js, student.js, teacher.js, parent.js, *-standalone.js
 *
 * Reads ./data.json (snapshot from Notion).
 * Auth: 4-digit PIN per student, password for teacher. Session in localStorage.
 *
 * Security note: this is MVP. data.json ships to the browser, so anyone who
 * downloads it can read all PINs and student records. For production, move to
 * a serverless proxy that holds the Notion API key.
 */
(function () {
  "use strict";

  const SESSION_KEY = "nge_session_v2";

  /**
   * Data is loaded via <script src="./data.js"> which is now a Supabase
   * bootstrap. It exposes:
   *   - window.NGE_DATA (may be empty until promise resolves)
   *   - window.NGE_DATA_PROMISE (async → resolves to real data)
   *   - window.NGE_DATA_HYDRATE(data) (used after tryLogin to skip second fetch)
   *   - window.NGE_DATA_INVALIDATE() (clears sessionStorage cache)
   */
  async function loadData() {
    // If bootstrap already resolved with real content — return it.
    if (window.NGE_DATA && (window.NGE_DATA.students || []).length) return window.NGE_DATA;
    // If promise exists — await it.
    if (window.NGE_DATA_PROMISE) {
      const d = await window.NGE_DATA_PROMISE;
      if (d && (d.students || []).length) return d;
    }
    // Fallback: whatever's in NGE_DATA (may be empty stub).
    if (window.NGE_DATA) return window.NGE_DATA;
    throw new Error("data.js не подгрузился");
  }

  /* Supabase edge-fn helpers (mirror config from data.js bootstrap) */
  const _SB_URL  = "https://iqzlphbvmfgoygnozbya.supabase.co";
  const _SB_ANON = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxemxwaGJ2bWZnb3lnbm96YnlhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAxNjg2ODMsImV4cCI6MjA5NTc0NDY4M30.SvpjaT31L2pRWWi6CU6ZISYu0_wYEK-yqf6q7GizBHs";
  function _timeoutSignal(ms) {
    if (typeof AbortController === "undefined") return { signal: undefined, cancel: function () {} };
    const ctrl = new AbortController();
    const timer = setTimeout(function () { ctrl.abort(); }, ms);
    return { signal: ctrl.signal, cancel: function () { clearTimeout(timer); } };
  }
  async function _sbCall(name, body) {
    const timeout = _timeoutSignal(12000);
    let r;
    try {
      r = await fetch(_SB_URL + "/functions/v1/" + name, {
        method: "POST",
        headers: { "Authorization": "Bearer " + _SB_ANON, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: timeout.signal,
      });
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("Сервер не отвечает. Попробуйте ещё раз через минуту.");
      throw e;
    } finally {
      timeout.cancel();
    }
    const j = await r.json().catch(function () { return { error: "BAD_JSON", status: r.status }; });
    if (!r.ok) throw Object.assign(new Error(j.error || ("HTTP " + r.status)), { status: r.status, body: j });
    return j;
  }
  function _b64ToBytes(s) {
    const bin = atob(s);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function _hex(bytes) {
    return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, "0")).join("");
  }
  async function _vaultDerive(pin, saltB64, iter) {
    if (!crypto || !crypto.subtle) throw new Error("WebCrypto недоступен в этом браузере");
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(String(pin)), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: _b64ToBytes(saltB64), iterations: iter, hash: "SHA-256" }, base, 256);
    const raw = new Uint8Array(bits);
    const lookup = _hex(await crypto.subtle.digest("SHA-256", raw)).slice(0, 16);
    const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]);
    return { key, lookup };
  }
  async function _vaultFamilyLogin(pin) {
    const idxRes = await fetch("./vault/index.json?_=" + Date.now(), { cache: "no-store" });
    if (!idxRes.ok) return null;
    const idx = await idxRes.json();
    if (!idx || !idx.salt || !idx.iter || !idx.users) return null;
    // A static fallback is usable only while its generation timestamp is fresh.
    // Reject before reading/decrypting any family blob or hydrating the UI.
    const generated = typeof idx.generated === "string" ? Date.parse(idx.generated) : NaN;
    const ageMs = Date.now() - generated;
    const maxAgeMs = 14 * 24 * 60 * 60 * 1000;
    if (!Number.isFinite(generated) || ageMs < 0 || ageMs > maxAgeMs) {
      console.warn("[vault] rejected outdated or invalid snapshot", {
        generated: idx.generated || null,
        ageDays: Number.isFinite(ageMs) ? Math.floor(ageMs / 86400000) : null
      });
      return null;
    }
    const derived = await _vaultDerive(pin, idx.salt, idx.iter);
    const entry = idx.users.find(u => u.hash === derived.lookup);
    if (!entry || !entry.blob) return null;
    const blobRes = await fetch("./vault/" + entry.blob + "?_=" + Date.now(), { cache: "no-store" });
    if (!blobRes.ok) return null;
    const sealed = new Uint8Array(await blobRes.arrayBuffer());
    const iv = sealed.slice(0, 12);
    const body = sealed.slice(12);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, derived.key, body);
    return JSON.parse(new TextDecoder().decode(plain));
  }

  /* ---------- session ---------- */

  function getSession() {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_) { return null; }
  }

  function setSession(session) {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify(session)); } catch (_) {}
  }

  document.addEventListener("DOMContentLoaded", () => {
    const login = document.querySelector("#loginSection h1");
    if (!login || window.localLessonClient) return;
    const panel = document.createElement("details");
    panel.id = "teacher";
    panel.style.margin = "1rem 0";
    panel.innerHTML = `<summary style="cursor:pointer;font-weight:700">Я учитель · вход по PIN</summary>
      <form style="margin-top:1rem">
        <input type="password" aria-label="PIN учителя" placeholder="PIN учителя" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" required>
        <button type="submit">Войти как учитель</button>
        <p role="alert"></p>
      </form>`;
    login.after(panel);
    panel.open = location.hash === "#teacher";
    const button = panel.querySelector("button");
    const field = panel.querySelector("input");
    const note = panel.querySelector("p");
    panel.querySelector("form").onsubmit = async event => {
      event.preventDefault();
      if (button.disabled) return;
      button.disabled = true;
      note.textContent = "Проверяю…";
      try {
        const {token} = await _sbCall("all-data", {cabinet_pin: field.value});
        if (!/^ct_[0-9a-f]{64}$/.test(token)) throw new Error("Invalid session");
        invalidateData();
        setSession({role:"teacher", teacher_password:token});
        location.replace("./teacher.html");
      } catch (error) {
        note.textContent = error.status === 429 ? "Вход по PIN временно заблокирован. Используйте пароль учителя."
          : error.status === 403 ? "Неверный PIN учителя." : "Не удалось войти. Повторите попытку.";
      } finally {
        field.value = "";
        button.disabled = false;
      }
    };
  });

  function clearSession() {
    try { localStorage.removeItem(SESSION_KEY); localStorage.removeItem("nge-room-session"); } catch (_) {}
  }

  async function signOut() {
    if (getSession()?.deviceUnlock) {
      try {
        const response = await (window.ngeDeviceFetch||fetch)("/api/teacher-device/logout", {
          method:"POST", mode:"same-origin", redirect:"error", headers:{"X-NGE-Device":"1"}
        });
        if (!response.ok) throw Error();
      } catch { alert("Сервер не подтвердил выход. Закройте браузер и отзовите сессию."); }
    }
    clearSession();
    if (typeof window.NGE_DATA_INVALIDATE === "function") window.NGE_DATA_INVALIDATE();
    if (window.localLessonClient) {
      localStorage.removeItem("nge-lab-unlocked");
      localStorage.removeItem("nge-lab-unlocked-at");
      await Promise.all([window.localLessonClient.logout(), window.localLessonClient.premiumLogout()]);
    }
    location.href = "./login.html";
  }

  function invalidateData() {
    if (typeof window.NGE_DATA_INVALIDATE === "function") window.NGE_DATA_INVALIDATE();
    window.NGE_DATA = null;
  }

  /* ---------- auth ---------- */

  async function sha256(str) {
    const enc = new TextEncoder().encode(str);
    const buf = await crypto.subtle.digest("SHA-256", enc);
    return Array.from(new Uint8Array(buf))
      .map(b => b.toString(16).padStart(2, "0"))
      .join("");
  }

  /**
   * Try to sign in with `code`. Returns session object or null.
   * If `code` looks like a 4-digit PIN — match student by pin.
   * Otherwise — treat as teacher password (hash + compare).
   */
  async function tryLogin(code) {
    const trimmed = String(code).trim();
    if (window.localLessonClient) {
      const result = await window.localLessonClient.login(trimmed);
      if (!result) return null;
      // The local server validates the same account for both session cookies.
      if (await window.localLessonClient.premium(trimmed)) {
        localStorage.setItem("nge-lab-unlocked", "yes");
        localStorage.setItem("nge-lab-unlocked-at", String(Date.now()));
      }
      window.NGE_DATA_HYDRATE(result.data);
      return result.session;
    }

    // 4-digit PIN → family. Hit Supabase family-data directly (edge fn
    // verifies pin_hash server-side, returns whole family slice).
    // NOTE: teacher_pin via all-data was reverted (v10) — public 4-digit PIN
    // without device binding is a brute-force risk. Teacher device PIN
    // unlock belongs in a separate device-bound endpoint.
    if (/^\d{4}$/.test(trimmed)) {
      try {
        const data = await _sbCall("family-data", { pin: trimmed });
        if (!data || !data.students || !data.students.length) return null;
        const student = data.students[0];
        // Hydrate NGE_DATA immediately so subsequent loadData() is instant.
        if (typeof window.NGE_DATA_HYDRATE === "function") window.NGE_DATA_HYDRATE(data);
        return { role: "family", studentId: student.id, name: student.name, pin: trimmed };
      } catch (e) {
        if (e && e.status === 404) return null; // PIN_NOT_FOUND
        console.warn("[tryLogin] family-data failed:", e && e.message);
        // Legacy fallback: only use cached data if it actually contains this PIN.
        try {
          const cached = window.NGE_DATA;
          if (cached && cached.students && cached.students.length) {
            const inputHash = await sha256(trimmed);
            const st = cached.students.find(s => s.pin_hash === inputHash);
            if (st) return { role: "family", studentId: st.id, name: st.name, pin: trimmed };
          }
        } catch (_) {}
        try {
          const data = await _vaultFamilyLogin(trimmed);
          if (data && data.students && data.students.length) {
            const student = data.students[0];
            if (typeof window.NGE_DATA_HYDRATE === "function") window.NGE_DATA_HYDRATE(data);
            return { role: "family", studentId: student.id, name: student.name, pin: trimmed };
          }
        } catch (vaultError) {
          console.warn("[tryLogin] vault fallback failed:", vaultError && vaultError.message);
        }
        throw new Error("Не удалось загрузить актуальные данные кабинета. Сервер временно недоступен. Попробуйте ещё раз через минуту.");
      }
    }

    // Teacher password → all-data. Server-side sha256 check; on success
    // we cache the whole snapshot and remember password in session
    // (sessionStorage only, cleared on tab close).
    try {
      const data = await _sbCall("all-data", { teacher_password: trimmed });
      if (data && data.students) {
        if (typeof window.NGE_DATA_HYDRATE === "function") window.NGE_DATA_HYDRATE(data);
        return { role: "teacher", name: (data.teacher && data.teacher.name) || "Мария", teacher_password: trimmed };
      }
    } catch (e) {
      if (e && e.status === 403) return null; // WRONG_PWD
      console.warn("[tryLogin] all-data failed:", e && e.message);
    }
    return null;
  }

  /* ---------- guard ---------- */

  function requireSession(expectedRole) {
    const s = getSession();
    if (!s) { location.href = "./login.html"; return null; }
    if (expectedRole && s.role !== expectedRole) {
      // Role mismatch — bounce to login
      location.href = "./login.html";
      return null;
    }
    return s;
  }

  /**
   * Для student.html / parent.html: возвращает session + studentId для рендера.
   * Преподаватель (если есть ?student=<id>) видит превью без сброса своей
   * сессии. Студент видит только свои данные.
   */
  function requireStudentViewSession() {
    const s = getSession();
    if (!s) { location.href = "./login.html"; return null; }
    const url = new URL(location.href);
    const previewId = url.searchParams.get("student");
    if (s.role === "teacher") {
      if (!previewId) { location.href = "./teacher.html"; return null; }
      return { ...s, viewStudentId: previewId, isPreview: true };
    }
    if (s.role === "student" || s.role === "parent") {
      return { ...s, viewStudentId: s.studentId, isPreview: false };
    }
    // role === "family" → user hasn't picked yet; bounce to login picker.
    location.href = "./login.html";
    return null;
  }

  /* ---------- find student helpers ---------- */

  async function getStudentById(id) {
    const data = await loadData();
    return data.students.find(s => s.id === id) || null;
  }

  async function getAllStudents() {
    const data = await loadData();
    return data.students;
  }

  async function getReportsForStudent(studentId) {
    const data = await loadData();
    return (data.reports || []).filter(r => r.student_id === studentId);
  }

  /* ---------- drafts (localStorage) ---------- */
  /* MVP-механика: Маша создаёт черновики отчётов локально в браузере.
     Родитель НИКОГДА не видит локальные черновики — только данные из data.js
     со статусом "sent". Чтобы опубликовать черновик, Маша нажимает
     "Опубликовать" → копируется промт для Claude → Claude правит data.js
     (status: "sent") → bumpает ?v= → родитель видит. */

  const DRAFTS_KEY = "nge-report-drafts";

  function _readDrafts() {
    try {
      const raw = localStorage.getItem(DRAFTS_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      return Array.isArray(arr) ? arr : [];
    } catch (_) { return []; }
  }

  function _writeDrafts(arr) {
    try { localStorage.setItem(DRAFTS_KEY, JSON.stringify(arr)); } catch (_) {}
  }

  function getDrafts() {
    return _readDrafts();
  }

  function getDraftForStudent(studentId, month) {
    return _readDrafts().find(d => d.student_id === studentId && d.month === month) || null;
  }

  function saveDraft(draft) {
    if (!draft || !draft.student_id || !draft.month) {
      throw new Error("saveDraft: student_id и month обязательны");
    }
    const all = _readDrafts();
    const idx = all.findIndex(d => d.student_id === draft.student_id && d.month === draft.month);
    const now = new Date().toISOString();
    const enriched = Object.assign({}, draft, {
      id: draft.id || ("local-" + draft.student_id + "-" + draft.month),
      status: "draft",
      source: "local",
      updated_at: now,
      created_at: (idx >= 0 ? all[idx].created_at : now)
    });
    if (idx >= 0) all[idx] = enriched;
    else all.push(enriched);
    _writeDrafts(all);
    return enriched;
  }

  function deleteDraft(id) {
    const all = _readDrafts();
    const filtered = all.filter(d => d.id !== id);
    _writeDrafts(filtered);
    return filtered.length !== all.length;
  }

  /**
   * Унифицированный поиск отчёта или черновика по ученику и месяцу.
   * Приоритет: data.js sent > локальный draft > data.js !sent > nothing.
   * Возвращает { source, report, status } или null.
   *   source = "data" — из data.js (Notion snapshot)
   *   source = "draft" — из localStorage (локальный черновик Маши)
   *   status = "sent" — опубликован (виден родителю)
   *   status = "draft" — черновик (НЕ виден родителю)
   */
  function getReportOrDraft(studentId, month) {
    const data = window.NGE_DATA || {};
    const reports = data.reports || [];
    const dataReport = reports.find(r => r.student_id === studentId && r.month === month);
    if (dataReport && (dataReport.status === "sent" || dataReport.report_status === "sent")) {
      return { source: "data", report: dataReport, status: "sent" };
    }
    const localDraft = getDraftForStudent(studentId, month);
    if (localDraft) {
      return { source: "draft", report: localDraft, status: "draft" };
    }
    if (dataReport) {
      return { source: "data", report: dataReport, status: dataReport.status || "draft" };
    }
    return null;
  }

  /* ---------- render: student view ---------- */

  function _esc(s) {
    if (s == null) return "";
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function _materialLabel(material, fallback) {
    material = material || {};
    const explicit = material.title || material.label || material.name;
    if (explicit) return String(explicit);
    const rawUrl = material.url || "";
    try {
      const path = new URL(rawUrl, location.href).pathname;
      const last = decodeURIComponent(path.split("/").filter(Boolean).pop() || "")
        .replace(/\.(html?|pdf|docx?|xlsx?|png|jpe?g|webp)$/i, "")
        .replace(/[-_]+/g, " ")
        .trim();
      if (last) return last.charAt(0).toUpperCase() + last.slice(1);
    } catch (_) {}
    return fallback || "Материал урока";
  }

  /* Извлечь "Имя Отчество" из "Фамилия Имя Отчество" */
  function _parseImyaOtchestvo(fullName) {
    if (!fullName) return "";
    const parts = fullName.trim().split(/\s+/);
    if (parts.length >= 3) return parts[1] + " " + parts[2];
    if (parts.length === 2) return parts[1];
    return parts[0];
  }

  /* Уменьшительное имя ребёнка: explicit nickname или первое слово name */
  function _studentNickname(student) {
    if (!student) return "";
    if (student.nickname) return student.nickname;
    return student.name.trim().split(/\s+/)[0];
  }

  /* Приветствие для ученика. Сначала проверяем явное поле greeting_student в data.js
     (Маша задала разный тон для каждого), потом fallback на автологику. */
  function _greetingForStudent(student) {
    if (!student) return "Здравствуйте!";
    if (student.greeting_student) return student.greeting_student;
    /* fallback автологика */
    if (student.id === "ekaterina-mariya-pair") return "Привет, девочки!";
    if (student.is_adult && !student.casual_greeting) return "Здравствуйте, " + _parseImyaOtchestvo(student.name);
    return "Привет, " + _studentNickname(student);
  }

  /* Приветствие для родителя. Сначала явное greeting_parent в data.js, иначе автологика. */
  function _greetingForParent(student) {
    if (!student) return "Здравствуйте!";
    if (student.greeting_parent) return student.greeting_parent;
    /* fallback автологика */
    if (student.id === "ekaterina-mariya-pair") return "Здравствуйте!";
    if (student.is_adult && !student.casual_greeting) return "Здравствуйте, " + _parseImyaOtchestvo(student.name);
    if (student.is_adult && student.casual_greeting) return "Привет, " + _studentNickname(student);
    if (student.parent_name) return "Здравствуйте, " + _parseImyaOtchestvo(student.parent_name);
    return "Здравствуйте!";
  }

  function renderStudent(container, student) {
    if (!student) {
      container.innerHTML = "<p>Профиль ученика не найден.</p>";
      return;
    }
    const goal = student.goal ? `<div class="cab-card-row"><span class="cab-row-label">Цель</span><span class="cab-row-value">${_esc(student.goal)}</span></div>` : "";
    const parent = student.parent_name ? `<div class="cab-card-row"><span class="cab-row-label">Родитель</span><span class="cab-row-value">${_esc(student.parent_name)}</span></div>` : "";

    // Adult-merged view: взрослый без родителя получает reports + vault-contracts + pay-card
    // (merge из renderParent — чтобы Круглов/Сулес/Сова/Любаева/Ростислав видели всё в одном кабинете).
    const isAdultMerged = !!(student && student.is_adult && !student.parent_name);
    const payment = (window.NGE_DATA && window.NGE_DATA.payment) || {};
    const reports = (window.NGE_DATA && window.NGE_DATA.reports) || [];
    const contractsCard = isAdultMerged
      ? _renderContractsCard(student, {})
      : _renderContractsCard(student, { studentView: true });
    const adultExtras = isAdultMerged ? `
        ${_renderReportsCard(student, reports, payment)}

        <article class="cab-card cab-pay-card">
          <h3>💳 Оплата</h3>
          ${student.price_per_lesson ? `<div class="cab-card-row"><span class="cab-row-label">Цена занятия</span><span class="cab-row-value">${_esc(student.price_per_lesson)} ₽</span></div>` : ""}
          ${student.payment_status ? `<div class="cab-card-row"><span class="cab-row-label">Статус</span><span class="cab-row-value ${_isPaidStatus(student.payment_status) ? "cab-row-value--paid" : ""}">${_esc(student.payment_status)}</span></div>` : ""}
          <div class="cab-pay-btns">
            ${payment.tinkoffQuickPay ? `<a class="cab-pay-btn cab-pay-btn--tbank" href="${_esc(payment.tinkoffQuickPay)}" target="_blank" rel="noopener external"><span class="cab-pay-btn-icon">💳</span><span class="cab-pay-btn-txt"><b>Оплатить в Т-Банке</b><span>один клик · карта или СБП</span></span><span class="cab-pay-btn-arrow">→</span></a>` : ""}
            ${payment.sbpPhone ? `<button class="cab-pay-btn cab-pay-btn--sbp" type="button" data-action="copy-pay" data-copy="${_esc(payment.sbpPhone)}" data-copy-label="номер СБП"><span class="cab-pay-btn-icon">📱</span><span class="cab-pay-btn-txt"><b>СБП: ${_esc(payment.sbpPhone)}</b><span>клик — скопировать, вставить в приложение банка</span></span><span class="cab-pay-btn-arrow">📋</span></button>` : ""}
          </div>
          ${payment.telegram ? `<div style="margin-top:12px;text-align:center;"><a href="${_esc(payment.telegram)}" target="_blank" rel="noreferrer" style="font-size:.82rem;color:var(--cab-muted, #888);text-decoration:underline;">Уже оплатил(а)? Написать Марии</a></div>` : ""}
          <div id="cab-copy-toast" style="display:none;position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#2d5d4a;color:#fff;padding:10px 20px;border-radius:24px;font-size:.9rem;font-weight:600;z-index:9999;box-shadow:0 6px 22px rgba(0,0,0,.35);"></div>
        </article>
    ` : "";

    container.innerHTML = `
      <div class="cab-hero">
        <h1>${_esc(_greetingForStudent(student))}</h1>
        <p class="cab-hero-sub">Ваш личный кабинет</p>
      </div>

      <div class="cab-grid">
        <article class="cab-card">
          <h3>Профиль</h3>
          <div class="cab-card-row"><span class="cab-row-label">Имя</span><span class="cab-row-value">${_esc(student.name)}</span></div>
          ${student.level ? `<div class="cab-card-row"><span class="cab-row-label">Уровень</span><span class="cab-row-value">${_esc(student.level)}</span></div>` : ""}
          ${student.format ? `<div class="cab-card-row"><span class="cab-row-label">Формат</span><span class="cab-row-value">${_esc(_formatLabel(student.format))}</span></div>` : ""}
          ${student.duration ? `<div class="cab-card-row"><span class="cab-row-label">Длительность</span><span class="cab-row-value">${_esc(student.duration)}</span></div>` : ""}
          ${goal}
          ${parent}
        </article>

        ${_renderAbonementCard(student, isAdultMerged ? {} : { studentView: true })}

        ${_renderPaymentsCard(student, isAdultMerged ? {} : { studentView: true })}

        ${isAdultMerged ? _renderSecurityNoticeCard() : ""}

        ${_renderHomeworkCard(student)}

        ${_renderExternalPlatformsCard(student)}

        ${_renderMaterialsCard(student, isAdultMerged ? {} : { studentView: true })}
        ${contractsCard}

        ${adultExtras}

        ${_renderLessonsCard(student, { interactive: true })}
      </div>

    `;

    _wireHomeworkCheckboxes(container, student);

    // Adult-merged: wire up open-report + copy-pay (аналогично renderParent)
    if (isAdultMerged) {
      container.querySelectorAll('[data-action="open-report"]').forEach(btn => {
        btn.addEventListener("click", () => {
          const extUrl = btn.dataset.url;
          if (extUrl) {
            window.open(extUrl, "_blank", "noopener,noreferrer");
            return;
          }
          openPrintableReport(btn.dataset.student, btn.dataset.report);
        });
      });
      container.querySelectorAll('[data-action="copy-pay"]').forEach(btn => {
        btn.addEventListener("click", async () => {
          const text = btn.getAttribute("data-copy") || "";
          const label = btn.getAttribute("data-copy-label") || "текст";
          let ok = false;
          try {
            if (navigator.clipboard && window.isSecureContext) {
              await navigator.clipboard.writeText(text); ok = true;
            } else {
              const ta = document.createElement("textarea");
              ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
              document.body.appendChild(ta); ta.select();
              ok = document.execCommand("copy");
              document.body.removeChild(ta);
            }
          } catch (e) { ok = false; }
          const t = document.getElementById("cab-copy-toast");
          if (t) {
            t.textContent = ok ? ("✅ Скопировано: " + label) : ("Скопируйте вручную: " + text);
            t.style.display = "block";
            clearTimeout(window.__cabCopyToastT);
            window.__cabCopyToastT = setTimeout(() => { t.style.display = "none"; }, 2400);
          }
        });
      });
    }
  }

  /* ---------- render: teacher (schedule grid + table) ---------- */

  const _DAY_MAP = {
    'понедельник': 1, 'пн': 1,
    'вторник': 2, 'вт': 2,
    'среда': 3, 'ср': 3,
    'четверг': 4, 'чт': 4,
    'пятница': 5, 'пт': 5,
    'суббота': 6, 'сб': 6,
    'воскресенье': 7, 'вс': 7,
  };
  const _DAY_SHORT = { 1: "Пн", 2: "Вт", 3: "Ср", 4: "Чт", 5: "Пт", 6: "Сб", 7: "Вс" };

  function _parseSchedule(scheduleStr) {
    if (!scheduleStr) return [];
    const out = [];
    const slots = scheduleStr.split(/[\/;,]/);
    for (const raw of slots) {
      const s = raw.trim().toLowerCase();
      if (!s) continue;
      // ВАЖНО: \b не работает с кириллицей в стандартных JS-регексах,
      // поэтому используем простой includes (порядок _DAY_MAP — длинные имена
      // первыми, чтобы "пн" не съел "понедельник").
      let dayNum = null;
      for (const [name, num] of Object.entries(_DAY_MAP)) {
        if (s.indexOf(name) !== -1) { dayNum = num; break; }
      }
      if (!dayNum) continue;
      const timeMatch = s.match(/(\d{1,2})[:.,](\d{2})/);
      let time = null;
      if (timeMatch) {
        time = String(parseInt(timeMatch[1], 10)).padStart(2, "0") + ":" + timeMatch[2];
      }
      out.push({ dayNum, time });
    }
    return out;
  }

  function _buildScheduleGrid(students) {
    // Each cell: { dayNum, time, studentName, studentId, level }
    const slots = [];
    students.forEach(s => {
      _parseSchedule(s.schedule).forEach(sl => {
        slots.push({ ...sl, studentName: s.name, studentId: s.id, level: s.level });
      });
    });
    // Group by day, sort by time within
    const byDay = {};
    for (let d = 1; d <= 7; d++) byDay[d] = [];
    slots.forEach(sl => byDay[sl.dayNum].push(sl));
    Object.values(byDay).forEach(arr => arr.sort((a, b) => (a.time || "ZZ").localeCompare(b.time || "ZZ")));
    return byDay;
  }

  function _computeNextLesson(students) {
    const now = new Date();
    const dow = now.getDay() === 0 ? 7 : now.getDay(); // 1=Пн … 7=Вс
    const nowMins = now.getHours() * 60 + now.getMinutes();
    let best = null;
    students.forEach(s => {
      _parseSchedule(s.schedule).forEach(sl => {
        if (!sl.time) return;
        const [h, m] = sl.time.split(":").map(Number);
        const slotMins = h * 60 + m;
        let dayDelta = (sl.dayNum - dow + 7) % 7;
        let deltaMins = dayDelta * 1440 + slotMins - nowMins;
        if (deltaMins < 0) deltaMins += 7 * 1440;
        if (!best || deltaMins < best.deltaMins) {
          best = { studentName: s.name, time: sl.time, dayNum: sl.dayNum, deltaMins };
        }
      });
    });
    return best;
  }

  function _humanDelta(mins) {
    if (mins < 60) return `через ${mins} мин`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    if (h < 24) return `через ${h} ч${m ? " " + m + " мин" : ""}`;
    const d = Math.floor(h / 24);
    const rh = h % 24;
    return `через ${d} д${rh ? " " + rh + " ч" : ""}`;
  }

  function _currentMonthKey() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function _previousMonthKey() {
    const d = new Date();
    d.setMonth(d.getMonth() - 1);
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  /* ---------- report state helpers ---------- */

  function _reportStateForStudent(studentId, currentMonth) {
    const state = getReportOrDraft(studentId, currentMonth);
    if (!state) return { kind: "none" };
    if (state.status === "sent") return { kind: "sent", report: state.report, source: state.source };
    if (state.source === "draft") return { kind: "local-draft", report: state.report };
    return { kind: "data-draft", report: state.report, dataStatus: state.report.status };
  }

  function _reportCellHtml(state, studentId) {
    if (state.kind === "none") {
      return '<button class="cab-report-cell cab-report-cell--none" type="button" '
        + 'data-action="open-report-modal" data-student-id="' + _esc(studentId) + '" '
        + 'title="Создать черновик отчёта">✏️ Сгенерировать</button>';
    }
    if (state.kind === "sent") {
      const date = state.report.sent_date || state.report.updated_at || "";
      const shortDate = date ? date.slice(0, 10) : "";
      return '<button class="cab-report-cell cab-report-cell--sent" type="button" '
        + 'data-action="preview-report" data-student-id="' + _esc(studentId) + '" '
        + 'title="Опубликован — клик чтобы посмотреть">✅ Опубликован'
        + (shortDate ? ' · ' + _esc(shortDate) : '') + '</button>';
    }
    if (state.kind === "local-draft") {
      return '<button class="cab-report-cell cab-report-cell--draft cab-report-cell--local" type="button" '
        + 'data-action="preview-report" data-student-id="' + _esc(studentId) + '" '
        + 'title="Локальный черновик — клик чтобы открыть/опубликовать">🟡 Черновик</button>';
    }
    // data-draft
    const sublabel = state.dataStatus === "ready to send"
      ? "готов к отправке"
      : (state.dataStatus === "source imported" ? "источник" : (state.dataStatus || "источник"));
    return '<button class="cab-report-cell cab-report-cell--draft cab-report-cell--source" type="button" '
      + 'data-action="preview-report" data-student-id="' + _esc(studentId) + '" '
      + 'title="Notion-черновик (' + _esc(sublabel) + ') — клик чтобы открыть/опубликовать">🟡 Черновик · ' + _esc(sublabel) + '</button>';
  }

  function _buildClaudeGeneratePrompt(student, currentMonth) {
    const monthLabel = _monthLabelFromISO(currentMonth);
    const lessons = (student.lessons || [])
      .filter(l => l.date && l.date.startsWith(currentMonth))
      .sort((a, b) => a.date.localeCompare(b.date));
    let p = "📝 Запрос на генерацию отчёта за " + monthLabel + "\n\n";
    p += "Ученик: " + student.name + " (id: " + student.id + ")\n";
    p += "Уровень: " + (student.level || "—") + "\n";
    p += "Формат: " + (student.format || "—") + "\n";
    p += "Расписание: " + (student.schedule || "—") + "\n";
    p += "Цель: " + (student.goal || "—") + "\n";
    p += "Абонемент: " + (student.lessons_in_package || "—") + " уроков, проведено: " + (student.lessons_used_this_month || 0) + "\n";
    if (student.stability_note) p += "Контекст: " + student.stability_note + "\n";
    p += "\nКалендарь занятий за " + monthLabel + ":\n";
    lessons.forEach(l => {
      const ic = l.status === "completed" ? "✅" : l.status === "missed" ? "❌"
        : l.status === "cancelled" ? "⛔" : l.status === "rescheduled" ? "🔄" : "📅";
      p += "- " + l.date + " " + ic + " " + (l.topic || (l.status === "planned" ? "запланирован" : "—")) + "\n";
    });
    p += "\nЗадача: собери parent report за " + monthLabel + " для родителя (" + (student.parent_name || "родитель") + ").\n";
    p += "Формат: # Краткий вывод (3-4 предложения), # Календарь занятий (со статусами), # По прогрессу, # Зоны роста, # Следующая задача, # Майский абонемент (если есть цены).\n";
    p += "Тон — спокойный, методический, конкретный. Без воды. Маша посмотрит черновик ПЕРЕД публикацией и сможет править руками.\n";
    p += "После того как соберёшь — Маша вставит текст обратно в модалку «Сгенерировать отчёт» → «Полный текст».";
    return p;
  }

  function _buildPublishPrompt(report, student) {
    let p = "✅ Запрос на публикацию отчёта (status → \"sent\")\n\n";
    p += "Ученик: " + student.name + " (id: " + student.id + ")\n";
    p += "Месяц: " + report.month + " (" + (report.month_label || "") + ")\n";
    p += "Тип: " + (report.type || "parent report") + "\n";
    p += "Recipient: " + (report.recipient || "родитель") + "\n";
    p += "Title: " + (report.title || "") + "\n\n";
    p += "Short message:\n" + (report.short_message || "") + "\n\n";
    p += "Content (markdown):\n" + (report.content || "") + "\n\n";
    p += "Действия:\n";
    p += "1. Добавить/обновить запись в data.js (массив reports) с этими данными + status: \"sent\" + sent_date: \"" + new Date().toISOString().slice(0, 10) + "\"\n";
    p += "2. Bump-нуть data.js?v=N в cabinet/index.html, login.html, teacher.html, parent.html, student.html\n";
    p += "3. После того как Маша подтвердит публикацию — она в кабинете нажмёт «🗑 Удалить» на этом черновике (или ты скажешь ей сделать NGECabinet.deleteDraft(\"" + (report.id || "") + "\") в консоли).";
    return p;
  }

  function renderTeacher(container, students) {
    const grid = _buildScheduleGrid(students);
    const totalSlots = Object.values(grid).reduce((sum, day) => sum + day.length, 0);
    const reports = (window.NGE_DATA && window.NGE_DATA.reports) || [];
    const currentMonth = _currentMonthKey();

    // Состояние отчёта для каждого ученика (sent / draft / nothing)
    const reportStates = {};
    students.forEach(s => { reportStates[s.id] = _reportStateForStudent(s.id, currentMonth); });

    // Оповещалки
    const unpaid = students.filter(s => !s.payment_status || s.payment_status === "" || s.payment_status === "Не выставлено" || s.payment_status === "Ожидает");
    const noSentReport = students.filter(s => reportStates[s.id].kind !== "sent");
    const pendingDrafts = students.filter(s => reportStates[s.id].kind === "local-draft" || reportStates[s.id].kind === "data-draft");
    const nextLesson = _computeNextLesson(students);

    const unpaidHtml = unpaid.length
      ? `<div class="cab-alert-num">${unpaid.length}</div>
         <div class="cab-alert-list">${unpaid.slice(0, 5).map(s => `<span>${_esc(s.name)}</span>`).join(", ")}${unpaid.length > 5 ? " + ещё " + (unpaid.length - 5) : ""}</div>`
      : `<div class="cab-alert-num">✓</div><div class="cab-alert-list">все оплачено</div>`;

    const nextLessonHtml = nextLesson
      ? `<div class="cab-alert-num">${_esc(_DAY_SHORT[nextLesson.dayNum])} ${_esc(nextLesson.time)}</div>
         <div class="cab-alert-list">${_esc(nextLesson.studentName)} · ${_esc(_humanDelta(nextLesson.deltaMins))}</div>`
      : `<div class="cab-alert-num">—</div><div class="cab-alert-list">нет занятий с временем</div>`;

    const noReportHtml = noSentReport.length
      ? `<div class="cab-alert-num">${noSentReport.length}</div>
         <div class="cab-alert-list">${noSentReport.slice(0, 5).map(s => `<span>${_esc(s.name)}</span>`).join(", ")}${noSentReport.length > 5 ? " + ещё " + (noSentReport.length - 5) : ""}</div>`
      : `<div class="cab-alert-num">✓</div><div class="cab-alert-list">все отчёты опубликованы</div>`;

    const draftsHtml = pendingDrafts.length
      ? `<div class="cab-alert-num">${pendingDrafts.length}</div>
         <div class="cab-alert-list">${pendingDrafts.slice(0, 5).map(s => `<span>${_esc(s.name)}</span>`).join(", ")}${pendingDrafts.length > 5 ? " + ещё " + (pendingDrafts.length - 5) : ""}</div>`
      : `<div class="cab-alert-num">✓</div><div class="cab-alert-list">нет черновиков на проверке</div>`;

    const dayColumns = [1, 2, 3, 4, 5, 6, 7].map(d => {
      const slotsHtml = grid[d].length
        ? grid[d].map(sl => `
            <div class="cab-slot">
              <div class="cab-slot-time">${_esc(sl.time || "—")}</div>
              <div class="cab-slot-name">${_esc(sl.studentName)}</div>
              ${sl.level ? `<div class="cab-slot-level">${_esc(sl.level)}</div>` : ""}
            </div>
          `).join("")
        : `<div class="cab-slot cab-slot--empty">—</div>`;
      return `
        <div class="cab-day">
          <h4>${_esc(_DAY_SHORT[d])}</h4>
          ${slotsHtml}
        </div>
      `;
    }).join("");

    function _shortParent(name, isAdult) {
      if (!name) return isAdult ? "взрослый" : "—";
      // "Анатольева Галина Анатольевна" → "Анатольева Г.А."
      const parts = name.trim().split(/\s+/);
      if (parts.length >= 3) return parts[0] + " " + parts[1].charAt(0) + "." + parts[2].charAt(0) + ".";
      if (parts.length === 2) return parts[0] + " " + parts[1].charAt(0) + ".";
      return name;
    }
    /* archived students (раз/слиты, оставлены для legacy-данных) — скрываем из таблицы учителя */
    students = (students || []).filter(s => !s.archived);

    const rows = students.map(s => {
      const vacationClass = s.summer_vacation ? " class=\"cab-table-row--vacation\"" : "";
      const vacationBadge = s.summer_vacation
        ? ` <span class="cab-vacation-badge" title="${_esc(s.summer_vacation_note || "На каникулах")}">☀ каникулы</span>`
        : "";
      return `
      <tr${vacationClass}>
        <td>${_esc(s.name)}${vacationBadge}</td>
        <td>${_esc(_formatLabel(s.format) || "—")}</td>
        <td data-schedule-for="${_esc(s.id)}">${_esc(s.schedule || "—")}</td>
        <td title="${_esc(s.parent_name || "")}">${_esc(_shortParent(s.parent_name, s.is_adult))}</td>
        <td>${s.price_per_lesson ? _esc(s.price_per_lesson) + " ₽" : "—"}</td>
        <td class="${_isPaidStatus(s.payment_status) ? "cab-row-value--paid" : ""}">${_esc(s.payment_status || "Не выставлено")}</td>
        <td>${_reportCellHtml(reportStates[s.id], s.id)}</td>
        <td><code>${_esc(s.pin)}</code></td>
        <td><div class="cab-student-actions">
          <a class="cab-preview-link" href="./student.html?student=${_esc(s.id)}" target="_blank" title="Открыть кабинет ученика">🎓</a>
          <a class="cab-preview-link" href="./parent.html?student=${_esc(s.id)}" target="_blank" title="Открыть кабинет родителя">👪</a>
          <button class="cab-preview-link cab-add-lesson-btn" type="button" data-student-id="${_esc(s.id)}" data-student-name="${_esc(s.name)}" data-lessons-used="${_esc(s.lessons_used_this_month || 0)}" title="Записать урок">➕</button>
          ${(window.localLessonClient || window.ngeLab) ? `
            <button class="cab-preview-link cab-action-text" type="button" ${document.querySelector('#teacherLessonDialog dialog') ? '' : 'disabled'} data-start-lesson="${_esc(s.id)}" data-lesson-student-name="${_esc(s.name)}">Start lesson</button>
            <a class="cab-preview-link cab-action-text" href="./student.html?student=${encodeURIComponent(s.id)}#localLessonMaterials" target="_blank" rel="noopener">Homework</a>
          ` : ""}
        </div></td>
      </tr>`;
    }).join("");

    container.innerHTML = `
      <div class="cab-hero">
        <h1>Кабинет преподавателя</h1>
        <p class="cab-hero-sub">${students.length} активных учеников · ${totalSlots} занятий в неделю</p>
      </div>

      <div class="cab-quick-links">
        <a class="cab-link-chip cab-link-chip--accent" href="https://progressme.ru/" target="_blank" rel="noreferrer">ProgressMe ↗</a>
        <a class="cab-link-chip" href="https://www.notion.so/34d7364cba7980558eaecdd30712c27a" target="_blank" rel="noreferrer">Notion: Ученики</a>
        <a class="cab-link-chip" href="https://www.notion.so/a4dcecdb595144eab9badb752e1e7b81" target="_blank" rel="noreferrer">Notion: Договоры</a>
        <a class="cab-link-chip" href="https://www.notion.so/3627364cba7981ba94c1e261e7eec9f1" target="_blank" rel="noreferrer">Notion: Логины и PIN</a>
        <a class="cab-link-chip" href="https://t.me/MariaBurceva_English" target="_blank" rel="noreferrer">Telegram-канал</a>
      </div>

      <div class="cab-alerts">
        <article class="cab-alert cab-alert--unpaid">
          <div class="cab-alert-head"><span class="cab-alert-icon">💰</span><h4>Не оплачено</h4></div>
          ${unpaidHtml}
        </article>
        <article class="cab-alert cab-alert--next">
          <div class="cab-alert-head"><span class="cab-alert-icon">📅</span><h4>Следующий урок</h4></div>
          ${nextLessonHtml}
        </article>
        <article class="cab-alert cab-alert--drafts">
          <div class="cab-alert-head"><span class="cab-alert-icon">🟡</span><h4>Черновики ждут проверки</h4></div>
          ${draftsHtml}
        </article>
        <article class="cab-alert cab-alert--report">
          <div class="cab-alert-head"><span class="cab-alert-icon">📝</span><h4>Не опубликован отчёт за месяц</h4></div>
          ${noReportHtml}
        </article>
      </div>

      <article class="cab-card">
        <h3>Расписание недели</h3>
        <div class="cab-schedule-grid">
          ${dayColumns}
        </div>
      </article>

      <article class="cab-card" style="margin-top: 16px;">
        <h3>Ученики</h3>
        <div class="cab-table-wrap">
          <table class="cab-table">
            <thead>
              <tr>
                <th>Имя</th>
                <th>Формат</th>
                <th>Расписание</th>
                <th>Родитель</th>
                <th>Цена</th>
                <th>Оплата</th>
                <th>Отчёт</th>
                <th>PIN</th>
                <th>Превью</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>

      <p class="cab-mvp-note">MVP-версия. ➕ — записать урок (генерит markdown → копирует в буфер → вставь в чат с Claude, я залью в Lesson Log).</p>

      <dialog id="lessonDialog" class="cab-lesson-dialog">
        <form method="dialog" id="lessonForm">
          <h3 class="cab-lesson-title">➕ Запись урока: <span id="lessonStudentName"></span></h3>
          <div class="cab-lesson-grid">
            <label>Дата <input type="date" name="date" id="lessonDate" required></label>
            <label>Время <input type="time" name="time" id="lessonTime"></label>
            <label>Статус
              <select name="status" id="lessonStatus">
                <option value="completed">✅ completed</option>
                <option value="planned">📅 planned</option>
                <option value="missed">❌ missed</option>
                <option value="rescheduled">🔄 rescheduled</option>
                <option value="cancelled">⛔ cancelled</option>
              </select>
            </label>
            <label class="cab-lesson-full">Тема <input type="text" name="topic" placeholder="Present Perfect отрицания + Question forms" required></label>
            <label class="cab-lesson-full">Активности (через запятую) <input type="text" name="activities" placeholder="grammar, speaking"></label>
            <label class="cab-lesson-full">Что прошли <textarea name="covered" rows="3" placeholder="Подробнее — что разбирали, что получилось"></textarea></label>
            <label class="cab-lesson-full">Домашка — текст <textarea name="homework" rows="2" placeholder="Что задано — текстом, для родителя/ученика"></textarea></label>
            <label class="cab-lesson-full">Lab-модуль <select name="labModule" id="lessonLabSelect"><option value="">— не назначен —</option></select></label>
            <label>№ в пакете <input type="number" name="lessonNum" min="1" step="1"></label>
            <label>Длительность мин <input type="number" name="duration" value="60" min="15" step="5"></label>
          </div>
          <div class="cab-lesson-actions">
            <button type="button" class="cab-action-btn cab-action-btn--primary" id="lessonCopyBtn">📋 Скопировать для Claude</button>
            <button type="button" class="cab-action-btn cab-action-btn--ghost" id="lessonCancelBtn">Отмена</button>
          </div>
          <p class="cab-lesson-hint" id="lessonHint" style="display:none;">✅ Скопировано! Открой Claude → вставь сообщение → я залью в Lesson Log + обновлю счётчик абонемента.</p>
        </form>
      </dialog>

      <dialog id="reportDialog" class="cab-report-dialog">
        <form method="dialog" id="reportForm">
          <h3 class="cab-lesson-title">
            <span id="reportModalIcon">✏️</span>
            <span id="reportModalAction">Сгенерировать отчёт</span> —
            <span id="reportStudentName"></span>
          </h3>
          <div class="cab-report-banner" id="reportModalBadge" style="display:none;">
            🟡 ЭТО ЧЕРНОВИК. Родитель его не видит — пока ты не нажмёшь «Опубликовать».
          </div>
          <div class="cab-lesson-grid">
            <label>Месяц <input type="month" name="month" id="reportMonth" required></label>
            <label>Тип
              <select name="type" id="reportType">
                <option value="parent report">Parent report (родителю)</option>
                <option value="student report">Student report (ученику)</option>
              </select>
            </label>
            <label class="cab-lesson-full">Получатель <input type="text" name="recipient" id="reportRecipient" placeholder="напр. Изотова Ольга Игоревна"></label>
            <label class="cab-lesson-full">Заголовок <input type="text" name="title" id="reportTitle" placeholder="2026-05 — Имя — parent report"></label>
            <label class="cab-lesson-full">Короткое сообщение (1-2 предложения, увидит родитель в карточке)
              <textarea name="short_message" id="reportShortMessage" rows="2" placeholder="Юля молодец — закончили блок по теме X, освоили Y..."></textarea>
            </label>
            <label class="cab-lesson-full">Полный текст отчёта (markdown — поддерживаются # ## - **жирный**)
              <textarea name="content" id="reportContent" rows="14" placeholder="# Краткий вывод&#10;&#10;...&#10;&#10;# Календарь занятий — месяц&#10;&#10;- 01.05 — тема&#10;&#10;# По прогрессу&#10;&#10;...&#10;&#10;# Зоны роста&#10;&#10;...&#10;&#10;# Следующая задача&#10;&#10;..."></textarea>
            </label>
          </div>
          <div class="cab-lesson-actions">
            <button type="button" class="cab-action-btn cab-action-btn--primary" id="reportAutoDraftBtn" style="background:#7c3aed;">🪄 Авто-черновик через AI Hub</button>
            <button type="button" class="cab-action-btn cab-action-btn--ghost" id="reportClaudePromptBtn">🤖 Промт в буфер (фоллбэк)</button>
            <button type="button" class="cab-action-btn cab-action-btn--primary" id="reportSaveBtn">💾 Сохранить черновик</button>
            <button type="button" class="cab-action-btn cab-action-btn--primary" id="reportPublishBtn" style="display:none; background: #2c8a4e;">✅ Опубликовать (через Claude)</button>
            <button type="button" class="cab-action-btn cab-action-btn--ghost" id="reportDeleteBtn" style="display:none; color:#b94d4d;">🗑 Удалить</button>
            <button type="button" class="cab-action-btn cab-action-btn--ghost" id="reportCancelBtn">Закрыть</button>
          </div>
          <p class="cab-lesson-hint" id="reportHint" style="display:none;"></p>
        </form>
      </dialog>
    `;

    // Wire up "Запись урока" buttons
    const dialog = container.querySelector("#lessonDialog");
    const nameEl = container.querySelector("#lessonStudentName");
    const dateEl = container.querySelector("#lessonDate");
    const timeEl = container.querySelector("#lessonTime");
    const lessonNumEl = container.querySelector("input[name='lessonNum']");
    const form = container.querySelector("#lessonForm");
    const hint = container.querySelector("#lessonHint");
    const labSelect = container.querySelector("#lessonLabSelect");

    // Populate Lab-module picker from window.NGE_DATA.labModules
    (function populateLabSelect() {
      if (!labSelect) return;
      const modules = (window.NGE_DATA && window.NGE_DATA.labModules) || [];
      const byLevel = {};
      modules.forEach(m => {
        if (!byLevel[m.level]) byLevel[m.level] = [];
        byLevel[m.level].push(m);
      });
      const order = ["Pre-A1", "A1", "A2", "B1", "B2+", "C1"];
      order.forEach(lvl => {
        if (!byLevel[lvl]) return;
        const og = document.createElement("optgroup");
        og.label = lvl;
        byLevel[lvl].forEach(m => {
          const opt = document.createElement("option");
          opt.value = m.url;
          opt.textContent = m.title;
          opt.dataset.title = m.title;
          og.appendChild(opt);
        });
        labSelect.appendChild(og);
      });
    })();

    function todayISO() {
      const d = new Date();
      return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    container.querySelectorAll(".cab-add-lesson-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const sid = btn.dataset.studentId;
        const sname = btn.dataset.studentName;
        const used = parseInt(btn.dataset.lessonsUsed || "0", 10);
        nameEl.textContent = sname;
        dateEl.value = todayISO();
        if (timeEl) timeEl.value = "";
        lessonNumEl.value = used + 1;
        if (labSelect) labSelect.value = "";
        form.dataset.studentId = sid;
        form.dataset.studentName = sname;
        hint.style.display = "none";
        if (typeof dialog.showModal === "function") dialog.showModal();
        else dialog.setAttribute("open", "");
      });
    });

    container.querySelector("#lessonCancelBtn").addEventListener("click", () => {
      dialog.close && dialog.close();
      dialog.removeAttribute("open");
    });

    container.querySelector("#lessonCopyBtn").addEventListener("click", async () => {
      const data = new FormData(form);
      const sname = form.dataset.studentName;
      const sid = form.dataset.studentId;
      // Lab-модуль: достаём URL и название из выбранного option
      let labUrl = "—";
      let labTitle = "—";
      if (labSelect && labSelect.value) {
        labUrl = labSelect.value;
        const opt = labSelect.options[labSelect.selectedIndex];
        labTitle = (opt && (opt.dataset.title || opt.textContent)) || labSelect.value;
      }
      const md =
        `📝 Запись урока (для Claude → Lesson Log):\n` +
        `- ученик: ${sname} (id: ${sid})\n` +
        `- дата: ${data.get("date")}\n` +
        `- время: ${data.get("time") || "—"}\n` +
        `- статус: ${data.get("status")}\n` +
        `- тема: ${data.get("topic")}\n` +
        `- активности: ${data.get("activities") || "—"}\n` +
        `- что прошли: ${data.get("covered") || "—"}\n` +
        `- домашка (текст): ${data.get("homework") || "—"}\n` +
        `- домашка (Lab url): ${labUrl}\n` +
        `- домашка (Lab название): ${labTitle}\n` +
        `- № в пакете: ${data.get("lessonNum") || "—"}\n` +
        `- длительность: ${data.get("duration") || 60} мин`;
      try {
        await navigator.clipboard.writeText(md);
        hint.style.display = "block";
        hint.textContent = "✅ Скопировано! Открой Claude → вставь сообщение → я залью в Lesson Log + обновлю счётчик абонемента.";
      } catch (e) {
        hint.style.display = "block";
        hint.textContent = "⚠️ Не получилось скопировать автоматом. Текст ниже — скопируй руками:\n\n" + md;
        hint.style.whiteSpace = "pre-wrap";
      }
    });

    // ============ Report modal wire-up ============
    const reportDialog = container.querySelector("#reportDialog");
    const reportForm = container.querySelector("#reportForm");
    const reportNameEl = container.querySelector("#reportStudentName");
    const reportMonthEl = container.querySelector("#reportMonth");
    const reportTypeEl = container.querySelector("#reportType");
    const reportRecipientEl = container.querySelector("#reportRecipient");
    const reportTitleEl = container.querySelector("#reportTitle");
    const reportShortMsgEl = container.querySelector("#reportShortMessage");
    const reportContentEl = container.querySelector("#reportContent");
    const reportBadge = container.querySelector("#reportModalBadge");
    const reportAction = container.querySelector("#reportModalAction");
    const reportIcon = container.querySelector("#reportModalIcon");
    const reportPublishBtn = container.querySelector("#reportPublishBtn");
    const reportDeleteBtn = container.querySelector("#reportDeleteBtn");
    const reportClaudePromptBtn = container.querySelector("#reportClaudePromptBtn");
    const reportAutoDraftBtn = container.querySelector("#reportAutoDraftBtn");
    const reportSaveBtn = container.querySelector("#reportSaveBtn");
    const reportCancelBtn = container.querySelector("#reportCancelBtn");
    const reportHint = container.querySelector("#reportHint");

    const AI_HUB_URL = "http://127.0.0.1:8765";

    function openReportModal(studentId, mode) {
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      const month = currentMonth;
      reportNameEl.textContent = student.name;
      reportForm.dataset.studentId = studentId;
      reportForm.dataset.studentName = student.name;
      reportForm.dataset.month = month;
      reportForm.dataset.mode = mode;
      reportMonthEl.value = month;
      reportHint.style.display = "none";
      reportHint.textContent = "";
      reportHint.style.whiteSpace = "";

      if (mode === "create") {
        reportIcon.textContent = "✏️";
        reportAction.textContent = "Сгенерировать отчёт";
        reportBadge.style.display = "none";
        reportTypeEl.value = "parent report";
        reportRecipientEl.value = student.parent_name || "родитель";
        reportTitleEl.value = month + " — " + student.name + " — parent report";
        reportShortMsgEl.value = "";
        reportContentEl.value = "";
        reportPublishBtn.style.display = "none";
        reportDeleteBtn.style.display = "none";
        delete reportForm.dataset.reportId;
        delete reportForm.dataset.source;
      } else {
        // edit / preview
        const state = getReportOrDraft(studentId, month);
        if (!state) { openReportModal(studentId, "create"); return; }
        const r = state.report;
        if (state.status === "sent") {
          reportIcon.textContent = "✅";
          reportAction.textContent = "Опубликованный отчёт";
          reportBadge.style.display = "none";
        } else {
          reportIcon.textContent = "🟡";
          reportAction.textContent = state.source === "draft" ? "Локальный черновик" : "Notion-черновик";
          reportBadge.style.display = "";
        }
        reportTypeEl.value = r.type || "parent report";
        reportRecipientEl.value = r.recipient || "";
        reportTitleEl.value = r.title || "";
        reportShortMsgEl.value = r.short_message || "";
        reportContentEl.value = r.content || "";
        reportForm.dataset.reportId = r.id || "";
        reportForm.dataset.source = state.source;
        reportPublishBtn.style.display = state.status === "sent" ? "none" : "";
        reportDeleteBtn.style.display = state.source === "draft" ? "" : "none";
      }

      if (typeof reportDialog.showModal === "function") reportDialog.showModal();
      else reportDialog.setAttribute("open", "");
    }

    function closeReportModal() {
      reportDialog.close && reportDialog.close();
      reportDialog.removeAttribute("open");
    }

    // Делегированный обработчик кликов по кнопкам в колонке «Отчёт»
    container.addEventListener("click", function (e) {
      const btn = e.target.closest("[data-action]");
      if (!btn) return;
      const action = btn.dataset.action;
      const sid = btn.dataset.studentId;
      if (!sid) return;
      if (action === "open-report-modal") {
        openReportModal(sid, "create");
      } else if (action === "preview-report") {
        openReportModal(sid, "edit");
      }
    });

    reportCancelBtn.addEventListener("click", closeReportModal);

    function _collectDraftFromForm() {
      const studentId = reportForm.dataset.studentId;
      const monthVal = reportMonthEl.value;
      if (!studentId || !monthVal) return null;
      return {
        student_id: studentId,
        month: monthVal,
        month_label: _monthLabelFromISO(monthVal),
        type: reportTypeEl.value,
        recipient: reportRecipientEl.value,
        title: reportTitleEl.value,
        short_message: reportShortMsgEl.value,
        content: reportContentEl.value
      };
    }

    reportSaveBtn.addEventListener("click", function () {
      const draft = _collectDraftFromForm();
      if (!draft) return;
      try {
        saveDraft(draft);
        reportHint.style.display = "block";
        reportHint.textContent = "✅ Черновик сохранён локально. Закроем окно через 1.5 сек, и ты увидишь жёлтую плашку 🟡 в колонке «Отчёт».";
        setTimeout(function () {
          closeReportModal();
          renderTeacher(container, students);
        }, 1500);
      } catch (err) {
        reportHint.style.display = "block";
        reportHint.textContent = "⚠️ Ошибка: " + (err && err.message ? err.message : err);
      }
    });

    reportClaudePromptBtn.addEventListener("click", async function () {
      const studentId = reportForm.dataset.studentId;
      const monthVal = reportMonthEl.value;
      if (!studentId || !monthVal) return;
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      const prompt = _buildClaudeGeneratePrompt(student, monthVal);
      try {
        await navigator.clipboard.writeText(prompt);
        reportHint.style.display = "block";
        reportHint.textContent = "✅ Промт скопирован! Открой Claude → вставь → получи готовый markdown-текст → скопируй и вставь обратно сюда в поле «Полный текст отчёта» → нажми «Сохранить черновик».";
      } catch (e) {
        reportHint.style.display = "block";
        reportHint.style.whiteSpace = "pre-wrap";
        reportHint.textContent = "⚠️ Не получилось скопировать. Текст ниже:\n\n" + prompt;
      }
    });

    // 🪄 Авто-черновик через AI Hub — синхронный вызов Claude через локальный сервер.
    // Сервер должен быть запущен (start_hub.bat) и доступен на 127.0.0.1:8765.
    // Версия сервера должна быть >= 2026-05-19-cabinet-generate.
    reportAutoDraftBtn.addEventListener("click", async function () {
      const studentId = reportForm.dataset.studentId;
      const monthVal = reportMonthEl.value;
      if (!studentId || !monthVal) return;
      const student = students.find(s => s.id === studentId);
      if (!student) return;
      const prompt = _buildClaudeGeneratePrompt(student, monthVal);

      // UI: lock buttons, show spinner-like hint
      const oldLabel = reportAutoDraftBtn.textContent;
      reportAutoDraftBtn.disabled = true;
      reportClaudePromptBtn.disabled = true;
      reportSaveBtn.disabled = true;
      reportAutoDraftBtn.textContent = "🌀 Claude думает…";
      reportHint.style.display = "block";
      reportHint.style.whiteSpace = "pre-wrap";
      reportHint.textContent = "Запрос ушёл в AI Hub. Claude собирает черновик — это займёт 30-120 сек. Не закрывай это окно.";

      const started = Date.now();
      const aiTimeout = timeoutSignal(150000);
      try {
        let resp;
        try {
          resp = await fetch(AI_HUB_URL + "/api/generate-report", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ prompt: prompt }),
            signal: aiTimeout.signal
          });
        } catch (e) {
          if (e && e.name === "AbortError") throw new Error("AI Hub не ответил за 150 секунд. Перезапусти start_hub.bat и попробуй ещё раз.");
          throw e;
        } finally {
          aiTimeout.cancel();
        }
        if (!resp.ok) {
          let errMsg = "HTTP " + resp.status;
          try { const j = await resp.json(); if (j && j.error) errMsg = j.error; } catch (_) {}
          throw new Error(errMsg);
        }
        const result = await resp.json();
        if (!result || !result.content) throw new Error("Пустой ответ от сервера");
        reportContentEl.value = result.content;
        const sec = Math.round((Date.now() - started) / 1000);
        reportHint.textContent = "✅ Черновик от Claude вставлен (" + sec + " сек). Проверь текст, поправь руками если нужно, → «💾 Сохранить черновик».";
      } catch (err) {
        const msg = (err && err.message) ? err.message : String(err);
        reportHint.textContent = "⚠️ AI Hub не ответил: " + msg
          + "\n\nПроверь что сервер запущен (start_hub.bat в AI_Chat_Hub).\nЕсли сервер свежий, надо перезапустить — версия должна быть >= 2026-05-19-cabinet-generate.\n\nФоллбэк: жми «🤖 Промт в буфер» → вставь в Claude/Telegram руками.";
      } finally {
        reportAutoDraftBtn.disabled = false;
        reportClaudePromptBtn.disabled = false;
        reportSaveBtn.disabled = false;
        reportAutoDraftBtn.textContent = oldLabel;
      }
    });

    reportPublishBtn.addEventListener("click", async function () {
      const draft = _collectDraftFromForm();
      if (!draft) return;
      const student = students.find(s => s.id === draft.student_id);
      if (!student) return;
      // Сначала фиксируем текущие правки как локальный черновик
      let saved;
      try {
        saved = saveDraft(draft);
      } catch (err) {
        reportHint.style.display = "block";
        reportHint.textContent = "⚠️ Ошибка сохранения: " + (err && err.message ? err.message : err);
        return;
      }
      const prompt = _buildPublishPrompt(saved, student);
      try {
        await navigator.clipboard.writeText(prompt);
        reportHint.style.display = "block";
        reportHint.textContent = "✅ Промт публикации скопирован! Открой чат с Claude → вставь → Claude перенесёт черновик в data.js со status:\"sent\" + bump-нет ?v=. Пока окно не закрывай — после подтверждения Claude вернись сюда и нажми «🗑 Удалить» чтобы убрать локальный черновик.";
      } catch (e) {
        reportHint.style.display = "block";
        reportHint.style.whiteSpace = "pre-wrap";
        reportHint.textContent = "⚠️ Не скопировал автоматом. Текст ниже:\n\n" + prompt;
      }
    });

    reportDeleteBtn.addEventListener("click", function () {
      const reportId = reportForm.dataset.reportId;
      if (!reportId) return;
      if (!window.confirm("Удалить локальный черновик? Это действие необратимо (но если отчёт уже опубликован в data.js — он останется).")) return;
      deleteDraft(reportId);
      closeReportModal();
      renderTeacher(container, students);
    });
  }

  /* ---------- render: lessons table (shared by student & parent) ---------- */

  const _MONTH_NAMES_RU = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  const _DOW_RU = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"];

  function _todayISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function _currentMonthISO() {
    const d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
  }

  function _formatLessonDate(iso) {
    const [, m, day] = iso.split("-");
    const monIdx = parseInt(m, 10) - 1;
    return parseInt(day, 10) + " " + (_MONTH_NAMES_RU[monIdx] || "");
  }

  function _lessonTimeValue(lesson) {
    if (!lesson) return "";
    const raw = lesson.time || lesson.lesson_time || lesson.start_time || lesson.starts_at || lesson.scheduled_at || lesson.datetime || "";
    if (!raw) return "";
    const value = String(raw);
    const isoMatch = value.match(/T(\d{2}:\d{2})/);
    if (isoMatch) return isoMatch[1];
    const timeMatch = value.match(/\b(\d{1,2}:\d{2})\b/);
    if (timeMatch) return timeMatch[1].padStart(5, "0");
    return value;
  }

  function _isPaidStatus(value) {
    return /оплач|paid|🟢/i.test(String(value || ""));
  }

  function _dowFromISO(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return _DOW_RU[new Date(y, m - 1, d).getDay()];
  }

  /* ---------- homework status (localStorage per studentId+date) ---------- */
  function _hwKey(studentId, date) {
    return "nge-hw-" + studentId + "-" + date;
  }

  function _getHwStatus(studentId, lesson) {
    if (!lesson || !lesson.homework) return null;
    try {
      const ls = localStorage.getItem(_hwKey(studentId, lesson.date));
      if (ls === "done" || ls === "pending") return ls;
    } catch (_) {}
    return (lesson.homework && lesson.homework.status) || "pending";
  }

  function _setHwStatus(studentId, date, status) {
    try { localStorage.setItem(_hwKey(studentId, date), status); } catch (_) {}
  }

  function _lessonStatusBadge(lesson, todayISO) {
    const d = lesson.date;
    const s = lesson.status;
    if (s === "missed" && /болел[аи]?/i.test(lesson.topic || "")) return { cls: "is-pending", label: "болела" };
    if (s === "missed") return { cls: "is-missed", label: "пропуск" };
    if (s === "cancelled") return { cls: "is-cancelled", label: "отменён" };
    if (s === "rescheduled") return { cls: "is-rescheduled", label: "перенесён" };
    if (s === "completed") return { cls: "is-completed", label: "✓ пройдено" };
    // planned
    if (d < todayISO) return { cls: "is-pending", label: "жду тему" };
    if (d === todayISO) return { cls: "is-today", label: "сегодня" };
    return { cls: "is-future", label: "запланирован" };
  }

  function _studentActivePackage(student) {
    // Lyubaeva: January contains unconfirmed placeholders, not an active schedule.
    // Keep the reconciled December calendar in front without changing billing data.
    if (student && student.id === "aleksandra-lyubaeva" && student.subscription_month === "2027-01" &&
        student.payment_status !== "Оплачено") {
      const all = Array.isArray(student.lessons) ? student.lessons : [];
      const december = all.filter(l => l.date && l.date.startsWith("2026-12") && l.status !== "cancelled");
      const january = all.filter(l => l.date && l.date.startsWith("2027-01") && l.status === "planned");
      if (december.length === 10 && december.every(l => l.status === "completed") && !all.some(l => l.date && l.date.startsWith("2027-01") && l.status === "completed")) {
        return { month: "2026-12", spanStart: "2026-12-01", spanEnd: "2026-12-31",
          lessonDates: december.map(l => l.date), total: 10, used: 10, calendarOnly: true, futureLessons: january };
      }
    }
    const active = student && student.active_package && typeof student.active_package === "object"
      ? student.active_package
      : {};
    return {
      month: active.month || student.subscription_month || _currentMonthISO(),
      spanStart: active.span_start || student.subscription_span_start || null,
      spanEnd: active.span_end || student.subscription_span_end || null,
      lessonDates: Array.isArray(active.lesson_dates) ? active.lesson_dates : [],
      total: active.lessons_total || student.lessons_in_package || null,
      used: active.lessons_used != null ? active.lessons_used : (student.lessons_used_this_month || 0)
    };
  }

  function _isLessonInActivePackage(student, lesson, active) {
    if (!lesson || !lesson.date || lesson.status === "cancelled") return false;
    active = active || _studentActivePackage(student);
    if (active.lessonDates.length) return active.lessonDates.indexOf(lesson.date) !== -1;
    if (active.spanStart && active.spanEnd) return lesson.date >= active.spanStart && lesson.date <= active.spanEnd;
    if (active.month) return lesson.date.startsWith(active.month);
    return false;
  }

  function _activePackageLabel(active, fallbackSummer) {
    if (active && active.spanStart && active.spanEnd) return _monthLabelFromISO(active.month || active.spanStart.slice(0, 7));
    if (fallbackSummer) return "лето 2026";
    return _monthLabelFromISO(active && active.month ? active.month : _currentMonthISO());
  }

  function _lessonArchiveKey(lesson) {
    if (!lesson) return "";
    const date = lesson.date || "";
    const num = lesson.num == null || lesson.num === "" ? "" : String(lesson.num);
    if (num) return date + "|" + num;
    return [date, lesson.topic || "", lesson.url || ""].join("|");
  }

  // Архив по месяцам: группируем уроки pkg'а по YYYY-MM и сортируем desc.
  function _groupLessonsByMonth(lessons) {
    const byYm = new Map();
    (Array.isArray(lessons) ? lessons : []).forEach(l => {
      if (!l || !l.date) return;
      // `_ym` is an explicit grouping key (e.g. from pkg.month) that lets
      // overflow lessons stay in the package they belong to — a Nov lesson
      // physically dated 2026-12-01 still renders under "Ноябрь 2026".
      const ym = (l._ym && typeof l._ym === "string") ? l._ym : String(l.date).slice(0, 7);
      if (!byYm.has(ym)) byYm.set(ym, []);
      byYm.get(ym).push(l);
    });
    const groups = [];
    byYm.forEach((arr, ym) => {
      arr.sort((a, b) => String(a.date).localeCompare(String(b.date)));
      groups.push({ ym, label: _monthLabelFromISO(ym), lessons: arr });
    });
    groups.sort((a, b) => b.ym.localeCompare(a.ym));
    return groups;
  }

  function _pluralLessons(n) {
    const mod10 = n % 10, mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return "урок";
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return "урока";
    return "уроков";
  }

  function _renderExternalPlatformsCard(student) {
    const platforms = Array.isArray(student && student.external_platforms) ? student.external_platforms : [];
    if (!platforms.length) return "";
    const items = platforms.map(p => {
      const name = p.name || p.title || "—";
      const url  = p.url || "#";
      const note = p.note || "";
      const safeUrl = /^https?:\/\//.test(url) ? url : "#";
      const target = safeUrl === "#" ? "" : 'target="_blank" rel="noreferrer"';
      return `<a class="cab-platform-link" href="${_esc(safeUrl)}" ${target}>
        <span class="cab-platform-name">${_esc(name)}</span>
        ${note ? `<span class="cab-platform-note">${_esc(note)}</span>` : ""}
      </a>`;
    }).join("");
    return `<article class="cab-card cab-card--platforms"><h3>🔗 Закреплённые ресурсы</h3><div class="cab-platforms-list">${items}</div></article>`;
  }

  function _renderLessonsCard(student, opts) {
    opts = opts || {};
    const interactive = !!opts.interactive;
    const lessons = Array.isArray(student.lessons) ? student.lessons : [];
    if (!lessons.length) return "";

    const active = _studentActivePackage(student);
    const todayISO = _todayISO();
    // Guard: the summer-plan fallback below is a legacy branch that pins the
    // cabinet to June-August 2026 when a student has a summer_plan_note and
    // no span is visible. Any transient null in active.spanStart/spanEnd
    // during data load used to silently flip Ivanov/Kruglov to the July window
    // even though they have an active December subscription. Scope the branch
    // to the real summer 2026 window — outside those months it must never fire.
    const todayInSummer2026 = todayISO >= "2026-06-01" && todayISO <= "2026-08-31";
    const hasSummerPlan = !!student.summer_plan_note && !(active.spanStart && active.spanEnd) && todayInSummer2026;
    const flexibleSchedule = student.schedule_mode === "flexible";
    const isCurrentLesson = (l) => {
      if (_isLessonInActivePackage(student, l, active)) return true;
      if (hasSummerPlan) return l.date >= "2026-06-01" && l.date <= "2026-08-31";
      return false;
    };
    const monthLessons = lessons
      .filter(l => {
        return isCurrentLesson(l);
      })
      .sort((a, b) => flexibleSchedule
        ? Number(a.num || 0) - Number(b.num || 0)
        : a.date.localeCompare(b.date));

    if (!monthLessons.length) return "";

    // Only the next lesson can be today's lesson in an undated package.
    // Remaining rows may share its storage date but are still future lessons.
    const nextPlanned = monthLessons.find(l => l.status === "planned");
    const completedToday = monthLessons.some(l => l.status === "completed" && l.date === todayISO);
    const todayLesson = !completedToday && nextPlanned && nextPlanned.date === todayISO ? nextPlanned : null;
    const rows = monthLessons.map((l, index) => {
      const badge = flexibleSchedule && l.status === "planned"
        ? (l === todayLesson
          ? { cls: "is-today", label: "сегодня" }
          : { cls: "is-future", label: "запланирован" })
        : _lessonStatusBadge(l, todayISO);
      const rowClass = badge.cls;
      const dateStr = _formatLessonDate(l.date);
      const dow = _dowFromISO(l.date);
      const timeStr = _lessonTimeValue(l);
      const num = active.calendarOnly ? `<span class="cab-lesson-num">${index + 1}</span>` : (l.num ? `<span class="cab-lesson-num">${_esc(l.num)}</span>` : "");
      const topicText = l.topic && l.topic.trim()
        ? `<span class="cab-lesson-topic">${_esc(l.topic)}</span>`
        : `<span class="cab-lesson-topic cab-lesson-topic--empty">—</span>`;
      const hw = l.homework;
      let hwChip = "";
      if (hw) {
        const hwStatus = _getHwStatus(student.id, l) || "pending";
        const isDone = hwStatus === "done";
        const chipDoneCls = isDone ? " is-done" : "";
        let chip = "";
        const _mods = Array.isArray(hw.modules) && hw.modules.length
          ? hw.modules
          : (hw.module_url ? [{ url: hw.module_url, title: hw.module_title || "Домашка" }] : []);
        if (_mods.length) {
          const tooltip = hw.text || "";
          chip = _mods.map(m =>
            `<a class="cab-lesson-hw${chipDoneCls}" href="${_esc(m.url)}" target="_blank" rel="noreferrer" title="${_esc(tooltip)}">→ ${_esc(m.title || "Домашка")}</a>`
          ).join(" ");
        } else if (hw.text) {
          chip = `<span class="cab-lesson-hw cab-lesson-hw--text${chipDoneCls}" title="${_esc(hw.text)}">📝 домашка</span>`;
        }
        const cbCls = "cab-hw-cb" + (isDone ? " is-done" : "") + (interactive ? "" : " is-readonly");
        const cbAttrs = interactive
          ? `role="checkbox" tabindex="0" aria-checked="${isDone}" data-action="toggle-hw" data-hw-date="${_esc(l.date)}" title="${isDone ? 'Сделано — клик чтобы отменить' : 'Отметить как сделанное'}"`
          : `role="img" aria-label="${isDone ? 'Домашка сделана' : 'Домашка ожидается'}" title="${isDone ? 'Домашка сделана' : 'Ожидается'}"`;
        const cbContent = isDone ? "✓" : "";
        hwChip = chip + `<span class="${cbCls}" ${cbAttrs}>${cbContent}</span>`;
      }
      // Pre-lesson material: when there's no homework but the lesson has an interactive URL
      // (e.g. a trial diagnostic), show it in the HW column as a passive link — no checkbox.
      if (!hwChip && l.interactive_url) {
        const matTitle = l.interactive_title || "Материал урока";
        hwChip = `<a class="cab-lesson-hw" href="${_esc(l.interactive_url)}" target="_blank" rel="noreferrer" title="Материал к уроку · откроется в новой вкладке">📖 ${_esc(matTitle)}</a>`;
      }
      return `
        <li class="cab-lesson-row ${rowClass}">
          ${num}
          ${flexibleSchedule ? "" : `<span class="cab-lesson-date">${dateStr} · ${dow}${timeStr ? " · " + _esc(timeStr) : ""}</span>`}
          <span class="cab-lesson-topic-wrap">${topicText}</span>
          <span class="cab-lesson-hw-cell">${hwChip || '<span class="cab-lesson-hw-empty">—</span>'}</span>
          <span class="cab-lesson-badge">${badge.label}</span>
        </li>
      `;
    }).join("");

    const _doneCount = monthLessons.filter(l => l.status === "completed").length;
    const _totalCount = monthLessons.filter(l => l.status !== "cancelled").length;
    const _counterHtml = _totalCount
      ? ` · <span class="cab-lessons-counter"><b>${_doneCount}</b>/${_totalCount}</span>`
      : "";
    const currentTable = `
      <article class="cab-card cab-card--wide${flexibleSchedule ? " cab-lessons--undated" : ""}" id="cab-current-lessons">
        <h3>Уроки · ${_esc(_activePackageLabel(active, hasSummerPlan))}${_counterHtml}</h3>
        <ul class="cab-lessons-list">
          <li class="cab-lesson-row cab-lesson-header" aria-hidden="true">
            <span class="cab-lesson-num" style="visibility:hidden">·</span>
            ${flexibleSchedule ? "" : '<span class="cab-lesson-date">Дата</span>'}
            <span class="cab-lesson-topic-wrap">Тема</span>
            <span class="cab-lesson-hw-cell">Домашка</span>
            <span class="cab-lesson-badge">Статус</span>
          </li>
          ${rows}
        </ul>
      </article>
    `;

    /* Архив пройденного (2026-07-09):
       Новый формат: student.archived_packages = [{ label, lessons[] }, ...]
       Legacy: student.past_lessons + student.past_lessons_label
       Оба поддерживаются одновременно, рендерятся как <details> (свёрнуто). */
    const archivedPackages = Array.isArray(student.archived_packages) ? student.archived_packages.slice() : [];
    const pastLessons = Array.isArray(student.past_lessons) ? student.past_lessons : [];
    if (pastLessons.length) {
      archivedPackages.push({
        label: student.past_lessons_label || "Прошлый абонемент",
        lessons: pastLessons
      });
    }
    const currentLessonKeys = new Set(monthLessons.map(_lessonArchiveKey));
    archivedPackages.forEach(pkg => {
      const seen = new Set();
      pkg.lessons = (Array.isArray(pkg.lessons) ? pkg.lessons : []).filter(l => {
        const key = _lessonArchiveKey(l);
        if (!key || currentLessonKeys.has(key) || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
    for (let i = archivedPackages.length - 1; i >= 0; i--) {
      if (!archivedPackages[i].lessons.length) archivedPackages.splice(i, 1);
    }
    const archivedKeys = new Set();
    archivedPackages.forEach(pkg => {
      (pkg.lessons || []).forEach(l => {
        if (l && l.date) archivedKeys.add(_lessonArchiveKey(l));
      });
    });
    const derivedPastLessons = lessons
      .filter(l => {
        if (!l || !l.date) return false;
        if (l.status === "cancelled") return false;
        if (isCurrentLesson(l)) return false;
        if (archivedKeys.has(_lessonArchiveKey(l))) return false;
        if (active.spanStart && active.spanEnd && l.date > active.spanEnd) return false;
        if (!active.spanStart && l.date > todayISO) return false;
        return true;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
    if (derivedPastLessons.length) {
      archivedPackages.unshift({
        label: "Архив прошлых уроков",
        lessons: derivedPastLessons
      });
    }

    // Present the archive as calendar months, even when stored in separate packages.
    // Overflow lessons keep their package's month via _ym so Nov's 01.12 stays in Nov.
    const archiveByKey = new Map();
    archivedPackages.forEach(pkg => {
      const pkgYm = (pkg && typeof pkg.month === "string" && /^\d{4}-\d{2}$/.test(pkg.month)) ? pkg.month : null;
      (pkg.lessons || []).forEach(lesson => {
        const key = _lessonArchiveKey(lesson);
        if (archiveByKey.has(key)) return;
        const tagged = pkgYm ? Object.assign({}, lesson, { _ym: pkgYm }) : lesson;
        archiveByKey.set(key, tagged);
      });
    });
    const archiveMonths = _groupLessonsByMonth(Array.from(archiveByKey.values()));
    archivedPackages.splice(0, archivedPackages.length, ...archiveMonths.map(group => ({
      label: group.label + " \u00b7 " + group.lessons.length + " " + _pluralLessons(group.lessons.length),
      lessons: group.lessons
    })));

    const _renderArchiveRows = (lessons, opts) => {
      const renumber = !!(opts && opts.renumber);
      const sorted = lessons.slice().sort((a, b) => a.date.localeCompare(b.date));
      return sorted.map((l, idx) => {
        const badge = _lessonStatusBadge(l, todayISO);
        const dateStr = _formatLessonDate(l.date);
        const dow = _dowFromISO(l.date);
        const timeStr = _lessonTimeValue(l);
        const numVal = renumber ? (idx + 1) : l.num;
        const num = numVal ? `<span class="cab-lesson-num">${_esc(numVal)}</span>` : "";
        const topicText = l.topic && l.topic.trim()
          ? `<span class="cab-lesson-topic">${_esc(l.topic)}</span>`
          : `<span class="cab-lesson-topic cab-lesson-topic--empty">—</span>`;
        const hw = l.homework || {};
        const modules = Array.isArray(hw.modules) && hw.modules.length
          ? hw.modules
          : (l.url ? [{ url: l.url, title: _materialLabel(l, "Материал урока") }] : []);
        const linkHtml = modules.length
          ? modules.map(m => `<a class="cab-lesson-hw" href="${_esc(m.url)}" target="_blank" rel="noopener">${_esc(_materialLabel(m, "Материал урока"))}</a>`).join(" ")
          : "";
        return `
          <li class="cab-lesson-row ${badge.cls}">
            ${num}
            <span class="cab-lesson-date">${opts && opts.undated ? "Дата уточняется" : dateStr + " · " + dow + (timeStr ? " · " + _esc(timeStr) : "")}</span>
            <span class="cab-lesson-topic-wrap">${topicText}</span>
            <span class="cab-lesson-hw-cell">${linkHtml || '<span class="cab-lesson-hw-empty">—</span>'}</span>
            <span class="cab-lesson-badge">${badge.label}</span>
          </li>
        `;
      }).join("");
    };

    /* Будущий план (future_plan_lessons + future_plan_label) — свёрнутая секция,
       для показа последующих месяцев без загромождения текущей таблицы. */
    const futurePlanLessons = active.futureLessons || (Array.isArray(student.future_plan_lessons) ? student.future_plan_lessons : []);
    let futurePlanTable = "";
    if (futurePlanLessons.length) {
      const futureLabel = active.calendarOnly ? "Январь 2027 · неподтверждённый будущий план (даты требуют согласования)" : (student.future_plan_label || "План на будущее");
      const futureRows = _renderArchiveRows(futurePlanLessons, { undated: active.calendarOnly });
      futurePlanTable = `
        <details class="cab-card cab-card--wide cab-card--future" style="margin-top:12px">
          <summary style="cursor:pointer;font-family:var(--display,'Unbounded',sans-serif);font-weight:800;font-size:16px;padding:6px 0;opacity:.8">🗓 ${_esc(futureLabel)}</summary>
          <ul class="cab-lessons-list" style="margin-top:10px">${futureRows}</ul>
        </details>
      `;
    }

    if (!archivedPackages.length) return currentTable + futurePlanTable;

    const archiveTables = archivedPackages.map(pkg => {
      const groups = _groupLessonsByMonth(pkg.lessons || []);
      let body;
      if (groups.length <= 1) {
        body = `<ul class="cab-lessons-list" style="margin-top:10px">${_renderArchiveRows(pkg.lessons || [], { renumber: true })}</ul>`;
      } else {
        body = groups.map(g => `
          <div class="cab-archive-month" style="margin-top:14px">
            <h4 style="font-family:var(--display,'Unbounded',sans-serif);font-weight:700;font-size:14px;margin:4px 0 8px;opacity:.72;text-transform:capitalize">${_esc(g.label)} · ${g.lessons.length} ${_pluralLessons(g.lessons.length)}</h4>
            <ul class="cab-lessons-list">${_renderArchiveRows(g.lessons, { renumber: true })}</ul>
          </div>
        `).join("");
      }
      return `
        <details class="cab-card cab-card--wide cab-card--past" style="margin-top:12px">
          <summary style="cursor:pointer;font-family:var(--display,'Unbounded',sans-serif);font-weight:800;font-size:16px;padding:6px 0;opacity:.75">📦 ${_esc(pkg.label || "Прошлый абонемент")}</summary>
          ${body}
        </details>
      `;
    }).join("");

    return currentTable + futurePlanTable + archiveTables;
  }

  /* ---------- homework card (student view, 3rd module) ---------- */
  function _renderHomeworkCard(student) {
    const lessons = Array.isArray(student.lessons) ? student.lessons : [];
    const archived = (student.archived_packages || []).flatMap(p => Array.isArray(p.lessons) ? p.lessons : []);
    const hwByLesson = new Map();
    archived.concat(lessons).forEach(l => {
      if (!l || !l.date || !l.homework) return;
      const key = _lessonArchiveKey(l);
      const previous = hwByLesson.get(key);
      const modules = new Map();
      [previous, l].filter(Boolean).forEach(item => {
        const hw = item.homework || {};
        const list = Array.isArray(hw.modules) && hw.modules.length ? hw.modules : (hw.module_url ? [{url: hw.module_url, title: hw.module_title}] : []);
        list.forEach(m => { if (m && m.url) modules.set(m.url, m); });
      });
      hwByLesson.set(key, Object.assign({}, previous || {}, l, {homework: Object.assign({}, previous && previous.homework || {}, l.homework, {modules: Array.from(modules.values())})}));
    });
    const hwLessons = Array.from(hwByLesson.values());

    if (!hwLessons.length) {
      return `
        <article id="cabinet-homework" class="cab-card cab-card--homework">
          <h3>Домашка</h3>
          <div class="cab-hw-empty">
            <div class="cab-hw-empty-icon" aria-hidden="true">📭</div>
            <p class="cab-hw-empty-text">Сейчас ничего не задано. Когда учитель задаст — увидишь здесь.</p>
          </div>
        </article>
      `;
    }

    const enriched = hwLessons.map(l => ({
      lesson: l,
      isDone: _getHwStatus(student.id, l) === "done"
    }));
    enriched.sort((a, b) => {
      if (a.isDone !== b.isDone) return a.isDone ? 1 : -1;
      return b.lesson.date.localeCompare(a.lesson.date);
    });
    const pending = enriched.filter(e => !e.isDone);
    const done = enriched.filter(e => e.isDone);

    function _hwItem(e, compact) {
      const hw = e.lesson.homework || {};
      const dateStr = _formatLessonDate(e.lesson.date);
      const dow = _dowFromISO(e.lesson.date);
      const cbCls = "cab-hw-cb cab-hw-cb--big" + (e.isDone ? " is-done" : "");
      const cb = '<span class="' + cbCls + '" role="checkbox" tabindex="0"'
        + ' aria-checked="' + e.isDone + '"'
        + ' data-action="toggle-hw" data-hw-date="' + _esc(e.lesson.date) + '"'
        + ' title="' + (e.isDone ? 'Сделано — клик чтобы отменить' : 'Отметить как сделанное') + '">'
        + (e.isDone ? '✓' : '') + '</span>';
      const _hwMods = Array.isArray(hw.modules) && hw.modules.length
        ? hw.modules
        : (hw.module_url ? [{ url: hw.module_url, title: _materialLabel({ url: hw.module_url, title: hw.module_title }, "Материал в Лаборатории") }] : []);
      const titleHtml = hw.module_title
        ? '<span class="cab-hw-title">' + _esc(hw.module_title) + '</span>'
        : (_hwMods.length > 1
            ? '<span class="cab-hw-title">Домашка · ' + _hwMods.length + ' материала</span>'
            : '');
      const textHtml = !compact && hw.text
        ? '<p class="cab-hw-task">' + _esc(hw.text) + '</p>'
        : '';
      const btnHtml = !compact && _hwMods.length
        ? (_hwMods.length > 1 ? '<div style="display:flex;flex-wrap:wrap;gap:8px;">' : '')
          + _hwMods.map(m =>
              '<a class="cab-action-btn cab-action-btn--primary cab-hw-link"'
              + ' href="' + _esc(m.url) + '" target="_blank" rel="noreferrer">'
              + '🚀 ' + _esc(_materialLabel(m, "Материал в Лаборатории")) + '</a>'
            ).join('')
          + (_hwMods.length > 1 ? '</div>' : '')
        : '';
      return '<div class="cab-hw-item' + (e.isDone ? ' is-done' : '')
        + (compact ? ' cab-hw-item--compact' : '') + '">'
        + '<div class="cab-hw-head">'
        + '<div class="cab-hw-info">'
        + '<span class="cab-hw-date">' + dateStr + ' · ' + dow + '</span>'
        + titleHtml
        + '</div>'
        + cb
        + '</div>'
        + textHtml
        + btnHtml
        + '</div>';
    }

    const pendingHtml = pending.length
      ? pending.slice(0, 3).map(e => _hwItem(e, false)).join("")
        + (pending.length > 3 ? '<details class="cab-hw-done-list"><summary>Ещё заданий · ' + (pending.length - 3) + '</summary>' + pending.slice(3).map(e => _hwItem(e, false)).join("") + "</details>" : "")
      : '<p class="cab-hw-allgreen">🎉 Все домашки сделаны — молодец!</p>';

    const doneHtml = done.length
      ? '<details class="cab-hw-done-list">'
        + '<summary>Раньше сделано · ' + done.length + '</summary>'
        + done.slice(0, 5).map(e => _hwItem(e, true)).join("")
        + '</details>'
      : "";

    const badge = pending.length
      ? ' <span class="cab-hw-badge">' + pending.length + '</span>'
      : '';

    return `
      <article id="cabinet-homework" class="cab-card cab-card--homework">
        <h3>Домашка${badge}</h3>
        ${pendingHtml}
        ${doneHtml}
      </article>
    `;
  }

  /* ---------- homework checkbox wireup ---------- */
  function _wireHomeworkCheckboxes(container, student) {
    if (!container || !student) return;
    container.querySelectorAll('[data-action="toggle-hw"]').forEach(el => {
      const toggle = () => {
        const date = el.dataset.hwDate;
        if (!date) return;
        const current = _getHwStatus(student.id, { date, homework: { status: "pending" } });
        const next = current === "done" ? "pending" : "done";
        _setHwStatus(student.id, date, next);
        const isDone = next === "done";
        el.classList.toggle("is-done", isDone);
        el.setAttribute("aria-checked", String(isDone));
        el.textContent = isDone ? "✓" : "";
        el.setAttribute("title", isDone ? "Сделано — клик чтобы отменить" : "Отметить как сделанное");
        const row = el.closest(".cab-lesson-row");
        const chip = row && row.querySelector(".cab-lesson-hw");
        if (chip) chip.classList.toggle("is-done", isDone);
      };
      el.addEventListener("click", toggle);
      el.addEventListener("keydown", (ev) => {
        if (ev.key === " " || ev.key === "Enter") { ev.preventDefault(); toggle(); }
      });
    });
  }

  /* ---------- render: parent view ---------- */

  function _renderAbonementCard(student, opts) {
    opts = opts || {};
    const studentView = !!opts.studentView; // Billing progress stays separate from the December calendar.
    // Суммы (price, pkg, payment_status) у детей не показываем, но количество уроков — да.
    // Ранее весь блок скрывался; теперь показываем прогресс/осталось/расписание.
    const active = _studentActivePackage(student);
    const total = active.calendarOnly ? student.lessons_in_package : active.total;
    const used = active.calendarOnly ? Number(student.lessons_used_this_month || 0) : (active.used || 0);
    const remaining = total ? Math.max(total - used, 0) : null;
    const month = _activePackageLabel(active, false);
    const pkg = student.monthly_package;
    const pricePer = student.price_per_lesson;

    if (!total && !pkg && !pricePer) return "";

    const progressPct = total ? Math.min(Math.round((used / total) * 100), 100) : 0;

    return `
      <article class="cab-card cab-abonement">
        <h3>${active.calendarOnly ? "Следующий пакет · начат 24 декабря" : "Абонемент · " + _esc(month)}</h3>
        ${total ? `
          <div class="cab-abonement-progress">
            <div class="cab-abonement-bar">
              <div class="cab-abonement-fill" style="width: ${progressPct}%;"></div>
            </div>
            <div class="cab-abonement-count">
              <span class="cab-abonement-used">${_esc(used)}</span>
              <span class="cab-abonement-of">из</span>
              <span class="cab-abonement-total">${_esc(total)}</span>
              <span class="cab-abonement-label">уроков</span>
            </div>
          </div>
          ${remaining !== null ? `<div class="cab-card-row"><span class="cab-row-label">Осталось</span><span class="cab-row-value"><b>${remaining}</b> ${remaining === 1 ? "урок" : (remaining < 5 && remaining > 1 ? "урока" : "уроков")}</span></div>` : ""}
        ` : ""}
        ${!studentView && pricePer ? `<div class="cab-card-row"><span class="cab-row-label">Цена занятия</span><span class="cab-row-value">${_esc(pricePer)} ₽</span></div>` : ""}
        ${!studentView && pkg ? `<div class="cab-card-row"><span class="cab-row-label">Стоимость пакета</span><span class="cab-row-value"><b>${_esc(pkg)} ₽</b></span></div>` : ""}
        <div class="cab-card-row"><span class="cab-row-label">Расписание</span><span class="cab-row-value">${_esc(student.schedule || "—")}</span></div>
        ${!studentView && student.payment_status ? `<div class="cab-card-row"><span class="cab-row-label">Статус</span><span class="cab-row-value ${_isPaidStatus(student.payment_status) ? "cab-row-value--paid" : ""}">${_esc(student.payment_status)}</span></div>` : ""}
      </article>
    `;
  }

  function _renderPaymentsCard(student, opts) {
    opts = opts || {};
    const studentView = !!opts.studentView;
    // В детском кабинете таблицу оплат не показываем — только у родителя
    if (studentView && !student.is_adult) return "";
    const payments = student && Array.isArray(student.payments) ? student.payments : [];
    if (!payments.length) return "";
    const rows = payments.map(p => {
      const isPaid = (p.status || "").toLowerCase() === "paid";
      const statusHtml = isPaid
        ? `<span class="cab-pay-status cab-pay-status--ok">✅ Оплачено</span>`
        : `<span class="cab-pay-status cab-pay-status--pending">⏳ ${_esc(({unpaid: "Ожидает оплату", pending: "Ожидает оплату", overdue: "Ожидает оплату"})[String(p.status || "").toLowerCase()] || p.status || "Ожидает оплату")}</span>`;
      return `
        <tr>
          <td class="cab-pay-month"><b>${_esc(p.month || "")}</b></td>
          <td class="cab-pay-pkg">${_esc(p.package || "")}</td>
          <td class="cab-pay-amount"><b>${_esc(p.amount || "")}</b></td>
          <td class="cab-pay-status-cell">${statusHtml}</td>
          <td class="cab-pay-date">${_esc(p.date || "—")}</td>
        </tr>
      `;
    }).join("");
    return `
      <article class="cab-card cab-card--wide cab-payments">
        <h3>💳 Оплаты</h3>
        <div class="cab-pay-table-wrap">
          <table class="cab-pay-table">
            <thead>
              <tr>
                <th>Пакет</th>
                <th>Состав</th>
                <th>Сумма</th>
                <th>Статус</th>
                <th>Дата</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </article>
    `;
  }

  /* =====================================================================
     VAULT-CONTRACTS · 2026-08-01 (Supabase edition)
     Файлы договоров хранятся в приватном Supabase Storage bucket 'contracts'.
     Метаданные (id, filename, mime, size) — в family-data / all-data ответе.
     Открытие файла: POST contract-signed-url {pin, contract_id} → 60-сек URL.
     Никакой AES-decrypt в браузере, никаких .enc в публичной репе.
  ===================================================================== */

  async function _vaultLoadManifest(slug) {
    // Читаем из NGE_DATA.contracts (уже подгружено family-data/all-data)
    const d = await loadData();
    const contracts = (d && d.contracts) || [];
    return contracts.filter(function (c) { return c.student_id === slug; });
  }

  async function _vaultOpenSignedUrl(pin, contractId, mime) {
    // iOS Safari / Android Chrome popup blocker: window.open after async await
    // теряет user-gesture context и получает null. Открываем окно ДО await —
    // потом просто меняем location. Fallback — same-tab navigation.
    const w = (typeof window !== "undefined") ? window.open("about:blank", "_blank") : null;
    try {
      const r = await _sbCall("contract-signed-url", { pin: pin, contract_id: contractId });
      if (!r || !r.url) throw new Error("no signed url");
      // Private storage returns HTML as plain text. Isolate document markup from the PIN session.
      if (mime === "text/html" && w && !w.closed) {
        const response = await fetch(r.url, { cache: "no-store", credentials: "omit" });
        if (!response.ok) throw new Error("Документ недоступен");
        const html = await response.text();
        w.opener = null;
        w.document.title = "Документ · New Generation English";
        const frame = w.document.createElement("iframe");
        frame.setAttribute("sandbox", "");
        frame.referrerPolicy = "no-referrer";
        frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
        frame.title = "Документ";
        frame.srcdoc = html;
        w.document.body.appendChild(frame);
        return;
      }
      if (w && !w.closed) {
        w.location = r.url;
      } else {
        // popup был заблокирован даже с pre-open — открываем в текущей вкладке.
        window.location.href = r.url;
      }
    } catch (e) {
      if (w && !w.closed) { try { w.close(); } catch (_) {} }
      throw e;
    }
  }

  // Delegated click on any decrypt-me button (file or manifest-loader).
  if (typeof document !== "undefined" && !window.__ngeVaultClickBound) {
    window.__ngeVaultClickBound = true;
    document.addEventListener("click", async function (e) {
      const btn = e.target && e.target.closest ? e.target.closest("[data-vault-action]") : null;
      if (!btn) return;
      e.preventDefault();
      const session = getSession();
      if (!session || !session.pin) {
        alert("Требуется вход по PIN");
        location.href = "./login.html";
        return;
      }
      const slug = btn.getAttribute("data-vault-slug");
      const action = btn.getAttribute("data-vault-action");
      btn.disabled = true;
      const old = btn.innerHTML;
      btn.innerHTML = "⏳ Загружаю…";
      try {
        if (action === "list") {
          const list = await _vaultLoadManifest(slug);
          const items = list.map(function (c) {
            const label = _prettifyContractFilename(c.original_filename || "документ");
            const sizeKB = c.file_size ? Math.round(c.file_size / 1024) : "";
            return '<button class="cab-contract-link" data-vault-action="open"'
              + ' data-vault-slug="' + _esc(slug) + '"'
              + ' data-vault-cid="' + _esc(c.id) + '"'
              + ' data-vault-mime="' + _esc(c.mime_type || "") + '">📄 '
              + _esc(label) + (sizeKB ? ' <small style="opacity:.55">(' + sizeKB + ' KB)</small>' : '') + '</button>';
          }).join("");
          const holder = btn.closest(".cab-vault-holder");
          if (holder) holder.innerHTML = items.length
            ? '<div class="cab-contract-files">' + items + '</div>'
            : '<p class="cab-contract-warn">Документов пока нет.</p>';
        } else if (action === "open") {
          await _vaultOpenSignedUrl(
            session.pin,
            btn.getAttribute("data-vault-cid"),
            btn.getAttribute("data-vault-mime")
          );
          btn.disabled = false;
          btn.innerHTML = old;
        }
      } catch (err) {
        console.warn("Contracts error:", err);
        btn.innerHTML = "❌ " + (err && err.message ? err.message : "ошибка");
        setTimeout(function () { btn.disabled = false; btn.innerHTML = old; }, 4000);
      }
    });
  }

  function _renderVaultContractsCard(student) {
    if (!student || !student.id) return "";
    const slug = student.id;
    return ''
      + '<article class="cab-card">'
      +   '<h3>🔐 Договор и документы</h3>'
      +   '<p class="cab-card-note">Хранятся в зашифрованном виде. Клик по «Открыть список» — расшифровка в вашем браузере с PIN, далее по каждой странице отдельным кликом.</p>'
      +   '<div class="cab-vault-holder">'
      +     '<button class="cab-contract-link" data-vault-action="list" data-vault-slug="' + _esc(slug) + '">🔓 Открыть список документов</button>'
      +   '</div>'
      + '</article>';
  }

  /* ===================== end vault-contracts block ===================== */

  function _prettifyContractFilename(filename) {
    // "01_договор_стр1.jpeg" → "Договор · стр.1"
    return filename
      .replace(/\.[a-z0-9]+$/i, "")
      .replace(/^\d+_/, "")
      .replace(/_/g, " ")
      .replace(/\bстр(\d+)\b/g, "стр.$1")
      .replace(/\bПД\b/g, "ПД")
      .replace(/^[а-яё]/i, c => c.toUpperCase());
  }

  function _renderContractFiles(data) {
    if (!data.files || !data.files.length) {
      const missingText = data.missing
        ? "Подписанный документ пока не загружен. Нужно подписать договор оказания услуг и согласие на обработку персональных данных; после подписи документ будет закреплён здесь."
        : "Документы пока не загружены.";
      return `<p class="cab-contract-warn cab-contract-warn--missing">⚠ <strong>${_esc(missingText)}</strong></p>`;
    }
    const items = (data.files || []).map(f => {
      const url = `./${data.folder}/${f}`;
      const label = _prettifyContractFilename(f);
      const ext = (f.split(".").pop() || "").toLowerCase();
      const isImg = ["jpg", "jpeg", "png", "webp", "gif"].indexOf(ext) >= 0;
      if (isImg) {
        return `<a href="${_esc(url)}" target="_blank" rel="noreferrer" class="cab-contract-thumb"><img src="${_esc(url)}" alt="${_esc(label)}" loading="lazy"><span>${_esc(label)}</span></a>`;
      }
      return `<a href="${_esc(url)}" target="_blank" rel="noreferrer" class="cab-contract-link">📄 ${_esc(label)}</a>`;
    }).join("");
    return `<div class="cab-contract-files">${items}</div>`;
  }

  function _renderMaterialsCard(student, opts) {
    opts = opts || {};
    const m = student && student.materials;
    if (!m) return "";
    const hasFiles = Array.isArray(m.files) && m.files.length > 0;
    const hasExt   = Array.isArray(m.external_links) && m.external_links.length > 0;
    if (!hasFiles && !hasExt) return "";
    const isStudent = !!opts.studentView;
    const files = hasFiles ? m.files.filter(f => {
      if (typeof f === "string") return true;
      const a = f.audience;
      if (!a || a === "all") return true;
      return isStudent ? (a === "student") : (a === "parent");
    }) : [];
    if (!files.length && !hasExt) return "";
    const note = m.note ? `<p class="cab-card-note">${_esc(m.note)}</p>` : "";
    const items = files.map(f => {
      const isExternal = typeof f === "object" && f && f.url;
      const file  = typeof f === "string" ? f : f.name;
      const label = typeof f === "string" ? _prettifyContractFilename(f) : (f.label || _prettifyContractFilename(f.name || f.url));
      const privateReport = typeof file === "string" ? _privateFileButtons(student, "report", file.replace(/\.pdf$/i, "")) : "";
      if (privateReport) return privateReport;
      const url   = isExternal ? f.url : `./${m.folder}/${file}`;
      return `<a href="${_esc(url)}" target="_blank" rel="noreferrer" class="cab-contract-link">${_esc(label)}</a>`;
    }).join("");
    // external links (Lab workbooks, quizlets, etc.)
    const externalLinks = Array.isArray(m.external_links) ? m.external_links.filter(l => {
      if (!l || !l.url) return false;
      const a = l.audience;
      if (!a || a === "all") return true;
      return isStudent ? (a === "student") : (a === "parent");
    }) : [];
    const externalItems = externalLinks.map(l => {
      return `<a href="${_esc(l.url)}" target="_blank" rel="noreferrer" class="cab-contract-link">${_esc(l.label || l.url)}</a>`;
    }).join("");
    return `<article class="cab-card"><h3>📚 Материалы курса</h3>${note}<div class="cab-contract-files">${items}${externalItems}</div></article>`;
  }

  function _renderSecurityNoticeCard() {
    return `
      <article class="cab-card cab-card--security">
        <h3>🔐 Данные защищены</h3>
        <p class="cab-card-note">
          Кабинет работает через зашифрованный vault: данные расшифровываются только после ввода PIN. Без PIN посторонний не видит личные материалы, отчёты и документы.
        </p>
      </article>
    `;
  }

  function _renderContractsCard(student, opts) {
    opts = opts || {};
    // 2026-07-31: если у ученика есть vault-contracts (AES.enc) — показываем
    // ТОЛЬКО зашифрованный vault-card, скрывая любые legacy plain-URL договоры.
    if (student && student.has_vault_contracts) {
      if (opts.studentView) return ""; // договор — parent-only view
      return _renderVaultContractsCard(student);
    }
    const allContracts = (window.NGE_DATA && window.NGE_DATA.contracts) || {};
    // Support BOTH legacy global contracts map AND per-student contracts on student object
    const contracts = (student && student.contracts) || allContracts[student.id];
    if (!contracts) return "";
    // parentOnly flag — hides the card in the student dashboard (kept for parent view)
    if (contracts.parentOnly && opts.studentView) return "";

    if (contracts.byParent) {
      // Pair: render section per parent (each mom sees her own + partner's)
      let inner = "";
      Object.keys(contracts.byParent).forEach(parentName => {
        const data = contracts.byParent[parentName];
        const child = data.child ? ` · ${data.child}` : "";
        inner += `<div class="cab-contract-section"><div class="cab-contract-parent">${_esc(parentName)}${_esc(child)}</div>${_renderContractFiles(data)}</div>`;
      });
      return `<article class="cab-card"><h3>📄 Договоры</h3><p class="cab-card-note">Подписанные документы хранятся для прозрачности. Клик по странице — открыть в полный размер.</p>${inner}</article>`;
    }

    const noteHtml = contracts.note ? `<p class="cab-card-note">${_esc(contracts.note)}</p>` : "";
    return `<article class="cab-card"><h3>📄 Договор</h3><p class="cab-card-note">Подписанные документы хранятся для прозрачности. Клик по странице — открыть в полный размер.</p>${noteHtml}${_renderContractFiles(contracts)}</article>`;
  }

  function renderParent(container, student) {
    if (!student) {
      container.innerHTML = "<p>Данные не найдены.</p>";
      return;
    }
    const payment = (window.NGE_DATA && window.NGE_DATA.payment) || {};
    const currentMonth = _currentMonthLabel();

    container.innerHTML = `
      <div class="cab-hero">
        <h1>${_esc(_greetingForParent(student))}</h1>
        <p class="cab-hero-sub">Кабинет родителя · обзор обучения ${_esc(student.name)}</p>
      </div>

      <div class="cab-grid">
        <article class="cab-card">
          <h3>Ученик</h3>
          <div class="cab-card-row"><span class="cab-row-label">Имя</span><span class="cab-row-value">${_esc(student.name)}</span></div>
          ${student.level ? `<div class="cab-card-row"><span class="cab-row-label">Уровень</span><span class="cab-row-value">${_esc(student.level)}</span></div>` : ""}
          ${student.format ? `<div class="cab-card-row"><span class="cab-row-label">Формат</span><span class="cab-row-value">${_esc(_formatLabel(student.format))}</span></div>` : ""}
          ${student.goal ? `<div class="cab-card-row"><span class="cab-row-label">Цель</span><span class="cab-row-value">${_esc(student.goal)}</span></div>` : ""}
        </article>

        ${_renderAbonementCard(student)}

        ${_renderPaymentsCard(student)}

        ${_renderSecurityNoticeCard()}

        ${_renderMaterialsCard(student)}

        ${_renderReportsCard(student, (window.NGE_DATA && window.NGE_DATA.reports) || [], payment)}

        <article class="cab-card cab-pay-card">
          <h3>💳 Оплата</h3>
          ${_privateFileButtons(student, "invoice")}
          ${student.price_per_lesson ? `<div class="cab-card-row"><span class="cab-row-label">Цена занятия</span><span class="cab-row-value">${_esc(student.price_per_lesson)} ₽</span></div>` : ""}
          ${student.payment_status ? `<div class="cab-card-row"><span class="cab-row-label">Статус</span><span class="cab-row-value ${_isPaidStatus(student.payment_status) ? "cab-row-value--paid" : ""}">${_esc(student.payment_status)}</span></div>` : ""}
          <div class="cab-pay-btns">
            ${payment.tinkoffQuickPay ? `<a class="cab-pay-btn cab-pay-btn--tbank" href="${_esc(payment.tinkoffQuickPay)}" target="_blank" rel="noopener external"><span class="cab-pay-btn-icon">💳</span><span class="cab-pay-btn-txt"><b>Оплатить в Т-Банке</b><span>один клик · карта или СБП</span></span><span class="cab-pay-btn-arrow">→</span></a>` : ""}
            ${payment.sbpPhone ? `<button class="cab-pay-btn cab-pay-btn--sbp" type="button" data-action="copy-pay" data-copy="${_esc(payment.sbpPhone)}" data-copy-label="номер СБП"><span class="cab-pay-btn-icon">📱</span><span class="cab-pay-btn-txt"><b>СБП: ${_esc(payment.sbpPhone)}</b><span>клик — скопировать, вставить в приложение банка</span></span><span class="cab-pay-btn-arrow">📋</span></button>` : ""}
          </div>
          ${payment.telegram ? `<div style="margin-top:12px;text-align:center;"><a href="${_esc(payment.telegram)}" target="_blank" rel="noreferrer" style="font-size:.82rem;color:var(--cab-muted, #888);text-decoration:underline;">Уже оплатил(а)? Написать Марии</a></div>` : ""}
          <div id="cab-copy-toast" style="display:none;position:fixed;bottom:20px;left:50%;transform:translateX(-50%);background:#2d5d4a;color:#fff;padding:10px 20px;border-radius:24px;font-size:.9rem;font-weight:600;z-index:9999;box-shadow:0 6px 22px rgba(0,0,0,.35);"></div>
        </article>

        ${_renderContractsCard(student)}

        ${_renderLessonsCard(student, { interactive: false })}
      </div>

      <p class="cab-mvp-note">
        После оплаты обязательно напишите Марии в Telegram — она подтвердит и обновит остаток занятий.
      </p>
    `;

    // Wire up the dynamic buttons
    container.querySelectorAll('[data-action="open-report"]').forEach(btn => {
      btn.addEventListener("click", () => {
        const extUrl = btn.dataset.url;
        if (extUrl) {
          window.open(extUrl, "_blank", "noopener,noreferrer");
          return;
        }
        openPrintableReport(btn.dataset.student, btn.dataset.report);
      });
    });
    // ---------- Copy-to-clipboard (SBP phone) ----------
    container.querySelectorAll('[data-action="copy-pay"]').forEach(btn => {
      btn.addEventListener("click", async () => {
        const text = btn.getAttribute("data-copy") || "";
        const label = btn.getAttribute("data-copy-label") || "текст";
        let ok = false;
        try {
          if (navigator.clipboard && window.isSecureContext) {
            await navigator.clipboard.writeText(text); ok = true;
          } else {
            const ta = document.createElement("textarea");
            ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
            document.body.appendChild(ta); ta.select();
            ok = document.execCommand("copy");
            document.body.removeChild(ta);
          }
        } catch (e) { ok = false; }
        const t = document.getElementById("cab-copy-toast");
        if (t) {
          t.textContent = ok ? ("✅ Скопировано: " + label) : ("Скопируйте вручную: " + text);
          t.style.display = "block";
          clearTimeout(window.__cabCopyToastT);
          window.__cabCopyToastT = setTimeout(() => { t.style.display = "none"; }, 2400);
        }
      });
    });
  }

  /* ---------- printable report ---------- */

  function _currentMonthLabel() {
    const months = ["январь", "февраль", "март", "апрель", "май", "июнь",
                    "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
    const d = new Date();
    return months[d.getMonth()] + " " + d.getFullYear();
  }

  function _monthLabelFromISO(monthISO) {
    if (!monthISO) return _currentMonthLabel();
    const months = ["январь", "февраль", "март", "апрель", "май", "июнь",
                    "июль", "август", "сентябрь", "октябрь", "ноябрь", "декабрь"];
    const [y, m] = monthISO.split("-");
    const idx = parseInt(m, 10) - 1;
    return (months[idx] || "") + " " + y;
  }

  // Inline markdown: **bold** → <strong>. Run AFTER _esc — input is already HTML-safe.
  function _inlineBold(text) {
    return text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  }

  // Very small markdown → HTML (headings, bullets, paragraphs, inline bold)
  function _mdToHtml(md) {
    if (!md) return "";
    const lines = md.split(/\r?\n/);
    let html = "";
    let inList = false;
    for (let raw of lines) {
      const line = raw.trim();
      if (!line) {
        if (inList) { html += "</ul>"; inList = false; }
        continue;
      }
      if (line.startsWith("# ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h3>${_inlineBold(_esc(line.slice(2)))}</h3>`;
      } else if (line.startsWith("## ")) {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<h4>${_inlineBold(_esc(line.slice(3)))}</h4>`;
      } else if (line.startsWith("- ") || line.startsWith("• ")) {
        if (!inList) { html += "<ul>"; inList = true; }
        html += `<li>${_inlineBold(_esc(line.slice(2)))}</li>`;
      } else {
        if (inList) { html += "</ul>"; inList = false; }
        html += `<p>${_inlineBold(_esc(line))}</p>`;
      }
    }
    if (inList) html += "</ul>";
    return html;
  }

  function _privateFileButtons(student, kind, label) {
    const docs = (window.NGE_DATA || {}).contracts;
    if (!Array.isArray(docs) || !getSession()?.pin) return "";
    const files = docs.filter(d => d.student_id === student.id && d.doc_type === kind &&
      ["application/pdf", "text/html"].includes(d.mime_type) &&
      (!label || (d.original_filename || '').split(".")[0].toLowerCase() === label.toLowerCase()));
    if (!files.length) return "";
    return '<div class="cab-pay-btns">' + files.map(file => {
      const name = label ? (file.mime_type === "application/pdf" ? "PDF" : "HTML") : file.original_filename;
      return `<button class="cab-contract-link" type="button" data-vault-action="open"
        data-vault-slug="${_esc(student.id)}" data-vault-cid="${_esc(file.id)}"
        data-vault-mime="${_esc(file.mime_type)}">${_esc(name)}</button>`;
    }).join("") + "</div>";
  }

  /* Soften internal report `type` labels. For adult students "parent report"
     reads wrong; use a neutral "отчёт" form everywhere. */
  function _reportTypeLabel(raw, student) {
    const key = String(raw || "").toLowerCase().replace(/\s+/g, "_");
    const m = {
      "parent_report": "отчёт",
      "student_report": "отчёт",
      "adult_report": "отчёт",
      "monthly_report": "отчёт",
      "progress_report": "отчёт"
    };
    return m[key] || raw || "";
  }

  /* Translate internal `format` codes to a human-readable Russian label.
     `individual` was being shown raw in both cabinet views. */
  function _formatLabel(raw) {
    if (!raw) return "";
    const m = {
      "individual": "Индивидуально",
      "pair": "Парный",
      "group": "Мини-группа",
      "mini-group": "Мини-группа",
      "trial": "Пробный",
      "corp": "Корпоративный"
    };
    return m[String(raw).toLowerCase()] || raw;
  }

  function _renderReportsCard(student, reports, payment) {
    /* Родителю показываем ТОЛЬКО отчёты со статусом "sent".
       Драфты ("ready to send", "source imported", "draft") видит только учитель в Notion. */
    const studentReports = reports.filter(r =>
      r.student_id === student.id &&
      (r.status === "sent" || r.report_status === "sent")
    );
    const currentMonth = _currentMonthLabel();

    if (studentReports.length === 0) {
      // For a brand-new or trial-only student (no completed lessons recorded) — don't display a placeholder that implies a report is already being prepared.
      const completedCount = ((window.NGE_DATA && window.NGE_DATA.lessons) || []).filter(l => l.student_id === student.id && l.status === "completed").length;
      const hasHistory = completedCount > 0 || (Array.isArray(student.archived_packages) && student.archived_packages.length > 0);
      if (!hasHistory) {
        return `
          <article class="cab-card">
            <h3>Отчёты</h3>
            <p style="margin: 6px 0 0; font-size: 12.5px; line-height: 1.55; color: var(--text-3);">Отчёты появятся после первых занятий.</p>
          </article>
        `;
      }
      return `
        <article class="cab-card">
          <h3>Отчёты</h3>
          <div class="cab-card-row"><span class="cab-row-label">${_esc(currentMonth)}</span><span class="cab-row-value">в работе</span></div>
          <p style="margin: 12px 0 14px; font-size: 12px; line-height: 1.55; color: var(--text-3);">
            Методический отчёт за ${_esc(currentMonth)} готовит преподаватель. Когда он будет готов — здесь появится кнопка «📄 Скачать отчёт». Уведомление придёт в Telegram.
          </p>
          <a class="cab-action-btn cab-action-btn--ghost" href="${_esc(payment.telegram || "")}" target="_blank" rel="noreferrer">💬 Написать Марии</a>
        </article>
      `;
    }

    const rows = studentReports.map(r => {
      // 2026-10-25: если в content_markdown есть pointer на готовый HTML/PDF-отчёт
      // в cabinet/documents/_v/<slug>/<file>.(html|pdf) — открываем его напрямую,
      // не прогоняя через дефолтный шаблон openPrintableReport().
      const m = /cabinet\/documents\/_v\/[^\s)]+?\.(?:html|pdf)/i.exec(r.content || "");
      const extUrl = m ? "./" + m[0].replace(/^cabinet\//, "") : "";
      const dataUrl = extUrl ? ` data-url="${_esc(extUrl)}"` : "";
      return `
      <div class="cab-report-row">
        <div>
          <div class="cab-report-title">${_esc(r.title || r.type)}</div>
          <div class="cab-report-meta">${_esc(r.month_label || r.month || "")} · ${_esc(_reportTypeLabel(r.type, student))}</div>
        </div>
        ${_privateFileButtons(student, "report", "Отчёт · " + r.month_label) || `<button class="cab-action-btn cab-action-btn--primary" type="button" data-action="open-report" data-student="${_esc(student.id)}" data-report="${_esc(r.id)}"${dataUrl}>📄 Открыть отчёт</button>`}
      </div>
    `;
    }).join("");

    return `
      <article class="cab-card">
        <h3>Отчёты</h3>
        ${rows}
        <p style="margin-top: 12px; font-size: 11.5px; color: var(--text-3); line-height: 1.55;">
          Отчёт откроется в новом окне. Для сохранения: <kbd>Ctrl/⌘ + P</kbd> → «Сохранить как PDF».
        </p>
      </article>
    `;
  }

  async function openPrintableReport(studentId, reportId) {
    const student = await getStudentById(studentId);
    if (!student) return;
    const teacher = (window.NGE_DATA && window.NGE_DATA.teacher && window.NGE_DATA.teacher.name) || "Мария Витальевна Бурцева";
    const date = new Date().toLocaleDateString("ru-RU");
    const allReports = (window.NGE_DATA && window.NGE_DATA.reports) || [];
    const report = reportId ? allReports.find(r => r.id === reportId) : null;
    const monthLabel = (report && (report.month_label || report.month)) || _currentMonthLabel();

    const reportBody = report ? _mdToHtml(report.content || "") : `
      <p><em>Методический отчёт за ${_esc(monthLabel)} ещё в работе. Это техническая выгрузка профиля.</em></p>
    `;

    const reportType = (student && student.is_adult) || (report && report.type && /student/i.test(String(report.type))) ? "Student" : "Parent";
    const kicker = "Monthly Report · " + reportType;
    const heroTitle = student.name;
    const heroSub = report
      ? `Отчёт о занятиях за ${_esc(monthLabel)}`
      : `Профиль · ${_esc(monthLabel)}`;

    const html = `<!DOCTYPE html>
<html lang="ru"><head>
<meta charset="UTF-8">
<title>${_esc(report ? report.title : "Отчёт")} — ${_esc(student.name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Unbounded:wght@500;700;800;900&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
<style>
  :root {
    --bg:#f4f1ec; --paper:#fff; --paper-2:#faf8f4;
    --line:rgba(26,22,18,0.10);
    --text:#1a1612; --text-2:#6b6560; --text-3:#9c948b;
    --accent:#FF5A1F; --accent-2:#FFC145;
    --display:"Unbounded","Manrope",system-ui,sans-serif;
    --body:"Manrope",system-ui,-apple-system,"Segoe UI",sans-serif;
    --mono:"JetBrains Mono",ui-monospace,monospace;
  }
  *{box-sizing:border-box;}
  html,body{margin:0;padding:0;}
  body{font-family:var(--body);background:var(--bg);color:var(--text);line-height:1.65;font-size:14px;-webkit-font-smoothing:antialiased;}
  .doc{background:var(--paper);max-width:760px;margin:48px auto;border-radius:4px;box-shadow:0 8px 32px rgba(0,0,0,0.10);overflow:hidden;}
  .doc-hero{background:var(--paper-2);padding:36px 56px 28px;border-bottom:1px solid var(--line);position:relative;}
  .doc-hero::after{content:"";position:absolute;left:0;right:0;bottom:0;height:4px;background:linear-gradient(90deg,var(--accent) 0%,var(--accent) 60%,var(--accent-2) 100%);}
  .brand-strip{display:flex;align-items:center;gap:14px;margin-bottom:24px;}
  .brand-mark{width:38px;height:38px;display:grid;place-items:center;background:var(--accent);color:#0b0b0c;font-family:var(--display);font-weight:800;font-size:20px;border-radius:9px;border-top-right-radius:0;letter-spacing:-0.04em;position:relative;overflow:hidden;}
  .brand-mark::after{content:"";position:absolute;right:0;top:0;width:14px;height:14px;background:#fff;clip-path:polygon(100% 0, 0 0, 100% 100%);}
  .brand-copy{display:grid;gap:2px;min-width:0;}
  .brand-name{font-family:var(--display);font-weight:800;font-size:14px;letter-spacing:-0.005em;line-height:1;}
  .brand-tag{font-family:var(--mono);font-size:10.5px;letter-spacing:0.18em;text-transform:uppercase;color:var(--text-2);}
  .doc-kicker{font-family:var(--mono);font-size:11px;text-transform:uppercase;letter-spacing:0.18em;color:var(--accent);margin:0 0 8px;font-weight:700;}
  .doc-title{font-family:var(--display);font-weight:800;font-size:30px;line-height:1.15;letter-spacing:-0.02em;margin:0 0 6px;color:var(--text);}
  .doc-sub{color:var(--text-2);font-size:13.5px;margin:0;}
  .doc-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px 22px;padding:22px 56px;border-bottom:1px solid var(--line);background:var(--paper);font-size:12px;}
  .meta-item{display:flex;flex-direction:column;gap:3px;}
  .meta-label{font-family:var(--mono);font-size:10px;text-transform:uppercase;letter-spacing:0.14em;color:var(--text-3);font-weight:600;}
  .meta-value{color:var(--text);font-weight:500;font-size:13px;}
  .doc-body{padding:36px 56px 40px;}
  .doc-body>p:first-child{font-size:15px;margin-top:0;}
  .doc-body p{margin:10px 0;}
  .doc-body h3{font-family:var(--display);font-weight:700;font-size:16px;letter-spacing:-0.01em;margin:30px 0 12px;padding-left:14px;border-left:3px solid var(--accent);line-height:1.3;}
  .doc-body h4{font-family:var(--display);font-weight:600;font-size:14px;margin:20px 0 8px;color:var(--text-2);}
  .doc-body ul{margin:8px 0 16px 0;padding:0;list-style:none;}
  .doc-body li{position:relative;padding:4px 0 4px 22px;font-size:14px;line-height:1.6;}
  .doc-body li::before{content:"";position:absolute;left:4px;top:14px;width:6px;height:6px;background:var(--accent);border-radius:50%;}
  .doc-body strong{color:var(--text);font-weight:700;}
  .doc-body em{color:var(--text-2);font-style:italic;}
  .doc-footer{background:var(--paper-2);padding:22px 56px 26px;border-top:1px solid var(--line);font-size:12px;color:var(--text-2);}
  .doc-sig{display:flex;align-items:center;gap:12px;margin-bottom:6px;}
  .doc-sig-mark{width:26px;height:26px;display:grid;place-items:center;background:var(--accent);color:#0b0b0c;font-family:var(--display);font-weight:800;font-size:14px;border-radius:6px;border-top-right-radius:0;letter-spacing:-0.04em;}
  .doc-sig-name{font-family:var(--display);font-weight:700;color:var(--text);font-size:13px;}
  .doc-footer-note{margin:0;font-size:11px;color:var(--text-3);line-height:1.6;}
  @media print{body{background:#fff;}.doc{box-shadow:none;margin:0;max-width:none;}.doc-hero,.doc-meta,.doc-body,.doc-footer{padding-left:14mm;padding-right:14mm;}}
</style>
</head><body>
<div class="doc">
  <div class="doc-hero">
    <div class="brand-strip">
      <div class="brand-mark">N</div>
      <div class="brand-copy">
        <div class="brand-name">NEW GENERATION ENGLISH</div>
        <div class="brand-tag">Maria · Personal Tutor</div>
      </div>
    </div>
    <div class="doc-kicker">${_esc(kicker)}</div>
    <h1 class="doc-title">${_esc(heroTitle)}</h1>
    <p class="doc-sub">${heroSub}</p>
  </div>

  <div class="doc-meta">
    ${report ? `<div class="meta-item"><span class="meta-label">Месяц</span><span class="meta-value">${_esc(monthLabel)}</span></div>` : ""}
    ${student.level ? `<div class="meta-item"><span class="meta-label">Уровень</span><span class="meta-value">${_esc(student.level)}</span></div>` : ""}
    ${student.format ? `<div class="meta-item"><span class="meta-label">Формат</span><span class="meta-value">${_esc(_formatLabel(student.format))}</span></div>` : ""}
    ${student.schedule ? `<div class="meta-item"><span class="meta-label">Расписание</span><span class="meta-value">${_esc(student.schedule)}</span></div>` : ""}
    ${report && report.recipient ? `<div class="meta-item"><span class="meta-label">Кому</span><span class="meta-value">${_esc(report.recipient)}</span></div>` : ""}
  </div>

  <div class="doc-body">${reportBody}</div>

  <div class="doc-footer">
    <div class="doc-sig">
      <div class="doc-sig-mark">N</div>
      <div class="doc-sig-name">${_esc(teacher)}</div>
    </div>
    <p class="doc-footer-note">New Generation English · Личный кабинет · Источник — Notion (Monthly Reports). Готово к печати: Ctrl/⌘ + P → «Сохранить как PDF». ${_esc(date)}</p>
  </div>
</div>
</body></html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank");
  }

  /* ---------- topbar helpers ---------- */

  function initTopbarViewportPin() {
    const topbar = document.querySelector(".topbar");
    if (!topbar || !window.matchMedia("(max-width: 1024px)").matches) return;

    const root = document.documentElement;
    let rafId = 0;

    function sync() {
      rafId = 0;
      const viewport = window.visualViewport;
      const offset = viewport ? Math.max(0, Math.round(viewport.offsetTop || 0)) : 0;
      const height = Math.ceil(topbar.getBoundingClientRect().height || 64);
      root.style.setProperty("--topbar-visual-offset", offset + "px");
      root.style.setProperty("--topbar-fixed-height", height + "px");
    }

    function requestSync() {
      if (rafId) return;
      rafId = window.requestAnimationFrame(sync);
    }

    sync();
    window.addEventListener("resize", requestSync, { passive: true });
    window.addEventListener("orientationchange", requestSync, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", requestSync, { passive: true });
      window.visualViewport.addEventListener("scroll", requestSync, { passive: true });
    }
  }

  function wireSignOutButton(buttonId) {
    const btn = document.getElementById(buttonId);
    if (btn) btn.addEventListener("click", signOut);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initTopbarViewportPin);
  } else {
    initTopbarViewportPin();
  }

  /* ---------- expose ---------- */

  window.NGECabinet = {
    loadData,
    getCalendarView: function (student) {
      if (!_studentActivePackage(student).calendarOnly) return student;
      return Object.assign({}, student, {lessons: (student.lessons || []).filter(l => !l.date || !l.date.startsWith("2027-01"))});
    },
    getSession,
    setSession,
    clearSession,
    invalidateData,
    signOut,
    tryLogin,
    requireSession,
    requireStudentViewSession,
    getStudentById,
    getAllStudents,
    getReportsForStudent,
    getDrafts,
    getDraftForStudent,
    saveDraft,
    deleteDraft,
    getReportOrDraft,
    renderStudent,
    renderTeacher,
    renderParent,
    wireSignOutButton,
  };
})();

