"""Strip all visible Russian from Smart Cities lesson — translate to English in-place."""
import re, sys
sys.stdout.reconfigure(encoding='utf-8')
PATH = 'index.html'

REPLACEMENTS = [
    # Vocab glosses (10)
    ('настоятельно просить, призывать', 'strongly urge, press somebody to act'),
    ('омбудсмен, независимый проверяющий', 'ombudsman — independent complaints officer'),
    ('совет (городской), совет организации', 'council (city or organisation)'),
    ('отказаться от участия, выйти из', 'choose not to take part, opt out of'),
    ('заверять, уверять (кого-то, что всё хорошо)', 'firmly assure (sb that sth is true)'),
    ('искренне, по-настоящему', 'genuinely, in a real, honest way'),
    ('слежка, наблюдение (камерами и т.п.)', 'surveillance — watching people (cameras etc.)'),
    ('нехотя признавать (факт), уступать', 'admit reluctantly, concede a point'),
    ('вообще никакой (усиление &laquo;no&raquo;)', 'at all (strengthens no / none / nothing)'),
    ('признать (факт), подтвердить получение', 'acknowledge openly, confirm receipt'),

    # Badges — remove duplicate "NEW NEW · для проверки · middot" artefact
    ('NEW NEW &middot; для проверки &middot; middot; ', ''),

    # Section intro
    ('Rostislav, 10 drills по методическому конспекту: каждый работает с <strong>отдельной зоной</strong> косвенной речи (отмена backshift, модалы, pattern-управление, вопросы, deictic shift, императивы, mandative subjunctive, пассив, семантика, типовые ошибки). Разные форматы ввода: toggle-чипы, dropdown, тип-инпут, scramble-fix, 3-box rewrite, ladder ✗→✓. В конце &mdash; интерактивный чек-лист 8 пунктов для self-audit.',
     'Rostislav, 10 drills covering the C1 reported-speech map. Each drill targets <strong>one specific zone</strong>: backshift exceptions, modals, pattern management, reported questions, deictic shifts, imperatives, mandative subjunctive, passive reporting, verb semantics and typical errors. Mixed input formats — toggle chips, dropdown, type-in, scramble-fix, three-box rewrite, ✗→✓ ladder. Closes with an interactive 8-point self-audit checklist.'),

    # G1 rule + instruction
    ('<strong>Правило.</strong> Backshift <strong>не</strong> нужен когда: (a) reporter сам говорит сейчас (<em>she says</em>), (b) репорт в тот же день (<em>told me today</em>), (c) вечная истина (<em>water boils at 100&deg;C</em>), (d) counterfactual в if-clause, (e) после <em>wish / it\'s time</em> форма уже past &mdash; дальше не идёт, (f) модалы без past-формы (<em>would, could, might, should, ought to, used to</em>).',
     '<strong>Rule.</strong> Backshift is <strong>not</strong> needed when: (a) the reporter is speaking now (<em>she says</em>); (b) the report happens on the same day (<em>told me today</em>); (c) it\'s a universal truth (<em>water boils at 100&deg;C</em>); (d) counterfactual in an if-clause; (e) after <em>wish / it\'s time</em> the verb is already past — no further shift; (f) modals without a past form (<em>would, could, might, should, ought to, used to</em>).'),
    ('Для каждого предложения выбери <strong>SHIFT</strong> (нужен backshift) или <strong>NO-SHIFT</strong> (оставляем как есть). Нажимаешь &laquo;Check&raquo; &mdash; видишь, где ошибка и причину.',
     'For each sentence pick <strong>SHIFT</strong> (backshift needed) or <strong>NO-SHIFT</strong> (leave it as is). Press Check to see any error and the reason.'),

    # G2 map
    ('<strong>Карта.</strong> must(obligation) &rarr; had to &middot; must(deduction) &rarr; must &middot; mustn\'t &rarr; mustn\'t &middot; needn\'t &rarr; didn\'t need to / didn\'t have to &middot; can(ability) &rarr; could &middot; can(permission) &rarr; could / might &middot; may(possibility) &rarr; might &middot; should/would/might/could + have + V3 &rarr; не меняются.',
     '<strong>Map.</strong> must(obligation) &rarr; had to &middot; must(deduction) &rarr; must &middot; mustn\'t &rarr; mustn\'t &middot; needn\'t &rarr; didn\'t need to / didn\'t have to &middot; can(ability) &rarr; could &middot; can(permission) &rarr; could / might &middot; may(possibility) &rarr; might &middot; should / would / might / could + have + V3 &rarr; no change.'),

    # G3 patterns
    ('<strong>Паттерны.</strong>', '<strong>Patterns.</strong>'),

    # G4 rule
    ('<strong>Правило.</strong> В embedded (indirect) вопросе &mdash; <strong>statement order</strong>, никакой <em>do/does/did</em>, никакой инверсии. <em>Yes/no</em> &rarr; <em>if / whether</em>. Перед <em>or not</em> и перед <em>to-inf</em> &mdash; только <em>whether</em>.',
     '<strong>Rule.</strong> In an embedded (indirect) question &mdash; <strong>statement order</strong>, no <em>do/does/did</em>, no inversion. <em>Yes/no</em> &rarr; <em>if / whether</em>. Before <em>or not</em> and before a <em>to-inf</em> &mdash; only <em>whether</em>.'),

    # G5 map + instruction
    ('<strong>Карта.</strong> now &rarr; then / at that moment &middot; today &rarr; that day &middot; yesterday &rarr; the day before / the previous day &middot; tomorrow &rarr; the next / following day &middot; this/these &rarr; that/those &middot; here &rarr; there &middot; ago &rarr; before / previously &middot; come &rarr; go.',
     '<strong>Map.</strong> now &rarr; then / at that moment &middot; today &rarr; that day &middot; yesterday &rarr; the day before / the previous day &middot; tomorrow &rarr; the next / following day &middot; this/these &rarr; that/those &middot; here &rarr; there &middot; ago &rarr; before / previously &middot; come &rarr; go.'),
    ('На прошлой неделе Rostislav говорил с мэром, сегодня пересказывает коллеге. Заполни пропуски shifted формами. Регистр не важен, знаки препинания можно опустить.',
     'Last week Rostislav spoke with the mayor; today he is passing the message on to a colleague. Fill the gaps with the shifted forms. Case does not matter; punctuation can be omitted.'),

    # G6 frame
    ('<strong>Рамка.</strong> Imperative &rarr; <em>told / asked / warned + sb + (not) to-inf</em>. <em>Let\'s &rarr; suggested + V-ing / suggested (that) we (should)...</em>. <em>Shall I / Shall we</em> &rarr;',
     '<strong>Frame.</strong> Imperative &rarr; <em>told / asked / warned + sb + (not) to-inf</em>. <em>Let\'s &rarr; suggested + V-ing / suggested (that) we (should)…</em>. <em>Shall I / Shall we</em> &rarr;'),

    # G7 triggers
    ('<strong>Триггеры.</strong> Глаголы:', '<strong>Triggers.</strong> Verbs:'),
    ('существительные:', 'nouns:'),
    ('прилагательные (+ that):', 'adjectives (+ that):'),
    ('Форма: that + S + bare V (не takes, не signs). Отрицание: that + S + not + bare (НЕ shouldn\'t, НЕ doesn\'t). Пассив: that + S + be + V3.',
     'Form: that + S + bare V (NOT takes, NOT signs). Negation: that + S + not + bare (NOT shouldn\'t, NOT doesn\'t). Passive: that + S + be + V3.'),
    ('Введи только <strong>bare-form</strong> нужного глагола — одно слово (или <em>not + V</em>). Регистр не важен.',
     'Type only the <strong>bare form</strong> of the verb — one word (or <em>not + V</em>). Case does not matter.'),
    ('(пассив: be + V3)', '(passive: be + V3)'),

    # G8 three patterns + instruction
    ('<strong>Три паттерна.</strong>', '<strong>Three patterns.</strong>'),
    ('На каждый факт напиши <strong>три</strong> версии в трёх паттернах. Reveal откроет образцы.',
     'For each fact, write <strong>three</strong> versions in all three patterns. Reveal shows the models.'),

    # G9 scale
    ('<strong>Шкала.</strong>', '<strong>Scale.</strong>'),

    # G10 "what we're breaking" + instruction
    ('<strong>Что мы ломаем.</strong>', '<strong>What we are breaking.</strong>'),
    ('суbjunctive (НЕ <em>takes</em>, НЕ <em>doesn\'t come</em>), повторение that.', 'subjunctive (NOT <em>takes</em>, NOT <em>doesn\'t come</em>), repeated that.'),
    ('mandative subjunctive (НЕ <em>takes</em>, НЕ <em>doesn\'t come</em>), повторение that.',
     'mandative subjunctive (NOT <em>takes</em>, NOT <em>doesn\'t come</em>), repeated that.'),
    ('Введи правильную версию целиком. Знаки препинания можно опустить.',
     'Type the whole corrected sentence. Punctuation can be omitted.'),

    # Self-audit section intro + 8 checkpoints
    ('Rostislav, возьми <strong>любое</strong> отчётное предложение из s00 (своё, не из модели) и прогони его через 8 чек-боксов. Если по какому-то пункту <em>no</em> &mdash; перепиши и запусти ещё раз.',
     'Rostislav, take <strong>any one</strong> reported sentence from s00 (your own, not the model) and run it through the 8 checkpoints. If any point reads <em>NO</em> — rewrite and run again.'),
    ('8 contrôle points', '8 checkpoints'),
    ('<strong>Backshift.</strong> Нужен ли вообще? Если это <em>truth</em>, <em>counterfactual</em>, или модал без past-формы &mdash; <em>не</em> сдвигаем.',
     '<strong>Backshift.</strong> Is it needed at all? If this is a <em>truth</em>, a <em>counterfactual</em>, or a modal with no past form &mdash; do <em>not</em> shift.'),
    ('<strong>Reporting verb.</strong> Подобран по семантике? <em>Threaten / vow / concede / allege</em> &mdash; не каждый случай <em>said</em>.',
     '<strong>Reporting verb.</strong> Chosen by meaning? <em>Threaten / vow / concede / allege</em> &mdash; not every case is <em>said</em>.'),
    ('<strong>Pattern.</strong> Верное управление: <em>to-inf / -ing / that / prep + -ing / sb + to-inf</em>?',
     '<strong>Pattern.</strong> Correct complementation: <em>to-inf / -ing / that / prep + -ing / sb + to-inf</em>?'),
    ('<strong>Deictic shift.</strong> <em>now &rarr; then</em>, <em>today &rarr; that day</em>, <em>here &rarr; there</em> &mdash; консистентно со временем и местом репортажа?',
     '<strong>Deictic shift.</strong> <em>now &rarr; then</em>, <em>today &rarr; that day</em>, <em>here &rarr; there</em> &mdash; consistent with the time and place of the report?'),
    ('<strong>Вопросы.</strong> Убрана инверсия, снято <em>do</em>-support, добавлено <em>if / whether</em>?',
     '<strong>Questions.</strong> Inversion removed, <em>do</em>-support dropped, <em>if / whether</em> added?'),
    ('<strong>Императив.</strong> <em>to-inf</em> или <em>not to-inf</em> (с объектом перед)?',
     '<strong>Imperative.</strong> <em>to-inf</em> or <em>not to-inf</em> (object before the infinitive)?'),
    ('<strong>Mandative subjunctive.</strong> После <em>suggest / demand / recommend / insist / essential / vital / imperative</em> &mdash; <em>bare V</em> (не <em>takes</em>, не <em>should take</em>)?',
     '<strong>Mandative subjunctive.</strong> After <em>suggest / demand / recommend / insist / essential / vital / imperative</em> &mdash; <em>bare V</em> (NOT <em>takes</em>, NOT <em>should take</em>)?'),
    ('<strong>That-omission.</strong> Соответствует регистру: разговорно (<em>say / think / know / believe</em>) &mdash; можно опустить; формально (<em>reply / announce / protest / argue</em>) &mdash; оставляем.',
     '<strong>That-omission.</strong> Fits the register: informal (<em>say / think / know / believe</em>) &mdash; can be dropped; formal (<em>reply / announce / protest / argue</em>) &mdash; keep it.'),
    ('<strong>Правило победы.</strong> 8/8 на одном предложении &mdash; переходи к следующему. Если 6/8 или ниже &mdash; просмотри тот конкретный раздел конспекта (G-номер &equiv; sec-номер в конспекте), только потом пробуй снова.',
     '<strong>Winning rule.</strong> 8/8 on one sentence &mdash; move on. If 6/8 or lower &mdash; review that specific G-section first, then try again.'),

    # Section subtitle for h2 that already got partial fix
    ('<em>10 разноплановых активностей по конспекту C1</em>', '<em>10 varied drills · one C1 reported-speech zone each</em>'),
]

with open(PATH, 'r', encoding='utf-8') as f:
    html = f.read()

changes = 0
for ru, en in REPLACEMENTS:
    if ru in html:
        html = html.replace(ru, en)
        changes += 1
        print(f'OK · {ru[:60]!r}', flush=True)
    else:
        print(f'SKIP · not found · {ru[:60]!r}', flush=True)

with open(PATH, 'w', encoding='utf-8') as f:
    f.write(html)

# Final audit
import re
cyr = re.compile(r'[а-яА-ЯёЁ]+')
with open(PATH, 'r', encoding='utf-8') as f:
    remaining = []
    for i, line in enumerate(f, 1):
        if cyr.search(line):
            s = line.strip()
            if not (s.startswith('<!--') or s.startswith('/*')):
                remaining.append((i, s[:160]))
print(f'\nApplied {changes}/{len(REPLACEMENTS)} replacements.')
print(f'Visible cyrillic lines remaining: {len(remaining)}')
for i, s in remaining[:15]:
    print(f'  L{i}: {s}')
