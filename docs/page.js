{
const all = query => [...document.querySelectorAll(query)];

// Language. The page is written in Polish; each text carries its English next to it in data-en.
const texts = all('[data-en]').map(e => ({ e, pl: e.innerHTML, en: e.dataset.en }));
const pictures = all('[data-en-alt]').map(e => ({ e, pl: e.alt, en: e.dataset.enAlt }));
const labels = all('[data-en-label]').map(e => ({ e, pl: e.ariaLabel, en: e.dataset.enLabel }));
const button = document.getElementById('lang');
let language = 'pl';
const speak = to => {
  language = to;
  document.documentElement.lang = to;
  texts.forEach(t => t.e.innerHTML = t[to]);
  pictures.forEach(p => p.e.alt = p[to]);
  labels.forEach(l => l.e.ariaLabel = l[to]);
  const other = to === 'pl' ? ['English', 'Switch to English', 'en'] : ['Polski', 'Przełącz na polski', 'pl'];
  [button.textContent, button.ariaLabel, button.lang] = other;
};
let chosen = null;
try { chosen = localStorage.getItem('language'); } catch {}
if ((chosen || (navigator.language.startsWith('pl') ? 'pl' : 'en')) === 'en') speak('en');
button.addEventListener('click', () => {
  speak(language === 'pl' ? 'en' : 'pl');
  try { localStorage.setItem('language', language); } catch {}
});

// The film waits for the script, so that it stays still for people who asked for less motion or less data.
const film = document.querySelector('.film video'), play = document.getElementById('play');
const name = () => play.ariaLabel = film.paused ? { pl: 'Odtwórz film', en: 'Play the video' }[language] : { pl: 'Zatrzymaj film', en: 'Pause the video' }[language];
let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches && !navigator.connection?.saveData;
for (const event of ['play', 'pause']) film.addEventListener(event, () => { film.parentElement.classList.toggle('playing', !film.paused); name(); });
play.addEventListener('click', () => { wanted = film.paused; wanted ? film.play() : film.pause(); });
button.addEventListener('click', name);
new IntersectionObserver(([entry]) => entry.isIntersecting && wanted ? film.play().catch(() => {}) : film.pause()).observe(film);
name();

// What is where on the screen: a name lights up its place in the picture.
const spot = document.getElementById('spot'), parts = all('#parts button');
const light = part => {
  spot.classList.toggle('on', !!part);
  parts.forEach(p => { p.classList.toggle('on', p === part); p.ariaPressed = p === part; });
  if (part) part.dataset.at.split(',').forEach((v, i) => spot.style[['left', 'top', 'width', 'height'][i]] = v + '%');
};
light(null);
parts.forEach(part => {
  part.addEventListener('pointerenter', e => e.pointerType === 'mouse' && light(part));
  part.addEventListener('focus', () => part.matches(':focus-visible') && light(part));
  part.addEventListener('click', () => light(part));
});
document.getElementById('parts').addEventListener('pointerleave', e => e.pointerType === 'mouse' && light(null));

// Profiles: a column of the table is a profile. B goes to the next one, as in the game, while the section is in view.
const words = { 0: ['–', 'nie', 'no'], 1: ['', 'tak', 'yes'], 2: ['', 'tak, większe', 'yes, larger'] };
all('[data-row]').forEach(row => [...row.dataset.row].forEach(v => {
  const cell = row.insertCell(), mark = document.createElement('span'), word = document.createElement('span');
  mark.className = v === '0' ? 'none' : v === '2' ? 'dot big' : 'dot';
  mark.textContent = words[v][0];
  mark.ariaHidden = 'true';
  word.className = 'word';
  word.textContent = words[v][1];
  texts.push({ e: word, pl: words[v][1], en: words[v][2] });
  cell.append(mark, word);
}));
if (language === 'en') speak('en');
const heads = all('thead button'), shots = all('#screen img'), table = document.getElementById('table');
let profile = 0, near = false;
const pick = n => {
  profile = (n + heads.length) % heads.length;
  heads.forEach((h, i) => h.ariaPressed = i === profile);
  shots.forEach((s, i) => s.classList.toggle('on', i === profile));
  for (const row of table.rows) [...row.cells].forEach((c, i) => c.classList.toggle('now', i === profile + 1));
};
heads.forEach((h, i) => h.addEventListener('click', () => pick(i)));
pick(2); // the one that looks least like the picture above
new IntersectionObserver(([entry]) => near = entry.isIntersecting, { threshold: .3 }).observe(table);
addEventListener('keydown', e => {
  if (near && e.key.toLowerCase() === 'b' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat) pick(profile + 1);
});

// The newest versions, from the files the launcher updates from. Without them the versions written in the page stay.
const RELEASES = 'https://raw.githubusercontent.com/czarnabulka/ember-releases/main/';
const show = (name, value) => { if (/^\d+(\.\d+){1,3}$/.test(value)) all(`[data-${name}]`).forEach(e => e.textContent = value); };
const ask = file => fetch(RELEASES + file).then(r => r.json());
ask('launcher.json').then(({ version }) => {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return;
  show('launcher', version);
  all('[data-download]').forEach(a => a.href = `https://github.com/czarnabulka/ember-releases/raw/main/ember-launcher-${version}.exe`);
}).catch(() => {});
ask('latest.json').then(({ version, minecraft }) => { show('ember', version); show('minecraft', minecraft); }).catch(() => {});
}
