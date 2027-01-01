/* public.js — Halaman undangan tamu.
 *  Alur cepat: (1) tampilkan dari cache lokal seketika → (2) ambil data segar (sudah dimulai di <head>) →
 *  (3) render ulang hanya bila versi berubah. RSVP bersifat optimistic: kartu ucapan muncul langsung.
 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = U.esc, ic = window.ic;
  var qs = new URLSearchParams(location.search);
  var GUEST = (qs.get('to') || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  var KODE = (qs.get('k') || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12).toUpperCase();
  var CK = 'un_pub_v1';
  var ALIAS = { photo_camera: 'camera', music_note: 'music', schedule: 'clock', checkroom: 'shirt', no_photography: 'no_photo', wine_bar: 'glass', location_on: 'pin', card_giftcard: 'gift', auto_awesome: 'sparkle', celebration: 'sparkle' };
  var icon = function (n) { n = ALIAS[n] || n; return window.IC_NAMES.indexOf(n) > -1 ? ic(n) : ic('sparkle'); };

  var S = { cfg: null, amplop: [], galeri: [], wishes: [], vs: '', vw: '', opened: false, showAll: false, tracks: [], ti: 0, cdTimer: 0, loadedAt: 0 };
  var audio = null;

  icFill();

  /* ---------- tamu ---------- */
  if (GUEST) $('guestName').textContent = GUEST;
  $('fNama').value = GUEST;

  /* ---------- render konten statis ---------- */
  function setT(id, v) { var e = $(id); if (e) { e.textContent = v || ''; e.classList.remove('sk'); } }
  function setLink(id, href) { var a = $(id); if (!a) return; if (href) { a.href = href; a.hidden = false; } else a.hidden = true; }
  function waktuTeks(tgl, jam, z) { var j = U.jamTeks(jam); return U.tglPanjang(tgl) + (j ? ' • ' + j + ' ' + z : ''); }

  function renderStatic(s) {
    var c = s.cfg; S.cfg = c; S.amplop = s.amplop || []; S.galeri = s.galeri || [];
    var LATAR_OK = ['klasik', 'gradasi', 'bunga', 'damask', 'salib'];
    $('app').setAttribute('data-latar', LATAR_OK.indexOf(s.latar) > -1 ? s.latar : 'klasik');
    var pria = c.panggilan_pria || (c.nama_mempelai_pria || '').split(' ')[0] || '', wanita = c.panggilan_wanita || (c.nama_mempelai_wanita || '').split(' ')[0] || '';
    document.title = 'Sakramen Perkawinan — ' + pria + ' & ' + wanita;
    setT('cvPria', pria); setT('cvWanita', wanita);
    $('iniA').textContent = (pria[0] || 'B').toUpperCase(); $('iniB').textContent = (wanita[0] || 'M').toUpperCase();
    var p = U.parseDate(c.tanggal_pemberkatan);
    $('cvDate').innerHTML = p ? '<span>' + U.pad(p.d) + '</span><i></i><span>' + U.bulan[p.m - 1].toUpperCase() + '</span><i></i><span>' + p.y + '</span>' : '';

    // foto sampul / ornamen
    var hero = $('hero'), orn = $('heroOrn');
    if (c.foto_sampul_url) { if ($('heroImg').getAttribute('src') !== c.foto_sampul_url) $('heroImg').src = c.foto_sampul_url; hero.hidden = false; orn.hidden = true; }
    else { hero.hidden = true; orn.hidden = false; }
    if (c.foto_penutup_url) { $('endImg').src = c.foto_penutup_url; $('heroEnd').hidden = false; } else $('heroEnd').hidden = true;

    // ayat & pembuka
    var ayat = String(c.ayat_kitab_suci || '').trim();
    if (ayat && !/^[“"]/.test(ayat)) ayat = '“' + ayat + '”';
    $('verseText').textContent = ayat; $('verseRef').textContent = c.rujukan_ayat || '';
    $('openText').textContent = c.teks_pembuka || ''; $('openText').hidden = !c.teks_pembuka;

    // mempelai
    setT('fullPria', c.nama_mempelai_pria); setT('ortuPria', c.orang_tua_pria);
    setT('fullWanita', c.nama_mempelai_wanita); setT('ortuWanita', c.orang_tua_wanita);

    // acara
    var z = c.zona_waktu || 'WIB';
    setT('misaWhen', waktuTeks(c.tanggal_pemberkatan, c.waktu_pemberkatan, z));
    setT('misaGereja', c.nama_gereja_paroki); setT('misaPastor', c.nama_pastor ? 'Dipimpin oleh: ' + c.nama_pastor : ''); setT('misaAlamat', c.alamat_gereja);
    setLink('misaMap', c.link_maps_gereja);
    var adaRes = c.lokasi_resepsi || c.alamat_resepsi || c.waktu_resepsi;
    $('resepsiCard').hidden = !adaRes;
    setT('resWhen', waktuTeks(c.tanggal_resepsi || c.tanggal_pemberkatan, c.waktu_resepsi, z));
    setT('resTempat', c.lokasi_resepsi); setT('resAlamat', c.alamat_resepsi); setLink('resMap', c.link_maps_resepsi);

    // timeline
    $('tl').innerHTML = (c.susunan_acara || []).map(function (a) {
      return '<li><span class="node">' + icon(a.ikon) + '</span><div><p class="jam">' + esc(a.jam) + (a.jam ? ' ' + esc(z) : '') + '</p><p class="ttl">' + esc(a.judul) + '</p></div></li>';
    }).join('');
    $('tl').hidden = !(c.susunan_acara || []).length;
    startCountdown(U.waktuMulai(c.tanggal_pemberkatan, c.waktu_pemberkatan, z));

    // galeri
    var gs = $('gallerySec'), gal = $('gal'), kunci = S.galeri.map(function (g) { return g.url; }).join('|');
    gs.hidden = !S.galeri.length;
    if (gal.getAttribute('data-k') !== kunci) {
      gal.setAttribute('data-k', kunci);
      gal.innerHTML = S.galeri.map(function (g, i) { return '<button type="button" data-i="' + i + '" aria-label="Buka foto ' + (i + 1) + '"><img src="' + esc(g.url) + '" alt="' + esc(g.ket || 'Foto ' + (i + 1)) + '" loading="lazy" decoding="async"></button>'; }).join('');
    }

    // dress code
    $('swatches').innerHTML = (c.dresscode || []).map(function (x) { return '<div class="sw"><i style="background:' + esc(x.hex) + '"></i><span>' + esc(x.nama) + '</span></div>'; }).join('');
    $('rules').innerHTML = (c.tata_tertib || []).map(function (r) { return '<div class="rule">' + icon(r.ikon) + '<p>' + esc(r.teks) + '</p></div>'; }).join('');
    $('dresscode').hidden = !(c.dresscode || []).length && !(c.tata_tertib || []).length;

    // amplop
    $('giftSec').hidden = !S.amplop.length;
    $('giftText').textContent = c.teks_amplop || 'Doa restu Bapak/Ibu/Saudara/i merupakan karunia terindah bagi kami. Namun, apabila hendak memberikan tanda kasih, dapat disalurkan melalui:';
    $('gifts').innerHTML = S.amplop.map(function (a, i) {
      return '<div class="acct"><p class="bank">' + esc(a.bank) + '</p>' +
        (a.nomor ? '<p class="no">' + esc(a.nomor) + '</p>' : '') +
        (a.nama ? '<p class="an">a.n. ' + esc(a.nama) + '</p>' : '<p class="an"></p>') +
        (a.qr ? '<img class="qr" src="' + esc(a.qr) + '" alt="QR ' + esc(a.bank) + '" loading="lazy" decoding="async">' : '') +
        (a.nomor ? '<button class="btn btn-gold-outline label-sm" type="button" data-copy="' + i + '">' + ic('copy') + '<span>Salin Nomor</span></button>' : '') + '</div>';
    }).join('');

    // musik
    S.tracks = c.musik || [];
    $('player').hidden = true; // pemutar besar disembunyikan; tamu memakai tombol musik melayang (fab)
    if (S.tracks.length) { if (!audio) initAudio(); $('trackTitle').textContent = trackName(S.ti); }

    // status aktif
    $('btnOpen').disabled = false;
    if (c.status_aktif === 'TIDAK') { $('btnOpen').hidden = true; $('loadErr').hidden = false; $('loadErr').innerHTML = 'Undangan ini belum dipublikasikan.'; }
    fillJumlah();
    observeReveal();
  }

  /* ---------- ucapan ---------- */
  var BADGE = { 'Hadir': 'badge-ok', 'Tidak Hadir': 'badge-no' };
  function wishHtml(w, pending) {
    return '<div class="wish' + (pending ? ' pending' : '') + '" data-t="' + esc(w.t) + '"><div class="wish-h"><b>' + esc(w.n) + '</b><span class="badge ' + (BADGE[w.s] || 'badge-gray') + '">' + esc(w.s) + '</span></div><p>' + esc(w.u) + '</p><time>' + (pending ? 'Mengirim…' : esc(U.rel(w.t))) + '</time></div>';
  }
  function renderWishes() {
    var list = S.wishes, n = S.showAll ? list.length : 6;
    $('wishes').innerHTML = list.length ? list.slice(0, n).map(function (w) { return wishHtml(w); }).join('') : '<p class="wishes-empty">Jadilah yang pertama menuliskan doa restu ✨</p>';
    $('btnMore').hidden = S.showAll || list.length <= 6;
  }
  $('btnMore').addEventListener('click', function () { S.showAll = true; renderWishes(); });

  /* ---------- hitung mundur ---------- */
  function startCountdown(target) {
    clearInterval(S.cdTimer);
    $('cd').hidden = !target; $('btnCal').hidden = !target;
    if (!target) return;
    function tick() {
      var diff = target.getTime() - Date.now();
      if (diff <= 0) { $('cd').hidden = true; $('cdDone').hidden = false; clearInterval(S.cdTimer); return; }
      $('cd').hidden = false; $('cdDone').hidden = true;
      var d = Math.floor(diff / 864e5), h = Math.floor(diff / 36e5) % 24, m = Math.floor(diff / 6e4) % 60, s = Math.floor(diff / 1e3) % 60;
      $('cdD').textContent = U.pad(d); $('cdH').textContent = U.pad(h); $('cdM').textContent = U.pad(m); $('cdS').textContent = U.pad(s);
    }
    tick(); S.cdTimer = setInterval(function () { if (!document.hidden) tick(); }, 1000);
  }
  $('btnCal').addEventListener('click', function () {
    var c = S.cfg; if (!c) return;
    var st = U.waktuMulai(c.tanggal_pemberkatan, c.waktu_pemberkatan, c.zona_waktu), en = new Date(st.getTime() + 2 * 36e5);
    var f = function (d) { return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, ''); };
    var t = function (s) { return String(s || '').replace(/[\\;,]/g, function (m) { return '\\' + m; }).replace(/\n/g, '\\n'); };
    var ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Undangan Nikah//ID', 'BEGIN:VEVENT', 'UID:' + f(st) + '@undangan', 'DTSTAMP:' + f(new Date()), 'DTSTART:' + f(st), 'DTEND:' + f(en),
      'SUMMARY:' + t('Sakramen Perkawinan ' + (c.panggilan_pria || '') + ' & ' + (c.panggilan_wanita || '')), 'LOCATION:' + t([c.nama_gereja_paroki, c.alamat_gereja].filter(Boolean).join(', ')),
      'DESCRIPTION:' + t('Misa Kudus / Pemberkatan Perkawinan' + (c.nama_pastor ? ' — ' + c.nama_pastor : '')), 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    U.download(new Blob([ics], { type: 'text/calendar;charset=utf-8' }), 'undangan-pernikahan.ics');
  });

  /* ---------- audio ---------- */
  function trackName(i) { var t = S.tracks[i]; return t ? (t.judul + (t.artis ? ' — ' + t.artis : '')) : ''; }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + U.pad(s % 60); }
  function setPlayIcon(playing) {
    $('btnPlay').innerHTML = ic(playing ? 'pause' : 'play');
    $('fab').innerHTML = ic('music'); $('fab').classList.toggle('playing', playing);
  }
  function initAudio() {
    audio = new Audio(); audio.preload = 'none';
    audio.addEventListener('timeupdate', function () { var d = audio.duration || 0; $('trackFill').style.width = d ? (audio.currentTime / d * 100) + '%' : '0%'; $('tCur').textContent = fmt(audio.currentTime); });
    audio.addEventListener('loadedmetadata', function () { $('tDur').textContent = fmt(audio.duration); });
    audio.addEventListener('ended', function () { next(1); });
    audio.addEventListener('play', function () { setPlayIcon(true); });
    audio.addEventListener('pause', function () { setPlayIcon(false); });
    audio.addEventListener('error', function () { setPlayIcon(false); });
  }
  function load(i) { S.ti = (i + S.tracks.length) % S.tracks.length; audio.src = S.tracks[S.ti].url; $('trackTitle').textContent = trackName(S.ti); $('tCur').textContent = '0:00'; $('tDur').textContent = '0:00'; }
  function play() { if (!audio || !S.tracks.length) return; if (!audio.src) load(S.ti); var p = audio.play(); if (p && p.catch) p.catch(function () { setPlayIcon(false); }); }
  function toggle() { if (!audio || !S.tracks.length) return; if (audio.paused) play(); else audio.pause(); }
  function next(d) { if (!audio) return; var was = !audio.paused || d === 1; load(S.ti + d); if (was) play(); }
  $('btnPlay').addEventListener('click', toggle); $('fab').addEventListener('click', toggle);
  $('btnNext').addEventListener('click', function () { next(1); }); $('btnPrev').addEventListener('click', function () { next(-1); });
  $('track').addEventListener('click', function (e) { if (!audio || !audio.duration) return; var r = this.getBoundingClientRect(); audio.currentTime = audio.duration * Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)); });
  setPlayIcon(false);

  /* ---------- buka undangan ---------- */
  $('btnOpen').addEventListener('click', function () {
    if (S.opened) return; S.opened = true;
    document.body.classList.remove('locked');
    if (S.tracks.length) { $('fab').hidden = false; play(); }
    observeReveal();
    // Setelah dibuka: nama tamu dipindah ke atas ayat agar tetap terlihat, dan tombol Buka Undangan disembunyikan.
    var v = $('verse'), pill = document.querySelector('.guest-pill');
    if (pill && v) v.insertBefore(pill, v.firstChild);
    $('btnOpen').hidden = true;
    var t = pill || v; if (t) t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });

  /* ---------- salin nomor ---------- */
  $('gifts').addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return;
    var a = S.amplop[+b.getAttribute('data-copy')]; if (!a) return;
    U.copy(String(a.nomor).replace(/\s+/g, '')).then(function () {
      var l = b.querySelector('span'), old = l.textContent; l.textContent = 'Tersalin!'; b.classList.add('copied');
      setTimeout(function () { l.textContent = old; b.classList.remove('copied'); }, 2000);
    }, function () { U.toast('Salin manual: ' + a.nomor, 'err'); });
  });

  /* ---------- lightbox ---------- */
  var lbi = 0;
  function lb(i) { if (!S.galeri.length) return; lbi = (i + S.galeri.length) % S.galeri.length; var g = S.galeri[lbi]; $('lbImg').src = g.url; $('lbImg').alt = g.ket || ''; $('lbCap').textContent = g.ket || ''; $('lb').hidden = false; document.body.style.overflow = 'hidden'; }
  function lbClose() { $('lb').hidden = true; document.body.style.overflow = ''; }
  $('gal').addEventListener('click', function (e) { var b = e.target.closest('button[data-i]'); if (b) lb(+b.getAttribute('data-i')); });
  $('lbX').addEventListener('click', lbClose); $('lbP').addEventListener('click', function () { lb(lbi - 1); }); $('lbN').addEventListener('click', function () { lb(lbi + 1); });
  $('lb').addEventListener('click', function (e) { if (e.target === $('lb')) lbClose(); });
  document.addEventListener('keydown', function (e) { if ($('lb').hidden) return; if (e.key === 'Escape') lbClose(); if (e.key === 'ArrowLeft') lb(lbi - 1); if (e.key === 'ArrowRight') lb(lbi + 1); });

  /* ---------- RSVP ---------- */
  function fillJumlah() {
    var sel = $('fJumlah'), cur = sel.value || '1';
    if (sel.options.length) return;
    for (var i = 1; i <= 6; i++) { var o = document.createElement('option'); o.value = i; o.textContent = i + ' Orang'; sel.appendChild(o); }
    sel.value = cur;
  }
  $('fStatus').addEventListener('change', function () { $('fJumlah').disabled = this.value === 'Tidak Hadir'; });
  var MK = 'un_rsvp_' + (KODE || U.norm(GUEST) || 'umum');
  function showDone(r) {
    $('rsvpDone').hidden = false;
    $('rsvpDoneInfo').textContent = r.s === 'Hadir' ? 'Kehadiran: Hadir (' + r.j + ' orang). Anda dapat mengubahnya kapan saja dengan mengirim ulang.' : 'Kehadiran: Tidak hadir. Anda dapat mengubahnya kapan saja dengan mengirim ulang.';
  }
  try { var mine = JSON.parse(localStorage.getItem(MK) || 'null'); if (mine) { showDone(mine); $('fStatus').value = mine.s; $('fJumlah').value = mine.j || 1; $('fJumlah').disabled = mine.s === 'Tidak Hadir'; if (mine.n) $('fNama').value = mine.n; } } catch (e) {}

  var sending = false;
  $('rsvpForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (sending) return;
    var nama = $('fNama').value.trim(), ucapan = $('fUcapan').value.trim(), status = $('fStatus').value, jumlah = status === 'Hadir' ? +$('fJumlah').value : 0;
    $('fNama').classList.toggle('is-invalid', !nama); $('fUcapan').classList.toggle('is-invalid', !ucapan);
    if (!nama || !ucapan) { $('rsvpErr').textContent = !nama ? 'Nama tamu wajib diisi.' : 'Ucapan & doa wajib diisi.'; return; }
    $('rsvpErr').textContent = '';
    var wish = { n: nama, s: status, j: jumlah, u: ucapan, t: new Date().toISOString() };
    // OPTIMISTIC: tampilkan seketika
    sending = true; $('btnKirim').classList.add('is-busy');
    $('wishes').insertAdjacentHTML('afterbegin', wishHtml(wish, true)); var card = $('wishes').firstElementChild;
    var empty = $('wishes').querySelector('.wishes-empty'); if (empty) empty.remove();
    var ok = function () {
      card.classList.remove('pending'); card.querySelector('time').textContent = 'Baru saja';
      S.wishes.unshift(wish);
      try { localStorage.setItem(MK, JSON.stringify({ s: status, j: jumlah, n: nama, t: wish.t })); } catch (e) {}
      showDone({ s: status, j: jumlah }); $('fUcapan').value = ''; U.toast('Terima kasih! Konfirmasi & doa Anda tersimpan.');
      $('rsvpDone').scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
    var fail = function (err) { card.remove(); $('rsvpErr').textContent = err.message || 'Gagal mengirim. Coba lagi.'; U.toast(err.message || 'Gagal mengirim.', 'err'); };
    var done = function () { sending = false; $('btnKirim').classList.remove('is-busy'); };
    if (API.demo) { setTimeout(function () { ok(); done(); }, 350); return; }
    API.post('rsvp', { nama: nama, status: status, jumlah: jumlah, ucapan: ucapan, kode: KODE, website: $('fWeb').value }, { token: false, timeout: 30000 }).then(ok, fail).then(done);
  });

  /* ---------- efek muncul halus ---------- */
  var io = null;
  function observeReveal() {
    if (!('IntersectionObserver' in window)) return;
    document.documentElement.classList.add('js-io');
    if (!io) io = new IntersectionObserver(function (es) { es.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } }); }, { threshold: .08 });
    document.querySelectorAll('.after-cover .sec:not(.rv), .after-cover .card:not(.rv)').forEach(function (el) { if (el.classList.contains('card') && el.closest('.sec.rv')) return; el.classList.add('rv'); io.observe(el); });
  }

  /* ---------- pemuatan data ---------- */
  function terapkan(data, dariCache) {
    var statikBerubah = !S.cfg || data.vs !== S.vs, ucapanBerubah = data.vw !== S.vw || !S.wishes.length;
    if (statikBerubah) renderStatic(data.s);
    if (ucapanBerubah || statikBerubah) { S.wishes = data.w || []; renderWishes(); }
    S.vs = data.vs; S.vw = data.vw; S.loadedAt = Date.now();
    if (!dariCache) try { localStorage.setItem(CK, JSON.stringify(data)); } catch (e) {}
  }
  function muatSegar() {
    return API.getPublic().then(function (j) {
      if (!j || j.success !== true) { var e = new Error((j && j.message) || 'Gagal memuat'); throw e; }
      terapkan(j.data, false); $('loadErr').hidden = true;
    });
  }

  if (API.demo) {
    $('demoRibbon').hidden = false;
    terapkan(window.DEMO_PUBLIC, true);
  } else {
    var cache = null;
    try { cache = JSON.parse(localStorage.getItem(CK) || 'null'); } catch (e) {}
    if (cache && cache.s) terapkan(cache, true);
    muatSegar().catch(function () {
      if (!cache) { $('loadErr').hidden = false; $('btnOpen').disabled = true; }
    });
    // Segarkan ucapan/konten saat tamu kembali ke tab (maks. 1x per menit)
    document.addEventListener('visibilitychange', function () { if (!document.hidden && Date.now() - S.loadedAt > 60000) muatSegar().catch(function () {}); });
  }
})();
