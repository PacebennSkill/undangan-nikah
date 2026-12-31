/* admin-media.js — kompres & unggah gambar/audio, menu Galeri & Amplop Digital */
(function () {
  var A = window.A, S = A.S, esc = U.esc, ic = window.ic, $ = A.$;
  var BATAS = 1.8 * 1048576;

  /* ---------- kompres gambar di peramban (target < 1,8 MB, PRD < 2 MB) ---------- */
  function muatGambar(file) {
    if (window.createImageBitmap) return createImageBitmap(file).catch(function () { return viaImg(file); });
    return viaImg(file);
  }
  function viaImg(file) {
    return new Promise(function (res, rej) {
      var u = URL.createObjectURL(file), i = new Image();
      i.onload = function () { URL.revokeObjectURL(u); res(i); }; i.onerror = function () { URL.revokeObjectURL(u); rej(new Error('Berkas bukan gambar yang valid.')); }; i.src = u;
    });
  }
  function keBlob(cv, mime, q) { return new Promise(function (res) { cv.toBlob(res, mime, q); }); }
  function keB64(blob) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result).replace(/^data:[^,]*,/, '')); }; r.onerror = rej; r.readAsDataURL(blob); }); }
  // opsi: { max:1600, png:false }
  A.kompres = function (file, o) {
    o = o || {};
    if (!/^image\//.test(file.type)) return Promise.reject(new Error('Pilih berkas gambar (JPG, PNG, atau WebP).'));
    return muatGambar(file).then(function (img) {
      var w = img.width || img.naturalWidth, h = img.height || img.naturalHeight, max = o.max || 1600, k = Math.min(1, max / Math.max(w, h));
      var png = !!o.png && file.type === 'image/png';
      var tw = Math.max(1, Math.round(w * k)), th = Math.max(1, Math.round(h * k)), q = .86, hasil;
      function gambar(tw, th, mime, q) {
        var cv = document.createElement('canvas'); cv.width = tw; cv.height = th; var cx = cv.getContext('2d');
        if (mime === 'image/jpeg') { cx.fillStyle = '#fff'; cx.fillRect(0, 0, tw, th); }
        cx.drawImage(img, 0, 0, tw, th); return keBlob(cv, mime, q);
      }
      var langkah = function (mime, tw, th, q, n) {
        return gambar(tw, th, mime, q).then(function (b) {
          if (!b) throw new Error('Peramban gagal memproses gambar.');
          if (b.size <= BATAS || n > 8) return { blob: b, mime: mime };
          if (mime === 'image/png') return langkah('image/jpeg', tw, th, .85, n + 1);
          if (q > .56) return langkah(mime, tw, th, q - .1, n + 1);
          return langkah(mime, Math.round(tw * .82), Math.round(th * .82), .78, n + 1);
        });
      };
      return langkah(png ? 'image/png' : 'image/jpeg', tw, th, q, 0);
    }).then(function (r) {
      return keB64(r.blob).then(function (b64) {
        var base = file.name.replace(/\.[^.]+$/, '') || 'foto';
        return { b64: b64, mime: r.mime, nama: base, bytes: r.blob.size };
      });
    });
  };
  // gambar -> Drive; kembalikan {url, foto?}
  A.unggahGambar = function (file, tujuan, ket) {
    return A.kompres(file, { max: tujuan === 'qr' ? 800 : 1600, png: tujuan === 'qr' }).then(function (k) {
      return A.call('fotoUpload', { tujuan: tujuan, mime: k.mime, nama: k.nama, b64: k.b64, keterangan: ket || '' }, { timeout: 120000 });
    }).then(function (r) { var d = r.data || {}; return { url: d.url || (d.foto && d.foto.url_foto), foto: d.foto, fileId: d.fileId }; });
  };
  A.unggahBerkas = function (file, tujuan) {
    return keB64(file).then(function (b64) {
      return A.call('fotoUpload', { tujuan: tujuan, mime: file.type || 'audio/mpeg', nama: file.name, b64: b64 }, { timeout: 180000 });
    }).then(function (r) { return { url: r.data.url }; });
  };

  /* ---------- tampilan ---------- */
  var tab = 'galeri', uploads = [], dragId = null;
  var BANK = ['BCA', 'BNI', 'BRI', 'Mandiri', 'BSI', 'CIMB Niaga', 'Permata', 'Bank Jago', 'SeaBank', 'GoPay', 'OVO', 'DANA', 'ShopeePay', 'LinkAja'];

  function gridFoto() {
    var g = (S.galeri || []);
    var t = g.map(function (f, i) {
      return '<div class="ph" draggable="true" data-id="' + esc(f.id) + '"><span class="no">' + (i + 1) + '</span><img src="' + esc(f.url_foto) + '" alt="' + esc(f.keterangan || f.nama_file || 'Foto ' + (i + 1)) + '" loading="lazy" decoding="async">' +
        '<div class="tools"><span class="row" style="gap:2px;flex-wrap:nowrap"><button type="button" data-a="mv" data-d="-1" aria-label="Geser ke depan"' + (i === 0 ? ' disabled' : '') + '>' + ic('chevron_left') + '</button><button type="button" data-a="mv" data-d="1" aria-label="Geser ke belakang"' + (i === g.length - 1 ? ' disabled' : '') + '>' + ic('chevron_right') + '</button></span>' +
        '<span class="row" style="gap:2px;flex-wrap:nowrap"><button type="button" data-a="ket" aria-label="Ubah keterangan">' + ic('pencil') + '</button><button type="button" data-a="del" aria-label="Hapus foto">' + ic('trash') + '</button></span></div></div>';
    }).join('');
    t += uploads.map(function (u) { return '<div class="ph up"><span>' + esc(u.nama) + '</span><div class="bar"><i></i></div></div>'; }).join('');
    return t;
  }
  function renderGaleri() {
    var box = $('gaBox'); if (!box) return;
    box.innerHTML = '<div class="drop" id="gaDrop" tabindex="0" role="button" aria-label="Unggah foto">' + ic('cloud_up') + '<b>Tarik foto ke sini</b> atau klik untuk memilih<br><span class="hint">JPG / PNG / WebP — dikompres otomatis di bawah 2 MB. Bisa banyak sekaligus.</span></div>' +
      ((S.galeri || []).length || uploads.length ? '<div class="photos" id="gaGrid">' + gridFoto() + '</div>' : '<div class="empty">' + ic('image') + 'Belum ada foto. Foto tampil sebagai galeri di undangan.</div>') +
      ((S.galeri || []).length ? '<p class="hint mt">Urutan foto = urutan tampil di undangan. Tarik foto untuk memindahkan, atau gunakan tombol panah.</p>' : '');
    icFill(box);
  }
  function unggahBanyak(files) {
    files = Array.prototype.slice.call(files).filter(function (f) { return /^image\//.test(f.type); });
    if (!files.length) return U.toast('Pilih berkas gambar.', 'err');
    var antri = files.slice(), aktif = 0, MAX = 2, gagal = 0;
    files.forEach(function (f) { uploads.push({ nama: f.name, f: f }); }); renderGaleri();
    var jalan = function () {
      while (aktif < MAX && antri.length) (function (f) {
        aktif++;
        A.unggahGambar(f, 'galeri', '').then(function (r) {
          if (r.foto) { S.galeri.push(r.foto); }
        }).catch(function (e) { gagal++; A.fail(e); }).then(function () {
          uploads = uploads.filter(function (u) { return u.f !== f; }); aktif--;
          renderGaleri(); if (antri.length) jalan(); else if (!aktif) { A.touch('galeri'); if (!gagal) U.toast(files.length + ' foto terunggah.'); }
        });
      })(antri.shift());
    };
    jalan();
  }
  function urut(ids) {
    var peta = {}; S.galeri.forEach(function (f) { peta[f.id] = f; });
    A.opt({ scopes: ['galeri'], apply: function () { S.galeri = ids.map(function (id, i) { var f = peta[id]; f.urutan = i + 1; return f; }); },
      call: function () { return A.call('fotoUrutan', { ids: ids }); } }).catch(function () {});
  }
  function pasangGaleri(el) {
    var box = $('gaBox');
    box.addEventListener('click', function (e) {
      if (e.target.closest('#gaDrop')) { var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = true; i.onchange = function () { unggahBanyak(i.files); }; i.click(); return; }
      var b = e.target.closest('button[data-a]'); if (!b) return;
      var id = b.closest('.ph').getAttribute('data-id'), f = S.galeri.find(function (x) { return x.id === id; }), a = b.getAttribute('data-a');
      if (a === 'mv') { var ids = S.galeri.map(function (x) { return x.id; }), i0 = ids.indexOf(id), j = i0 + +b.getAttribute('data-d'); if (j < 0 || j >= ids.length) return; ids.splice(j, 0, ids.splice(i0, 1)[0]); urut(ids); }
      else if (a === 'del') A.confirm('Hapus foto', 'Hapus foto ini dari galeri? File di Google Drive juga dipindah ke tempat sampah.', 'Hapus').then(function (y) { if (!y) return; A.opt({ scopes: ['galeri'], apply: function () { S.galeri = S.galeri.filter(function (x) { return x.id !== id; }); }, call: function () { return A.call('fotoHapus', { id: id }); }, msg: 'Foto dihapus.' }).catch(function () {}); });
      else if (a === 'ket') {
        var m = A.modal({ title: 'Keterangan foto', body: '<label class="field"><span class="lbl">Keterangan (opsional)</span><input class="input" id="kfKet" maxlength="120" value="' + esc(f.keterangan) + '"></label>', foot: '<button class="btn btn-outline" data-n>Batal</button><button class="btn btn-primary" data-y>Simpan</button>' });
        m.el.querySelector('[data-n]').onclick = m.close;
        var simpan = function () { var v = $('kfKet').value.trim(); m.close(); A.opt({ scopes: ['galeri'], apply: function () { f.keterangan = v; }, call: function () { return A.call('fotoEdit', { id: id, keterangan: v }); } }).catch(function () {}); };
        m.el.querySelector('[data-y]').onclick = simpan; $('kfKet').addEventListener('keydown', function (e) { if (e.key === 'Enter') simpan(); });
      }
    });
    box.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'gaDrop') { e.preventDefault(); e.target.click(); } });
    box.addEventListener('dragover', function (e) {
      var d = e.target.closest('#gaDrop'), p = e.target.closest('.ph[data-id]');
      if (d && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], 'Files') > -1) { e.preventDefault(); d.classList.add('over'); }
      else if (p && dragId) { e.preventDefault(); box.querySelectorAll('.target').forEach(function (x) { x.classList.remove('target'); }); p.classList.add('target'); }
    });
    box.addEventListener('dragleave', function (e) { var d = e.target.closest('#gaDrop'); if (d) d.classList.remove('over'); });
    box.addEventListener('drop', function (e) {
      var d = e.target.closest('#gaDrop'), p = e.target.closest('.ph[data-id]');
      if (d && e.dataTransfer.files && e.dataTransfer.files.length) { e.preventDefault(); d.classList.remove('over'); unggahBanyak(e.dataTransfer.files); }
      else if (p && dragId) {
        e.preventDefault(); var to = p.getAttribute('data-id'); p.classList.remove('target');
        if (to !== dragId) { var ids = S.galeri.map(function (x) { return x.id; }); ids.splice(ids.indexOf(to), 0, ids.splice(ids.indexOf(dragId), 1)[0]); urut(ids); }
      }
    });
    box.addEventListener('dragstart', function (e) { var p = e.target.closest && e.target.closest('.ph[data-id]'); if (p) { dragId = p.getAttribute('data-id'); p.classList.add('drag'); e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', dragId); } catch (x) {} } });
    box.addEventListener('dragend', function () { dragId = null; box.querySelectorAll('.drag,.target').forEach(function (x) { x.classList.remove('drag', 'target'); }); });
  }

  /* ---------- amplop ---------- */
  function renderAmplop() {
    var box = $('amBox'); if (!box) return;
    var l = S.amplop || [];
    box.innerHTML = '<div class="row between" style="margin-bottom:14px"><p class="muted">Nomor rekening &amp; QR yang tampil di bagian “Amplop Digital” pada undangan.</p><button class="btn btn-primary" type="button" id="amAdd">' + ic('plus') + 'Tambah Rekening / E-wallet</button></div>' +
      (l.length ? '<div class="acct-list">' + l.map(function (a) {
        return '<div class="acct" data-id="' + esc(a.id) + '"><span class="bk">' + ic('bank') + '</span><div class="tx"><b>' + esc(a.nama_bank_ewallet) + '</b>' + (a.nomor_rekening ? '<small>' + esc(a.nomor_rekening) + '</small>' : '') + '<small>' + (a.atas_nama ? 'a.n. ' + esc(a.atas_nama) : '') + '</small></div>' +
          (a.qr_url ? '<img class="qr" src="' + esc(a.qr_url) + '" alt="QR">' : '') +
          '<label class="row" style="gap:8px" title="Tampilkan di undangan"><span class="sw"><input type="checkbox" data-a="tg"' + (a.status_tampil === 'YA' ? ' checked' : '') + '><i></i></span><span class="muted" style="font-size:12px">Tampil</span></label>' +
          '<span><button class="icon-btn" type="button" data-a="ed" aria-label="Ubah">' + ic('pencil') + '</button><button class="icon-btn danger" type="button" data-a="dl" aria-label="Hapus">' + ic('trash') + '</button></span></div>';
      }).join('') + '</div>' : '<div class="empty">' + ic('wallet') + 'Belum ada rekening. Tambahkan agar tamu bisa menyalin nomor.</div>');
    icFill(box);
  }
  function formAmplop(a) {
    a = a || { nama_bank_ewallet: '', nomor_rekening: '', atas_nama: '', status_tampil: 'YA', qr_url: '' };
    var qr = a.qr_url;
    var m = A.modal({ title: a.id ? 'Ubah Rekening' : 'Tambah Rekening / E-wallet', body:
      '<div class="stack"><div class="fgrid"><label class="field"><span class="lbl">Bank / E-wallet *</span><input class="input" id="amBank" list="dlBank" maxlength="60" value="' + esc(a.nama_bank_ewallet) + '" placeholder="BCA"><datalist id="dlBank">' + BANK.map(function (b) { return '<option value="' + b + '">'; }).join('') + '</datalist></label>' +
      '<label class="field"><span class="lbl">Nomor rekening / HP</span><input class="input" id="amNo" inputmode="numeric" maxlength="40" value="' + esc(a.nomor_rekening) + '" placeholder="1234567890"></label>' +
      '<label class="field full"><span class="lbl">Atas nama</span><input class="input" id="amAn" maxlength="80" value="' + esc(a.atas_nama) + '"></label></div>' +
      '<div class="field"><span class="lbl">Kode QR (opsional)</span><div class="row"><div id="amQrPrev">' + (qr ? '<img class="qr" style="width:64px;height:64px;border-radius:8px;border:1px solid var(--linen)" src="' + esc(qr) + '" alt="QR">' : '') + '</div><button class="btn btn-soft btn-sm" type="button" id="amQrBtn">' + ic('qr') + 'Unggah QR</button><button class="btn btn-danger btn-sm" type="button" id="amQrDel"' + (qr ? '' : ' hidden') + '>Hapus</button></div></div>' +
      '<label class="row" style="gap:10px"><span class="sw"><input type="checkbox" id="amTampil"' + (a.status_tampil === 'YA' ? ' checked' : '') + '><i></i></span><span>Tampilkan di undangan</span></label><p class="err-text" id="amErr" role="alert"></p></div>',
      foot: '<button class="btn btn-outline" data-n>Batal</button><button class="btn btn-primary" data-y>Simpan</button>' });
    m.el.querySelector('[data-n]').onclick = m.close;
    $('amQrBtn').onclick = function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*';
      i.onchange = function () { if (!i.files[0]) return; A.busy($('amQrBtn'), A.unggahGambar(i.files[0], 'qr').then(function (r) { qr = r.url; $('amQrPrev').innerHTML = '<img style="width:64px;height:64px;border-radius:8px;border:1px solid var(--linen)" src="' + esc(qr) + '" alt="QR">'; $('amQrDel').hidden = false; }).catch(A.fail)); };
      i.click();
    };
    $('amQrDel').onclick = function () { qr = ''; $('amQrPrev').innerHTML = ''; this.hidden = true; };
    m.el.querySelector('[data-y]').onclick = function () {
      var bank = $('amBank').value.trim(), no = $('amNo').value.trim().replace(/[^0-9A-Za-z .-]/g, '');
      if (!bank) { $('amErr').textContent = 'Nama bank / e-wallet wajib diisi.'; return; }
      if (!no && !qr) { $('amErr').textContent = 'Isi nomor rekening atau unggah QR.'; return; }
      var baru = !a.id, id = a.id || A.idBaru('A', 8), data = { id: id, nama_bank_ewallet: bank, nomor_rekening: no, atas_nama: $('amAn').value.trim(), status_tampil: $('amTampil').checked ? 'YA' : 'TIDAK', qr_url: qr };
      m.close();
      A.opt({ scopes: ['amplop'], apply: function () {
        if (baru) { var mx = 0; S.amplop.forEach(function (x) { mx = Math.max(mx, x.urutan || 0); }); S.amplop.push(Object.assign({ urutan: mx + 1 }, data)); }
        else { var x = S.amplop.find(function (y) { return y.id === id; }); if (x) Object.assign(x, data); }
      }, call: function () { return A.call('amplopSimpan', data); }, ok: function (r) { var s = r.data && r.data.amplop; if (s) { var i = S.amplop.findIndex(function (y) { return y.id === id; }); if (i > -1) S.amplop[i] = Object.assign({}, S.amplop[i], s); } }, msg: 'Rekening tersimpan.' }).catch(function () {});
    };
  }
  function pasangAmplop() {
    var box = $('amBox');
    box.addEventListener('click', function (e) {
      if (e.target.closest('#amAdd')) return formAmplop();
      var b = e.target.closest('button[data-a]'); if (!b) return;
      var id = b.closest('.acct').getAttribute('data-id'), a = S.amplop.find(function (x) { return x.id === id; });
      if (b.getAttribute('data-a') === 'ed') formAmplop(a);
      else A.confirm('Hapus rekening', 'Hapus rekening ' + a.nama_bank_ewallet + '?', 'Hapus').then(function (y) { if (!y) return; A.opt({ scopes: ['amplop'], apply: function () { S.amplop = S.amplop.filter(function (x) { return x.id !== id; }); }, call: function () { return A.call('amplopHapus', { id: id }); }, msg: 'Rekening dihapus.' }).catch(function () {}); });
    });
    box.addEventListener('change', function (e) {
      if (e.target.getAttribute('data-a') !== 'tg') return;
      var id = e.target.closest('.acct').getAttribute('data-id'), a = S.amplop.find(function (x) { return x.id === id; }), on = e.target.checked;
      A.opt({ scopes: ['amplop'], apply: function () { a.status_tampil = on ? 'YA' : 'TIDAK'; },
        call: function () { return A.call('amplopSimpan', { id: id, nama_bank_ewallet: a.nama_bank_ewallet, nomor_rekening: a.nomor_rekening, atas_nama: a.atas_nama, status_tampil: on ? 'YA' : 'TIDAK', qr_url: a.qr_url }); } }).catch(function () {});
    });
  }

  A.register('galeri', {
    deps: ['galeri', 'amplop'],
    render: function (el) {
      if (!el._built) {
        el._built = 1;
        el.innerHTML = '<div class="tabs" role="tablist"><button type="button" data-t="galeri" role="tab">Galeri Foto</button><button type="button" data-t="amplop" role="tab">Amplop Digital</button></div><div id="gaBox"></div><div id="amBox" hidden></div>';
        el.querySelector('.tabs').addEventListener('click', function (e) { var b = e.target.closest('button[data-t]'); if (!b) return; tab = b.getAttribute('data-t'); pilih(); });
        pasangGaleri(el); pasangAmplop();
      }
      function pilih() {
        el.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-t') === tab); b.setAttribute('aria-selected', b.getAttribute('data-t') === tab); });
        $('gaBox').hidden = tab !== 'galeri'; $('amBox').hidden = tab !== 'amplop';
      }
      pilih(); renderGaleri(); renderAmplop();
    }
  });
})();
