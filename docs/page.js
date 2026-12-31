{
const all = query => [...document.querySelectorAll(query)];

// Language. The page is written in Polish; each text carries its English next to it in data-en.
const texts = all('[data-en]').map(e => ({ e, pl: e.innerHTML, en: e.dataset.en }));
const pictures = all('[data-en-alt]').map(e => ({ e, pl: e.alt, en: e.dataset.enAlt }));
const button = document.getElementById('lang');
let language = 'pl';
const speak = to => {
  language = to;
  document.documentElement.lang = to;
  texts.forEach(t => t.e.innerHTML = t[to]);
  pictures.forEach(p => p.e.alt = p[to]);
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

// The bar gets a background once the page has moved.
const bar = document.getElementById('bar');
const moved = () => bar.classList.toggle('solid', scrollY > 40);
addEventListener('scroll', moved, { passive: true });
moved();

// Profiles: tabs, arrow keys, and B as in the game while the section is in view.
const tabs = all('[role=tab]'), shots = all('#screen img'), about = all('.about p'), panel = document.getElementById('screen');
let profile = 0, near = false;
const pick = (n, focus) => {
  profile = (n + tabs.length) % tabs.length;
  tabs.forEach((t, i) => { t.ariaSelected = i === profile; t.tabIndex = i === profile ? 0 : -1; });
  shots.forEach((s, i) => s.classList.toggle('on', i === profile));
  about.forEach((a, i) => a.classList.toggle('on', i === profile));
  panel.setAttribute('aria-labelledby', tabs[profile].id);
  if (focus) tabs[profile].focus();
};
tabs.forEach((t, i) => {
  t.addEventListener('click', () => pick(i));
  t.addEventListener('keydown', e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) { e.preventDefault(); pick(profile + step, true); }
  });
});
const watch = new IntersectionObserver(([entry]) => near = entry.isIntersecting, { threshold: .3 });
watch.observe(panel);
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
