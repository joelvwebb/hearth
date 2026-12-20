/* Launch screen, phone app only: the Hearth mark draws itself, then the app fades in. HearthNative is set by the Android shell; the TV board is left out. */
(() => {
  if (!window.HearthNative || /[?&](tv|dream)=1/.test(location.search) || !window.HearthMark) return;
  const ms = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1500 : 3000;
  const d = document.createElement('div'); d.className = 'splash';
  d.innerHTML = HearthMark(true) + '<h1>Hearth</h1><p>Your family, in one place</p>';
  d.querySelectorAll('path[class^=r]').forEach(p => p.setAttribute('pathLength', '1'));   // lets CSS draw each arc from 0 to 100%
  document.documentElement.append(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 600); }, ms);
})();
