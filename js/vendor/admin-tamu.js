/* admin-tamu.js — Daftar Tamu & generator tautan WA (cari/saring/halaman, tambah, impor, edit, hapus, kirim WA) */
(function () {
  var A = window.A, S = A.S, esc = U.esc, ic = window.ic, $ = A.$;
  var st = { q: '', kat: '', kirim: '', rsvp: '', page: 1, per: 25, sel: {} };
  A.tamuSel = function () { return Object.keys(st.sel); };

  function waBadge(t) {
    if (t.opt_out === 'YA') return '<span class="badge badge-gray" title="Tidak ingin dihubungi">Opt-out</span>';
    if (t.status_wa === 'Terdaftar') return '<span class="badge badge-ok" title="Terdaftar di WhatsApp">WA ✓</span>';
    if (t.status_wa === 'Tidak Terdaftar') return '<span class="badge badge-no" title="Nomor tidak terdaftar di WhatsApp">Bukan WA</span>';
    return '';
  }
  function filtered(ring) {
    var q = U.norm(st.q), peta = {};
    ring.rows.forEach(function (x) { if (x.tamu) peta[x.tamu.id_tamu] = x.status; });
    var list = (S.tamu || []).slice().reverse().filter(function (t) {
      if (q && U.norm(t.nama_tamu + ' ' + t.no_wa + ' ' + t.tag + ' ' + t.kategori_tamu).indexOf(q) < 0) return false;
      if (st.kat && t.kategori_tamu !== st.kat) return false;
      if (st.kirim && (t.status_kirim === 'Terkirim' ? 'Terkirim' : 'Belum Dikirim') !== st.kirim) return false;
      if (st.rsvp && peta[t.id_tamu] !== st.rsvp) return false;
      return true;
    });
    return { list: list, peta: peta };
  }

  function baris(t, rsvp) {
    var sent = t.status_kirim === 'Terkirim', ada = !!t.no_wa;
    return '<tr data-id="' + esc(t.id_tamu) + '"' + (st.sel[t.id_tamu] ? ' class="sel"' : '') + '>' +
      '<td class="sel-c" style="width:36px"><input type="checkbox" class="chk" data-sel aria-label="Pilih ' + esc(t.nama_tamu) + '"' + (st.sel[t.id_tamu] ? ' checked' : '') + '></td>' +
      '<td class="nm"><b>' + esc(t.nama_tamu) + '</b>' + (t.tag ? '<small>' + esc(t.tag) + '</small>' : '') + '</td>' +
      '<td data-l="Kategori" class="muted">' + esc(t.kategori_tamu) + '</td>' +
      '<td data-l="WA" class="wa">' + (ada ? esc(U.hpFmt(t.no_wa)) : '<span class="muted">—</span>') + ' ' + waBadge(t) + '</td>' +
      '<td data-l="Kirim"><span class="badge ' + (sent ? 'badge-sent' : 'badge-pend') + '">' + (sent ? 'Terkirim' : 'Belum Dikirim') + '</span></td>' +
      '<td data-l="RSVP">' + A.badgeStatus(rsvp || 'Belum Konfirmasi') + '</td>' +
      '<td class="act"><button class="btn btn-sm btn-soft btn-link-s" type="button" data-a="link" title="Salin tautan undangan" aria-label="Salin tautan">' + ic('copy') + '<span>Salin Link</span></button> ' +
      '<button class="btn btn-sm btn-gold-outline" type="button" data-a="wa"' + (ada ? '' : ' disabled title="Nomor WA belum diisi"') + '>' + ic('send') + '<span>Kirim WA</span></button>' +
      '<button class="icon-btn" type="button" data-a="edit" aria-label="Ubah">' + ic('pencil') + '</button>' +
      '<button class="icon-btn danger" type="button" data-a="del" aria-label="Hapus">' + ic('trash') + '</button></td></tr>';
  }

  function isi() {
    var ring = A.ringkas(), f = filtered(ring), n = f.list.length, hal = Math.max(1, Math.ceil(n / st.per));
    if (st.page > hal) st.page = hal;
    var mulai = (st.page - 1) * st.per, tampil = f.list.slice(mulai, mulai + st.per);
    // kategori
    var kats = {}; (S.tamu || []).forEach(function (t) { kats[t.kategori_tamu] = 1; });
    var sel = $('tmKat'), cur = st.kat;
    sel.innerHTML = '<option value="">Semua Kategori</option>' + Object.keys(kats).sort().map(function (k) { return '<option' + (k === cur ? ' selected' : '') + ' value="' + esc(k) + '">' + esc(k) + '</option>'; }).join('');
    $('tmBody').innerHTML = tampil.length ? tampil.map(function (t) { return baris(t, f.peta[t.id_tamu]); }).join('') :
      '<tr><td colspan="7"><div class="empty">' + ic('users') + ((S.tamu || []).length ? 'Tidak ada tamu yang cocok dengan pencarian.' : 'Belum ada tamu. Klik “Tambah Tamu” atau “Impor”.') + '</div></td></tr>';
    var belum = (S.tamu || []).filter(function (t) { return t.status_kirim !== 'Terkirim'; }).length;
    $('tmInfo').textContent = n + ' tamu' + (n !== (S.tamu || []).length ? ' (dari ' + (S.tamu || []).length + ')' : '') + ' • ' + belum + ' belum dikirim';
    $('tmPage').textContent = 'Halaman ' + st.page + ' / ' + hal;
    $('tmPrev').disabled = st.page <= 1; $('tmNext').disabled = st.page >= hal;
    $('tmPager').hidden = n <= st.per;
    // bulk bar
    var ids = A.tamuSel().filter(function (id) { return (S.tamu || []).some(function (t) { return t.id_tamu === id; }); });
    ids.forEach(function () {}); Object.keys(st.sel).forEach(function (id) { if (ids.indexOf(id) < 0) delete st.sel[id]; });
    $('tmBulk').hidden = !ids.length; $('tmBulkN').textContent = ids.length;
    var all = $('tmAll'); all.checked = tampil.length > 0 && tampil.every(function (t) { return st.sel[t.id_tamu]; });
    icFill($('v-tamu'));
  }

  /* ---------- tambah / ubah ---------- */
  function kategoriList() { var k = {}; (S.tamu || []).forEach(function (t) { k[t.kategori_tamu] = 1; }); ['Keluarga', 'Sahabat', 'Rekan Kerja', 'Paroki', 'Umum'].forEach(function (x) { k[x] = 1; }); return Object.keys(k); }
  function formTamu(t) {
    var ed = !!t;
    t = t || { nama_tamu: '', kategori_tamu: 'Umum', no_wa: '', tag: '', catatan: '' };
    var body = '<div class="stack"><label class="field"><span class="lbl">Nama tamu *</span><input class="input" id="tfNama" maxlength="120" value="' + esc(t.nama_tamu) + '" placeholder="Keluarga Bpk. Antonius" autocomplete="off"></label>' +
      '<div class="fgrid"><label class="field"><span class="lbl">Kategori</span><input class="input" id="tfKat" list="dlKat" maxlength="40" value="' + esc(t.kategori_tamu) + '"><datalist id="dlKat">' + kategoriList().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('') + '</datalist></label>' +
      '<label class="field"><span class="lbl">No. WhatsApp</span><input class="input" id="tfWa" inputmode="tel" maxlength="20" value="' + esc(U.hpFmt(t.no_wa)) + '" placeholder="0812-3456-7890"></label>' +
      '<label class="field"><span class="lbl">Label (opsional)</span><input class="input" id="tfTag" maxlength="60" value="' + esc(t.tag) + '" placeholder="mis. Meja 3"></label>' +
      '<label class="field"><span class="lbl">Catatan (opsional)</span><input class="input" id="tfCat" maxlength="300" value="' + esc(t.catatan) + '"></label></div>' +
      (ed ? '<label class="row" style="gap:10px"><span class="sw"><input type="checkbox" id="tfOpt"' + (t.opt_out === 'YA' ? ' checked' : '') + '><i></i></span><span>Jangan hubungi via blast (opt-out)</span></label>' : '') +
      '<p class="err-text" id="tfErr" role="alert"></p></div>';
    return body;
  }
  function bacaForm() {
    var nama = $('tfNama').value.replace(/\s+/g, ' ').trim(), wa = U.hp08($('tfWa').value);
    if (!nama) return { err: 'Nama tamu wajib diisi.', f: 'tfNama' };
    if (wa && !/^08\d{8,12}$/.test(wa)) return { err: 'Nomor WhatsApp tidak valid (contoh 0812-3456-7890).', f: 'tfWa' };
    return { nama: nama, wa: wa, kat: $('tfKat').value.trim() || 'Umum', tag: $('tfTag').value.trim(), cat: $('tfCat').value.trim(), opt: $('tfOpt') ? $('tfOpt').checked : undefined };
  }
  function tambah() {
    var m = A.modal({ title: 'Tambah Tamu', body: formTamu(), foot: '<button class="btn btn-outline" data-x2>Batal</button><button class="btn btn-soft" data-lagi>Simpan &amp; tambah lagi</button><button class="btn btn-primary" data-ok>Simpan</button>' });
    m.el.querySelector('[data-x2]').onclick = m.close;
    var kirim = function (lagi) {
      var f = bacaForm(); if (f.err) { $('tfErr').textContent = f.err; $(f.f).focus(); return; }
      if ((S.tamu || []).some(function (t) { return U.norm(t.nama_tamu) === U.norm(f.nama) && t.no_wa === f.wa; })) { $('tfErr').textContent = 'Tamu dengan nama & nomor yang sama sudah ada.'; return; }
      var row = { id_tamu: A.idBaru('T', 9), nama_tamu: f.nama, kategori_tamu: f.kat, no_wa: f.wa, kode_unik_url: A.kodeBaru(), status_kirim: 'Belum Dikirim', status_wa: '', cek_wa_at: '', opt_out: '', tag: f.tag, catatan: f.cat, jumlah_pesan: 0, terakhir_dihubungi: '', dibuat_pada: new Date().toISOString() };
      st.page = 1;
      A.opt({ scopes: ['tamu'], apply: function () { S.tamu.push(row); },
        call: function () { return A.call('tamuTambah', { nama: f.nama, wa: f.wa, kategori: f.kat, tag: f.tag, catatan: f.cat, id: row.id_tamu, kode: row.kode_unik_url }); },
        ok: function (r) { var s = r.data && r.data.tamu; if (s) { var i = S.tamu.findIndex(function (x) { return x.id_tamu === row.id_tamu; }); if (i > -1) S.tamu[i] = s; } },
        msg: 'Tamu “' + f.nama + '” ditambahkan.' }).catch(function () {});
      if (lagi) { $('tfNama').value = ''; $('tfWa').value = ''; $('tfTag').value = ''; $('tfCat').value = ''; $('tfNama').focus(); } else m.close();
    };
    m.el.querySelector('[data-ok]').onclick = function () { kirim(false); };
    m.el.querySelector('[data-lagi]').onclick = function () { kirim(true); };
    m.el.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); kirim(false); } });
  }
  function ubah(t) {
    var m = A.modal({ title: 'Ubah Tamu', body: formTamu(t) + '<div class="mt"><span class="lbl" style="font-weight:500">Tautan undangan</span><div class="row mt" style="margin-top:6px"><input class="input" readonly value="' + esc(A.linkTamu(t)) + '" style="flex:1;min-width:0" id="tfLink"><button class="btn btn-soft btn-sm" type="button" data-cp="link">' + ic('copy') + 'Salin</button></div><div class="row mt" style="margin-top:8px"><button class="btn btn-soft btn-sm" type="button" data-cp="pesan">' + ic('copy') + 'Salin pesan lengkap</button></div></div>',
      foot: '<button class="btn btn-outline" data-x2>Batal</button><button class="btn btn-primary" data-ok>Simpan perubahan</button>' });
    m.el.querySelector('[data-x2]').onclick = m.close;
    m.el.querySelectorAll('[data-cp]').forEach(function (b) { b.onclick = function () { U.copy(b.getAttribute('data-cp') === 'link' ? A.linkTamu(t) : A.pesanTamu(t)).then(function () { U.toast('Tersalin.'); }, function () { U.toast('Gagal menyalin.', 'err'); }); }; });
    m.el.querySelector('[data-ok]').onclick = function () {
      var f = bacaForm(); if (f.err) { $('tfErr').textContent = f.err; $(f.f).focus(); return; }
      var patch = { nama_tamu: f.nama, kategori_tamu: f.kat, no_wa: f.wa, tag: f.tag, catatan: f.cat, opt_out: f.opt ? 'YA' : '' };
      if (f.wa !== t.no_wa) { patch.status_wa = ''; patch.cek_wa_at = ''; }
      A.opt({ scopes: ['tamu'], apply: function () { var x = S.tamu.find(function (y) { return y.id_tamu === t.id_tamu; }); if (x) Object.assign(x, patch); },
        call: function () { return A.call('tamuEdit', { id: t.id_tamu, nama: f.nama, kategori: f.kat, wa: f.wa, tag: f.tag, catatan: f.cat, opt_out: !!f.opt }); }, msg: 'Perubahan tersimpan.' }).catch(function () {});
      m.close();
    };
  }
  function hapus(ids) {
    var nm = ids.length === 1 ? '“' + (S.tamu.find(function (t) { return t.id_tamu === ids[0]; }) || {}).nama_tamu + '”' : ids.length + ' tamu';
    A.confirm('Hapus tamu', 'Hapus ' + nm + '? Data RSVP yang sudah masuk tidak ikut terhapus.', 'Hapus').then(function (y) {
      if (!y) return;
      A.opt({ scopes: ['tamu'], apply: function () { S.tamu = S.tamu.filter(function (t) { return ids.indexOf(t.id_tamu) < 0; }); ids.forEach(function (i) { delete st.sel[i]; }); },
        call: function () { return A.call('tamuHapus', { ids: ids }); }, msg: ids.length + ' tamu dihapus.' }).catch(function () {});
    });
  }
  function tandai(ids, status, bukaWa) {
    var now = new Date().toISOString();
    return A.opt({ scopes: ['tamu'], apply: function () {
      S.tamu.forEach(function (t) { if (ids.indexOf(t.id_tamu) > -1) { t.status_kirim = status; if (status === 'Terkirim') { t.jumlah_pesan = (t.jumlah_pesan || 0) + 1; t.terakhir_dihubungi = now; } } });
    }, call: function () { return A.call('tamuTandai', { ids: ids, status: status }); } });
  }
  function kirimWa(t) {
    if (!t.no_wa) return U.toast('Nomor WhatsApp belum diisi.', 'err');
    var url = 'https://wa.me/' + U.hp62(t.no_wa) + '?text=' + encodeURIComponent(A.pesanTamu(t));
    window.open(url, '_blank', 'noopener');
    if (t.status_kirim !== 'Terkirim') tandai([t.id_tamu], 'Terkirim').catch(function () {});
  }

  /* ---------- impor ---------- */
  function parseImpor(teks) {
    var out = [], salah = [];
    teks.split(/\r?\n/).forEach(function (ln, i) {
      ln = ln.trim(); if (!ln) return;
      var c = ln.indexOf('\t') > -1 ? ln.split('\t') : ln.indexOf(';') > -1 ? ln.split(';') : ln.split(',');
      c = c.map(function (x) { return x.replace(/^"|"$/g, '').trim(); });
      if (i === 0 && /^nama/i.test(c[0]) && /wa|hp|telp|nomor/i.test(c.slice(1).join(' '))) return;   // baris judul
      var nama = c[0], wa = U.hp08(c[1] || '');
      if (!nama) return;
      if (wa && !/^08\d{8,12}$/.test(wa)) { salah.push('Baris ' + (i + 1) + ': nomor “' + c[1] + '” tidak valid'); wa = ''; }
      out.push({ nama: nama.slice(0, 120), wa: wa, kategori: (c[2] || 'Umum').slice(0, 40), tag: (c[3] || '').slice(0, 60) });
    });
    return { daftar: out, salah: salah };
  }
  function impor() {
    var m = A.modal({ wide: true, title: 'Impor Daftar Tamu', body: '<div class="stack"><p class="muted">Satu tamu per baris: <code class="k">Nama, No. WhatsApp, Kategori, Label</code>. Bisa juga tempel langsung dari Excel/Google Sheets, atau pilih berkas CSV.</p>' +
      '<textarea class="textarea" id="imTxt" rows="9" placeholder="Keluarga Bpk. Antonius, 081234567890, Keluarga&#10;Maria Goreti &amp; Pasangan, 0856-1122-3344, Sahabat"></textarea>' +
      '<div class="row"><button class="btn btn-soft btn-sm" type="button" id="imFile">' + ic('upload') + 'Pilih berkas CSV</button><span class="hint" id="imInfo"></span></div><div id="imWarn"></div></div>',
      foot: '<button class="btn btn-outline" data-x2>Batal</button><button class="btn btn-primary" data-ok disabled>Impor</button>' });
    var ok = m.el.querySelector('[data-ok]'), hasil = { daftar: [], salah: [] };
    m.el.querySelector('[data-x2]').onclick = m.close;
    var cek = function () {
      hasil = parseImpor($('imTxt').value);
      var ada = {}; (S.tamu || []).forEach(function (t) { ada[U.norm(t.nama_tamu) + '|' + t.no_wa] = 1; });
      var baru = hasil.daftar.filter(function (x) { return !ada[U.norm(x.nama) + '|' + x.wa]; });
      $('imInfo').textContent = hasil.daftar.length ? hasil.daftar.length + ' baris terbaca • ' + baru.length + ' akan ditambahkan • ' + (hasil.daftar.length - baru.length) + ' sudah ada (dilewati)' : '';
      $('imWarn').innerHTML = hasil.salah.length ? '<div class="note">' + hasil.salah.slice(0, 5).map(esc).join('<br>') + (hasil.salah.length > 5 ? '<br>…' : '') + '<br>Tamu tetap diimpor tanpa nomor.</div>' : '';
      ok.disabled = !baru.length; ok._baru = baru;
    };
    $('imTxt').addEventListener('input', U.debounce(cek, 150));
    $('imFile').onclick = function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.txt,text/csv,text/plain';
      i.onchange = function () { var f = i.files[0]; if (!f) return; if (f.size > 1048576) return U.toast('Berkas terlalu besar.', 'err'); var r = new FileReader(); r.onload = function () { $('imTxt').value = String(r.result).replace(/^\uFEFF/, ''); cek(); }; r.readAsText(f); };
      i.click();
    };
    ok.onclick = function () {
      var baru = ok._baru.slice(0, 500); if (ok._baru.length > 500) U.toast('Maksimal 500 tamu per impor; sisanya silakan impor lagi.', 'err');
      var now = new Date().toISOString(), rows = baru.map(function (x) {
        return { id_tamu: A.idBaru('T', 9), nama_tamu: x.nama, kategori_tamu: x.kategori, no_wa: x.wa, kode_unik_url: A.kodeBaru(), status_kirim: 'Belum Dikirim', status_wa: '', cek_wa_at: '', opt_out: '', tag: x.tag, catatan: '', jumlah_pesan: 0, terakhir_dihubungi: '', dibuat_pada: now };
      });
      var kirim = baru.map(function (x, i) { return { nama: x.nama, wa: x.wa, kategori: x.kategori, tag: x.tag, id: rows[i].id_tamu, kode: rows[i].kode_unik_url }; });
      st.page = 1;
      A.busy(ok, A.opt({ scopes: ['tamu'], apply: function () { rows.forEach(function (r) { S.tamu.push(r); }); },
        call: function () { return A.call('tamuMassal', { daftar: kirim }, { timeout: 60000 }); },
        ok: function (r) {
          var d = r.data || {}, benar = {}; (d.tambah || []).forEach(function (t) { benar[t.id_tamu] = t; });
          var mine = {}; rows.forEach(function (x) { mine[x.id_tamu] = 1; });
          S.tamu = S.tamu.filter(function (t) { return !mine[t.id_tamu] || benar[t.id_tamu]; }).map(function (t) { return benar[t.id_tamu] || t; });
          U.toast((d.tambah || []).length + ' tamu diimpor' + (d.lewat ? ', ' + d.lewat + ' sudah ada' : '') + (d.salah && d.salah.length ? ', ' + d.salah.length + ' dilewati' : '') + '.');
        } }).then(m.close, function () {}));
    };
  }

  /* ---------- cek nomor WA ---------- */
  function cekWA(ids) {
    ids = ids.filter(function (id) { var t = S.tamu.find(function (x) { return x.id_tamu === id; }); return t && t.no_wa; }).slice(0, 50);
    if (!ids.length) return U.toast('Tidak ada tamu bernomor WA pada pilihan.', 'err');
    var b = $('tmCek'); b.disabled = true; U.toast('Memeriksa ' + ids.length + ' nomor…');
    A.call('cekWA', { ids: ids }, { timeout: 60000 }).then(function (r) {
      (r.data.hasil || []).forEach(function (h) { var t = S.tamu.find(function (x) { return x.id_tamu === h.id; }); if (t) Object.assign(t, h.patch); });
      A.touch('tamu'); var bad = (r.data.hasil || []).filter(function (h) { return h.patch.status_wa === 'Tidak Terdaftar'; }).length;
      U.toast('Selesai: ' + ((r.data.hasil || []).length - bad) + ' terdaftar WA, ' + bad + ' tidak terdaftar.');
    }).catch(A.fail).then(function () { b.disabled = false; });
  }

  /* ---------- view ---------- */
  var V = {
    deps: ['tamu', 'rsvp', 'cfg', 'sistem'],
    render: function (el) {
      if (!el._built) {
        el._built = 1;
        el.innerHTML = '<div class="toolbar"><div class="search">' + ic('search') + '<input class="input" id="tmQ" type="search" placeholder="Cari nama, nomor, atau label…" aria-label="Cari tamu"></div>' +
          '<select class="select" id="tmKat" aria-label="Kategori"></select>' +
          '<select class="select" id="tmKirim" aria-label="Status kirim"><option value="">Semua kirim</option><option>Belum Dikirim</option><option>Terkirim</option></select>' +
          '<select class="select" id="tmRsvp" aria-label="Status RSVP"><option value="">Semua RSVP</option><option>Hadir</option><option>Tidak Hadir</option><option>Belum Konfirmasi</option></select>' +
          '<span class="spacer"></span><button class="btn btn-outline" type="button" id="tmImpor">' + ic('upload') + 'Impor</button><button class="btn btn-primary" type="button" id="tmAdd">' + ic('plus') + 'Tambah Tamu</button></div>' +
          '<div class="bulk" id="tmBulk" hidden><b><span id="tmBulkN">0</span> dipilih</b><span class="spacer"></span>' +
          '<button class="btn btn-sm btn-soft" type="button" id="tmBlast">' + ic('send') + 'Blast WA</button><button class="btn btn-sm btn-soft" type="button" id="tmCek">' + ic('check_circle') + 'Cek nomor WA</button>' +
          '<button class="btn btn-sm btn-soft" type="button" id="tmTandai">Tandai terkirim</button><button class="btn btn-sm btn-soft" type="button" id="tmBelum">Tandai belum</button>' +
          '<button class="btn btn-sm btn-danger" type="button" id="tmHapus">' + ic('trash') + 'Hapus</button><button class="icon-btn" type="button" id="tmClr" aria-label="Batal pilih">' + ic('close') + '</button></div>' +
          '<div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th style="width:36px"><input type="checkbox" class="chk" id="tmAll" aria-label="Pilih semua di halaman"></th><th>Nama Tamu</th><th>Kategori</th><th>No. WhatsApp</th><th>Status Kirim</th><th>RSVP</th><th class="act" style="text-align:right">Aksi</th></tr></thead><tbody id="tmBody"></tbody></table></div>' +
          '<div class="pager"><span id="tmInfo"></span><span class="row" id="tmPager"><button class="btn btn-sm btn-outline" id="tmPrev" type="button">‹ Sebelumnya</button><span id="tmPage"></span><button class="btn btn-sm btn-outline" id="tmNext" type="button">Berikutnya ›</button></span></div></div>' +
          '<p class="hint mt">Tautan tamu: <code class="k">…/?to=Nama+Tamu&amp;k=KODE</code>. Tombol “Kirim WA” membuka WhatsApp dengan pesan siap kirim dan otomatis menandai tamu sebagai Terkirim.</p>';
        var bind = function (id, ev, fn) { $(id).addEventListener(ev, fn); };
        bind('tmQ', 'input', U.debounce(function () { st.q = $('tmQ').value; st.page = 1; isi(); }, 120));
        bind('tmKat', 'change', function () { st.kat = this.value; st.page = 1; isi(); });
        bind('tmKirim', 'change', function () { st.kirim = this.value; st.page = 1; isi(); });
        bind('tmRsvp', 'change', function () { st.rsvp = this.value; st.page = 1; isi(); });
        bind('tmPrev', 'click', function () { st.page--; isi(); }); bind('tmNext', 'click', function () { st.page++; isi(); });
        bind('tmAdd', 'click', tambah); bind('tmImpor', 'click', impor);
        bind('tmClr', 'click', function () { st.sel = {}; isi(); });
        bind('tmAll', 'change', function () {
          var on = this.checked; el.querySelectorAll('#tmBody tr[data-id]').forEach(function (tr) { if (on) st.sel[tr.getAttribute('data-id')] = 1; else delete st.sel[tr.getAttribute('data-id')]; }); isi();
        });
        bind('tmHapus', 'click', function () { hapus(A.tamuSel()); });
        bind('tmTandai', 'click', function () { tandai(A.tamuSel(), 'Terkirim').then(function () { U.toast('Ditandai terkirim.'); }, function () {}); });
        bind('tmBelum', 'click', function () { tandai(A.tamuSel(), 'Belum Dikirim').then(function () { U.toast('Ditandai belum dikirim.'); }, function () {}); });
        bind('tmCek', 'click', function () { cekWA(A.tamuSel()); });
        bind('tmBlast', 'click', function () { if (A.blastModal) A.blastModal(A.tamuSel()); });
        $('tmBody').addEventListener('change', function (e) {
          if (!e.target.hasAttribute('data-sel')) return;
          var tr = e.target.closest('tr'), id = tr.getAttribute('data-id');
          if (e.target.checked) st.sel[id] = 1; else delete st.sel[id];
          tr.classList.toggle('sel', e.target.checked);
          var n = A.tamuSel().length; $('tmBulk').hidden = !n; $('tmBulkN').textContent = n;
        });
        $('tmBody').addEventListener('click', function (e) {
          var b = e.target.closest('button[data-a]'); if (!b) return;
          var id = b.closest('tr').getAttribute('data-id'), t = S.tamu.find(function (x) { return x.id_tamu === id; }); if (!t) return;
          var a = b.getAttribute('data-a');
          if (a === 'link') U.copy(A.linkTamu(t)).then(function () { U.toast('Tautan untuk “' + t.nama_tamu + '” tersalin.'); }, function () { U.toast('Gagal menyalin. Buka menu Ubah untuk menyalin manual.', 'err'); });
          else if (a === 'wa') kirimWa(t); else if (a === 'edit') ubah(t); else if (a === 'del') hapus([id]);
        });
      }
      isi();
    }
  };
  A.register('tamu', V);
})();
