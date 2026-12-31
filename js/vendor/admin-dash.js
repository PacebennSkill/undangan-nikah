/* admin-dash.js — Dashboard ringkasan + Edit Undangan (template & acara) */
(function () {
  var A = window.A, S = A.S, esc = U.esc, ic = window.ic;

  /* ---------- ringkasan RSVP (dipakai Dashboard & Laporan) ---------- */
  // Mencocokkan RSVP dgn tamu lewat kode unik, cadangan: nama. Hasil: baris per tamu + tanggapan di luar daftar.
  A.ringkas = function () {
    var tamu = S.tamu || [], rsvp = S.rsvp || [], byKode = {}, byNama = {}, rows = [], used = {};
    rsvp.forEach(function (r) {   // rsvp sudah terbaru-dulu -> yang pertama menang
      var k = String(r.kode_unik_url || '').toUpperCase(), n = U.norm(r.nama_tamu);
      if (k && !byKode[k]) byKode[k] = r;
      if (n && !byNama[n]) byNama[n] = r;
    });
    tamu.forEach(function (t) {
      var r = byKode[String(t.kode_unik_url).toUpperCase()] || byNama[U.norm(t.nama_tamu)] || null;
      if (r) used[r.id] = 1;
      rows.push({ tamu: t, rsvp: r, status: r ? r.status_kehadiran : 'Belum Konfirmasi' });
    });
    var luar = rsvp.filter(function (r) { return !used[r.id]; });
    // dedupe tanggapan luar daftar (nama sama = satu orang)
    var seen = {};
    luar = luar.filter(function (r) { var n = U.norm(r.nama_tamu); if (seen[n]) return false; seen[n] = 1; return true; });
    luar.forEach(function (r) { rows.push({ tamu: null, rsvp: r, status: r.status_kehadiran }); });
    var c = { total: rows.length, hadir: 0, tidak: 0, belum: 0, orang: 0, luar: luar.length };
    rows.forEach(function (x) {
      if (x.status === 'Hadir') { c.hadir++; c.orang += Number(x.rsvp.jumlah_tamu) || 0; }
      else if (x.status === 'Tidak Hadir') c.tidak++; else c.belum++;
    });
    c.rows = rows; return c;
  };
  var pct = function (n, t) { return t ? Math.round(n / t * 100) : 0; };
  A.badgeStatus = function (s) {
    return s === 'Hadir' ? '<span class="badge badge-ok">Hadir</span>' : s === 'Tidak Hadir' ? '<span class="badge badge-no">Tidak Hadir</span>' : '<span class="badge badge-pend">Belum Konfirmasi</span>';
  };

  /* =================== DASHBOARD =================== */
  function donut(c) {
    var R = 80, C = 2 * Math.PI * R, segs = [['#16a34a', c.hadir], ['#dc2626', c.tidak], ['#eab308', c.belum]], off = 0, out = '';
    out += '<circle cx="100" cy="100" r="' + R + '" stroke="#efeae2"/>';
    if (c.total) segs.forEach(function (s) {
      var len = s[1] / c.total * C; if (!len) return;
      out += '<circle cx="100" cy="100" r="' + R + '" stroke="' + s[0] + '" stroke-dasharray="' + Math.max(len - 1.5, 0.1) + ' ' + (C - len + 1.5) + '" stroke-dashoffset="' + (-off) + '"/>';
      off += len;
    });
    return out;
  }
  A.register('dashboard', {
    deps: ['tamu', 'rsvp'],
    render: function (el) {
      var c = A.ringkas(), w = (S.rsvp || []).filter(function (r) { return r.tampil !== 'TIDAK'; }).slice(0, 5);
      var kpi = function (judul, n, warna, sub, ikon) {
        return '<div class="card kpi"><div class="t">' + (warna ? '<i class="dot" style="background:' + warna + '"></i>' : '') + '<span>' + judul + '</span>' +
          (ikon ? '<span class="ico">' + ic('users') + '</span>' : '<span class="badge pct ' + ({ '#16a34a': 'badge-ok', '#dc2626': 'badge-no', '#eab308': 'badge-pend' }[warna]) + '">' + pct(n, c.total) + '%</span>') +
          '</div><div class="v"><b>' + n + '</b><span>' + sub + '</span></div></div>';
      };
      el.innerHTML =
        '<div class="grid g4">' +
        kpi('Total Tamu Diundang', c.total, '', 'Undangan terdaftar', true) +
        kpi('Hadir', c.hadir, '#16a34a', c.orang ? c.orang + ' orang hadir' : 'Konfirmasi hadir') +
        kpi('Tidak Hadir', c.tidak, '#dc2626', 'Berhalangan hadir') +
        kpi('Belum Konfirmasi', c.belum, '#eab308', 'Menunggu respon') + '</div>' +
        '<div class="grid g2-1 mt">' +
        '<div class="card card-pad"><div class="card-h"><div><h2>Distribusi Status RSVP</h2><p>Persentase kehadiran dari ' + c.total + ' tamu undangan</p></div><span class="ico" style="color:var(--gold)">' + ic('pie') + '</span></div>' +
        '<div class="donut-wrap"><div class="donut"><svg viewBox="0 0 200 200" aria-hidden="true">' + donut(c) + '</svg><div class="c"><b>' + c.total + '</b><span>Total Tamu</span></div></div></div>' +
        '<div class="legend">' + [['#16a34a', 'Hadir', c.hadir], ['#dc2626', 'Tidak Hadir', c.tidak], ['#eab308', 'Belum Konfirmasi', c.belum]].map(function (x) { return '<div><i style="background:' + x[0] + '"></i>' + x[1] + '<b>' + x[2] + '<em>(' + pct(x[2], c.total) + '%)</em></b></div>'; }).join('') + '</div></div>' +
        '<div class="card card-pad"><div class="card-h"><div><h2>Doa &amp; Ucapan Terbaru</h2><p>Harapan dan berkat dari keluarga serta sahabat terkasih</p></div><button class="link-btn" type="button" data-go="rsvp">Lihat Semua</button></div>' +
        (w.length ? w.map(function (r) {
          return '<div class="wish-card"><div class="h"><b>' + esc(r.nama_tamu) + '</b>' + A.badgeStatus(r.status_kehadiran) + '<time>' + esc(U.rel(r.waktu_submit)) + '</time></div><p>' + esc(r.ucapan_doa) + '</p></div>';
        }).join('') : '<div class="empty">' + ic('chat') + 'Belum ada ucapan. Bagikan tautan undangan kepada tamu.</div>') + '</div></div>' +
        (c.luar ? '<p class="hint mt">Termasuk ' + c.luar + ' tanggapan dari tamu di luar daftar (mis. tautan umum).</p>' : '');
      el.querySelector('[data-go]') && el.querySelector('[data-go]').addEventListener('click', function () { A.go('rsvp'); });
    }
  });

  /* =================== EDIT UNDANGAN =================== */
  var IKON = [['church', 'Gereja'], ['camera', 'Foto'], ['restaurant', 'Makan'], ['glass', 'Minuman'], ['music', 'Musik'], ['clock', 'Waktu'], ['shirt', 'Busana'], ['no_photo', 'Dilarang foto'], ['heart', 'Hati'], ['gift', 'Kado'], ['book', 'Kitab'], ['users', 'Keluarga'], ['pin', 'Lokasi'], ['sparkle', 'Hias']];
  var ikonOpt = function (v) { return IKON.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === v ? ' selected' : '') + '>' + x[1] + '</option>'; }).join(''); };
  var draft = null, V;

  function inp(k, label, o) {
    o = o || {};
    var id = 'f_' + k, val = esc(draft[k] || '');
    var ctl = o.area ? '<textarea class="textarea" id="' + id + '" data-f="' + k + '" rows="' + o.area + '" maxlength="' + (o.max || 900) + '" placeholder="' + esc(o.ph || '') + '">' + val + '</textarea>'
      : '<input class="input" id="' + id + '" data-f="' + k + '" type="' + (o.type || 'text') + '" value="' + val + '" maxlength="' + (o.max || 260) + '" placeholder="' + esc(o.ph || '') + '"' + (o.type === 'url' ? ' inputmode="url" autocapitalize="none"' : '') + '>';
    return '<label class="field' + (o.full ? ' full' : '') + '"><span class="lbl">' + label + '</span>' + ctl + (o.hint ? '<span class="hint">' + o.hint + '</span>' : '') + '</label>';
  }
  function foto(k, label, tujuan) {
    var u = draft[k];
    return '<div class="field"><span class="lbl">' + label + '</span><div class="row"><div class="ph" style="width:96px;aspect-ratio:3/4;flex:none">' + (u ? '<img src="' + esc(u) + '" alt="" onerror="this.style.display=\'none\'">' : '<span style="display:grid;place-items:center;height:100%;color:var(--taupe)">' + ic('image') + '</span>') + '</div>' +
      '<div class="stack"><div class="row"><button class="btn btn-soft btn-sm" type="button" data-up="' + k + '" data-t="' + tujuan + '">' + ic('upload') + (u ? 'Ganti foto' : 'Unggah foto') + '</button>' + (u ? '<button class="btn btn-danger btn-sm" type="button" data-rm="' + k + '">Hapus</button>' : '') + '</div><span class="hint">JPG/PNG/WebP, dikompres otomatis di bawah 2 MB.</span></div></div></div>';
  }
  function listSusunan() {
    return (draft.susunan_acara || []).map(function (x, i) {
      return '<div class="lst-i" data-i="' + i + '"><span class="grip">' + ic('grip') + '</span><div class="cols">' +
        '<input class="input" data-l="susunan_acara" data-k="jam" value="' + esc(x.jam) + '" placeholder="09:00" maxlength="30" aria-label="Jam">' +
        '<input class="input" data-l="susunan_acara" data-k="judul" value="' + esc(x.judul) + '" placeholder="Nama acara" maxlength="100" aria-label="Acara">' +
        '<select class="select" data-l="susunan_acara" data-k="ikon" aria-label="Ikon">' + ikonOpt(x.ikon) + '</select></div>' + btnRow(i, draft.susunan_acara.length) + '</div>';
    }).join('') || '<p class="hint">Belum ada susunan acara.</p>';
  }
  function btnRow(i, n) {
    return '<div class="row" style="gap:0;flex-wrap:nowrap"><button class="icon-btn" type="button" data-mv="-1" aria-label="Naik"' + (i === 0 ? ' disabled' : '') + '>' + ic('arrow_up') + '</button><button class="icon-btn" type="button" data-mv="1" aria-label="Turun"' + (i === n - 1 ? ' disabled' : '') + '>' + ic('arrow_down') + '</button><button class="icon-btn danger" type="button" data-del aria-label="Hapus">' + ic('trash') + '</button></div>';
  }
  function listDress() {
    return (draft.dresscode || []).map(function (x, i) {
      return '<div class="lst-i dc" data-i="' + i + '"><span class="grip">' + ic('sparkle') + '</span><div class="cols"><input class="color-in" type="color" data-l="dresscode" data-k="hex" value="' + esc(x.hex) + '" aria-label="Warna"><input class="input" data-l="dresscode" data-k="nama" value="' + esc(x.nama) + '" maxlength="30" placeholder="Nama warna"></div><button class="icon-btn danger" type="button" data-del aria-label="Hapus">' + ic('trash') + '</button></div>';
    }).join('') || '<p class="hint">Belum ada warna.</p>';
  }
  function listRules() {
    return (draft.tata_tertib || []).map(function (x, i) {
      return '<div class="lst-i rule" data-i="' + i + '"><span class="grip">' + ic('grip') + '</span><div class="cols"><select class="select" data-l="tata_tertib" data-k="ikon">' + ikonOpt(x.ikon) + '</select><input class="input" data-l="tata_tertib" data-k="teks" value="' + esc(x.teks) + '" maxlength="200" placeholder="Isi tata tertib"></div>' + btnRow(i, draft.tata_tertib.length) + '</div>';
    }).join('') || '<p class="hint">Belum ada tata tertib.</p>';
  }
  function listMusik() {
    return (draft.musik || []).map(function (x, i) {
      return '<div class="lst-i mus" data-i="' + i + '"><span class="grip">' + ic('music') + '</span><div class="cols"><input class="input" data-l="musik" data-k="judul" value="' + esc(x.judul) + '" placeholder="Judul lagu" maxlength="80"><input class="input" data-l="musik" data-k="artis" value="' + esc(x.artis) + '" placeholder="Artis / pengiring" maxlength="80"><input class="input wide" data-l="musik" data-k="url" value="' + esc(x.url) + '" placeholder="https://… (tautan MP3)" inputmode="url" autocapitalize="none"></div>' + btnRow(i, draft.musik.length) + '</div>';
    }).join('') || '<p class="hint">Belum ada musik. Unggah MP3 (maks. 10 MB) atau tempel tautan.</p>';
  }
  var VARS = [['nama', 'Nama tamu'], ['link', 'Tautan'], ['mempelai', 'Mempelai'], ['tanggal', 'Tanggal'], ['waktu', 'Waktu'], ['gereja', 'Gereja'], ['alamat', 'Alamat'], ['resepsi', 'Resepsi']];

  /* ---------- latar halaman tamu (pilihan langsung tersimpan) ---------- */
  var LATAR = [['klasik', 'Polos'], ['gradasi', 'Gradasi'], ['bunga', 'Botani'], ['damask', 'Damask'], ['salib', 'Salib']];
  function kartuLatar() {
    var on = (S.sistem && S.sistem.TEMA_LATAR) || 'klasik';
    return '<div class="card card-pad"><div class="card-h"><div><h2>Latar Undangan</h2><p>Latar halaman tamu. Pilihan langsung tersimpan dan tampil di halaman tamu.</p></div></div>' +
      '<div class="latar-grid" role="group" aria-label="Pilihan latar undangan">' + LATAR.map(function (x) {
        return '<button class="latar-opt' + (x[0] === on ? ' on' : '') + '" type="button" data-latar="' + x[0] + '" aria-pressed="' + (x[0] === on) + '">' +
          '<span class="lt-prev" data-latar="' + x[0] + '" aria-hidden="true"></span><span class="lt-nama">' + x[1] + '</span></button>';
      }).join('') + '</div></div>';
  }
  function tandaiLatar(kunci) {
    document.querySelectorAll('.latar-opt').forEach(function (x) {
      var aktif = x.getAttribute('data-latar') === kunci; x.classList.toggle('on', aktif); x.setAttribute('aria-pressed', aktif);
    });
  }
  function pilihLatar(b) {
    var kunci = b.getAttribute('data-latar'), lama = (S.sistem && S.sistem.TEMA_LATAR) || 'klasik';
    if (kunci === lama) return;
    tandaiLatar(kunci);
    A.opt({ scopes: ['sistem'],
      apply: function () { S.sistem = S.sistem || {}; S.sistem.TEMA_LATAR = kunci; },
      call: function () { return A.call('tampilanSimpan', { latar: kunci }); },
      ok: function (r) { if (r.data && r.data.sistem) S.sistem = r.data.sistem; },
      msg: 'Latar undangan diperbarui.' }).catch(function () { tandaiLatar(lama); });
  }

  function bentuk(el) {
    draft = JSON.parse(JSON.stringify(S.cfg));
    ['musik', 'susunan_acara', 'dresscode', 'tata_tertib'].forEach(function (k) { if (!Array.isArray(draft[k])) draft[k] = []; });
    V.dirtyForm = false;
    el.innerHTML =
      '<div class="stack">' +
      kartuLatar() + '<div class="card card-pad"><div class="card-h"><div><h2>Mempelai</h2><p>Nama lengkap, nama panggilan di sampul, dan orang tua.</p></div>' +
      '<label class="row" style="gap:8px">Undangan aktif <span class="sw"><input type="checkbox" id="f_aktif"' + (draft.status_aktif !== 'TIDAK' ? ' checked' : '') + '><i></i></span></label></div><div class="fgrid">' +
      inp('nama_mempelai_pria', 'Nama lengkap mempelai pria', { max: 120 }) + inp('panggilan_pria', 'Nama panggilan pria (sampul)', { max: 30, ph: 'Benediktus' }) +
      inp('orang_tua_pria', 'Orang tua mempelai pria', { max: 200, full: true, ph: 'Putra dari Bpk. … & Ibu …' }) +
      inp('nama_mempelai_wanita', 'Nama lengkap mempelai wanita', { max: 120 }) + inp('panggilan_wanita', 'Nama panggilan wanita (sampul)', { max: 30, ph: 'Maria' }) +
      inp('orang_tua_wanita', 'Orang tua mempelai wanita', { max: 200, full: true, ph: 'Putri dari Bpk. … & Ibu …' }) + '</div>' +
      '<div class="fgrid mt">' + foto('foto_sampul_url', 'Foto sampul (opsional)', 'sampul') + foto('foto_penutup_url', 'Foto penutup (opsional)', 'penutup') + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Ayat &amp; Kata Pembuka</h2><p>Tampil setelah tamu menekan “Buka Undangan”.</p></div></div><div class="fgrid">' +
      inp('ayat_kitab_suci', 'Ayat Kitab Suci', { area: 3, max: 700, full: true }) + inp('rujukan_ayat', 'Rujukan ayat', { max: 80, ph: 'Matius 19 : 6' }) + '<span></span>' +
      inp('teks_pembuka', 'Teks pembuka', { area: 3, max: 900, full: true }) + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Misa Kudus / Pemberkatan</h2><p>Dasar hitung mundur dan tombol “Simpan ke Kalender”.</p></div></div><div class="fgrid">' +
      inp('tanggal_pemberkatan', 'Tanggal', { type: 'date' }) +
      '<div class="fgrid" style="grid-template-columns:1fr 110px">' + inp('waktu_pemberkatan', 'Waktu', { max: 60, ph: '09:00' }) +
      '<label class="field"><span class="lbl">Zona</span><select class="select" data-f="zona_waktu">' + ['WIB', 'WITA', 'WIT'].map(function (z) { return '<option' + (draft.zona_waktu === z ? ' selected' : '') + '>' + z + '</option>'; }).join('') + '</select></label></div>' +
      inp('nama_gereja_paroki', 'Gereja / Paroki', { max: 160 }) + inp('nama_pastor', 'Imam yang memimpin', { max: 140, ph: 'Rm. … Pr' }) +
      inp('alamat_gereja', 'Alamat gereja', { max: 260, full: true }) + inp('link_maps_gereja', 'Tautan Google Maps gereja', { type: 'url', full: true, ph: 'https://maps.app.goo.gl/…' }) + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Resepsi</h2><p>Kosongkan semua isian bila tidak ada resepsi.</p></div></div><div class="fgrid">' +
      inp('tanggal_resepsi', 'Tanggal', { type: 'date' }) + inp('waktu_resepsi', 'Waktu', { max: 60, ph: '12:00 - 15:00' }) +
      inp('lokasi_resepsi', 'Tempat', { max: 160 }) + '<span></span>' + inp('alamat_resepsi', 'Alamat', { max: 260, full: true }) + inp('link_maps_resepsi', 'Tautan Google Maps resepsi', { type: 'url', full: true }) + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Susunan Acara</h2><p>Linimasa vertikal di halaman undangan.</p></div><button class="btn btn-soft btn-sm" type="button" data-add="susunan_acara">' + ic('plus') + 'Tambah</button></div><div class="lst" id="L_susunan_acara">' + listSusunan() + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Dress Code &amp; Tata Tertib</h2><p>Palet warna dan etika tamu.</p></div></div>' +
      '<div class="row between"><div class="sect-t" style="flex:1">Palet warna</div><button class="btn btn-soft btn-sm" type="button" data-add="dresscode">' + ic('plus') + 'Warna</button></div><div class="lst" id="L_dresscode">' + listDress() + '</div>' +
      '<div class="row between mt"><div class="sect-t" style="flex:1">Tata tertib</div><button class="btn btn-soft btn-sm" type="button" data-add="tata_tertib">' + ic('plus') + 'Aturan</button></div><div class="lst" id="L_tata_tertib">' + listRules() + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Musik Rohani</h2><p>Diputar saat tamu membuka undangan (urut dari atas).</p></div><div class="row"><button class="btn btn-soft btn-sm" type="button" data-add="musik">' + ic('plus') + 'Tautan</button><button class="btn btn-soft btn-sm" type="button" data-upm>' + ic('upload') + 'Unggah MP3</button></div></div><div class="lst" id="L_musik">' + listMusik() + '</div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Teks Amplop &amp; Template WhatsApp</h2><p>Template dipakai tombol “Kirim WA” dan blast.</p></div></div><div class="fgrid">' +
      inp('teks_amplop', 'Kalimat pengantar amplop digital', { area: 2, max: 500, full: true, ph: 'Doa restu Bapak/Ibu merupakan karunia terindah bagi kami…' }) +
      inp('template_wa', 'Template pesan WhatsApp', { area: 10, max: 2000, full: true }) + '</div>' +
      '<div class="row mt" style="gap:6px"><span class="hint">Sisipkan:</span>' + VARS.map(function (v) { return '<button type="button" class="chip" data-var="' + v[0] + '">{' + v[0] + '}</button>'; }).join('') + '</div>' +
      '<div class="mt"><span class="lbl" style="font-weight:500">Pratinjau</span><div class="preview-wa mt" id="tplPrev" style="margin-top:6px"></div></div></div>' +
      '</div>' +
      '<div class="savebar" id="saveBar" hidden><span id="saveTxt">Ada perubahan yang belum disimpan.</span><button class="btn btn-outline btn-sm" type="button" id="btnBatal">Batalkan</button><button class="btn btn-primary btn-sm" type="button" id="btnSimpan">' + ic('check') + 'Simpan perubahan</button></div>';
    pratinjauTpl();
    pasang(el);
  }
  function pratinjauTpl() {
    var p = document.getElementById('tplPrev'); if (!p) return;
    var t = (S.tamu && S.tamu[0]) || { nama_tamu: 'Bapak/Ibu Contoh', kode_unik_url: 'ABC2345' };
    var save = S.cfg; S.cfg = Object.assign({}, S.cfg, draft);
    p.textContent = A.pesanTamu(t); S.cfg = save;
  }
  function kotor() { V.dirtyForm = true; var b = document.getElementById('saveBar'); if (b) b.hidden = false; }
  function pasang(el) {
    if (el._p) return; el._p = 1;
    el.addEventListener('input', function (e) {
      var t = e.target, f = t.getAttribute('data-f'), l = t.getAttribute('data-l');
      if (f) { draft[f] = t.value; kotor(); if (f === 'template_wa' || /nama|panggilan|tanggal|waktu|gereja|alamat|lokasi/.test(f)) pratinjauTpl(); }
      else if (l) { var i = +t.closest('.lst-i').getAttribute('data-i'); draft[l][i][t.getAttribute('data-k')] = t.value; kotor(); }
    });
    el.addEventListener('change', function (e) {
      if (e.target.id === 'f_aktif') { draft.status_aktif = e.target.checked ? 'YA' : 'TIDAK'; kotor(); }
      if (e.target.getAttribute('data-f') === 'zona_waktu') { draft.zona_waktu = e.target.value; kotor(); pratinjauTpl(); }
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var lst = b.closest('.lst-i');
      if (b.hasAttribute('data-add')) {
        var k = b.getAttribute('data-add');
        draft[k].push(k === 'susunan_acara' ? { jam: '', judul: '', ikon: 'church' } : k === 'dresscode' ? { nama: '', hex: '#C5A059' } : k === 'tata_tertib' ? { ikon: 'clock', teks: '' } : { judul: '', artis: '', url: '' });
        relist(k); kotor();
        var items = document.querySelectorAll('#L_' + k + ' .lst-i'); var last = items[items.length - 1]; if (last) { var i0 = last.querySelector('input:not([type=color])'); if (i0) i0.focus(); }
      } else if (b.hasAttribute('data-del') && lst) {
        var key = lst.parentNode.id.replace('L_', ''); draft[key].splice(+lst.getAttribute('data-i'), 1); relist(key); kotor();
      } else if (b.hasAttribute('data-mv') && lst) {
        var key2 = lst.parentNode.id.replace('L_', ''), i = +lst.getAttribute('data-i'), j = i + +b.getAttribute('data-mv'), arr = draft[key2];
        if (j >= 0 && j < arr.length) { var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp; relist(key2); kotor(); }
      } else if (b.hasAttribute('data-var')) {
        var ta = document.getElementById('f_template_wa'), v = '{' + b.getAttribute('data-var') + '}', s = ta.selectionStart || ta.value.length, en = ta.selectionEnd || s;
        ta.value = ta.value.slice(0, s) + v + ta.value.slice(en); draft.template_wa = ta.value; ta.focus(); ta.selectionStart = ta.selectionEnd = s + v.length; kotor(); pratinjauTpl();
      } else if (b.hasAttribute('data-up')) { unggahFoto(b); }
      else if (b.hasAttribute('data-rm')) { draft[b.getAttribute('data-rm')] = ''; kotor(); gantiFoto(b.getAttribute('data-rm')); }
      else if (b.hasAttribute('data-upm')) { unggahMusik(b); }
      else if (b.hasAttribute('data-latar')) { pilihLatar(b); }
      else if (b.id === 'btnBatal') { V.dirtyForm = false; A.rerender('undangan'); }
      else if (b.id === 'btnSimpan') { simpan(b); }
    });
  }
  function relist(k) {
    var box = document.getElementById('L_' + k); if (!box) return;
    box.innerHTML = { susunan_acara: listSusunan, dresscode: listDress, tata_tertib: listRules, musik: listMusik }[k](); icFill(box);
  }
  function gantiFoto(k) {
    var wrap = document.querySelector('[data-up="' + k + '"]'); if (!wrap) return;
    var f = wrap.closest('.field'), t = wrap.getAttribute('data-t'), label = f.querySelector('.lbl').textContent;
    var tmp = document.createElement('div'); tmp.innerHTML = foto(k, label, t); f.replaceWith(tmp.firstChild); icFill(document.getElementById('v-undangan'));
  }
  function pilihBerkas(accept) {
    return new Promise(function (res) { var i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = function () { res(i.files && i.files[0]); }; i.click(); });
  }
  function unggahFoto(btn) {
    var k = btn.getAttribute('data-up'), t = btn.getAttribute('data-t');
    pilihBerkas('image/*').then(function (f) {
      if (!f) return;
      A.busy(btn, A.unggahGambar(f, t).then(function (r) { draft[k] = r.url; kotor(); gantiFoto(k); }).catch(A.fail));
    });
  }
  function unggahMusik(btn) {
    pilihBerkas('audio/*,.mp3,.m4a').then(function (f) {
      if (!f) return;
      if (f.size > 10 * 1048576) return U.toast('Ukuran audio maksimal 10 MB.', 'err');
      A.busy(btn, A.unggahBerkas(f, 'musik').then(function (r) {
        draft.musik.push({ judul: f.name.replace(/\.[^.]+$/, '').slice(0, 80), artis: '', url: r.url }); relist('musik'); kotor(); U.toast('Musik terunggah.');
      }).catch(A.fail));
    });
  }
  function simpan(btn) {
    // validasi ringan
    var salah = '';
    if (draft.tanggal_pemberkatan && !/^\d{4}-\d{2}-\d{2}$/.test(draft.tanggal_pemberkatan)) salah = 'Format tanggal pemberkatan tidak valid.';
    ['link_maps_gereja', 'link_maps_resepsi'].forEach(function (k) { if (draft[k] && !/^https?:\/\//i.test(draft[k])) salah = 'Tautan Maps harus diawali https://'; });
    (draft.musik || []).forEach(function (m) { if (m.url && !/^https?:\/\//i.test(m.url)) salah = 'Tautan musik harus diawali https://'; });
    if (salah) return U.toast(salah, 'err');
    var kirim = JSON.parse(JSON.stringify(draft)); delete kirim.diubah_pada; delete kirim.id;
    kirim.musik = kirim.musik.filter(function (m) { return m.url; });
    kirim.susunan_acara = kirim.susunan_acara.filter(function (x) { return x.judul; });
    kirim.dresscode = kirim.dresscode.filter(function (x) { return x.hex; });
    kirim.tata_tertib = kirim.tata_tertib.filter(function (x) { return x.teks; });
    A.busy(btn, A.opt({
      scopes: ['cfg'], apply: function () { S.cfg = Object.assign({}, S.cfg, kirim); V.dirtyForm = false; document.getElementById('saveBar').hidden = true; },
      call: function () { return A.call('cfgSimpan', kirim); },
      ok: function (r) { if (r.data && r.data.cfg) S.cfg = r.data.cfg; }, msg: 'Perubahan tersimpan. Halaman undangan akan menyesuaikan.'
    }).catch(function () { V.dirtyForm = true; document.getElementById('saveBar') && (document.getElementById('saveBar').hidden = false); }));
  }
  V = { deps: ['cfg'], dirtyForm: false, render: function (el) { if (V.dirtyForm && el.firstChild) return; bentuk(el); } };
  A.register('undangan', V);
})();
