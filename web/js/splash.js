/* Launch screen: the Hearth mark draws itself, then the app fades in (3 s on the phone, 8 s on the TV board). HearthNative is set by the Android shell; the TV screen saver is left out. */
(() => {
  if (!window.HearthNative || /[?&]dream=1/.test(location.search) || !window.HearthMark) return;
  const ms = /[?&]tv=1/.test(location.search) ? 8000 : matchMedia('(prefers-reduced-motion:reduce)').matches ? 1500 : 3000;
  const d = document.createElement('div'); d.className = 'splash' + (/[?&]tv=1/.test(location.search) ? ' tv' : '');
  d.innerHTML = HearthMark(true) + '<h1>Hearth</h1><p>Your family, in one place</p>';
  d.querySelectorAll('path[class^=r]').forEach(p => p.setAttribute('pathLength', '1'));   // lets CSS draw each arc from 0 to 100%
  document.documentElement.append(d);
  setTimeout(() => { d.classList.add('out'); setTimeout(() => d.remove(), 600); }, ms);
})();
