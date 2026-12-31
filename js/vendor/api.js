/* api.js — lapisan komunikasi ke Google Apps Script (REST JSON) + utilitas bersama
 *  - POST selalu Content-Type: text/plain (bebas CORS preflight, aturan gas-pro-api)
 *  - GET publik: dedupe request in-flight + timeout + 1x ulang otomatis
 *  - Tidak ada google.script.run, tidak ada iframe.
 */
(function () {
  var URL_ = String(window.GAS_URL || '').trim();
  var API = { url: URL_, demo: !URL_ };
  var inflight = {};

  function withTimeout(ms) {
    var c = new AbortController();
    var t = setTimeout(function () { c.abort(); }, ms);
    return { signal: c.signal, done: function () { clearTimeout(t); } };
  }

  API.getPublic = function () {
    if (API.demo) return Promise.resolve(null);
    if (inflight.pub) return inflight.pub;
    var go = function (n) {
      var t = withTimeout(20000);
      return fetch(URL_ + '?action=public', { signal: t.signal }).then(function (r) { t.done(); return r.json(); })
        .catch(function (e) { t.done(); if (n > 0) return go(n - 1); throw e; });
    };
    var p = (window.__pub || go(1)).then(function (j) { if (!j) return go(1); return j; });
    window.__pub = null;
    inflight.pub = p;
    p.then(function () { delete inflight.pub; }, function () { delete inflight.pub; });
    return p;
  };

  // POST JSON. opts: {timeout, token:false}
  API.post = function (action, data, opts) {
    opts = opts || {};
    if (API.demo) return Promise.reject(Object.assign(new Error('Mode demo: isi GAS_URL di js/config.js dan deploy backend terlebih dahulu.'), { code: 'DEMO' }));
    var t = withTimeout(opts.timeout || 30000);
    var body = { action: action, data: data || {} };
    if (opts.token !== false) body.token = API.token();
    return fetch(URL_, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), signal: t.signal })
      .then(function (r) { t.done(); return r.json(); })
      .then(function (j) {
        if (!j || j.success !== true) {
          var e = new Error((j && j.message) || 'Permintaan gagal.');
          e.code = (j && j.code) || 'ERR';
          if (e.code === 'AUTH' && API.onAuthFail) API.onAuthFail();
          throw e;
        }
        return j;
      }, function (err) {
        t.done();
        if (err && err.name === 'AbortError') { var e2 = new Error('Koneksi lambat/terputus. Coba lagi.'); e2.code = 'NET'; throw e2; }
        if (err instanceof TypeError) { var e3 = new Error('Tidak dapat terhubung ke server. Periksa koneksi internet.'); e3.code = 'NET'; throw e3; }
        throw err;
      });
  };

  API.token = function () { try { return localStorage.getItem('un_token') || ''; } catch (e) { return ''; } };
  API.setToken = function (t) { try { if (t) localStorage.setItem('un_token', t); else localStorage.removeItem('un_token'); } catch (e) {} };

  window.API = API;
})();

/* ---------- utilitas umum ---------- */
(function () {
  var U = {};
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var OFF = { WIB: '+07:00', WITA: '+08:00', WIT: '+09:00' };
  U.esc = function (s) { return String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  U.norm = function (s) { return String(s || '').toLowerCase().replace(/\s+/g, ' ').trim(); };
  U.pad = function (n) { return String(n).padStart(2, '0'); };
  U.parseDate = function (k) { var m = String(k || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; };
  U.tglPanjang = function (k) {
    var p = U.parseDate(k); if (!p) return '';
    var d = new Date(Date.UTC(p.y, p.m - 1, p.d));
    return HARI[d.getUTCDay()] + ', ' + p.d + ' ' + BULAN[p.m - 1] + ' ' + p.y;
  };
  U.jamTeks = function (s) { return String(s || '').replace(/(\d{1,2}):(\d{2})/g, '$1.$2'); };
  U.bulan = BULAN; U.hari = HARI;
  // Waktu mulai (Date) dari tanggal 'yyyy-mm-dd' + teks jam + zona
  U.waktuMulai = function (tgl, jam, zona) {
    var p = U.parseDate(tgl); if (!p) return null;
    var m = String(jam || '').match(/(\d{1,2})[:.](\d{2})/), hh = m ? +m[1] : 8, mm = m ? +m[2] : 0;
    var d = new Date(p.y + '-' + U.pad(p.m) + '-' + U.pad(p.d) + 'T' + U.pad(hh) + ':' + U.pad(mm) + ':00' + (OFF[zona] || OFF.WIB));
    return isNaN(d) ? null : d;
  };
  U.rel = function (iso) {
    var t = Date.parse(iso); if (!t) return '';
    var s = Math.max(0, Math.round((Date.now() - t) / 1000));
    if (s < 45) return 'Baru saja';
    if (s < 3600) return Math.round(s / 60) + ' menit yang lalu';
    if (s < 86400) return Math.round(s / 3600) + ' jam yang lalu';
    if (s < 86400 * 7) return Math.round(s / 86400) + ' hari yang lalu';
    var d = new Date(t); return d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear();
  };
  U.tglWaktu = function (iso) {
    var t = Date.parse(iso); if (!t) return String(iso || '');
    var d = new Date(t);
    return d.getDate() + ' ' + BULAN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ', ' + U.pad(d.getHours()) + ':' + U.pad(d.getMinutes());
  };
  U.hp08 = function (x) {
    var s = String(x || '').replace(/\D/g, '');
    if (!s) return '';
    if (s.indexOf('62') === 0) s = '0' + s.slice(2); else if (s.charAt(0) === '8') s = '0' + s;
    return s;
  };
  U.hp62 = function (x) { var s = U.hp08(x); return s ? '62' + s.slice(1) : ''; };
  U.hpFmt = function (x) { var s = U.hp08(x); return s.length > 8 ? s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8) : s; };
  U.debounce = function (fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; };
  U.toast = function (msg, type) {
    var box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div');
    t.className = 'toast' + (type === 'err' ? ' err' : '');
    t.innerHTML = window.ic(type === 'err' ? 'warn' : 'check_circle') + '<span>' + U.esc(msg) + '</span>';
    box.appendChild(t);
    while (box.children.length > 3) box.removeChild(box.firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 300); }, type === 'err' ? 5000 : 2600);
  };
  U.copy = function (text) {
    return (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(text) : Promise.reject()).catch(function () {
      var ta = document.createElement('textarea'); ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0'; document.body.appendChild(ta); ta.select();
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} ta.remove(); if (!ok) throw new Error('copy');
    });
  };
  // Isi template pesan: {nama} {link} {mempelai} {tanggal} {waktu} {gereja} {alamat} {resepsi}
  U.isiTpl = function (tpl, v) { return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return v[k] !== undefined && v[k] !== null ? v[k] : ''; }); };
  U.download = function (blob, name) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };
  window.U = U;
})();
