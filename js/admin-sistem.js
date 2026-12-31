/* admin-sistem.js — Notifikasi WhatsApp (Fonnte, blast, antrean) & Pengaturan (sandi, token, alamat, migrasi, sistem) */
(function () {
  var A = window.A, S = A.S, esc = U.esc, ic = window.ic, $ = A.$;
  A.antriJalan = function () { var h = S.antrian && S.antrian.hitung; return !!(h && (h.Antri || h.Mengirim)); };

  var BADGE = { Antri: 'badge-pend', Mengirim: 'badge-sent', Terkirim: 'badge-ok', Gagal: 'badge-no', Batal: 'badge-gray', Berjalan: 'badge-sent', Selesai: 'badge-ok', Dihentikan: 'badge-gray' };
  var bdg = function (s) { return '<span class="badge ' + (BADGE[s] || 'badge-gray') + '">' + esc(s) + '</span>'; };
  var sw = function (id, on, attrs) { return '<label class="sw"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + (attrs || '') + '><i></i></label>'; };

  /* =================== NOTIFIKASI =================== */
  function simpanSistem(patch, msg) {
    var lama = {}; Object.keys(patch).forEach(function (k) { lama[k] = S.sistem[k]; });
    return A.opt({ scopes: ['sistem'], apply: function () { Object.assign(S.sistem, patch); },
      call: function () { return A.call('notifSimpan', patch); },
      ok: function (r) { if (r.data && r.data.sistem) S.sistem = r.data.sistem; }, msg: msg });
  }
  function blastModal(ids) {
    var s = S.sistem, c = S.cfg, ada = ids && ids.length, belum = (S.tamu || []).filter(function (t) { return t.status_kirim !== 'Terkirim'; }).length;
    var m = A.modal({ wide: true, title: 'Blast WhatsApp', body: '<div class="stack">' +
      (!S.rahasia.FONNTE_TOKEN || !S.rahasia.FONNTE_TOKEN.ada ? '<div class="note err">Token Fonnte belum diisi. Isi di menu <b>Pengaturan → WhatsApp</b> terlebih dahulu.</div>' : '') +
      (!s.wa_aktif ? '<div class="note">Saklar utama WhatsApp masih nonaktif. Aktifkan di halaman Notifikasi WA sebelum mengirim.</div>' : '') +
      '<div class="fgrid"><label class="field"><span class="lbl">Sasaran</span><select class="select" id="bsSas">' +
      (ada ? '<option value="pilih">' + ids.length + ' tamu terpilih</option>' : '') + '<option value="belum"' + (ada ? '' : ' selected') + '>Semua tamu yang belum dikirim (' + belum + ')</option><option value="semua">Semua tamu (' + (S.tamu || []).length + ')</option></select></label>' +
      '<label class="field"><span class="lbl">Jenis</span><select class="select" id="bsJenis"><option value="UNDANGAN">Undangan</option><option value="PENGINGAT">Pengingat</option><option value="KUSTOM">Pesan kustom</option></select></label>' +
      '<label class="field full"><span class="lbl">Judul (catatan internal)</span><input class="input" id="bsJudul" maxlength="80" value="Undangan ' + esc(c.panggilan_pria || '') + ' &amp; ' + esc(c.panggilan_wanita || '') + '"></label>' +
      '<label class="field full"><span class="lbl">Isi pesan</span><textarea class="textarea" id="bsPesan" rows="9" maxlength="2000">' + esc(c.template_wa) + '</textarea><span class="hint">Variabel: {nama} {link} {mempelai} {tanggal} {waktu} {gereja} {alamat} {resepsi}</span></label>' +
      '<label class="field"><span class="lbl">Pesan per putaran</span><select class="select" id="bsBatch">' + [10, 20, 50].map(function (n) { return '<option' + (n === s.batch ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
      '<label class="field"><span class="lbl">Jeda acak antar pesan (detik)</span><div class="row"><input class="input" id="bsMin" type="number" min="1" max="60" value="' + s.jeda_min + '" style="width:80px"><span>sampai</span><input class="input" id="bsMax" type="number" min="1" max="90" value="' + s.jeda_max + '" style="width:80px"></div></label></div>' +
      '<div><span class="lbl" style="font-weight:500">Pratinjau (tamu pertama)</span><div class="preview-wa" id="bsPrev" style="margin-top:6px"></div></div><p class="hint" id="bsInfo"></p></div>',
      foot: '<button class="btn btn-outline" data-n>Batal</button><button class="btn btn-primary" data-y>' + ic('send') + 'Mulai kirim</button>' });
    var contoh = function () { var l = ada ? (S.tamu || []).filter(function (t) { return ids.indexOf(t.id_tamu) > -1; }) : (S.tamu || []); return l[0] || { nama_tamu: 'Bapak/Ibu Contoh', kode_unik_url: 'ABC2345' }; };
    var hitung = function () {
      var sas = $('bsSas').value, l = (S.tamu || []).filter(function (t) { return sas === 'pilih' ? ids.indexOf(t.id_tamu) > -1 : sas === 'belum' ? t.status_kirim !== 'Terkirim' : true; });
      var sah = l.filter(function (t) { return t.no_wa && t.opt_out !== 'YA' && t.status_wa !== 'Tidak Terdaftar'; }).length, rata = ((+$('bsMin').value || 3) + (+$('bsMax').value || 8)) / 2;
      $('bsInfo').textContent = sah + ' penerima valid dari ' + l.length + ' tamu (tanpa nomor / opt-out / bukan WA dilewati). Perkiraan selesai ± ' + Math.max(1, Math.round(sah * rata / 60)) + ' menit (diproses otomatis tiap menit di latar belakang).';
      var save = S.cfg; S.cfg = Object.assign({}, S.cfg, { template_wa: $('bsPesan').value }); $('bsPrev').textContent = A.pesanTamu(contoh()); S.cfg = save;
      return sah;
    };
    ['bsSas', 'bsPesan', 'bsMin', 'bsMax'].forEach(function (id) { $(id).addEventListener('input', hitung); }); hitung();
    m.el.querySelector('[data-n]').onclick = m.close;
    m.el.querySelector('[data-y]').onclick = function () {
      var sah = hitung(); if (!sah) return U.toast('Tidak ada penerima valid.', 'err');
      var sas = $('bsSas').value, data = { judul: $('bsJudul').value, jenis: $('bsJenis').value, pesan: $('bsPesan').value, batch: +$('bsBatch').value, jeda_min: +$('bsMin').value, jeda_max: +$('bsMax').value, app_url: A.baseUrl() };
      if (sas === 'pilih') data.ids = ids; else if (sas === 'belum') data.hanya_belum_kirim = true;
      A.confirm('Mulai blast', 'Kirim pesan ke ' + sah + ' penerima? Pesan dikirim bertahap dengan jeda acak untuk melindungi nomor WhatsApp Anda.', 'Mulai kirim', false).then(function (y) {
        if (!y) return;
        var b = m.el.querySelector('[data-y]');
        A.busy(b, A.call('blastBuat', data, { timeout: 60000 }).then(function (r) {
          var d = r.data; S.blast = [d.blast].concat(S.blast || []);
          S.antrian = S.antrian || { hitung: {}, terbaru: [] }; S.antrian.hitung.Antri = (S.antrian.hitung.Antri || 0) + d.antri;
          A.touch('blast'); A.touch('antrian'); m.close(); U.toast(d.antri + ' pesan masuk antrean dan segera dikirim.'); A.go('notif'); setTimeout(function () { A.sync(true); }, 1500);
        }).catch(A.fail));
      });
    };
  }
  A.blastModal = blastModal;

  function renderNotif(el) {
    var s = S.sistem, h = (S.antrian && S.antrian.hitung) || {}, tok = (S.rahasia && S.rahasia.FONNTE_TOKEN) || {};
    var tot = (h.Antri || 0) + (h.Mengirim || 0) + (h.Terkirim || 0) + (h.Gagal || 0) + (h.Batal || 0);
    el.innerHTML =
      '<div class="grid g2"><div class="card card-pad"><div class="card-h"><div><h2>Saklar &amp; Kejadian</h2><p>Notifikasi otomatis ke Admin saat ada RSVP masuk.</p></div></div><div class="stack">' +
      '<div class="row between"><div><b>WhatsApp (Fonnte)</b><div class="hint">Token: ' + (tok.ada ? '<code class="k">' + esc(tok.mask) + '</code>' : '<span style="color:var(--err)">belum diisi</span> — isi di Pengaturan') + '</div></div>' + sw('nfWa', s.wa_aktif) + '</div>' +
      '<div class="row between"><div><b>Email</b><div class="hint">Cadangan lewat Gmail akun pemilik script</div></div>' + sw('nfEm', s.email_aktif) + '</div>' +
      '<div class="sect-t">Matriks kejadian</div>' +
      (s.events || []).map(function (ev) { var x = (s.matriks || {})[ev.kode] || {}; return '<div class="row between"><span>' + esc(ev.label) + '</span><span class="row" style="gap:14px"><label class="row" style="gap:6px"><input type="checkbox" class="chk" data-mx="' + ev.kode + '" data-k="wa"' + (x.wa ? ' checked' : '') + '>WA</label><label class="row" style="gap:6px"><input type="checkbox" class="chk" data-mx="' + ev.kode + '" data-k="email"' + (x.email ? ' checked' : '') + '>Email</label></span></div>'; }).join('') +
      '<div class="sect-t">Penerima notifikasi Admin</div><div class="fgrid"><label class="field"><span class="lbl">No. WA Admin</span><input class="input" id="nfAwa" inputmode="tel" value="' + esc(U.hpFmt(s.admin_wa)) + '" placeholder="0812-…"></label><label class="field"><span class="lbl">Email Admin</span><input class="input" id="nfAem" type="email" value="' + esc(s.admin_email) + '" placeholder="nama@gmail.com"></label></div>' +
      '<div class="row"><button class="btn btn-primary btn-sm" type="button" id="nfSave">Simpan</button><button class="btn btn-soft btn-sm" type="button" id="nfTes">' + ic('send') + 'Kirim pesan uji</button></div></div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Antrean Pengiriman</h2><p>Dikirim otomatis tiap menit di latar belakang, tanpa memperlambat aplikasi.</p></div><button class="btn btn-gold-outline btn-sm" type="button" id="nfProses">' + ic('refresh') + 'Proses sekarang</button></div>' +
      '<div class="row" style="gap:8px;margin-bottom:12px">' + ['Antri', 'Mengirim', 'Terkirim', 'Gagal', 'Batal'].map(function (k) { return '<span class="chip">' + bdg(k) + ' <b>' + (h[k] || 0) + '</b></span>'; }).join('') + '</div>' +
      '<div class="bar-p" title="Terkirim"><i style="width:' + (tot ? Math.round((h.Terkirim || 0) / tot * 100) : 0) + '%"></i></div><p class="hint">' + (tot ? Math.round((h.Terkirim || 0) / tot * 100) : 0) + '% dari ' + tot + ' pesan terkirim</p>' +
      '<div class="row mt"><button class="btn btn-primary" type="button" id="nfBlast">' + ic('send') + 'Buat Blast Baru</button></div></div></div>' +

      '<div class="card card-pad mt"><div class="card-h"><div><h2>Riwayat Blast</h2><p>30 blast terakhir.</p></div></div>' +
      ((S.blast || []).length ? '<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Judul</th><th>Waktu</th><th>Progres</th><th>Status</th><th class="act"></th></tr></thead><tbody>' + S.blast.map(function (b) {
        var p = b.total ? Math.round((b.terkirim + b.gagal) / b.total * 100) : 0;
        return '<tr data-id="' + esc(b.blast_id) + '"><td class="nm"><b>' + esc(b.judul) + '</b><small>' + esc(b.sasaran) + '</small></td><td data-l="Waktu">' + esc(U.tglWaktu(b.tanggal)) + '</td><td data-l="Progres" style="min-width:150px"><div class="bar-p"><i style="width:' + p + '%"></i></div><small class="muted">' + b.terkirim + ' terkirim • ' + b.gagal + ' gagal • ' + b.total + ' total</small></td><td data-l="Status">' + bdg(b.status) + '</td><td class="act">' + (b.status === 'Berjalan' ? '<button class="btn btn-sm btn-danger" type="button" data-a="stop">' + ic('stop') + 'Hentikan</button>' : '') + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">' + ic('send') + 'Belum ada blast.</div>') + '</div>' +

      '<div class="card card-pad mt"><div class="card-h"><div><h2>Pesan Terbaru</h2><p>40 pesan terakhir di antrean.</p></div></div>' +
      ((S.antrian && S.antrian.terbaru || []).length ? '<div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>Penerima</th><th>Kanal</th><th>Jenis</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' + S.antrian.terbaru.map(function (q) {
        return '<tr><td class="nm"><b>' + esc(q.nama_penerima || q.tujuan) + '</b><small>' + esc(q.tujuan) + '</small></td><td data-l="Kanal">' + esc(q.kanal) + '</td><td data-l="Jenis">' + esc(q.event) + '</td><td data-l="Status">' + bdg(q.status) + (q.percobaan > 1 ? ' <small class="muted">x' + q.percobaan + '</small>' : '') + '</td><td data-l="Ket" class="muted" style="max-width:260px;word-break:break-word">' + esc(q.respon) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="empty">' + ic('chat') + 'Antrean kosong.</div>') + '</div>';
    icFill(el);
  }
  function pasangNotif(el) {
    el.addEventListener('change', function (e) {
      var t = e.target;
      if (t.id === 'nfWa') simpanSistem({ wa_aktif: t.checked }).catch(function () {});
      else if (t.id === 'nfEm') simpanSistem({ email_aktif: t.checked }).catch(function () {});
      else if (t.hasAttribute('data-mx')) {
        var mx = JSON.parse(JSON.stringify(S.sistem.matriks || {})), k = t.getAttribute('data-mx'); mx[k] = mx[k] || {}; mx[k][t.getAttribute('data-k')] = t.checked;
        simpanSistem({ matriks: mx }).catch(function () {});
      }
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'nfBlast') blastModal();
      else if (b.id === 'nfSave') {
        var wa = U.hp08($('nfAwa').value), em = $('nfAem').value.trim();
        if (wa && !/^08\d{8,12}$/.test(wa)) return U.toast('Nomor WA Admin tidak valid.', 'err');
        A.busy(b, simpanSistem({ admin_wa: wa, admin_email: em }, 'Penerima notifikasi tersimpan.').catch(function () {}));
      } else if (b.id === 'nfTes') {
        A.busy(b, A.call('notifTes', { tujuan: U.hp08($('nfAwa').value) }, { timeout: 40000 }).then(function (r) { U.toast(r.data.info, r.data.berhasil ? undefined : 'err'); }).catch(A.fail));
      } else if (b.id === 'nfProses') {
        A.busy(b, A.call('notifProses', {}, { timeout: 120000 }).then(function (r) {
          S.antrian = r.data.antrian; S.blast = r.data.blast; A.touch('antrian'); A.touch('blast'); A.sync(true);
          var h = r.data.hasil || {}; U.toast(h.info ? h.info : 'Diproses: ' + (h.proses || 0) + ' pesan.');
        }).catch(A.fail));
      } else if (b.getAttribute('data-a') === 'stop') {
        var id = b.closest('tr').getAttribute('data-id');
        A.confirm('Hentikan blast', 'Pesan yang masih antre akan dibatalkan. Yang sudah terkirim tidak dapat ditarik.', 'Hentikan').then(function (y) {
          if (y) A.call('blastHentikan', { id: id }).then(function (r) { var x = S.blast.find(function (z) { return z.blast_id === id; }); if (x) x.status = 'Dihentikan'; A.touch('blast'); U.toast(r.data.dibatalkan + ' pesan dibatalkan.'); A.sync(true); }).catch(A.fail);
        });
      }
    });
  }
  A.register('notif', { deps: ['sistem', 'antrian', 'blast', 'tamu', 'cfg'], render: function (el) { if (!el._p) { el._p = 1; pasangNotif(el); } renderNotif(el); } });

  /* =================== PENGATURAN =================== */
  function renderPengaturan(el) {
    var s = S.sistem, tok = (S.rahasia && S.rahasia.FONNTE_TOKEN) || {}, app = S.app || {};
    el.innerHTML = '<div class="grid g2">' +
      '<div class="card card-pad"><div class="card-h"><div><h2>Alamat Undangan</h2><p>Dipakai untuk tautan tamu, pesan WA, dan tombol “Buka Undangan Publik”.</p></div></div><div class="stack"><label class="field"><span class="lbl">URL halaman undangan</span><input class="input" id="pgUrl" type="url" inputmode="url" value="' + esc(s.app_url || '') + '" placeholder="https://username.github.io/undangan/"></label><p class="hint">Terisi otomatis saat Anda pertama kali membuka Admin dari GitHub Pages. Pastikan berakhiran “/” atau “index.html”.</p><button class="btn btn-primary btn-sm" id="pgUrlSave" type="button">Simpan alamat</button></div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>WhatsApp (Fonnte)</h2><p>Token disimpan aman di server (Script Properties), tidak pernah dikirim balik ke browser.</p></div></div><div class="stack">' +
      '<div class="row between"><span>Status token</span>' + (tok.ada ? '<span class="badge badge-ok">Terpasang <code class="k" style="margin-left:6px">' + esc(tok.mask) + '</code></span>' : '<span class="badge badge-pend">Belum diisi</span>') + '</div>' +
      '<label class="field"><span class="lbl">' + (tok.ada ? 'Ganti token' : 'Token Fonnte') + '</span><span class="pw"><input class="input" id="pgTok" type="password" autocomplete="off" spellcheck="false" placeholder="' + (tok.ada ? 'Kosongkan bila tidak diganti' : 'Tempel token dari fonnte.com') + '"><button type="button" id="pgTokEye" aria-label="Tampilkan">' + ic('eye') + '</button></span></label>' +
      '<div class="row"><button class="btn btn-primary btn-sm" id="pgTokSave" type="button">Simpan token</button>' + (tok.ada ? '<button class="btn btn-danger btn-sm" id="pgTokDel" type="button">Hapus token</button>' : '') + '</div></div></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Ganti Kata Sandi</h2><p>Semua sesi lain otomatis keluar setelah sandi diganti.</p></div></div><form class="stack" id="pgPw" autocomplete="off">' +
      '<input type="text" autocomplete="username" hidden>' +
      '<label class="field"><span class="lbl">Sandi lama</span><input class="input" id="pwLama" type="password" autocomplete="current-password"></label>' +
      '<label class="field"><span class="lbl">Sandi baru</span><input class="input" id="pwBaru" type="password" autocomplete="new-password" placeholder="Minimal 8 karakter, huruf &amp; angka"></label>' +
      '<label class="field"><span class="lbl">Ulangi sandi baru</span><input class="input" id="pwUlang" type="password" autocomplete="new-password"></label><p class="err-text" id="pwErr" role="alert"></p>' +
      '<button class="btn btn-primary btn-sm" type="submit">Ganti sandi</button></form></div>' +

      '<div class="card card-pad"><div class="card-h"><div><h2>Sistem</h2><p>Informasi aplikasi &amp; penyimpanan.</p></div></div><dl class="kv">' +
      '<dt>Versi aplikasi</dt><dd>' + esc(app.v || '-') + '</dd><dt>Spreadsheet</dt><dd>' + (app.sheetUrl ? '<a href="' + esc(app.sheetUrl) + '" target="_blank" rel="noopener">Buka Google Sheets</a>' : '-') + '</dd>' +
      '<dt>Folder Drive</dt><dd>' + (app.folderUrl ? '<a href="' + esc(app.folderUrl) + '" target="_blank" rel="noopener">Buka folder aset</a>' : 'dibuat saat unggah pertama') + '</dd>' +
      '<dt>Tamu / RSVP</dt><dd>' + (S.tamu || []).length + ' / ' + (S.rsvp || []).length + '</dd></dl>' +
      '<div class="row mt"><button class="btn btn-soft btn-sm" id="pgSeg" type="button">' + ic('refresh') + 'Segarkan data &amp; cache</button></div></div></div>' +

      '<div class="card card-pad mt"><div class="card-h"><div><h2>Migrasi dari Spreadsheet Lama</h2><p>Salin data tamu, RSVP, galeri, dan amplop dari spreadsheet versi sebelumnya. Spreadsheet lama hanya dibaca, tidak diubah.</p></div></div><div class="stack">' +
      '<div class="fgrid"><label class="field full"><span class="lbl">URL atau ID spreadsheet sumber</span><input class="input" id="mgSrc" placeholder="https://docs.google.com/spreadsheets/d/…" autocomplete="off"></label></div>' +
      '<label class="row" style="gap:10px"><span class="sw"><input type="checkbox" id="mgTimpa"><i></i></span><span>Ikut salin pengaturan undangan (menimpa isi Edit Undangan)</span></label>' +
      '<div class="row"><button class="btn btn-soft btn-sm" id="mgScan" type="button">1. Pindai (simulasi)</button><button class="btn btn-primary btn-sm" id="mgRun" type="button" disabled>2. Jalankan migrasi</button></div><div id="mgOut"></div>' +
      '<p class="hint">Aman diulang: data yang sama tidak digandakan. Jalankan lagi sesaat sebelum peluncuran untuk menangkap data terbaru.</p></div></div>';
    icFill(el);
  }
  var scanned = '';
  function tabelMigrasi(d) {
    var nama = { Pengaturan_Undangan: 'Pengaturan undangan', Daftar_Tamu: 'Daftar tamu', RSVP_BukuTamu: 'RSVP & buku tamu', Amplop_Digital: 'Amplop digital', Galeri_Foto: 'Galeri foto' };
    return '<div class="tbl-wrap"><table class="tbl" style="min-width:420px"><thead><tr><th>Data</th><th class="num">Ditambah</th><th class="num">Diperbarui</th><th class="num">Dilewati</th></tr></thead><tbody>' + (d.hasil || []).map(function (r) {
      return '<tr><td>' + esc(nama[r.sheet] || r.sheet) + '</td>' + (r.ada === false ? '<td colspan="3" class="muted">tidak ada di sumber</td>' : '<td class="num">' + (r.inserted || 0) + '</td><td class="num">' + (r.updated || 0) + '</td><td class="num">' + (r.skipped || 0) + '</td>') + '</tr>';
    }).join('') + '</tbody></table></div>';
  }
  function pasangPengaturan(el) {
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'pgTokEye') { var i = $('pgTok'), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.innerHTML = ic(on ? 'eye_off' : 'eye'); }
      else if (b.id === 'pgUrlSave') { var u = $('pgUrl').value.trim(); if (u && !/^https:\/\//i.test(u)) return U.toast('Alamat harus diawali https://', 'err'); A.busy(b, simpanSistem({ app_url: u }, 'Alamat undangan tersimpan.').catch(function () {})); }
      else if (b.id === 'pgTokSave') {
        var v = $('pgTok').value.trim(); if (!v) return U.toast('Tempel token terlebih dahulu.', 'err');
        A.busy(b, A.call('rahasiaSimpan', { FONNTE_TOKEN: v }).then(function (r) { S.rahasia = r.data.rahasia; $('pgTok').value = ''; A.rerender('pengaturan'); A.touch('sistem'); U.toast('Token Fonnte tersimpan.'); }).catch(A.fail));
      } else if (b.id === 'pgTokDel') {
        A.confirm('Hapus token', 'Hapus token Fonnte dari server? Pengiriman WhatsApp otomatis akan berhenti.', 'Hapus').then(function (y) {
          if (y) A.call('rahasiaSimpan', { FONNTE_TOKEN: '__HAPUS__' }).then(function (r) { S.rahasia = r.data.rahasia; A.rerender('pengaturan'); A.touch('sistem'); U.toast('Token dihapus.'); }).catch(A.fail);
        });
      } else if (b.id === 'pgSeg') {
        A.busy(b, A.call('segarkan', {}, { timeout: 40000 }).then(function (r) {
          var bt = r.data; ['cfg', 'tamu', 'rsvp', 'amplop', 'galeri', 'sistem', 'antrian', 'blast'].forEach(function (k) { S[k] = bt[k]; }); S.rahasia = bt.rahasia; S.app = bt.app; A.have = JSON.parse(JSON.stringify(bt.ver || {}));
          Object.keys(A.views).forEach(function (n) { A.views[n].dirty = true; }); A.views.undangan.dirtyForm = false; A.rerender(A.cur); U.toast('Data disegarkan dari spreadsheet.');
        }).catch(A.fail));
      } else if (b.id === 'mgScan' || b.id === 'mgRun') {
        var src = $('mgSrc').value.trim(); if (!src) return U.toast('Isi URL atau ID spreadsheet sumber.', 'err');
        var run = b.id === 'mgRun';
        var go = function () {
          A.busy(b, A.call(run ? 'migrasiJalankan' : 'migrasiPindai', { sumber: src, timpa_pengaturan: $('mgTimpa').checked }, { timeout: 180000 }).then(function (r) {
            $('mgOut').innerHTML = '<div class="note ' + (run ? 'ok' : '') + '" style="margin-bottom:10px">' + (run ? 'Migrasi selesai.' : 'Hasil simulasi — belum ada data yang ditulis.') + '</div>' + tabelMigrasi(r.data);
            if (!run) { scanned = src; $('mgRun').disabled = false; } else { A.sync(true); }
          }).catch(function (e) { $('mgOut').innerHTML = '<div class="note err">' + esc(e.message) + '</div>'; }));
        };
        if (run) A.confirm('Jalankan migrasi', 'Data dari spreadsheet sumber akan ditulis ke aplikasi ini (aman diulang, tidak menggandakan). Lanjutkan?', 'Jalankan', false).then(function (y) { if (y) go(); }); else go();
      }
    });
    el.addEventListener('input', function (e) { if (e.target.id === 'mgSrc') $('mgRun').disabled = e.target.value.trim() !== scanned; });
    el.addEventListener('submit', function (e) {
      if (e.target.id !== 'pgPw') return; e.preventDefault();
      var lama = $('pwLama').value, baru = $('pwBaru').value, ul = $('pwUlang').value, err = $('pwErr'); err.textContent = '';
      if (!lama) return err.textContent = 'Isi sandi lama.';
      if (baru.length < 8 || !/\d/.test(baru) || !/[A-Za-z]/.test(baru)) return err.textContent = 'Sandi baru minimal 8 karakter dan mengandung huruf serta angka.';
      if (baru !== ul) return err.textContent = 'Ulangi sandi baru dengan sama persis.';
      A.busy(e.target.querySelector('[type=submit]'), A.call('gantiSandi', { lama: lama, baru: baru }).then(function (r) {
        API.setToken(r.data.token); $('pwLama').value = $('pwBaru').value = $('pwUlang').value = ''; U.toast('Kata sandi diganti. Sesi di perangkat lain berakhir.');
      }).catch(function (x) { err.textContent = x.message; }));
    });
  }
  A.register('pengaturan', { deps: ['sistem', 'tamu', 'rsvp'], render: function (el) {
    var aktif = el.contains(document.activeElement) && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (aktif && el._built) return;     // jangan mengganggu pengetikan saat sync datang
    if (!el._p) { el._p = 1; pasangPengaturan(el); } el._built = 1; renderPengaturan(el);
  } });
})();
