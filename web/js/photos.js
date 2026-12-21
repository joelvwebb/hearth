/* Family photo album. A `photos` record points at two uploaded files: a 1600 px picture and a 400 px thumbnail.
   Comments reuse the `comments` collection (key photoId). The TV shows the album as a photo frame, and the phone's
   photo widget is fed from the same thumbnails. Loaded after extras.js and before ui.js. */
(() => {
const X = H.X, e = H.esc, P = H.prefs;
const mine = p => ['admin', 'adult'].includes(H.role()) || p.by === H.me().id;
const sorted = () => { const dir = P.photoOrder === 'old' ? 1 : -1; return H.list('photos').filter(p => p.fileId).sort((a, b) => dir * ((a.date || '').localeCompare(b.date || '') || a.u - b.u)); };
const monthOf = d => H.fmtDate((d || H.today()).slice(0, 7) + '-01', { month: 'long', year: 'numeric' });
const ncom = id => H.list('comments').filter(c => c.photoId === id && !c.del).length;

H.V.photos = () => {
  const all = sorted(), n = H.ui.photoN || 60, can = X.canFiles() && H.allowed('photo-add');
  let html = '', last = '';
  for (const p of all.slice(0, n)) {
    const m = (p.date || '').slice(0, 7);
    if (m !== last) { html += `${last ? '</div>' : ''}<h2 class="phm">${e(monthOf(p.date))}</h2><div class="phg">`; last = m; }
    const c = ncom(p.id);
    html += `<button type="button" class="ph" data-act="photo-open" data-id="${p.id}" aria-label="${e(p.caption || 'Photo')}, ${e(H.fmtDate(p.date, { month: 'long', day: 'numeric' }))}"><img data-fid="${p.thumbId || p.fileId}" alt="${e(p.caption || '')}">${c ? `<span class="phc">${c}</span>` : ''}</button>`;
  }
  if (last) html += '</div>';
  return `<div class="head"><div><h1>Photos</h1><p class="sub">${all.length ? `${all.length} ${all.length === 1 ? 'photo' : 'photos'}` : 'Your family album'}</p></div>
    <div class="tools">${all.length > 1 ? `<div class="seg" role="group" aria-label="Order"><button data-act="photo-order" data-o="new" aria-pressed="${P.photoOrder !== 'old'}">Newest</button><button data-act="photo-order" data-o="old" aria-pressed="${P.photoOrder === 'old'}">Oldest</button></div>` : ''}
    ${can ? `<button type="button" class="btn primary" data-act="photo-add">${H.ico('plus')}Add photos</button>` : ''}</div></div>
    <p class="bad small" data-photo-msg role="alert" hidden></p>
    ${all.length ? html + (all.length > n ? `<p style="text-align:center;margin:18px 0"><button class="btn" data-act="photo-more">Show older photos</button></p>` : '')
      : `<section class="panel" style="text-align:center;padding:40px 20px"><div style="font-size:2.4rem" aria-hidden="true">📷</div><h2>No photos yet</h2><p class="muted">${X.canFiles() ? 'Add the first one. Photos are stored on your own server, and everyone in the household can comment.' : 'Photos are stored on your Hearth server. Sign in under Household first.'}</p></section>`}`;
};

const say = (t, bad = true) => { const p = document.querySelector('[data-photo-msg]'); if (!p) return; p.textContent = t; p.hidden = !t; p.classList.toggle('bad', bad); };
const addPhotos = async files => {
  let done = 0;
  for (const f of files) {
    say(`Uploading ${done + 1} of ${files.length}…`, false);
    try {
      const big = await X.jpeg(f, 1600, .82), small = await X.jpeg(f, 400, .78);
      const id = H.uid(), a = await X.send(big, 'image/jpeg', (f.name || 'photo').replace(/\.[^.]+$/, '') + '.jpg', id), b = await X.send(small, 'image/jpeg', 'thumb.jpg', id);
      // shortcut: the date is the file's modified time (the picture's own EXIF date is not read); fix it in the viewer, or add an EXIF reader.
      H.put('photos', { id, fileId: a.id, thumbId: b.id, caption: '', date: H.ymd(new Date(f.lastModified || Date.now())), by: H.me().id });
      done++; H.render(); say(`Uploading ${done + 1} of ${files.length}…`, false);
    } catch (er) {
      console.warn('photo upload failed', er); H.render();
      const m = er.message === 'unreadable' || /createImageBitmap|decode|source image/i.test(er.message) ? `Could not read ${f.name || 'that file'}. Use a JPEG or PNG picture.` : 'Could not upload: ' + er.message;
      say(m); return alert(m);   // the alert survives re-renders and shows in the Android app
    }
  }
  H.render();
};
// The Android app picks and shrinks the pictures itself and sends them here one at a time.
let chain = Promise.resolve();
const blobOf = b64 => new Blob([Uint8Array.from(atob(b64), c => c.charCodeAt(0))], { type: 'image/jpeg' });
X.photoPicked = o => { chain = chain.then(async () => {
  try {
    say(`Uploading ${o.i + 1} of ${o.n}…`, false);
    const id = H.uid(), a = await X.send(blobOf(o.big), 'image/jpeg', o.name.replace(/\.[^.]+$/, '') + '.jpg', id), b = await X.send(blobOf(o.small), 'image/jpeg', 'thumb.jpg', id);
    H.put('photos', { id, fileId: a.id, thumbId: b.id, caption: '', date: o.date || H.today(), by: H.me().id });   // the date is when the picture was taken, from the file itself
    H.render(); if (o.i + 1 < o.n) say(`Uploading ${o.i + 2} of ${o.n}…`, false);
  } catch (er) { X.photoFail('Could not upload: ' + er.message); }
}); };
X.photoFail = m => { H.render(); say(m); alert(m); };
// Browsers use one picker that lives outside the page: the Android app redraws the page when it returns from the gallery, which would delete an input drawn inside it.
const picker = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', multiple: true, hidden: true });
picker.addEventListener('change', () => { const fs = [...picker.files]; if (fs.length && H.allowed('photo-add')) addPhotos(fs).finally(() => { picker.value = ''; }); });
document.body.append(picker);

const remove = p => {
  H.list('comments').filter(c => c.photoId === p.id).forEach(c => H.del('comments', c.id));
  [p.fileId, p.thumbId].filter(Boolean).forEach(X.remove); H.del('photos', p.id);
};
const prev = X.install;
X.install = ui => {
  prev(ui);
  Object.assign(ui.A, {
    'photo-add': () => window.HearthNative && HearthNative.pickPhotos ? HearthNative.pickPhotos() : picker.click(),
    'photo-order': el => { P.photoOrder = el.dataset.o; H.savePrefs(); H.render(); },
    'photo-more': () => { H.ui.photoN = (H.ui.photoN || 60) + 60; H.render(); },
    'tv-photos': () => { H.ui.tvPhotos = !H.ui.tvPhotos; H.ui.tvMenu = false; H.render(); },
    'photo-open': el => {
      const p = H.get('photos', el.dataset.id); if (!p) return;
      const can = mine(p);
      const d = ui.modal({ title: e(p.caption || 'Photo'), sub: `${e(H.fmtDate(p.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}`, noSave: true,
        body: `<button type="button" class="phbigb" data-zoom aria-label="Open full size"><img class="phbig" data-fid="${p.fileId}" alt="${e(p.caption || 'Family photo')}"></button>
          ${can ? `<div class="row" style="margin-top:12px;flex-wrap:wrap"><label class="f grow"><span>Caption</span><input type="text" name="caption" value="${e(p.caption || '')}" maxlength="140" placeholder="What was happening?"></label><label class="f"><span>Date</span><input type="date" name="date" value="${e(p.date || H.today())}"></label></div>` : (p.caption ? `<p style="margin-top:12px">${e(p.caption)}</p>` : '')}
          ${ui.commentsBlock}`,
        buttons: can ? [{ label: 'Delete', cls: 'ghost', fn: () => { if (!confirm('Delete this photo and its comments?')) return false; remove(p); H.render(); } },
          { label: 'Save details', cls: 'primary', fn: dd => { const cap = dd.querySelector('[name=caption]').value.trim().slice(0, 140), dt = dd.querySelector('[name=date]').value || p.date; H.put('photos', Object.assign({}, p, { caption: cap, date: dt })); H.render(); } }] : [] });
      X.hydrate(d); d.querySelector('[data-zoom]').addEventListener('click', () => X.open(p.fileId));
      ui.wireComments(d, p, 'photoId');
    },
  });
};

/* ---- TV: the photo frame (also the screen saver) ---- */
let frameAt = 0;
X.photoFrame = () => {
  const all = H.list('photos').filter(p => p.fileId); if (!all.length) return '';
  const p = all[(H.ui.photoI || 0) % all.length];
  return `<div class="tvframe" data-key="${p.id}"><img data-fid="${p.fileId}" alt="${e(p.caption || 'Family photo')}"><div class="tvfcap"><b>${e(p.caption || '')}</b><span>${e(H.fmtDate(p.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}</span></div>${H.dream ? '' : '<p class="tvfhint">Press any button to go back</p>'}</div>`;
};
setInterval(() => { if (H.tv && (H.dream || H.ui.tvPhotos) && H.list('photos').length > 1) { H.ui.photoI = (H.ui.photoI || 0) + 1; H.render(); } }, 15000);
document.addEventListener('keydown', () => { if (H.tv && H.ui.tvPhotos && !H.dream) { H.ui.tvPhotos = false; H.render(); } });

/* ---- phone widget: hand the newest thumbnails to the Android shell, only when they change ---- */
let sent = '';
H.pushPhotos = async () => {
  if (!window.HearthWidgets || !HearthWidgets.photos) return;
  const l = sorted().slice(0, 8), sig = l.map(p => p.id + (p.caption || '')).join(); if (!l.length || sig === sent) return; sent = sig;
  try {
    const out = [];
    for (const p of l) { const b = await (await fetch(await H.fileUrl(p.thumbId || p.fileId))).blob(); out.push({ b: await X.b64(b), c: p.caption || '', d: H.fmtDate(p.date, { month: 'short', day: 'numeric', year: 'numeric' }) }); }
    HearthWidgets.photos(JSON.stringify(out));
  } catch { sent = ''; }
};
setTimeout(H.pushPhotos, 4000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(H.pushPhotos, 1500); });
})();
