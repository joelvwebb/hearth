/* Holidays and the church year.
   Church dates come from the 1662 Book of Common Prayer: its Calendar, its Table of all the Feasts, its rules for the moveable feasts,
   and its Table of Vigils, Fasts and Days of Abstinence. Nothing is stored: each day's observances are worked out when needed. */
(() => {
const pad = n => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;
const at = (y, m, d) => new Date(y, m - 1, d);
const addD = (dt, n) => new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + n);
const key = dt => ymd(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
const ORD = ['', 'First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth', 'Eleventh', 'Twelfth', 'Thirteenth', 'Fourteenth', 'Fifteenth', 'Sixteenth', 'Seventeenth', 'Eighteenth', 'Nineteenth', 'Twentieth', 'Twenty-first', 'Twenty-second', 'Twenty-third', 'Twenty-fourth', 'Twenty-fifth', 'Twenty-sixth', 'Twenty-seventh'];
H.OBS_SETS = [
  ['us', 'US holidays', 'New Year’s Day, Presidents’ Day, Memorial Day, Independence Day, Thanksgiving and the rest'],
  ['holy', 'Holy Days and moveable feasts', 'The 24 feast days of the 1662 Prayer Book, plus Ash Wednesday, Good Friday, Easter, Ascension, Whitsunday, Trinity Sunday and Advent Sunday'],
  ['minor', 'Other days in the Calendar', 'The 67 lesser commemorations printed in the 1662 Calendar, such as St. Valentine, St. George and Lammas Day'],
  ['sundays', 'Sundays of the church year', 'Third Sunday of Advent, Septuagesima, Second Sunday after Trinity and so on'],
  ['fasts', 'Eves, fasts and Ember days', 'Vigils before feasts, Ember Days, Rogation Days and the days kept as fasts']
];
H.OBS_DEFAULT = { us: true, holy: true, minor: true, sundays: true, fasts: false };

/* The 1662 Calendar: [month, day, name, 'h' holy day with its own service | 'm' other commemoration] */
const CAL = [
  [1,1,"The Circumcision of our Lord",'h'],
  [1,6,"The Epiphany",'h'],
  [1,8,"Lucian, Priest and Martyr",'m'],
  [1,13,"Hilary, Bishop and Confessor",'m'],
  [1,18,"Prisca, Roman Virgin and Martyr",'m'],
  [1,20,"Fabian, Bishop of Rome and Martyr",'m'],
  [1,21,"Agnes, Roman Virgin and Martyr",'m'],
  [1,22,"Vincent, Spanish Deacon and Martyr",'m'],
  [1,25,"The Conversion of St. Paul",'h'],
  [2,2,"The Purification of the Blessed Virgin Mary",'h'],
  [2,3,"Blasius, Armenian Bishop and Martyr",'m'],
  [2,5,"Agatha, Sicilian Virgin and Martyr",'m'],
  [2,14,"Valentine, Bishop and Martyr",'m'],
  [2,24,"St. Matthias the Apostle",'h'],
  [3,1,"David, Archbishop of Menevia",'m'],
  [3,2,"Chad (Cedde), Bishop of Lichfield",'m'],
  [3,7,"Perpetua, Mauritanian Martyr",'m'],
  [3,12,"Gregory the Great, Bishop of Rome",'m'],
  [3,18,"Edward, King of the West Saxons",'m'],
  [3,21,"Benedict, Abbot",'m'],
  [3,25,"The Annunciation of the Blessed Virgin Mary",'h'],
  [4,3,"Richard, Bishop of Chichester",'m'],
  [4,4,"Ambrose, Bishop of Milan",'m'],
  [4,19,"Alphege, Archbishop of Canterbury",'m'],
  [4,23,"St. George, Martyr",'m'],
  [4,25,"St. Mark the Evangelist",'h'],
  [5,1,"St. Philip and St. James the Apostles",'h'],
  [5,3,"Invention of the Cross",'m'],
  [5,6,"St. John the Evangelist, before the Latin Gate",'m'],
  [5,19,"Dunstan, Archbishop of Canterbury",'m'],
  [5,26,"Augustine, first Archbishop of Canterbury",'m'],
  [5,27,"The Venerable Bede, Priest",'m'],
  [6,1,"Nicomede, Roman Priest and Martyr",'m'],
  [6,5,"Boniface, Bishop of Mainz and Martyr",'m'],
  [6,11,"St. Barnabas the Apostle",'h'],
  [6,17,"St. Alban, Martyr",'m'],
  [6,20,"Translation of Edward, King of the West Saxons",'m'],
  [6,24,"The Nativity of St. John Baptist",'h'],
  [6,29,"St. Peter the Apostle",'h'],
  [7,2,"The Visitation of the Blessed Virgin Mary",'m'],
  [7,4,"Translation of St. Martin, Bishop",'m'],
  [7,15,"Swithun, Bishop of Winchester (Translation)",'m'],
  [7,20,"Margaret, Virgin and Martyr at Antioch",'m'],
  [7,22,"St. Mary Magdalene",'m'],
  [7,25,"St. James the Apostle",'h'],
  [7,26,"St. Anne, Mother of the Blessed Virgin Mary",'m'],
  [8,1,"Lammas Day",'m'],
  [8,6,"The Transfiguration of our Lord",'m'],
  [8,7,"The Name of Jesus",'m'],
  [8,10,"St. Laurence, Archdeacon of Rome and Martyr",'m'],
  [8,24,"St. Bartholomew the Apostle",'h'],
  [8,28,"St. Augustine, Bishop of Hippo and Doctor",'m'],
  [8,29,"The Beheading of St. John Baptist",'m'],
  [9,1,"Giles, Abbot",'m'],
  [9,7,"Evurtius, Bishop of Orleans",'m'],
  [9,8,"The Nativity of the Blessed Virgin Mary",'m'],
  [9,14,"Holy Cross Day",'m'],
  [9,17,"Lambert, Bishop and Martyr",'m'],
  [9,21,"St. Matthew the Apostle",'h'],
  [9,26,"St. Cyprian, Archbishop of Carthage and Martyr",'m'],
  [9,29,"St. Michael and All Angels",'h'],
  [9,30,"St. Jerome (Hierome), Priest and Doctor",'m'],
  [10,1,"Remigius, Bishop of Rheims",'m'],
  [10,6,"Faith, Virgin and Martyr",'m'],
  [10,9,"St. Denys the Areopagite, Bishop and Martyr",'m'],
  [10,13,"Translation of King Edward the Confessor",'m'],
  [10,17,"Etheldreda (Etheldrede), Virgin",'m'],
  [10,18,"St. Luke the Evangelist",'h'],
  [10,25,"Crispin, Martyr",'m'],
  [10,28,"St. Simon and St. Jude the Apostles",'h'],
  [11,1,"All Saints' Day",'h'],
  [11,6,"Leonard, Confessor",'m'],
  [11,11,"St. Martin, Bishop of Tours",'m'],
  [11,13,"Britius, Bishop",'m'],
  [11,15,"Machutus (Malo), Bishop",'m'],
  [11,17,"Hugh, Bishop of Lincoln",'m'],
  [11,20,"Edmund, King and Martyr",'m'],
  [11,22,"Cecilia, Virgin and Martyr",'m'],
  [11,23,"St. Clement I, Bishop of Rome and Martyr",'m'],
  [11,25,"Catherine, Virgin and Martyr",'m'],
  [11,30,"St. Andrew the Apostle",'h'],
  [12,6,"Nicolas, Bishop of Myra",'m'],
  [12,8,"The Conception of the Blessed Virgin Mary",'m'],
  [12,13,"Lucy, Virgin and Martyr",'m'],
  [12,16,"O Sapientia",'m'],
  [12,21,"St. Thomas the Apostle",'h'],
  [12,25,"Christmas Day",'h'],
  [12,26,"St. Stephen the Martyr",'h'],
  [12,27,"St. John the Apostle and Evangelist",'h'],
  [12,28,"The Holy Innocents",'h'],
  [12,31,"Silvester, Bishop of Rome",'m']
];
// Vigils: the eve of these feasts (month/day), kept on the Saturday when the feast falls on a Monday
const VIGILS = [[12, 25, 'the Nativity of our Lord'], [2, 2, 'the Purification'], [3, 25, 'the Annunciation'], [2, 24, 'St. Matthias'], [6, 24, 'St. John Baptist'], [6, 29, 'St. Peter'], [7, 25, 'St. James'],
  [8, 24, 'St. Bartholomew'], [9, 21, 'St. Matthew'], [10, 28, 'St. Simon and St. Jude'], [11, 30, 'St. Andrew'], [12, 21, 'St. Thomas'], [11, 1, 'All Saints']];

/** Easter Sunday (the Church's rule: the first Sunday after the full moon on or after March 21). */
const easterCache = {};
H.easter = y => easterCache[y] || (easterCache[y] = (() => {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = (h + l - 7 * m + 114) % 31 + 1;
  return at(y, mo, da);
})());
const nthDow = (y, m, dow, n) => { const first = at(y, m, 1), off = (dow - first.getDay() + 7) % 7; return at(y, m, 1 + off + 7 * (n - 1)); };
const lastDow = (y, m, dow) => { const last = at(y, m + 1, 0); return at(y, m, last.getDate() - (last.getDay() - dow + 7) % 7); };
const sundayOnOrAfter = dt => addD(dt, (7 - dt.getDay()) % 7);

const yearCache = {};
/** Every observance in a calendar year: { 'YYYY-MM-DD': [{ name, rank, set }] }. rank: 1 holiday or principal feast, 2 holy day, 3 Sunday, 4 other commemoration, 5 fast */
const build = y => {
  const map = {}, put = (dt, name, rank, set) => { const k = key(dt); (map[k] = map[k] || []).push({ name, rank, set }); };
  // ---- US holidays
  put(at(y, 1, 1), 'New Year’s Day', 1, 'us');
  put(nthDow(y, 1, 1, 3), 'Martin Luther King Jr. Day', 1, 'us');
  put(at(y, 2, 14), 'Valentine’s Day', 4, 'us');
  put(nthDow(y, 2, 1, 3), 'Presidents’ Day', 1, 'us');
  put(nthDow(y, 5, 0, 2), 'Mother’s Day', 2, 'us');
  put(lastDow(y, 5, 1), 'Memorial Day', 1, 'us');
  put(nthDow(y, 6, 0, 3), 'Father’s Day', 2, 'us');
  put(at(y, 6, 19), 'Juneteenth', 1, 'us');
  put(at(y, 7, 4), 'Independence Day', 1, 'us');
  put(nthDow(y, 9, 1, 1), 'Labor Day', 1, 'us');
  put(nthDow(y, 10, 1, 2), 'Columbus Day / Indigenous Peoples’ Day', 1, 'us');
  put(at(y, 10, 31), 'Halloween', 4, 'us');
  put(at(y, 11, 11), 'Veterans Day', 1, 'us');
  put(nthDow(y, 11, 4, 4), 'Thanksgiving Day', 1, 'us');
  put(addD(nthDow(y, 11, 4, 4), 1), 'Day after Thanksgiving', 4, 'us');
  put(at(y, 12, 24), 'Christmas Eve', 2, 'us');
  put(at(y, 12, 31), 'New Year’s Eve', 4, 'us');
  // ---- the 1662 Calendar
  for (const [m, d, name, r] of CAL) {
    if (m === 12 && d === 25) { put(at(y, m, d), name, 1, 'holy'); continue; }
    put(at(y, m, d), name, r === 'h' ? 2 : 4, r === 'h' ? 'holy' : 'minor');
  }
  // ---- moveable feasts, from Easter (the Prayer Book's rules)
  const E = H.easter(y), adv = (() => { const s = at(y, 11, 30), dow = s.getDay(); return addD(s, dow <= 3 ? -dow : 7 - dow); })();
  const septuagesima = addD(E, -63);
  put(addD(E, -46), 'Ash Wednesday', 1, 'holy');
  put(addD(E, -7), 'Palm Sunday (Sunday next before Easter)', 1, 'holy');
  put(addD(E, -3), 'Maundy Thursday', 2, 'holy');
  put(addD(E, -2), 'Good Friday', 1, 'holy');
  put(addD(E, -1), 'Easter Even', 2, 'holy');
  put(E, 'Easter Day', 1, 'holy');
  put(addD(E, 1), 'Monday in Easter Week', 2, 'holy');
  put(addD(E, 2), 'Tuesday in Easter Week', 2, 'holy');
  put(addD(E, 39), 'Ascension Day', 1, 'holy');
  put(addD(E, 49), 'Whitsunday (Pentecost)', 1, 'holy');
  put(addD(E, 50), 'Monday in Whitsun Week', 2, 'holy');
  put(addD(E, 51), 'Tuesday in Whitsun Week', 2, 'holy');
  put(addD(E, 56), 'Trinity Sunday', 1, 'holy');
  put(adv, 'Advent Sunday', 1, 'holy');
  // ---- Sundays of the church year
  const xmas = at(y, 12, 25), epiphany = at(y, 1, 6);
  const dd = (x, z) => Math.round((x - z) / 864e5);
  for (let s = sundayOnOrAfter(at(y, 1, 1)); s.getFullYear() === y; s = addD(s, 7)) {
    const de = dd(s, E), ds = dd(s, epiphany), da = dd(s, adv);
    let name = '';
    if (s < epiphany) name = 'Sunday after Christmas Day';
    else if (ds > 0 && s < septuagesima) name = `${ORD[Math.ceil(ds / 7)]} Sunday after Epiphany`;
    else if (de === -63) name = 'Septuagesima';
    else if (de === -56) name = 'Sexagesima';
    else if (de === -49) name = 'Quinquagesima (Shrove Sunday)';
    else if (de >= -42 && de <= -14) name = `${ORD[(de + 49) / 7]} Sunday in Lent`;
    else if (de >= 7 && de <= 28) name = `${ORD[de / 7]} Sunday after Easter`;
    else if (de === 35) name = 'Fifth Sunday after Easter (Rogation Sunday)';
    else if (de === 42) name = 'Sunday after Ascension Day';
    else if (de > 56 && da < 0) name = `${ORD[(de - 56) / 7]} Sunday after Trinity`;
    else if (da > 0 && s < xmas) name = `${ORD[da / 7 + 1]} Sunday of Advent`;
    else if (s > xmas) name = 'Sunday after Christmas Day';
    if (name) put(s, name, 3, 'sundays');
  }
  // ---- eves, fasts and Ember/Rogation Days
  const eve = (feast, name) => { let v = addD(feast, -1); if (feast.getDay() === 1) v = addD(feast, -2); put(v, `Eve of ${name} (fast)`, 5, 'fasts'); };
  for (const [m, d, name] of VIGILS) eve(at(y, m, d), name);
  eve(addD(E, 39), 'Ascension Day'); eve(addD(E, 49), 'Pentecost');
  const afterSun = (dt, label) => { const wed = addD(dt, ((3 - dt.getDay() + 7) % 7) || 7); [[0, 'Wednesday'], [2, 'Friday'], [3, 'Saturday']].forEach(([n, w]) => put(addD(wed, n), `Ember ${w}, ${label}`, 5, 'fasts')); };
  afterSun(addD(E, -42), 'Lent'); afterSun(addD(E, 49), 'Whitsun'); afterSun(at(y, 9, 14), 'September'); afterSun(at(y, 12, 13), 'December');
  put(addD(E, 36), 'Rogation Monday (fast)', 5, 'fasts'); put(addD(E, 37), 'Rogation Tuesday (fast)', 5, 'fasts'); put(addD(E, 38), 'Rogation Wednesday (fast)', 5, 'fasts');
  return map;
};

H.obsYear = y => yearCache[y] || (yearCache[y] = build(y));
/** Observances for one day, honouring the chosen sets, most important first. */
H.obs = ds => {
  const on = Object.assign({}, H.OBS_DEFAULT, (H.prefs && H.prefs.obs) || {}), y = +ds.slice(0, 4);
  return (H.obsYear(y)[ds] || []).filter(o => on[o.set]).sort((a, b) => a.rank - b.rank);
};
H.obsTop = ds => H.obs(ds)[0] || null;
})();
