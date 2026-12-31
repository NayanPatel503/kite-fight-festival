import { LIMITS, MINUTES, STAGES } from '../shared/stages.js';

const el = (id) => document.getElementById(id);
const make = (tag, props, ...inside) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...inside);
  return node;
};
const FIELDS = {
  target: { label: 'Kites to cut' },
  rivals: { label: 'Rivals' },
  skill: { label: 'Rival skill', step: 0.01, show: (value) => `${Math.round(value * 100)}%` },
  wind: { label: 'Wind', step: 0.1, show: (value) => `${Math.round(value * 100)}%` },
};
let password;

async function ask(body) {
  const res = await fetch('/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const answer = await res.json();
  if (!res.ok) throw new Error(answer.problem);
  return answer;
}

function field(photo, key, value) {
  const { label, step = 1, show } = FIELDS[key];
  const { min, max } = LIMITS[key];
  const input = make('input', { type: show ? 'range' : 'number', name: `${photo} ${key}`, min, max, step, value, required: true });
  const output = make('output', { textContent: show?.(value) ?? '' });
  if (show) input.addEventListener('input', () => { output.textContent = show(input.value); });
  return make('label', {}, label, output, input);
}

function fill({ multiplayer, minutes, stages }) {
  Object.assign(el('minutes'), { ...MINUTES, value: minutes });
  el('views').replaceChildren(...STAGES.map(({ name, photo }) => make('label', {},
    make('input', { type: 'radio', name: 'multiplayer', value: photo, checked: photo === multiplayer }),
    make('img', { src: `/photos/${photo}-small.webp`, alt: '' }), make('span', { textContent: name }))));
  el('stages').replaceChildren(...STAGES.map(({ name, photo }, i) => make('div', { className: 'stage' },
    make('h3', { textContent: `${i + 1}. ${name}` }), ...Object.keys(FIELDS).map((key) => field(photo, key, stages[photo][key])))));
}

el('login').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    fill(await ask({ password: el('password').value }));
    password = el('password').value;
    el('login').hidden = true;
    el('settings-form').hidden = false;
  } catch (error) {
    el('login-says').textContent = error.message;
  }
});

el('settings-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = new FormData(el('settings-form'));
  const stages = Object.fromEntries(STAGES.map(({ photo }) => [photo, Object.fromEntries(Object.keys(FIELDS).map((key) => [key, Number(form.get(`${photo} ${key}`))]))]));
  const newPassword = el('new-password').value;
  try {
    await ask({ password, newPassword, settings: { multiplayer: form.get('multiplayer'), minutes: Number(form.get('minutes')), stages } });
    if (newPassword) password = newPassword;
    el('new-password').value = '';
    el('says').textContent = 'Saved. New games and new rounds use these settings.';
  } catch (error) {
    el('says').textContent = error.message;
  }
});
el('settings-form').addEventListener('input', () => { el('says').textContent = ''; });
