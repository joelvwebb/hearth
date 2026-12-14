// Loads the browser scripts under Node with just enough of the app's `H` object.
const path = require('path');
global.H = global.H || {
  pd: s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c); },
  ymd: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  addDays: (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n),
  prefs: {},
};
module.exports = file => { require(path.join(__dirname, '..', 'web', 'js', file)); return global.H; };
