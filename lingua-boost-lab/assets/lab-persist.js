/* lab-persist.js v3 — universal exercise state persistence for Lab lessons.
   Captures class flags + input values + textContent on common exercise
   elements. Restores on next page load. Reset via floating button.

   v3 (2026-07-10): + cloud dual-write to Supabase table `lab_state`.
     Local (localStorage) — fastpath, instant restore.
     Cloud (lab_state) — cement per (room_id, lesson_path), throttled 2s.
     On restore: local first (0ms), cloud second (~200ms) → patch missing keys.
     data-lp-key attribute on element = stable identity (survives shuffle).
     Wait for `lab-ready` custom event OR MutationObserver-quiet 500ms
     before restore (was fixed 300ms) — no more racing lesson JS shuffles.
     If Supabase SDK / table absent → graceful degradation, works as v2.
*/
(function(){
  'use strict';
  if (window.localLessonClient && window.labPersist) return;

  var KEY = 'lab-persist:' + location.pathname;

  var SUPABASE_URL  = "https://iqzlphbvmfgoygnozbya.supabase.co";
  var SUPABASE_ANON = "sb_publishable_hYhBk3xS90uouUFd_DZWUw_sOv-6JGO";
  var CLOUD_THROTTLE_MS = 2000;
  var LESSON_PATH = location.pathname;
  var account = null;
  if (window.localLessonClient || (window.ngeLab && location.search.includes("labAssignment="))) {
    try {
      var session = JSON.parse(localStorage.getItem('nge_session_v2'));
      if (session && ['student', 'family'].includes(session.role) && session.studentId) account = session;
    } catch(e){}
  }
  var localTeacher = window.localLessonClient && session?.role === 'teacher';
  if (account) KEY = 'lab-account-progress:' + account.studentId + ':' + LESSON_PATH.replace(/\/index\.html$/, '').replace(/\/$/, '');
  var accountGeneration = null;
  var accountBaseline = {};
  var accountSaving = false;
  var accountDirty = false;
  var accountResetting = false;
  var accountStored = {};
  var earlyInputs = new Set();

  /* state-bearing class flags we will persist (broad list — safe to add).
     2026-08-21: removed transient/interactive-only flags — they were being
     restored on reload and, when the lesson shuffles the bank, landed on
     wrong elements. Symptom: bank-words came back with `used`, click bailed
     out early (if (used) return), drops silently failed.
     Excluded: selected, sel, hover, active, recording — all mid-interaction. */
  var FLAGS = ['done','correct','wrong','filled','miss','missed','used',
               'revealed','visited','picked','guessed',
               'match','show','shown','placed','hit','ok','heard','spoken',
               'lit','bad',
               'flipped','scored','show-sample','right','matched','yes-on','is-correct','is-incorrect'];
  var FLAG_SET = Object.create(null);
  FLAGS.forEach(function(f){ FLAG_SET[f] = 1; });

  var SEL = [
    /* 2026-08-21: '.bank-word' removed. Lessons shuffle the bank on load —
       pathOf() uses positional index, so restored `used` classes landed on
       wrong bank-words after shuffle → click bail-out → drops silently
       failed. bank-word state is derived from drop-gap.filled anyway. */
    '.match-card', '.tf-btn', '.mc-opt', '.mc-q .gap',
    '.drop-gap', '.gap-input', '.ord-slot', '.ord-pill', '.dict-input',
    '.dict-answer', '.trans-input', '.predict-btn', '.predict-card',
    '.choice-card', '.script-card', '.map-dot', '.postcard',
    '.detective-pill', '.q-row',
    'textarea', '.writing-area', '.oge-transcript', '.oge-results',
    '.utw-card', '.transcript', '.progress-dot', '.rail-step',
    '.vocab-card', '.mic-feedback', '.mic-transcript',
    '.builder-status', '.target-line .slot', '.gapfill input',
    '.mcq-opts button', '.mcq-row', '.write', '.builder',
    '.tutor-input', '.check-result',
    '[data-lp-key]'
  ].join(',');
  var LOCAL_CONTROLS = 'section select, section input:not([type]), section input[type="text"], section input[type="number"], section input[type="radio"], section input[type="checkbox"], select.mcq, .gap[data-answer], .choice[data-ans], .choice[data-correct], .mc-opts button, .match-item, .memory-card';
  var SHUFFLED_CARDS = '.match-item,.match-card,.memory-card';
  var ANSWER_CHOICES = '.choice,.choice-btn,.mc-opt,.mcq-option,.answer-option,.mc-opts button,.mcq-opts button,.option[data-correct],.tf-btn,.tfg-opts button,.cloze-opts button';
  if (account) SEL += ',' + LOCAL_CONTROLS + ',' + ANSWER_CHOICES +
    ',input:not([type]),input[type=text],input[type=number],input[type=checkbox],input[type=radio],select,[contenteditable=true],.flip-card,.fc-card,.fc:has(.fc-inner),.drop-slot,.tm-tense-slot,.gap[data-correct],.grader-transcript,[data-transcript]';

  function cardKey(el) {
    var parent = el.parentElement.closest('[id],section');
    var scope = parent?.id || (parent?.tagName === 'SECTION' ?
      Array.prototype.indexOf.call(document.querySelectorAll('section'), parent) : 'lesson');
    var data = el.dataset;
    return JSON.stringify([scope, data.side || data.type || '', data.word || data.match || data.pair || data.idx || '',
      el.textContent.trim().replace(/\s+/g, ' ')]);
  }

  /* v3: prefer explicit data-lp-key; then #id; then walk to data-ex / id / section */
  function pathOf(el){
    if (!el || el === document.body) return null;
    if (account && el.closest('#mech-body')) {
      var scope = ['tab','sub','m'].map(function(key) {
        return document.querySelector('button.active[data-' + key + ']')?.dataset[key] || '';
      });
      var root = el.closest('#mech-body');
      return 'mech:' + JSON.stringify([scope, el.id || el.dataset.a || Array.prototype.indexOf.call(root.querySelectorAll(SEL), el)]);
    }
    if (el.dataset && el.dataset.lpKey) return 'k:' + el.dataset.lpKey;
    if (el.id) return '#' + el.id;
    if (account && el.matches(SHUFFLED_CARDS)) return 'card:' + cardKey(el);
    var parts = [];
    var n = el;
    while (n && n !== document.body) {
      var p = n.parentElement;
      if (!p) return null;
      var idx = Array.prototype.indexOf.call(p.children, n);
      parts.unshift(idx);
      if (p.dataset && p.dataset.lpKey) { parts.unshift('k:' + p.dataset.lpKey); return parts.join('/'); }
      if (p.id) { parts.unshift('#' + p.id); return parts.join('/'); }
      if (p.dataset && p.dataset.ex)  { parts.unshift('ex:' + p.dataset.ex); return parts.join('/'); }
      if (p.dataset && p.dataset.idx) { parts.unshift('idx:' + p.dataset.idx); return parts.join('/'); }
      if (p.tagName === 'SECTION' && p.id) { parts.unshift('#' + p.id); return parts.join('/'); }
      n = p;
    }
    return parts.length ? parts.join('/') : null;
  }

  function resolve(path){
    if (!path) return null;
    if (path.startsWith('mech:')) {
      return Array.prototype.find.call(document.querySelectorAll('#mech-body :is(' + SEL + ')'), function(el) {
        return pathOf(el) === path;
      });
    }
    if (path.indexOf('card:') === 0) {
      return Array.prototype.find.call(document.querySelectorAll(SHUFFLED_CARDS), function(card){
        return cardKey(card) === path.slice(5);
      }) || null;
    }
    if (path.indexOf('k:') === 0) {
      var parts = path.split('/');
      var key = parts[0].slice(2);
      var root = document.querySelector('[data-lp-key="' + key + '"]');
      return root ? walk(root, parts.slice(1)) : null;
    }
    if (path[0] === '#') return document.getElementById(path.slice(1).split('/')[0]) ? walk(document.getElementById(path.slice(1).split('/')[0]), path.split('/').slice(1)) : null;
    if (path.indexOf('ex:') === 0 || path.indexOf('idx:') === 0) {
      var parts2 = path.split('/');
      var sep = parts2[0].indexOf(':');
      var attr = parts2[0].slice(0, sep);
      var root2 = document.querySelector('[data-' + attr + '="' + CSS.escape(parts2[0].slice(sep + 1)) + '"]');
      return root2 ? walk(root2, parts2.slice(1)) : null;
    }
    if (/^\d+(?:\/\d+)*$/.test(path)) {
      var node = walk(document.body, path.split('/'));
      return node?.matches(SEL) ? node : null;
    }
    return null;
  }
  function walk(root, parts){
    var n = root;
    for (var i=0; i<parts.length; i++){
      var p = parts[i];
      if (p === '' || isNaN(p)) continue;
      n = n.children[+p];
      if (!n) return null;
    }
    return n;
  }

  function pickFlags(el){
    var keep = [];
    if (!el.classList) return keep;
    for (var i=0; i<el.classList.length; i++){
      var c = el.classList[i];
      if (FLAG_SET[c]) keep.push(c);
    }
    return keep;
  }

  // Teacher demonstrations are temporary. Only a subsequent local edit of
  // that specific control should replace the learner's personal answer.
  var personalAnswers = new WeakMap();
  function rememberPersonalAnswer(el) {
    if (!account || personalAnswers.has(el) || !el.matches(SEL)) return;
    personalAnswers.set(el, snap(el)[pathOf(el)]);
  }
  function snap(single){
    var out = {};
    var nodes = single instanceof Element ? [single] : document.querySelectorAll(SEL);
    for (var i=0; i<nodes.length; i++){
      var el = nodes[i];
      if (personalAnswers.has(el)) {
        var personal = personalAnswers.get(el);
        if (personal) out[pathOf(el)] = personal;
        continue;
      }
      if (account && el.closest('dialog,nav,.lab-teacher-banner,.speaking-bottom-dock,.local-homework-footer,.lesson-homework-fixed,#local-lesson-room-tools,[type=password],[type=file],[type=hidden],[autocomplete=one-time-code],#labTeacherBar')) continue;
      var flags = pickFlags(el);
      if (account && el.matches(ANSWER_CHOICES)) {
        ['selected','is-picked','sel'].forEach(function(c){ if (el.classList.contains(c)) flags.push(c); });
      }
      var isCheckable = account && el.matches('input[type=checkbox],input[type=radio]');
      var hasVal = !isCheckable && ('value' in el) && (el.value || account && el.matches('input,textarea,select'));
      var hasPlaced = el.dataset && el.dataset.placed;
      var savedText = null;
      if ((account && (el.isContentEditable || el.matches('.tm-tense-slot.filled,.drop-slot.filled,.gap[data-correct].filled,.grader-transcript,[data-transcript]'))) || el.classList.contains('drop-gap') || el.classList.contains('gap-input')
          || el.classList.contains('mc-q')
          || el.classList.contains('ord-slot')
          || el.classList.contains('oge-transcript')
          || el.classList.contains('transcript')
          || el.classList.contains('dict-answer')
          || el.classList.contains('mic-feedback')
          || el.classList.contains('mic-transcript')
          || el.classList.contains('builder-status')
          || el.classList.contains('check-result')
          || (el.classList.contains('slot') && el.classList.contains('filled'))
          || (account && el.matches('.gap[data-answer].filled'))) {
        savedText = el.textContent || '';
      }
      if (!flags.length && !hasVal && !hasPlaced && savedText === null && !isCheckable) continue;
      var path = pathOf(el);
      if (!path) continue;
      var item = {};
      if (flags.length)  item.c = flags;
      if (hasVal)        item.v = el.value;
      if (isCheckable)   item.checked = el.checked;
      if (hasPlaced)     item.p = el.dataset.placed;
      if (savedText !== null) item.t = savedText;
      out[path] = item;
    }
    if (account && window.labAnswerState) {
      Object.entries(window.labAnswerState.capture()).forEach(function(entry){
        out['@lesson:' + entry[0]] = entry[1];
      });
    }
    return out;
  }

  function applyState(data){
    if (!data) return;
    Object.keys(data).forEach(function(path){
      if (path.indexOf('@lesson:') === 0) {
        window.labAnswerState?.restore({ [path.slice(8)]: data[path] });
        return;
      }
      var el = resolve(path);
      if (!el) return;
      var s = data[path];
      if (s.c)            s.c.forEach(function(c){ el.classList.add(c); });
      if (s.v !== undefined && 'value' in el) {
        // Some trainers draw new distractors on every load. Display the prior
        // response without offering it as a selectable answer in the new draw.
        if (account && el.matches('select.fb-sel[data-a]') && typeof s.v === 'string' &&
            s.v && !Array.from(el.options).some(option => option.value === s.v)) {
          var saved = new Option(s.v, s.v);
          saved.disabled = saved.hidden = true;
          el.append(saved);
          el.addEventListener('change', function(){ saved.remove(); }, {once:true});
        }
        el.value = s.v;
      }
      if (s.checked !== undefined && 'checked' in el) el.checked = s.checked;
      if (s.p)            el.dataset.placed = s.p;
      if (s.t !== undefined && (el.children.length === 0 || el.isContentEditable)) el.textContent = s.t;
    });
  }

  function readLocal(){
    try { return JSON.parse(localStorage.getItem(KEY) || 'null'); }
    catch(e){ return null; }
  }
  function writeLocal(data){
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch(e){}
  }

  /* -------- Cloud layer (Supabase lab_state) -------- */
  var client = null;
  var cloudReady = false;
  var cloudDisabled = false;   /* true после первого 404/permission-fail — не долбим */
  var lastCloudPushAt = 0;
  var cloudPushTimer = null;
  var lastPushedState = null;   /* дедуп: не отсылать identical */

  function getRoomId(){
    if (window.localLessonClient) {
      var room = new URLSearchParams(location.search).get('sync');
      if (room) return room;
    }
    try {
      var nm = localStorage.getItem('lab-student-name') || '';
      if (nm) return 'student-' + nm.toLowerCase().replace(/[^a-zа-яё0-9]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,30);
      var solo = localStorage.getItem('lab-solo-id');
      if (solo) return solo;
    } catch(e){}
    return null;
  }
  function getName(){
    try { return localStorage.getItem('lab-student-name') || ''; } catch(e){ return ''; }
  }

  function loadSDK(){
    if (window.localLessonClient) return Promise.resolve(window.localLessonClient);
    return new Promise(function(resolve, reject){
      if (window.supabase && window.supabase.createClient) return resolve(window.supabase);
      var existing = document.querySelector('script[data-lp-sb-sdk]');
      if (existing) {
        existing.addEventListener('load', function(){ resolve(window.supabase); });
        existing.addEventListener('error', function(){ reject(new Error('sdk fail')); });
        return;
      }
      var s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js';
      s.async = true;
      s.setAttribute('data-lp-sb-sdk', '1');
      s.onload = function(){ resolve(window.supabase); };
      s.onerror = function(){ reject(new Error('sdk fail')); };
      document.head.appendChild(s);
    });
  }

  function initCloud(){
    if (cloudReady || cloudDisabled) return Promise.resolve();
    return loadSDK().then(function(sb){
      client = sb.createClient(SUPABASE_URL, SUPABASE_ANON);
      cloudReady = true;
    }).catch(function(){ cloudDisabled = true; });
  }

  function scorePct(state){
    /* Best-effort score derivation from a snapshot.
       Counts right/correct/filled/matched vs wrong/miss/missed. */
    var right = 0, wrong = 0;
    Object.keys(state || {}).forEach(function(k){
      var c = (state[k] && state[k].c) || [];
      var isRight = false, isWrong = false;
      for (var i=0; i<c.length; i++){
        var f = c[i];
        if (f === 'right' || f === 'correct' || f === 'filled' || f === 'matched' || f === 'ok' || f === 'hit') isRight = true;
        if (f === 'wrong' || f === 'miss' || f === 'missed' || f === 'bad') isWrong = true;
      }
      if (isRight) right++;
      else if (isWrong) wrong++;
    });
    var total = right + wrong;
    return { score: right, total: total, pct: total ? Math.round(100 * right / total) : null };
  }

  function lastSectionTouched(){
    /* Heuristic: last visited/active section by id */
    var last = null;
    document.querySelectorAll('section.section').forEach(function(sec){
      if (sec.classList.contains('active') || sec.classList.contains('visited')) last = sec.id || last;
    });
    return last;
  }

  function pushCloud(force){
    if (cloudDisabled) return;
    var roomId = getRoomId();
    if (!roomId) return;   /* нет ученика — не пишем в облако */
    var state = snap();
    var serialized = JSON.stringify(state);
    if (!force && serialized === lastPushedState) return;
    var now = Date.now();
    var wait = Math.max(0, CLOUD_THROTTLE_MS - (now - lastCloudPushAt));
    clearTimeout(cloudPushTimer);
    cloudPushTimer = setTimeout(function(){
      lastCloudPushAt = Date.now();
      lastPushedState = serialized;
      initCloud().then(function(){
        if (!cloudReady || !client) return;
        var meta = scorePct(state);
        client.from('lab_state').upsert({
          room_id:      roomId,
          lesson_path:  LESSON_PATH,
          state:        state,
          score:        meta.score,
          total:        meta.total,
          pct:          meta.pct,
          last_section: lastSectionTouched(),
          name:         getName() || null
        }, { onConflict: 'room_id,lesson_path' })
        .then(function(res){
          if (res && res.error) {
            /* 404 (table missing) / permission fail → disable cloud, keep local */
            var msg = (res.error.message || '').toLowerCase();
            if (msg.indexOf('lab_state') >= 0 || msg.indexOf('not found') >= 0 ||
                msg.indexOf('permission') >= 0 || res.error.code === '42P01') {
              cloudDisabled = true;
            }
          }
        }).catch(function(){});
      });
    }, wait);
  }

  function pullCloud(){
    if (cloudDisabled) return Promise.resolve(null);
    var roomId = getRoomId();
    if (!roomId) return Promise.resolve(null);
    return initCloud().then(function(){
      if (!cloudReady || !client) return null;
      return client.from('lab_state')
        .select('state, updated_at')
        .eq('room_id', roomId)
        .eq('lesson_path', LESSON_PATH)
        .maybeSingle()
        .then(function(res){
          if (res && res.error) {
            var msg = (res.error.message || '').toLowerCase();
            if (msg.indexOf('lab_state') >= 0 || res.error.code === '42P01') cloudDisabled = true;
            return null;
          }
          return (res && res.data) || null;
        })
        .catch(function(){ return null; });
    });
  }

  /* Merge cloud into current local snap:
     - keep every key already present locally (never overwrite fresh input)
     - fill only paths that don't exist yet */
  function mergeInto(existingLocal, cloudState){
    var out = Object.assign({}, cloudState || {});
    Object.keys(existingLocal || {}).forEach(function(k){ out[k] = existingLocal[k]; });
    return out;
  }

  /* -------- Save / restore lifecycle -------- */
  function accountRequest(command) {
    var endpoint = 'lesson-progress';
    if (!command) return window.ngeLessonRequest(endpoint + '?lesson=' + encodeURIComponent(LESSON_PATH));
    return window.ngeLessonRequest(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ lesson: LESSON_PATH }, command)),
      keepalive: JSON.stringify(command).length < 20000
    });
  }

  function accountChanges(previous, next) {
    var changes = Object.create(null);
    Object.keys(next).forEach(function(key) {
      if (JSON.stringify(previous[key]) !== JSON.stringify(next[key])) changes[key] = next[key];
    });
    return { changes: changes, removed: Object.keys(previous).filter(function(key) {
      // Unmounted exercises (e.g. a different vocabulary tab) still have answers.
      return !Object.prototype.hasOwnProperty.call(next, key) && (key.startsWith('@lesson:') || !!resolve(key));
    }) };
  }

  function rememberPending() {
    if (!accountDirty || accountResetting) return;
    var patch = accountChanges(accountBaseline, snap());
    if (!Object.keys(patch.changes).length && !patch.removed.length) return;
    writeLocal({ generation: accountGeneration, patch: patch });
  }

  async function saveAccount() {
    if (!accountDirty || accountGeneration === null || accountSaving || accountResetting) return;
    accountSaving = true;
    accountDirty = false;
    var latest = snap();
    var patch = accountChanges(accountBaseline, latest);
    try {
      if (!Object.keys(patch.changes).length && !patch.removed.length) return;
      Object.assign(accountStored, patch.changes);
      patch.removed.forEach(function(key){ delete accountStored[key]; });
      writeLocal({ generation: accountGeneration, patch: patch });
      var result = await accountRequest(Object.assign({ generation: accountGeneration }, patch));
      if (result.status === 409) {
        accountDirty = false;
        accountResetting = true;
        localStorage.removeItem(KEY);
        location.reload();
        return;
      }
      if (!result.ok) throw new Error('Progress save failed');
      accountBaseline = latest;
      if (!accountDirty && JSON.stringify(readLocal()?.patch) === JSON.stringify(patch)) {
        try { localStorage.removeItem(KEY); } catch(e){}
      }
    } catch(e) {
      accountDirty = true;
    } finally {
      accountSaving = false;
      if (accountDirty && !accountResetting) {
        clearTimeout(saveT);
        saveT = setTimeout(saveAccount, 500);
      }
    }
  }

  function restoreDeferred(state) {
    // Tabbed trainers create their answer controls only when the learner opens a tab.
    var missing = new Set(Object.keys(state).filter(function(key) {
      return !key.startsWith('@lesson:') && !resolve(key);
    }));
    if (!missing.size) return;
    var scheduled = false;
    var observer = new MutationObserver(function(records) {
      if (scheduled || !records.some(function(record){ return record.addedNodes.length; })) return;
      scheduled = true;
      requestAnimationFrame(function(){
        scheduled = false;
        if (accountResetting) return observer.disconnect();
        missing.forEach(function(key){
          var el = resolve(key);
          if (!el) return;
          missing.delete(key);
          if (el === document.activeElement || !el.matches(SEL)) return;
          applyState({ [key]: state[key] });
          accountBaseline[key] = state[key];
        });
        if (!missing.size) observer.disconnect();
      });
    });
    observer.observe(document.body, { childList:true, subtree:true });
  }

  async function restoreAccount(initial) {
    try {
      var response = await accountRequest();
      if (!response.ok) throw new Error('Progress restore failed');
      var payload = await response.json();
      // A late-rendered blank exercise isn't a user edit.
      var edits = earlyInputs.size ? accountChanges(initial, snap()) : { changes: {} };
      Object.keys(edits.changes).forEach(function(k){ if (!earlyInputs.has(k)) delete edits.changes[k]; });
      earlyInputs.clear();
      var pending = readLocal();
      // A legacy writing pack fills fields from unscoped wb-* keys before
      // this script loads. Keep that cache intact, but never import it into
      // another student's account or resurrect it after an explicit reset.
      document.querySelectorAll('textarea[data-save]').forEach(function(field) {
        if (document.querySelector('[data-wc-target="' + CSS.escape(field.dataset.save) + '"]'))
          field.value = field.defaultValue;
      });
      applyState(payload.state);
      accountBaseline = snap();
      if (pending?.patch && (pending.generation === payload.generation || pending.generation === null && payload.generation === 0)) {
        applyState(pending.patch.changes);
        pending.patch.removed.forEach(function(key){
          var el = resolve(key);
          if (el) (payload.state[key]?.c || []).forEach(function(c){ el.classList.remove(c); });
        });
        accountDirty = true;
      }
      applyState(edits.changes);
      accountStored = Object.assign({}, payload.state, edits.changes);
      restoreDeferred(accountStored);
      accountGeneration = payload.generation;
      document.documentElement.dataset.progressReady = 'true';
      if (accountDirty) saveAccount();
    } catch(e) {
      if (!accountResetting) setTimeout(function(){ restoreAccount(initial); }, 1000);
    }
  }

  var saveT = null;
  function save(event){
    if (accountResetting) return;
    if (account) {
      if (accountResetting || event?.target?.closest('#lab-reset-btn, dialog, .speaking-bottom-dock, #local-lesson-room-tools')) return;
      if (event?.target instanceof Element) {
        var control = event.target.closest(SEL);
        if (control && (['input','change','drop'].includes(event.type) ||
            event.type === 'click' && !control.matches('input,textarea,select,[contenteditable]'))) {
          personalAnswers.delete(control);
        }
      }
      if (accountGeneration === null && event?.target instanceof Element) earlyInputs.add(pathOf(event.target));
      if (event?.type === 'click' && event.target.closest('button[data-tab],button[data-sub],button[data-m]') &&
          document.querySelector('.mech[id]') && accountGeneration !== null) {
        saveNow();
        setTimeout(function(){
          var state = {};
          document.querySelectorAll('.mech[id] :is(' + SEL + ')').forEach(function(el){
            var key = pathOf(el);
            if (accountStored[key]) state[key] = accountStored[key];
          });
          applyState(state);
        });
      }
      accountDirty = true;
      clearTimeout(saveT);
      saveT = setTimeout(saveAccount, 250);
      return;
    }
    clearTimeout(saveT);
    saveT = setTimeout(function(){
      writeLocal(snap());
      pushCloud(false);
    }, 350);
  }
  function saveNow(){
    if (accountResetting) return;
    clearTimeout(saveT);
    if (account) { rememberPending(); saveAccount(); return; }
    writeLocal(snap());
    pushCloud(true);
  }

  ['click','input','change','keyup','drop','pointerup'].forEach(function(ev){
    document.addEventListener(ev, save, true);
  });
  window.addEventListener('pagehide', saveNow);
  window.addEventListener('beforeunload', saveNow);
  document.addEventListener('visibilitychange', function(){
    if (document.visibilityState === 'hidden') saveNow();
  });
  window.addEventListener('blur', saveNow);

  /* v3 restore: local instant, then cloud merge if cloud has extra keys.
     Wait for `lab-ready` event OR MutationObserver-quiet 500ms — whichever fires first. */
  function restoreLocal(){
    var local = readLocal();
    if (local) applyState(local);
    return local;
  }

  function restoreCloud(localSnap){
    return pullCloud().then(function(row){
      if (!row || !row.state) return;
      var cloudState = row.state;
      /* Determine which paths are missing locally — fill only those.
         If path already exists locally, trust local (freshest interaction). */
      var patch = {};
      var localSnapKeys = localSnap ? Object.keys(localSnap) : [];
      var localSet = Object.create(null);
      localSnapKeys.forEach(function(k){ localSet[k] = 1; });
      Object.keys(cloudState).forEach(function(k){
        if (!localSet[k]) patch[k] = cloudState[k];
      });
      applyState(patch);
      /* Merge for future local writes */
      var merged = mergeInto(localSnap || {}, cloudState);
      writeLocal(merged);
    });
  }

  function whenLessonReady(cb){
    var fired = false;
    function go(){ if (fired) return; fired = true; cb(); }

    /* Signal 1: explicit lab-ready event fired by lesson scripts */
    document.addEventListener('lab-ready', go, { once: true });

    /* Signal 2: MutationObserver-quiet 500ms after DOMContentLoaded */
    var quietT = null;
    var mo = new MutationObserver(function(){
      clearTimeout(quietT);
      quietT = setTimeout(function(){
        try { mo.disconnect(); } catch(e){}
        go();
      }, 500);
    });
    try {
      mo.observe(document.body, { childList: true, subtree: true, attributes: true, characterData: false });
    } catch(e){}
    /* Prime the quiet timer even if no mutations happen */
    quietT = setTimeout(function(){
      try { mo.disconnect(); } catch(e){}
      go();
    }, 500);

    /* Safety cap: never wait longer than 4s */
    setTimeout(go, 4000);
  }

  function onReady(){
    if (localTeacher) addResetBtn();
    if (account) {
      addResetBtn();
      // Let other DOMContentLoaded handlers build exercises and assign section IDs first.
      setTimeout(function(){
        if (!accountDirty) accountBaseline = snap();
        restoreAccount(accountBaseline);
      }, 0);
      return;
    }
    whenLessonReady(function(){
      var localSnap = restoreLocal();
      if (!localTeacher) restoreCloud(localSnap);
      addResetBtn();
    });
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady);
  } else {
    onReady();
  }

  function addResetBtn(){
    if (document.getElementById('lab-reset-btn')) return;
    var btn = document.createElement('button');
    btn.id = 'lab-reset-btn';
    if (localTeacher) btn.dataset.accountReset = 'teacher';
    btn.type = 'button';
    btn.innerHTML = '↺ Reset progress';
    btn.title = 'Reset progress for this lesson';
    btn.style.cssText = [
      'position:fixed','bottom:18px','right:18px','z-index:9999',
      'background:#fff','color:#333','border:1.5px solid #999',
      'border-radius:30px','padding:8px 16px',
      'font-family:"JetBrains Mono",ui-monospace,monospace',
      'font-size:.72rem','font-weight:800','letter-spacing:.06em',
      'cursor:pointer','box-shadow:0 4px 14px rgba(0,0,0,.20)',
      'opacity:.85','transition:opacity .2s,transform .15s'
    ].join(';');
    btn.onmouseenter = function(){ btn.style.opacity = '1'; btn.style.transform = 'translateY(-2px)'; };
    btn.onmouseleave = function(){ btn.style.opacity = '.85'; btn.style.transform = 'translateY(0)'; };
    btn.onclick = function(){
      if (confirm(localTeacher ? "Reset your progress for this lesson? The student's saved answers will stay unchanged." :
          'Reset progress for this lesson?\n\n(All answers, transcripts and marked cards will be cleared.)')) {
        if (localTeacher) {
          accountResetting = true;
          clearTimeout(saveT);
          clearTimeout(cloudPushTimer);
          window.labLessonAdapter?.reset?.();
          window.labAnswerState?.reset?.();
          localStorage.removeItem(KEY);
          location.reload();
          return;
        }
        if (account) {
          accountResetting = true;
          accountDirty = false;
          clearTimeout(saveT);
          btn.disabled = true;
          accountRequest({ reset: true, generation: accountGeneration }).then(function(response){
            if (!response.ok) throw new Error('Progress reset failed');
            try {
              window.labLessonAdapter?.reset?.();
              window.labAnswerState?.reset?.();
              localStorage.removeItem(KEY);
              for (const key of Object.keys(localStorage)) {
                if (key.startsWith('lab-script:' + LESSON_PATH + ':')) localStorage.removeItem(key);
              }
            } catch (e) { console.warn('Could not clear local lesson cache', e); }
            location.reload();
          }).catch(function(){
            accountResetting = false;
            btn.disabled = false;
            alert('Could not clear answers. Please try again.');
          });
          return;
        }
        window.labLessonAdapter?.reset?.();
        try { localStorage.removeItem(KEY); } catch(e){}
        /* Wipe cloud row too — иначе через 500мс restoreCloud вернёт всё обратно */
        var roomId = getRoomId();
        if (roomId && !cloudDisabled) {
          initCloud().then(function(){
            if (!client) return;
            client.from('lab_state')
              .delete()
              .eq('room_id', roomId)
              .eq('lesson_path', LESSON_PATH)
              .then(function(){ location.reload(); })
              .catch(function(){ location.reload(); });
          });
        } else {
          location.reload();
        }
      }
    };
    if (account) {
      btn.textContent = 'Reset answers';
      btn.dataset.accountReset = 'true';
      document.documentElement.classList.add('local-student-lesson');
      // Older templates have unconfirmed reset buttons for individual exercises.
      function hideOldReset(root) {
        var buttons = root.matches('button') ? [root] : root.querySelectorAll('button');
        for (const control of buttons) {
          if (control.id === 'lab-reset-btn' || control.closest('dialog, .mcq-opts, .mc-opts, .choice-row')) continue;
          if (/^(?:[↺↻🔄]\s*)?(?:reset(?: all| progress)?|clear(?: all)?|сбросить(?: всё| ответы| прогресс)?|очистить ответы)$/iu.test(control.textContent.trim())) {
            control.style.setProperty('display', 'none', 'important');
          }
        }
      }
      hideOldReset(document.body);
      new MutationObserver(function(records){
        for (const record of records) for (const node of record.addedNodes) {
          if (node.nodeType === 1) hideOldReset(node);
        }
      }).observe(document.body, { childList:true, subtree:true });
      var transcriptObserver = new MutationObserver(function(){ save(); });
      document.querySelectorAll('.mic-transcript,.grader-transcript,[data-transcript],.transcript').forEach(function(el) {
        transcriptObserver.observe(el, {childList:true, subtree:true, characterData:true});
      });
    }
    document.body.appendChild(btn);
  }

  window.labPersist = {
    rememberPersonalAnswer: rememberPersonalAnswer,
    snap:    snap,
    save:    save,
    saveNow: saveNow,
    async flush() {
      if (!account) { saveNow(); return; }
      const deadline = Date.now() + 5000;
      while (accountGeneration === null || accountSaving || accountDirty) {
        if (accountResetting || Date.now() >= deadline) throw new Error('Progress pending');
        if (!accountSaving && accountGeneration !== null) await saveAccount();
        if (accountGeneration === null || accountSaving || accountDirty)
          await new Promise(resolve => setTimeout(resolve, 150));
      }
      if (accountResetting) throw new Error('Progress reset');
    },
    restore: function(){ var s = restoreLocal(); restoreCloud(s); },
    reset: function(){ if (account) return document.getElementById('lab-reset-btn')?.click(); window.labLessonAdapter?.reset?.(); try { localStorage.removeItem(KEY); } catch(e){} location.reload(); },
    key:     KEY,
    version: 3,
    cloudDisabled: function(){ return cloudDisabled; }
  };
})();
