/* admin-rsvp.js — Laporan RSVP: saring, moderasi ucapan, catat manual, ekspor Excel/CSV/PDF (semua di peramban) */
(function () {
  var A = window.A, S = A.S, esc = U.esc, ic = window.ic, $ = A.$;
  var st = { f: '', q: '', page: 1, per: 25 };
  var pdfSiap = null;

  function muatSkrip(src) {
    return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = function () { rej(new Error('gagal memuat ' + src)); }; document.head.appendChild(s); });
  }
  function siapkanPdf() {
    if (window.jspdf && window.jspdf.jsPDF && window.jspdf.jsPDF.API && window.jspdf.jsPDF.API.autoTable) return Promise.resolve();
    if (!pdfSiap) pdfSiap = muatSkrip('js/vendor/jspdf.umd.min.js').then(function () { return muatSkrip('js/vendor/jspdf.plugin.autotable.min.js'); }).catch(function (e) { pdfSiap = null; throw e; });
    return pdfSiap;
  }

  function dataLaporan() {
    var ring = A.ringkas(), q = U.norm(st.q);
    var rows = ring.rows.filter(function (x) {
      if (st.f && x.status !== st.f) return false;
      if (q) { var teks = (x.tamu ? x.tamu.nama_tamu + ' ' + x.tamu.no_wa + ' ' + x.tamu.kategori_tamu : '') + ' ' + (x.rsvp ? x.rsvp.nama_tamu + ' ' + x.rsvp.ucapan_doa : ''); if (U.norm(teks).indexOf(q) < 0) return false; }
      return true;
    });
    // urut: yang sudah konfirmasi (terbaru) dulu, lalu belum konfirmasi
    rows.sort(function (a, b) {
      var ra = a.rsvp ? Date.parse(a.rsvp.waktu_submit) || 0 : -1, rb = b.rsvp ? Date.parse(b.rsvp.waktu_submit) || 0 : -1;
      return rb - ra;
    });
    return { ring: ring, rows: rows };
  }
  function namaX(x) { return x.tamu ? x.tamu.nama_tamu : x.rsvp.nama_tamu; }
  function tabelEkspor(rows) {
    var head = ['No', 'Nama Tamu', 'Kategori', 'No. WhatsApp', 'Status Kehadiran', 'Jumlah Tamu', 'Ucapan & Doa', 'Waktu Konfirmasi'];
    var body = rows.map(function (x, i) {
      return [i + 1, namaX(x), x.tamu ? x.tamu.kategori_tamu : 'Di luar daftar', x.tamu ? x.tamu.no_wa : '', x.status, x.rsvp && x.status === 'Hadir' ? Number(x.rsvp.jumlah_tamu) || 0 : (x.rsvp ? 0 : ''), x.rsvp ? x.rsvp.ucapan_doa : '', x.rsvp ? U.tglWaktu(x.rsvp.waktu_submit) : ''];
    });
    return { head: head, body: body };
  }
  function judul() { var c = S.cfg || {}; return 'Laporan RSVP — ' + ((c.panggilan_pria || c.nama_mempelai_pria || '') + ' & ' + (c.panggilan_wanita || c.nama_mempelai_wanita || '')).trim(); }
  function namaBerkas(ext) {
    var c = S.cfg || {}, n = ((c.panggilan_pria || '') + '-' + (c.panggilan_wanita || '')).replace(/[^A-Za-z0-9-]/g, '').replace(/^-+|-+$/g, '') || 'Undangan', d = new Date();
    return 'Laporan-RSVP-' + n + '-' + d.getFullYear() + U.pad(d.getMonth() + 1) + U.pad(d.getDate()) + '.' + ext;
  }
  function ringkasTeks(r) { return 'Total ' + r.total + ' tamu • Hadir ' + r.hadir + ' (' + r.orang + ' orang) • Tidak hadir ' + r.tidak + ' • Belum konfirmasi ' + r.belum; }

  function ekspor(jenis, btn) {
    var d = dataLaporan(), t = tabelEkspor(d.rows);
    if (!d.rows.length) return U.toast('Tidak ada data untuk diekspor.', 'err');
    if (jenis === 'xlsx') {
      U.download(XLSX.build({ nama: 'Laporan RSVP', judul: judul(), subjudul: ringkasTeks(d.ring) + (st.f ? ' • Filter: ' + st.f : '') + ' • Dicetak ' + U.tglWaktu(new Date().toISOString()), header: t.head, baris: t.body, lebar: [5, 30, 16, 17, 18, 12, 54, 20] }), namaBerkas('xlsx'));
      U.toast('Berkas Excel diunduh.');
    } else if (jenis === 'csv') {
      U.download(XLSX.csv([t.head].concat(t.body)), namaBerkas('csv')); U.toast('Berkas CSV diunduh.');
    } else {
      A.busy(btn, siapkanPdf().then(function () { buatPdf(d, t); U.toast('Berkas PDF diunduh.'); }).catch(function () {
        U.toast('Pustaka PDF tidak dapat dimuat — membuka jendela cetak (pilih “Simpan sebagai PDF”).', 'err'); cetak(d, t);
      }));
    }
  }
  // jsPDF memakai font bawaan (Latin-1): ganti tanda baca pintar & buang emoji agar tidak tampil sebagai karakter rusak
  function pdfTeks(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/\u2026/g, '...')
      .replace(/[\u2022\u25CF]/g, '-').replace(/\r?\n/g, ' ').replace(/[^\u0020-\u007E\u00A0-\u00FF]/g, '').replace(/\s{2,}/g, ' ').trim();
  }
  function buatPdf(d, t) {
    var J = window.jspdf.jsPDF, doc = new J({ orientation: 'landscape', unit: 'mm', format: 'a4' }), W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight();
    var c = S.cfg || {};
    doc.setFont('times', 'bold'); doc.setFontSize(18); doc.setTextColor(44, 44, 44); doc.text(pdfTeks(judul()), 14, 16);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(122, 115, 107);
    doc.text(pdfTeks([U.tglPanjang(c.tanggal_pemberkatan), c.nama_gereja_paroki].filter(Boolean).join('  |  ')), 14, 22);
    doc.setTextColor(44, 44, 44); doc.text(pdfTeks(ringkasTeks(d.ring) + (st.f ? '  |  Filter: ' + st.f : '')), 14, 27);
    doc.setDrawColor(197, 160, 89); doc.setLineWidth(0.4); doc.line(14, 30, W - 14, 30);
    var warna = { 'Hadir': [22, 101, 52], 'Tidak Hadir': [153, 27, 27], 'Belum Konfirmasi': [133, 77, 14] };
    doc.autoTable({
      startY: 33, head: [t.head.map(pdfTeks)], body: t.body.map(function (r) { return r.map(pdfTeks); }), theme: 'grid',
      styles: { font: 'helvetica', fontSize: 8, cellPadding: 1.8, lineColor: [229, 221, 210], lineWidth: 0.1, textColor: [44, 44, 44], valign: 'top', overflow: 'linebreak' },
      headStyles: { fillColor: [239, 234, 226], textColor: [44, 44, 44], fontStyle: 'bold', lineColor: [197, 160, 89] },
      alternateRowStyles: { fillColor: [252, 251, 248] },
      columnStyles: { 0: { cellWidth: 10, halign: 'center' }, 1: { cellWidth: 48 }, 2: { cellWidth: 26 }, 3: { cellWidth: 28 }, 4: { cellWidth: 30, fontStyle: 'bold' }, 5: { cellWidth: 18, halign: 'center' }, 6: { cellWidth: 'auto' }, 7: { cellWidth: 30 } },
      margin: { left: 14, right: 14, bottom: 14 }, rowPageBreak: 'avoid',
      didParseCell: function (h) { if (h.section === 'body' && h.column.index === 4) { var w = warna[h.cell.raw]; if (w) h.cell.styles.textColor = w; } },
      didDrawPage: function (h) {
        doc.setFontSize(8); doc.setTextColor(122, 115, 107); doc.setFont('helvetica', 'normal');
        doc.text('Benediktus Mite Wae, SKM', 14, H - 7); doc.text('Halaman ' + doc.internal.getNumberOfPages(), W - 14, H - 7, { align: 'right' });
      }
    });
    doc.save(namaBerkas('pdf'));
  }
  // cadangan: jendela cetak A4 lanskap (iframe tersembunyi -> pengguna bisa “Simpan sebagai PDF”)
  function cetak(d, t) {
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'; document.body.appendChild(f);
    var doc = f.contentWindow.document;
    doc.open(); doc.write('<!doctype html><meta charset="utf-8"><title>' + esc(judul()) + '</title><style>@page{size:A4 landscape;margin:12mm}body{font:11px/1.4 Arial,sans-serif;color:#2c2c2c}h1{font:600 20px Georgia,serif;margin:0 0 4px}p{margin:0 0 10px;color:#555}table{width:100%;border-collapse:collapse}th{background:#efeae2;text-align:left;border:1px solid #c5a059}th,td{padding:5px 6px;border:1px solid #e5ddd2;vertical-align:top}tr{page-break-inside:avoid}</style>' +
      '<h1>' + esc(judul()) + '</h1><p>' + esc(ringkasTeks(d.ring)) + '</p><table><thead><tr>' + t.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + t.body.map(function (r) { return '<tr>' + r.map(function (v) { return '<td>' + esc(v) + '</td>'; }).join('') + '</tr>'; }).join('') + '</tbody></table>');
    doc.close();
    setTimeout(function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) {} setTimeout(function () { f.remove(); }, 4000); }, 300);
  }

  /* ---------- tampilan ---------- */
  function isi() {
    var d = dataLaporan(), r = d.ring, n = d.rows.length, hal = Math.max(1, Math.ceil(n / st.per));
    if (st.page > hal) st.page = hal;
    var tampil = d.rows.slice((st.page - 1) * st.per, st.page * st.per);
    $('rpChips').innerHTML = [['', 'Semua', r.total], ['Hadir', 'Hadir', r.hadir], ['Tidak Hadir', 'Tidak Hadir', r.tidak], ['Belum Konfirmasi', 'Belum Konfirmasi', r.belum]].map(function (c) {
      return '<button type="button" class="chip' + (st.f === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + ' <b>' + c[2] + '</b></button>';
    }).join('');
    $('rpSum').textContent = r.orang + ' orang dipastikan hadir';
    $('rpBody').innerHTML = tampil.length ? tampil.map(function (x, i) {
      var rv = x.rsvp, t = x.tamu, nm = namaX(x);
      return '<tr data-rid="' + (rv ? esc(rv.id) : '') + '" data-tid="' + (t ? esc(t.id_tamu) : '') + '"><td class="muted" style="width:44px">' + ((st.page - 1) * st.per + i + 1) + '</td>' +
        '<td class="nm"><b>' + esc(nm) + '</b><small>' + (t ? esc(t.kategori_tamu) : 'Di luar daftar') + '</small></td>' +
        '<td data-l="Status">' + A.badgeStatus(x.status) + '</td>' +
        '<td data-l="Jumlah" class="num" style="text-align:center">' + (rv && x.status === 'Hadir' ? (Number(rv.jumlah_tamu) || 0) : '—') + '</td>' +
        '<td data-l="Ucapan" style="max-width:340px">' + (rv ? '<span style="display:block;white-space:pre-wrap;word-break:break-word">' + esc(rv.ucapan_doa) + '</span><small class="muted">' + esc(U.tglWaktu(rv.waktu_submit)) + '</small>' : '<span class="muted">—</span>') + '</td>' +
        '<td data-l="Tampil">' + (rv ? '<label class="sw" title="Tampilkan ucapan di undangan"><input type="checkbox" data-a="tg"' + (rv.tampil !== 'TIDAK' ? ' checked' : '') + '><i></i></label>' : '') + '</td>' +
        '<td class="act">' + (rv ? '<button class="icon-btn danger" type="button" data-a="del" aria-label="Hapus">' + ic('trash') + '</button>' : '<button class="btn btn-sm btn-gold-outline" type="button" data-a="catat">' + ic('check') + 'Catat</button>') + '</td></tr>';
    }).join('') : '<tr><td colspan="7"><div class="empty">' + ic('chart') + 'Tidak ada data yang cocok.</div></td></tr>';
    $('rpInfo').textContent = n + ' baris' + (st.f ? ' (' + st.f + ')' : '');
    $('rpPage').textContent = 'Halaman ' + st.page + ' / ' + hal; $('rpPrev').disabled = st.page <= 1; $('rpNext').disabled = st.page >= hal; $('rpPager').hidden = n <= st.per;
    icFill($('v-rsvp'));
  }
  function catat(tid) {
    var t = S.tamu.find(function (x) { return x.id_tamu === tid; }); if (!t) return;
    var m = A.modal({ title: 'Catat Konfirmasi', body: '<div class="stack"><p>Catat konfirmasi untuk <b>' + esc(t.nama_tamu) + '</b> (mis. dikabari lewat telepon).</p>' +
      '<div class="fgrid"><label class="field"><span class="lbl">Kehadiran</span><select class="select" id="ctSt"><option>Hadir</option><option>Tidak Hadir</option></select></label><label class="field"><span class="lbl">Jumlah tamu</span><select class="select" id="ctJ">' + [1, 2, 3, 4, 5, 6].map(function (n) { return '<option>' + n + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="field"><span class="lbl">Ucapan (opsional)</span><textarea class="textarea" id="ctU" rows="2" maxlength="600"></textarea></label></div>',
      foot: '<button class="btn btn-outline" data-n>Batal</button><button class="btn btn-primary" data-y>Simpan</button>' });
    m.el.querySelector('[data-n]').onclick = m.close;
    $('ctSt').onchange = function () { $('ctJ').disabled = this.value === 'Tidak Hadir'; };
    m.el.querySelector('[data-y]').onclick = function () {
      var s = $('ctSt').value, j = s === 'Hadir' ? +$('ctJ').value : 0, u = $('ctU').value.trim(), tmp = 'tmp' + Date.now();
      var row = { id: tmp, waktu_submit: new Date().toISOString(), nama_tamu: t.nama_tamu, status_kehadiran: s, jumlah_tamu: j, ucapan_doa: u || (s === 'Hadir' ? 'Konfirmasi hadir (dicatat Admin).' : 'Berhalangan hadir (dicatat Admin).'), kode_unik_url: t.kode_unik_url, tampil: u ? 'YA' : 'TIDAK' };
      m.close();
      A.opt({ scopes: ['rsvp'], apply: function () { S.rsvp.unshift(row); }, call: function () { return A.call('rsvpCatat', { id_tamu: tid, status: s, jumlah: j, ucapan: u }); },
        ok: function (r) { if (r.data && r.data.id) row.id = r.data.id; }, msg: 'Konfirmasi tercatat.' }).catch(function () {});
    };
  }

  A.register('rsvp', {
    deps: ['rsvp', 'tamu', 'cfg'],
    render: function (el) {
      if (!el._built) {
        el._built = 1;
        el.innerHTML = '<div class="row between" style="margin-bottom:14px"><div class="chips row" id="rpChips" style="gap:8px"></div><div class="row"><button class="btn btn-outline btn-sm" type="button" data-x="xlsx">' + ic('table') + 'Excel</button><button class="btn btn-outline btn-sm" type="button" data-x="csv">' + ic('download') + 'CSV</button><button class="btn btn-gold-outline btn-sm" type="button" data-x="pdf">' + ic('pdf') + 'PDF A4</button></div></div>' +
          '<div class="toolbar"><div class="search">' + ic('search') + '<input class="input" id="rpQ" type="search" placeholder="Cari nama atau isi ucapan…" aria-label="Cari"></div><span class="muted" id="rpSum"></span></div>' +
          '<div class="card"><div class="tbl-wrap"><table class="tbl cards"><thead><tr><th>#</th><th>Nama Tamu</th><th>Status</th><th style="text-align:center">Jumlah</th><th>Ucapan &amp; Doa</th><th>Tampil</th><th class="act" style="text-align:right">Aksi</th></tr></thead><tbody id="rpBody"></tbody></table></div>' +
          '<div class="pager"><span id="rpInfo"></span><span class="row" id="rpPager"><button class="btn btn-sm btn-outline" id="rpPrev" type="button">‹ Sebelumnya</button><span id="rpPage"></span><button class="btn btn-sm btn-outline" id="rpNext" type="button">Berikutnya ›</button></span></div></div>' +
          '<p class="hint mt">Ekspor mengikuti filter yang sedang aktif. Baris “Belum Konfirmasi” berasal dari daftar tamu yang belum mengirim RSVP. Ucapan yang dimatikan di kolom “Tampil” tidak muncul di halaman undangan.</p>';
        $('rpChips').addEventListener('click', function (e) { var b = e.target.closest('[data-f]'); if (!b) return; st.f = b.getAttribute('data-f'); st.page = 1; isi(); });
        $('rpQ').addEventListener('input', U.debounce(function () { st.q = $('rpQ').value; st.page = 1; isi(); }, 120));
        $('rpPrev').onclick = function () { st.page--; isi(); }; $('rpNext').onclick = function () { st.page++; isi(); };
        el.querySelectorAll('[data-x]').forEach(function (b) { b.onclick = function () { ekspor(b.getAttribute('data-x'), b); }; });
        $('rpBody').addEventListener('change', function (e) {
          if (e.target.getAttribute('data-a') !== 'tg') return;
          var id = e.target.closest('tr').getAttribute('data-rid'), x = S.rsvp.find(function (r) { return r.id === id; }), on = e.target.checked;
          A.opt({ scopes: ['rsvp'], apply: function () { x.tampil = on ? 'YA' : 'TIDAK'; }, call: function () { return A.call('rsvpModerasi', { id: id, tampil: on }); } }).catch(function () {});
        });
        $('rpBody').addEventListener('click', function (e) {
          var b = e.target.closest('button[data-a]'); if (!b) return;
          var tr = b.closest('tr'), rid = tr.getAttribute('data-rid'), tid = tr.getAttribute('data-tid');
          if (b.getAttribute('data-a') === 'catat') catat(tid);
          else if (b.getAttribute('data-a') === 'del') A.confirm('Hapus RSVP', 'Hapus data konfirmasi ini? Tamu akan kembali berstatus belum konfirmasi.', 'Hapus').then(function (y) {
            if (y) A.opt({ scopes: ['rsvp'], apply: function () { S.rsvp = S.rsvp.filter(function (r) { return r.id !== rid; }); }, call: function () { return A.call('rsvpHapus', { ids: [rid] }); }, msg: 'Data RSVP dihapus.' }).catch(function () {});
          });
        });
        setTimeout(function () { siapkanPdf().catch(function () {}); }, 2500);   // pra-muat pustaka PDF saat idle agar ekspor instan
      }
      isi();
    }
  });
})();
