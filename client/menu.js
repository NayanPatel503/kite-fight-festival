import { LINES, TYPES, USUAL_LINE, typeIndex } from '../shared/gear.js';
import { STAGES, multiplayerPlace } from '../shared/stages.js';
import { DESIGNS, thumbnail } from './designs.js';

const el = (id) => document.getElementById(id);
const make = (tag, props, ...inside) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...inside);
  return node;
};
const saved = (key, count, usual) => {
  const value = Number(localStorage.getItem(key) ?? usual);
  return Number.isInteger(value) && value >= 0 && value < count ? value : usual;
};

// How many stages are open: the first, and one more for each one cleared.
export const openStages = (cleared) => Math.min(STAGES.length, cleared + 1);
const clearedStages = () => Number(localStorage.getItem('cleared')) || 0;

// A stage is worth 3 stars if I lost no kite in it.
export const starsFor = (lost) => (lost === 0 ? 3 : lost <= 2 ? 2 : 1);
export const starText = (stars) => '★'.repeat(stars) + '☆'.repeat(3 - stars);
const savedStars = () => JSON.parse(localStorage.getItem('stars') ?? '[]');

// Bits of kite paper coming down.
export function throwConfetti(into) {
  into.replaceChildren(...Array.from({ length: 22 }, () => {
    const bit = make('i', {});
    const { style } = bit;
    style.left = `${Math.random() * 100}%`;
    style.background = ['#ffc53d', '#e8447f', '#19a598', '#fff5e6', '#ff7a45'][Math.floor(Math.random() * 5)];
    style.animationDelay = `${Math.random() * 1.6}s`;
    style.animationDuration = `${1.8 + Math.random() * 1.6}s`;
    return bit;
  }));
}

const PAGES = ['home', 'stages', 'kit'];

// The screens before flying. `onFly` gets the mode, the stage, and what the player picked.
export function createMenu({ onFly, onLook }) {
  let mode = 'festival';
  let stage = 0;

  function show(page, problem = '') {
    el('start').hidden = false;
    for (const id of PAGES) el(id).hidden = id !== page;
    for (const id of ['problem', 'kit-problem']) {
      el(id).hidden = !problem;
      el(id).textContent = problem;
    }
    el('play').disabled = false;
    if (page === 'stages') listStages();
    el('start').scrollTop = 0;
    onLook(page !== 'kit' ? STAGES[0] : mode === 'festival' ? STAGES[stage] : multiplayerPlace);
  }

  function listStages() {
    const stars = savedStars();
    el('stage-list').replaceChildren(...STAGES.map(({ name, photo, target }, i) => {
      const open = i < openStages(clearedStages());
      const now = open && i === clearedStages(); // the one to clear next
      const button = make('button', { type: 'button', disabled: !open, className: now ? 'now' : '' },
        make('b', { textContent: `${i + 1}. ${name}` }),
        make('span', { textContent: open ? `Cut ${target} kites` : '🔒 Locked' }));
      if (i < clearedStages()) {
        const won = make('span', { className: 'stars', textContent: starText(stars[i] ?? 1) });
        won.setAttribute('role', 'img');
        won.setAttribute('aria-label', `Cleared, ${stars[i] ?? 1} of 3 stars`);
        button.append(won);
      }
      if (now) button.append(make('span', { className: 'go', textContent: 'Play' }));
      button.style.backgroundImage = `linear-gradient(#0000, #12202ee0), url(/photos/${photo}-small.webp)`;
      button.addEventListener('click', () => {
        stage = i;
        show('kit');
      });
      return button;
    }));
  }

  const choice = (group, value, checked, name, ...inside) => {
    const radio = make('input', { type: 'radio', name: group, value, checked });
    radio.setAttribute('aria-label', name);
    return make('label', { title: name }, radio, ...inside);
  };
  const design = saved('design', DESIGNS.length, 0);
  el('designs').append(...TYPES.flatMap((type, t) => [
    make('p', {}, make('b', { textContent: type.name }), ` ${type.about}`),
    make('div', { className: 'kites' }, ...DESIGNS.flatMap(({ name }, i) => (
      typeIndex(i) === t ? [choice('design', i, i === design, name, thumbnail(i))] : []))),
  ]));
  const line = saved('line', LINES.length, USUAL_LINE);
  el('lines').append(...LINES.map(({ name, about, colour }, i) => {
    const spool = make('i', { className: 'spool' });
    spool.style.background = colour;
    return choice('line', i, i === line, name, spool, make('span', {}, make('b', { textContent: name }), ` ${about}`));
  }));

  // The picked kite, large, and how it flies with the picked string.
  function showPicked() {
    const picked = new FormData(el('start'));
    const [i, string] = [Number(picked.get('design')), LINES[Number(picked.get('line'))]];
    const type = TYPES[typeIndex(i)];
    for (const id of ['picked-kite', 'my-kite']) el(id).replaceChildren(thumbnail(i));
    el('picked-name').textContent = `${DESIGNS[i].name} · ${type.name}`;
    const facts = { Speed: type.speed / 1.2, Cutting: (type.cut * string.cut) / 1.65, Strength: (type.guard * string.guard) / 1.95 };
    el('picked-facts').replaceChildren(...Object.entries(facts).flatMap(([name, part]) => {
      const bar = make('i', {});
      bar.style.width = `${part * 100}%`;
      return [make('dt', { textContent: name }), make('dd', {}, bar)];
    }));
  }
  el('kit').addEventListener('change', showPicked);
  showPicked();

  el('name').value = localStorage.getItem('name') ?? '';
  for (const back of document.querySelectorAll('#start .back')) {
    back.addEventListener('click', () => show(back.closest('#kit') && mode === 'festival' ? 'stages' : 'home'));
  }

  const fly = () => {
    const picked = new FormData(el('start'));
    const options = { name: el('name').value.trim(), design: Number(picked.get('design')), line: Number(picked.get('line')) };
    for (const [key, value] of Object.entries(options)) localStorage.setItem(key, value);
    el('play').disabled = true;
    onFly(mode, stage, options);
  };
  el('start').addEventListener('submit', (e) => {
    e.preventDefault();
    if (el('home').hidden) return fly();
    mode = e.submitter?.value ?? 'festival';
    show(mode === 'festival' ? 'stages' : 'kit');
  });

  return {
    show,
    hide() { el('start').hidden = true; },
    // Remembers a cleared stage and moves on to the next. False if that was the last.
    cleared(done, won) {
      const stars = savedStars();
      stars[done] = Math.max(stars[done] ?? 0, won);
      localStorage.setItem('stars', JSON.stringify(stars));
      localStorage.setItem('cleared', Math.max(clearedStages(), done + 1));
      stage = Math.min(done + 1, STAGES.length - 1);
      return done + 1 < STAGES.length;
    },
    fly,
  };
}
