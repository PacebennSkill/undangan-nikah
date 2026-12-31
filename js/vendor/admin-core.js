/* admin-core.js — inti SPA Admin: sesi, penyimpanan data di memori, sinkronisasi versi, router, modal.
 *  Prinsip kecepatan (gas-scale-turbo / gas-instant-ux):
 *   - Seluruh data dimuat 1x lewat adminBoot (login sudah membawanya). Pindah menu = nol permintaan.
 *   - Penulisan OPTIMISTIC: UI berubah seketika, server menyusul; gagal -> rollback + toast.
 *   - Respons tulis membawa versi baru (vb): bila versi lokal cocok, klien langsung mengadopsinya (tanpa unduh ulang).
 *   - Polling 'sync' ringan (hanya tabel yang berubah), berhenti saat tab tersembunyi, melambat saat diam.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = U.esc, ic = window.ic;
  var A = window.A = { S: {}, have: {}, views: {}, order: [], cur: '', writes: 0, epoch: 0, lastAct: Date.now(), syncing: false };
  var S = A.S;
  var SCOPES = ['cfg', 'tamu', 'rsvp', 'amplop', 'galeri', 'sistem', 'antrian', 'blast'];
  var TITLES = { dashboard: 'Dashboard Ringkasan', undangan: 'Kelola Template & Acara', tamu: 'Daftar Tamu & Generator Link WA', galeri: 'Galeri & Amplop Digital', rsvp: 'Laporan RSVP & Ekspor Data', notif: 'Notifikasi WhatsApp', pengaturan: 'Pengaturan' };

  icFill();
  A.esc = esc;
  A.$ = $;

  /* ---------- util UI ---------- */
  A.busy = function (btn, p) {
    if (!btn) return p;
    btn.classList.add('is-busy'); btn.disabled = true;
    var done = function () { btn.classList.remove('is-busy'); btn.disabled = false; };
    p.then(done, done); return p;
  };
  A.fail = function (e) { if (e && e.code === 'AUTH') return; U.toast((e && e.message) || 'Terjadi kesalahan.', 'err'); };

  A.modal = function (o) {
    var bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = '<div class="modal' + (o.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.title) + '"><div class="modal-h"><h3>' + esc(o.title) + '</h3><button type="button" class="icon-btn" data-x aria-label="Tutup">' + ic('close') + '</button></div><div class="modal-b">' + (o.body || '') + '</div>' + (o.foot ? '<div class="modal-f">' + o.foot + '</div>' : '') + '</div>';
    var prev = document.activeElement, closed = false;
    var api = { el: bg.firstChild, bg: bg, close: function () { if (closed) return; closed = true; bg.remove(); document.removeEventListener('keydown', key); if (prev && prev.focus) try { prev.focus(); } catch (e) {} if (o.onClose) o.onClose(); } };
    function key(e) { if (e.key === 'Escape' && bg === $('modalRoot').lastChild) api.close(); }
    var down = null;
    bg.addEventListener('mousedown', function (e) { down = e.target; });
    bg.addEventListener('click', function (e) { if (e.target === bg && down === bg && !o.persist) api.close(); });
    bg.querySelector('[data-x]').addEventListener('click', api.close);
    document.addEventListener('keydown', key);
    $('modalRoot').appendChild(bg);
    // fokus awal HANYA bila belum ada elemen di dalam modal yang sedang fokus (jangan merebut fokus saat pengguna sudah mengetik)
    var f = bg.querySelector('[autofocus],input:not([type=hidden]),textarea,select'); if (f) { try { f.focus({ preventScroll: true }); } catch (e) {} }
    if (o.onOpen) o.onOpen(api);
    return api;
  };
  A.confirm = function (title, msg, label, danger) {
    return new Promise(function (res) {
      var m = A.modal({ title: title, body: '<p>' + esc(msg).replace(/\n/g, '<br>') + '</p>', foot: '<button class="btn btn-outline" data-n>Batal</button><button class="btn ' + (danger === false ? 'btn-primary' : 'btn-primary') + '" data-y style="' + (danger === false ? '' : 'background:#b3261e') + '">' + esc(label || 'Ya, lanjutkan') + '</button>', onClose: function () { res(false); } });
      m.el.querySelector('[data-n]').onclick = function () { res(false); m.close(); };
      m.el.querySelector('[data-y]').onclick = function () { res(true); m.close(); };
    });
  };

  /* ---------- tautan & pesan tamu ---------- */
  A.baseUrl = function () {
    var u = (S.sistem && S.sistem.app_url) || '';
    if (u) return u;
    return location.href.replace(/[?#].*$/, '').replace(/admin\.html$/, '');
  };
  A.linkTamu = function (t) {
    var b = A.baseUrl(); if (b.indexOf('?') > -1) b = b.split('?')[0];
    if (!/\/$/.test(b) && !/\.html$/.test(b)) b += '/';
    return b + '?to=' + encodeURIComponent(t.nama_tamu).replace(/%20/g, '+') + '&k=' + t.kode_unik_url;
  };
  A.pesanTamu = function (t) {
    var c = S.cfg || {}, pria = c.panggilan_pria || c.nama_mempelai_pria || '', wanita = c.panggilan_wanita || c.nama_mempelai_wanita || '';
    return U.isiTpl(c.template_wa, {
      nama: t.nama_tamu, link: A.linkTamu(t), mempelai: pria + ' & ' + wanita, tanggal: U.tglPanjang(c.tanggal_pemberkatan),
      waktu: (U.jamTeks(c.waktu_pemberkatan) + ' ' + (c.zona_waktu || '')).trim(), gereja: c.nama_gereja_paroki, alamat: c.alamat_gereja, resepsi: c.lokasi_resepsi
    });
  };
  A.idBaru = function (awalan, panjang) { var h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = awalan, a = new Uint8Array(panjang || 8); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(a) : a.forEach(function (_, i) { a[i] = Math.random() * 256; }); for (var i = 0; i < a.length; i++) s += h[a[i] % h.length]; return s; };
  A.kodeBaru = function () { var h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'.replace(/[IO]/g, ''), s = '', a = new Uint8Array(7); crypto.getRandomValues(a); for (var i = 0; i < 7; i++) s += h[a[i] % h.length]; return s; };

  /* ---------- API + versi ---------- */
  function adopsiVersi(res) {
    var vb = res && res.vb; if (!vb) return;
    Object.keys(vb).forEach(function (k) {
      if (A.have[k] === vb[k].from) A.have[k] = vb[k].to;   // lokal sudah sama dgn server -> tidak perlu unduh
      else A.stale = true;                                  // ada perubahan pihak lain -> sync berikutnya
    });
  }
  A.call = function (action, data, opts) {
    A.writes++; A.epoch++; A.lastAct = Date.now(); setSync();
    return API.post(action, data, opts).then(function (res) { adopsiVersi(res); return res; })
      .then(function (r) { A.writes--; setSync(); return r; }, function (e) { A.writes--; setSync(e && e.code === 'NET'); throw e; });
  };
  function klon(x) { return JSON.parse(JSON.stringify(x === undefined ? null : x)); }

  // Penulisan optimistic: ubah S seketika -> panggil server -> rollback bila gagal.
  //  o: { scopes:[..], apply:fn(), call:fn()->Promise, ok:fn(res), msg:'teks sukses' }
  A.opt = function (o) {
    var snap = {}; o.scopes.forEach(function (s) { snap[s] = klon(S[s]); });
    o.apply();
    o.scopes.forEach(function (s) { A.touch(s); });
    return o.call().then(function (res) {
      if (o.ok) o.ok(res);
      o.scopes.forEach(function (s) { A.touch(s); });
      if (o.msg) U.toast(o.msg);
      return res;
    }, function (e) {
      o.scopes.forEach(function (s) { S[s] = snap[s]; A.touch(s); });
      A.fail(e); throw e;
    });
  };

  /* ---------- data & render ---------- */
  var DEPS = {};   // scope -> [view]
  A.register = function (name, v) {
    A.views[name] = v; v.name = name; v.dirty = true; A.order.push(name);
    (v.deps || []).forEach(function (s) { (DEPS[s] = DEPS[s] || []).push(name); });
  };
  function renderView(name) {
    var v = A.views[name]; if (!v) return;
    v.dirty = false;
    try { v.render($('v-' + name), A); } catch (e) { console.error('[render ' + name + ']', e); }
    icFill($('v-' + name));
  }
  // tandai data scope berubah -> render ulang view aktif, view lain ditandai kotor
  A.touch = function (scope) {
    (DEPS[scope] || []).forEach(function (n) { var v = A.views[n]; v.dirty = true; });
    if (A.cur && A.views[A.cur] && A.views[A.cur].dirty) renderView(A.cur);
    chrome();
  };
  A.rerender = function (name) { A.views[name].dirty = true; if (A.cur === name) renderView(name); };
  A.setData = function (scope, data) { S[scope] = data; A.touch(scope); };

  function chrome() {
    var q = S.antrian && S.antrian.hitung ? (S.antrian.hitung.Antri || 0) + (S.antrian.hitung.Mengirim || 0) : 0, b = $('cntAntri');
    if (b) { b.hidden = !q; b.textContent = q > 99 ? '99+' : q; b.className = 'cnt'; }
    var n = $('navPreview'); if (n) n.href = A.baseUrl();
    var p = $('btnPub'); if (p) p.href = A.baseUrl();
  }

  function terapkanBoot(b) {
    SCOPES.forEach(function (s) { if (b[s] !== undefined) S[s] = b[s]; });
    S.rahasia = b.rahasia || S.rahasia || {}; S.app = b.app || S.app || {};
    A.have = klon(b.ver || {});
    SCOPES.forEach(function (s) { (DEPS[s] || []).forEach(function (n) { A.views[n].dirty = true; }); });
  }

  /* ---------- sinkronisasi ---------- */
  function setSync(off) {
    var d = $('syncDot'), t = $('syncTxt'); if (!d) return;
    d.className = 'sync' + (A.writes > 0 || A.syncing ? ' busy' : '') + (off ? ' off' : '');
    t.textContent = off ? 'Offline' : (A.writes > 0 ? 'Menyimpan…' : A.syncing ? 'Menyegarkan…' : 'Tersinkron');
  }
  A.sync = function (paksa) {
    if (A.syncing || (A.writes > 0 && !paksa) || !API.token()) return Promise.resolve();
    A.syncing = true; setSync(); var ep = A.epoch;
    return API.post('sync', { have: A.have }, { timeout: 25000 }).then(function (r) {
      if (ep !== A.epoch) return;           // ada penulisan selama sync -> buang hasil usang, ulangi nanti
      var t = (r.data && r.data.tabel) || {}, ch = [];
      Object.keys(t).forEach(function (k) { if (k === 'rahasia' || k === 'app') return; if (A.views.undangan && k === 'cfg' && A.views.undangan.dirtyForm) return; S[k] = t[k]; ch.push(k); });
      A.have = klon((r.data && r.data.ver) || A.have); A.stale = false;
      ch.forEach(function (k) { A.touch(k); });
      setSync(false);
    }).catch(function (e) { setSync(e && (e.code === 'NET')); }).then(function () { A.syncing = false; setSync(); });
  };
  var timer = 0;
  function jadwal() {
    clearTimeout(timer);
    var idle = Date.now() - A.lastAct > 60000;
    timer = setTimeout(function () {
      if (!document.hidden && API.token()) A.sync(); jadwal();
    }, A.stale ? 2500 : (A.antriJalan && A.antriJalan() ? 6000 : (idle ? 60000 : 15000)));
  }
  ['pointerdown', 'keydown', 'scroll'].forEach(function (ev) { document.addEventListener(ev, function () { A.lastAct = Date.now(); }, { passive: true }); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && API.token() && $('app') && !$('app').hidden) A.sync(); });
  window.addEventListener('online', function () { A.sync(true); });
  window.addEventListener('offline', function () { setSync(true); });

  /* ---------- router ---------- */
  function route() {
    var h = (location.hash || '').replace(/^#\/?/, '').split('?')[0] || 'dashboard';
    if (!A.views[h]) h = 'dashboard';
    if (A.cur === h) return;
    A.cur = h;
    Object.keys(A.views).forEach(function (n) { var el = $('v-' + n); if (el) el.hidden = n !== h; });
    if (A.views[h].dirty) renderView(h);
    document.querySelectorAll('#nav a[data-v]').forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-v') === h); });
    $('pageTitle').textContent = TITLES[h] || h;
    document.title = (TITLES[h] || h) + ' — Admin Undangan';
    document.body.classList.remove('nav-open');
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', function () { if (!$('app').hidden) route(); });
  A.go = function (h) { location.hash = '#/' + h; };
  $('burger').addEventListener('click', function () { document.body.classList.toggle('nav-open'); });
  $('scrim').addEventListener('click', function () { document.body.classList.remove('nav-open'); });

  /* ---------- login / logout ---------- */
  function tampilLogin(pesan) {
    $('app').hidden = true; $('loginView').hidden = false; clearTimeout(timer);
    $('lErr').textContent = pesan || '';
    if (API.demo) $('lErr').textContent = 'Mode demo: isi GAS_URL di js/config.js lalu deploy backend agar bisa masuk.';
    setTimeout(function () { try { $('lUser').focus(); } catch (e) {} }, 50);
  }
  function mulaiApp(boot, nama) {
    terapkanBoot(boot);
    $('loginView').hidden = true; $('app').hidden = false;
    $('whoNm').textContent = nama || 'Admin'; $('whoAv').textContent = (nama || 'A').charAt(0).toUpperCase();
    A.cur = ''; route(); chrome();
    jadwal();
    // Simpan alamat undangan otomatis (dipakai untuk tautan tamu & blast) bila belum ada
    if (!S.sistem.app_url && /^https?:/.test(location.href) && !/localhost|127\.0\.0\.1/.test(location.hostname)) {
      var u = location.href.replace(/[?#].*$/, '').replace(/admin\.html$/, '');
      A.call('notifSimpan', { app_url: u }).then(function (r) { if (r.data && r.data.sistem) A.setData('sistem', r.data.sistem); }).catch(function () {});
    }
  }
  $('lEye').innerHTML = ic('eye');
  $('lEye').addEventListener('click', function () { var i = $('lPass'), s = i.type === 'password'; i.type = s ? 'text' : 'password'; this.innerHTML = ic(s ? 'eye_off' : 'eye'); });
  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var u = $('lUser').value.trim(), p = $('lPass').value;
    if (!u || !p) { $('lErr').textContent = 'Username dan kata sandi wajib diisi.'; return; }
    $('lErr').textContent = '';
    A.busy($('lBtn'), API.post('login', { username: u, password: p }, { token: false }).then(function (r) {
      API.setToken(r.data.token); try { localStorage.setItem('un_nama', r.data.nama || ''); } catch (e) {} $('lPass').value = '';
      mulaiApp(r.boot, r.data.nama);
    }, function (err) { $('lErr').textContent = err.message; $('lPass').select(); }));
  });
  API.onAuthFail = function () { API.setToken(''); tampilLogin('Sesi berakhir. Silakan masuk kembali.'); };
  A.logout = function () { API.setToken(''); S.tamu = []; tampilLogin(''); location.hash = ''; };
  $('btnLogout').addEventListener('click', function () { A.confirm('Keluar', 'Keluar dari panel Admin?', 'Keluar', false).then(function (y) { if (y) A.logout(); }); });

  A.start = function () {
    if (API.demo) return tampilLogin();
    if (!API.token()) return tampilLogin();
    // Sesi tersimpan: satu panggilan adminBoot memuat semuanya
    $('loginView').hidden = true; $('app').hidden = true;
    var wait = document.createElement('div'); wait.id = 'bootWait'; wait.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;color:#7A736B;font:14px Inter,system-ui';
    wait.innerHTML = '<div style="text-align:center"><div class="spin" style="width:28px;height:28px;border:3px solid #E5DDD2;border-top-color:#C5A059;border-radius:50%;margin:0 auto 12px"></div>Memuat data…</div>';
    document.body.appendChild(wait);
    API.post('adminBoot', {}, { timeout: 30000 }).then(function (r) {
      wait.remove(); mulaiApp(r.data, '');
      $('whoNm').textContent = localStorage.getItem('un_nama') || 'Admin';
    }, function (e) { wait.remove(); if (e.code === 'AUTH') tampilLogin(''); else { tampilLogin(e.message); } });
  };
  window.addEventListener('DOMContentLoaded', function () { /* start dipanggil setelah semua modul terdaftar */ });
})();
