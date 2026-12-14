// Set the theme before first paint so there is no flash. TV boards default to dark; the screen saver is always dark.
try{const q=location.search,tv=/[?&]tv=1/.test(q),dream=/[?&]dream=1/.test(q);
const saved=JSON.parse(localStorage.getItem('hearth.prefs')||'{}').theme;const p=saved||(tv?'dark':'auto');
document.documentElement.dataset.theme=dream?'dark':p==='auto'?(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'):p}catch(e){}
