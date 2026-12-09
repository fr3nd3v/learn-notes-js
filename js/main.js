const notes = {
  C: 'До', Db: 'Ре♭', D: 'Ре', Eb: 'Ми♭', E: 'Ми', F: 'Фа',
  Gb: 'Соль♭', G: 'Соль', Ab: 'Ля♭', A: 'Ля', Bb: 'Си♭', B: 'Си',
};
const lessons = [
  { id: 'basics', name: 'Первые ноты', description: 'До, ре, ми, фа и соль', pool: ['C', 'D', 'E', 'F', 'G'], mode: 'read' },
  { id: 'staff', name: 'Ноты с бемолями', description: 'Знаки на нотном стане', pool: ['Db', 'Eb', 'Gb', 'Ab', 'Bb', 'A', 'B'], mode: 'read' },
  { id: 'ear', name: 'На слух', description: 'Сначала послушай пример, затем угадай ноту', pool: ['C', 'D', 'E', 'F', 'G', 'A', 'B'], mode: 'listen' },
];
const size = 5;
const storageKey = 'notka-progress-v1';
const defaults = { xp: 0, streak: 0, lastDay: '', best: {} };
const byId = (id) => document.getElementById(id);
let progress = defaults;
let round;
let audio;

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved && Number.isSafeInteger(saved.xp) && saved.xp >= 0 && Number.isSafeInteger(saved.streak)
      && saved.streak >= 0 && typeof saved.lastDay === 'string' && saved.best && typeof saved.best === 'object') {
    progress = saved;
  }
} catch {}

function localDay(offset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].join('-');
}

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

function view(id) {
  for (const name of ['lessons', 'quiz', 'result']) byId(name).hidden = name !== id;
}

function stopAudio() {
  audio?.pause();
  audio = undefined;
}

async function play(note) {
  stopAudio();
  byId('audio-status').textContent = '';
  const player = new Audio(new URL(`../notes/${note}.mp3`, import.meta.url));
  audio = player;
  try {
    await player.play();
  } catch {
    if (audio === player) byId('audio-status').textContent = 'Не удалось воспроизвести звук. Попробуй ещё раз.';
  }
}

function button(label, className = '') {
  const item = document.createElement('button');
  item.type = 'button';
  item.className = className;
  item.textContent = label;
  return item;
}

function renderStats() {
  const active = progress.lastDay === localDay() || progress.lastDay === localDay(-1);
  byId('xp').textContent = `${progress.xp} XP`;
  byId('streak').textContent = `Серия: ${active ? progress.streak : 0}`;
}

function home(focus = false) {
  stopAudio();
  round = undefined;
  renderStats();
  byId('lesson-list').replaceChildren(...lessons.map((lesson) => {
    const item = button('', 'lesson');
    const title = document.createElement('strong');
    title.textContent = lesson.name;
    const detail = document.createElement('span');
    const best = progress.best[lesson.id];
    detail.textContent = Number.isInteger(best) ? `${lesson.description} · Рекорд: ${best}/${size}` : lesson.description;
    item.append(title, detail);
    item.addEventListener('click', () => start(lesson));
    return item;
  }));
  view('lessons');
  if (focus) byId('lesson-list').querySelector('button').focus();
}

function start(lesson) {
  round = { lesson, questions: shuffle(lesson.pool).slice(0, size), index: 0, correct: 0, mistakes: [], answered: false };
  view('quiz');
  question();
}

function question() {
  stopAudio();
  round.answered = false;
  const { lesson, questions, index } = round;
  const target = questions[index];
  const options = shuffle([target, ...shuffle(lesson.pool.filter((note) => note !== target)).slice(0, 3)]);
  const listening = lesson.mode === 'listen';
  byId('progress').value = index;
  byId('count').textContent = `${index + 1} / ${size}`;
  byId('lesson-name').textContent = lesson.name;
  byId('question').textContent = listening ? 'Какая нота звучит?' : 'Какая это нота?';
  byId('note-image').hidden = listening;
  if (!listening) byId('note-image').src = new URL(`../img/${target}note.png`, import.meta.url);
  byId('listen').hidden = !listening;
  byId('audio-status').textContent = '';
  byId('feedback').hidden = true;
  byId('feedback-text').textContent = '';
  const controls = options.map((note) => {
    const item = button(notes[note], 'answer');
    item.dataset.note = note;
    item.setAttribute('aria-label', notes[note]);
    item.addEventListener('click', () => answer(note));
    return item;
  });
  if (listening) {
    for (const item of controls) item.disabled = true;
  }
  byId('answers').replaceChildren(...controls);
  if (listening) {
    const reference = button('Сравнить с нотой До', 'reference');
    reference.addEventListener('click', () => void play('C'));
    byId('answers').append(reference);
  }
  byId('question').focus();
}

function answer(note) {
  if (!round || round.answered) return;
  const target = round.questions[round.index];
  round.answered = true;
  for (const choice of byId('answers').querySelectorAll('[data-note]')) {
    choice.disabled = true;
    if (choice.dataset.note === target) choice.classList.add('correct');
    else if (choice.dataset.note === note) choice.classList.add('incorrect');
  }
  if (target === note) round.correct++;
  else round.mistakes.push(target);
  byId('progress').value = round.index + 1;
  byId('feedback').hidden = false;
  byId('feedback-text').textContent = target === note ? 'Верно!' : `Правильный ответ: ${notes[target]}.`;
  byId('next').textContent = round.index + 1 === size ? 'Результат' : 'Дальше';
  byId('next').focus();
}

function finish() {
  stopAudio();
  const day = localDay();
  const earned = round.correct * 10;
  progress = {
    xp: progress.xp + earned,
    streak: progress.lastDay === day ? progress.streak : (progress.lastDay === localDay(-1) ? progress.streak + 1 : 1),
    lastDay: day,
    best: { ...progress.best, [round.lesson.id]: Math.max(progress.best[round.lesson.id] || 0, round.correct) },
  };
  try { localStorage.setItem(storageKey, JSON.stringify(progress)); } catch {}
  renderStats();
  byId('result-score').textContent = `${round.correct} из ${size} правильных ответов · +${earned} XP`;
  byId('review').hidden = !round.mistakes.length;
  byId('mistakes').replaceChildren(...round.mistakes.map((note) => {
    const item = document.createElement('li');
    const replay = button(`Послушать: ${notes[note]}`);
    replay.addEventListener('click', () => void play(note));
    item.append(replay);
    return item;
  }));
  view('result');
  byId('result-title').focus();
}

byId('home').addEventListener('click', () => home(true));
byId('finish').addEventListener('click', () => home(true));
byId('repeat').addEventListener('click', () => start(round.lesson));
byId('listen').addEventListener('click', () => {
  for (const choice of byId('answers').querySelectorAll('[data-note]')) choice.disabled = round.answered;
  void play(round.questions[round.index]);
});
byId('next').addEventListener('click', () => {
  if (!round?.answered) return;
  round.index++;
  if (round.index === size) finish();
  else question();
});
home();
