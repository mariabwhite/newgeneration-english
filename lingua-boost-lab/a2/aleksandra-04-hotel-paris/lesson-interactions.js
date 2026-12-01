/* Hôtel Léonie: exercise handlers shared by both lesson tabs. */
(function () {
  'use strict';
  const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const contractions = {"i'm":"i am", "you're":"you are", "we're":"we are", "they're":"they are", "he's":"he is", "she's":"she is", "it's":"it is", "that's":"that is", "what's":"what is", "where's":"where is", "don't":"do not", "doesn't":"does not", "isn't":"is not", "aren't":"are not", "can't":"cannot", "won't":"will not", "i'll":"i will", "i've":"i have"};
  function normalize(value) {
    return String(value || '').toLowerCase().replace(/[‘’`]/g, "'")
      .replace(/\b[a-z]+'[a-z]+\b/g, word => contractions[word] || word)
      .replace(/wi[\s-]?fi/g, 'wifi').replace(/café/g, 'cafe')
      .replace(/[.,!?;:"()]/g, '').replace(/\s+/g, ' ').trim();
  }
  const matches = (value, answer) => String(answer || '').split('|').some(option => normalize(option) === normalize(value));
  function result(element, ok, empty) {
    element.classList.toggle('ok', !empty && ok);
    element.classList.toggle('bad', !empty && !ok);
    element.setAttribute('aria-invalid', String(!ok));
  }
  function feedback(root, message) {
    let node = root.querySelector(':scope > .exercise-feedback');
    if (!node) {
      node = document.createElement('span');
      node.className = 'exercise-feedback';
      node.setAttribute('role', 'status');
      root.appendChild(node);
    }
    node.textContent = message;
  }
  function keyboardClick(node) {
    if (!/^(BUTTON|INPUT|SELECT|A)$/.test(node.tagName)) {
      node.tabIndex = 0;
      node.setAttribute('role', 'button');
      node.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); node.click(); }
      });
    }
  }

  // Keep the lesson's reproducible shuffle, without moving the placeholder.
  let seed = 42;
  all('.drill-q select').forEach(select => {
    const options = Array.from(select.options).slice(1);
    for (let i = options.length - 1; i > 0; i--) {
      seed = (seed * 9301 + 49297) % 233280;
      const j = Math.floor(seed / 233280 * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }
    options.forEach(option => select.appendChild(option));
  });
  // A Check button owns only the drill immediately preceding it.
  all('.drill-q select').forEach((select, index) => { select.dataset.lpKey = 'hotel-choice-' + index; });
  all('.btn-check').forEach(button => {
    const controls = [];
    let sibling = button.closest('.check-row').previousElementSibling;
    while (sibling && !sibling.matches('.sub-label, .check-row')) {
      controls.unshift(...all('.drill-q select, .tfns .row', sibling));
      if (sibling.matches('.drill-q')) controls.unshift(...all('select', sibling));
      sibling = sibling.previousElementSibling;
    }
    const fields = [...new Set(controls)];
    const score = button.parentElement.querySelector('.score-pill') || document.createElement('span');
    if (!score.parentElement) { score.className = 'score-pill'; button.before(score); }
    score.setAttribute('role', 'status');
    function check() {
      let right = 0, answered = 0;
      fields.forEach(field => {
        const isSelect = field.tagName === 'SELECT';
        const selected = isSelect ? field : field.querySelector('.btns .sel');
        const value = isSelect ? field.value : (selected && (selected.dataset.v || selected.textContent.trim())) || '';
        const expected = field.dataset.a || field.dataset.ans || (field.closest('[data-ans]') || {}).dataset?.ans;
        const ok = matches(value, expected);
        if (value) answered++;
        if (value && ok) right++;
        if (isSelect) result(field, ok, !value);
        else all('.btns button', field).forEach(node => result(node, ok, node !== selected));
      });
      score.textContent = right + ' / ' + fields.length;
      score.classList.toggle('done', fields.length > 0 && right === fields.length);
      feedback(button.parentElement, answered < fields.length ? 'Заполнено ' + answered + ' из ' + fields.length : (right === fields.length ? '✓ Всё верно' : 'Попробуйте исправить отмеченные ответы'));
    }
    button.addEventListener('click', check);
    fields.forEach(field => field.addEventListener('change', check));
    score.textContent = '0 / ' + fields.length;
    button.dataset.exerciseCount = String(fields.length);
  });
  all('.tfns .row').forEach(row => {
    all('.btns button', row).forEach(button => button.addEventListener('click', () => {
      all('.btns button', row).forEach(node => { node.classList.remove('sel', 'ok', 'bad'); node.setAttribute('aria-pressed', String(node === button)); });
      button.classList.add('sel');
      const answer = row.dataset.ans || row.querySelector('.btns button[data-a]')?.dataset.a;
      const ok = matches(button.dataset.v || button.textContent.trim(), answer);
      result(button, ok, false);
      feedback(row, ok ? '✓ Верно' : 'Попробуйте ещё раз');
    }));
  });

  // Both imported builder formats use the same state and one set of listeners.
  all('.builder, .scramble').forEach(container => {
    const scramble = container.classList.contains('scramble');
    const words = all('.word', container);
    const output = scramble ? container.parentElement.querySelector('.scramble-built') : container.querySelector('.output');
    const clear = container.querySelector('.clear, .reset, .scramble-reset');
    const check = container.querySelector('.check, .check-build');
    const answer = container.dataset.answer || container.dataset.ans || container.dataset.a;
    if (!output || !clear || !answer) return;
    let picks = [];
    function draw() {
      output.textContent = picks.length ? picks.map(index => words[index].textContent.trim()).join(' ').replace(/\s+([?.!,])/g, '$1') : '—';
      output.classList.remove('ok', 'bad');
      words.forEach((word, index) => word.classList.toggle('used', picks.includes(index)));
      feedback(container, '');
    }
    function validate() {
      const complete = picks.length === words.length;
      const ok = complete && matches(output.textContent, answer);
      result(output, ok, !picks.length);
      feedback(container, !complete ? 'Соберите предложение целиком' : ok ? '✓ Верно' : 'Порядок слов неверный — попробуйте ещё раз');
    }
    words.forEach((word, index) => {
      keyboardClick(word);
      word.addEventListener('click', () => {
        if (picks.includes(index)) return;
        picks.push(index); draw();
        if (scramble && picks.length === words.length) validate();
      });
    });
    clear.addEventListener('click', () => { picks = []; draw(); });
    if (check) check.addEventListener('click', validate);
    draw();
  });

  all('.pill-row[data-a]').forEach(row => {
    all('.pill-btn', row).forEach(button => button.addEventListener('click', () => {
      all('.pill-btn', row).forEach(node => { node.classList.remove('sel', 'ok', 'bad', 'dim'); node.setAttribute('aria-pressed', String(node === button)); });
      button.classList.add('sel');
      const ok = matches(button.textContent, row.dataset.a);
      result(button, ok, false);
      feedback(row.closest('.dict-q') || row, ok ? '✓ Верно' : 'Попробуйте другой вариант');
    }));
  });

  all('.dict-q input, .fix-row input').forEach((input, index) => {
    const row = input.closest('.dict-q, .fix-row');
    const answer = input.dataset.a || row.dataset.ans;
    if (!answer) return;
    row.classList.add('has-answer');
    input.dataset.lpKey = 'hotel-typed-' + index;
    function check() {
      const empty = !input.value.trim();
      const ok = matches(input.value, answer);
      result(input, ok, empty);
      feedback(row, empty ? 'Сначала введите ответ' : ok ? '✓ Верно' : 'Проверьте форму глагола и порядок слов');
    }
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'input-check'; button.textContent = 'Check';
    const actions = document.createElement('span');
    actions.className = 'answer-actions';
    actions.appendChild(button);
    const reveal = row.querySelector('.reveal');
    if (reveal) actions.appendChild(reveal);
    if (input.closest('.fix-input')) input.after(actions);
    else row.appendChild(actions);
    button.addEventListener('click', check);
    input.addEventListener('blur', check);
    input.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); check(); } });
    input.addEventListener('input', () => { input.classList.remove('ok', 'bad'); feedback(row, ''); });
    if (reveal) reveal.addEventListener('click', () => {
      const node = row.querySelector('.answer');
      if (!node) return;
      if (!node.textContent.trim()) node.textContent = answer.split('|')[0];
      node.classList.toggle('on');
      reveal.setAttribute('aria-expanded', String(node.classList.contains('on')));
    });
  });

  // Vocabulary and dictation audio retained from L3, rather than dead buttons.
  let audio = null;
  all('[data-audio]').forEach(button => {
    keyboardClick(button);
    button.setAttribute('aria-label', 'Play audio');
    button.addEventListener('click', () => {
      if (audio) audio.pause();
      all('[data-audio].playing').forEach(node => node.classList.remove('playing'));
      audio = new Audio('../aleksandra-03-the-call/assets/audio/' + button.dataset.audio + '.mp3');
      button.classList.add('playing');
      const finish = () => button.classList.remove('playing');
      audio.addEventListener('ended', finish);
      audio.addEventListener('error', () => { finish(); button.title = 'Audio unavailable — try again'; });
      audio.play().catch(() => { finish(); button.title = 'Audio unavailable — try again'; });
    });
  });
  all('#tab-tetradka .fc-card').forEach(card => card.addEventListener('click', event => {
    if (!event.target.closest('.play')) card.classList.toggle('flipped');
  }));

  const writing = document.getElementById('writing-nastya');
  const counter = document.getElementById('wc-value');
  if (writing && counter) {
    const count = () => { const n = writing.value.trim().split(/\s+/).filter(Boolean).length; counter.textContent = n; counter.style.color = n >= 60 && n <= 80 ? 'var(--ok)' : 'var(--muted)'; };
    writing.addEventListener('input', count); count();
  }
  const lightbox = document.getElementById('lb');
  if (lightbox) {
    all('.img-strip figure, .lesson-img, .scene-hero').forEach(figure => figure.addEventListener('click', () => {
      const image = figure.tagName === 'IMG' ? figure : figure.querySelector('img'), enlarged = document.getElementById('lb-img');
      if (image && enlarged) { enlarged.src = image.src; enlarged.alt = image.alt; lightbox.classList.add('open'); }
    }));
    lightbox.addEventListener('click', () => lightbox.classList.remove('open'));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') lightbox.classList.remove('open'); });
  }

  window.switchTab = function (key) {
    all('.tab-btn').forEach(button => { button.classList.toggle('active', button.dataset.tab === key); button.setAttribute('aria-selected', String(button.dataset.tab === key)); });
    all('.tab-panel').forEach(panel => panel.classList.toggle('active', panel.id === 'tab-' + key));
    const target = document.getElementById(location.hash.slice(1));
    if (target && target.closest('.tab-panel')?.id !== 'tab-' + key) history.replaceState(null, '', '#tab-' + key);
    window.scrollTo({top: 0, behavior: 'instant'});
  };
  function followHash() {
    let id; try { id = decodeURIComponent(location.hash.slice(1)); } catch (_) { return; }
    const target = document.getElementById(id), panel = target && target.closest('.tab-panel');
    if (!panel) return;
    window.switchTab(panel.id.replace('tab-', ''));
    target.scrollIntoView({block: 'start'});
  }
  window.addEventListener('hashchange', followHash);
  followHash();
  document.dispatchEvent(new Event('lab-ready'));
})();
