/* demo-data.js — data contoh untuk MODE DEMO (aktif bila GAS_URL kosong). Tidak dipakai saat backend terhubung. */
window.DEMO_PUBLIC = (function () {
  var d = new Date(); d.setDate(d.getDate() + 90);
  var tgl = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  return {
    vs: 'demo', vw: 'demo',
    s: {
      cfg: {
        id: '1', status_aktif: 'YA', zona_waktu: 'WIB',
        nama_mempelai_pria: 'Benediktus Pratama', orang_tua_pria: 'Putra dari Bpk. Antonius Pratama & Ibu Maria Magdalena',
        nama_mempelai_wanita: 'Maria Margaretha', orang_tua_wanita: 'Putri dari Bpk. Lukas Hendrawan & Ibu Theresia Sari',
        panggilan_pria: 'Benediktus', panggilan_wanita: 'Maria',
        ayat_kitab_suci: 'Demikianlah mereka bukan lagi dua, melainkan satu. Karena itu, apa yang telah dipersatukan Allah, tidak boleh diceraikan manusia.',
        rujukan_ayat: 'Matius 19 : 6',
        teks_pembuka: 'Dengan penuh syukur dan sukacita dalam kasih Kristus, kami mengundang Bapak/Ibu/Saudara/i untuk menghadiri serta memberikan doa restu pada perayaan Sakramen Perkawinan kami.',
        tanggal_pemberkatan: tgl, waktu_pemberkatan: '09:00', nama_gereja_paroki: 'Gereja Katolik Paroki Santa Maria', alamat_gereja: 'Jl. Katedral No. 12, Jakarta Pusat',
        link_maps_gereja: 'https://maps.google.com', nama_pastor: 'Rm. Yohanes Paulus, Pr',
        tanggal_resepsi: tgl, waktu_resepsi: '12:00 - 15:00', lokasi_resepsi: 'The Glasshouse & Garden Ballroom', alamat_resepsi: 'Jl. Taman Kemang Raya No. 88, Jakarta Selatan', link_maps_resepsi: 'https://maps.google.com',
        foto_sampul_url: '', foto_penutup_url: '', musik: [],
        susunan_acara: [
          { jam: '09.00', judul: 'Misa Pemberkatan Perkawinan', ikon: 'church' }, { jam: '10.45', judul: 'Foto Bersama Keluarga', ikon: 'camera' },
          { jam: '12.00', judul: 'Ramah Tamah & Santap Siang', ikon: 'restaurant' }, { jam: '13.30', judul: 'Tarian Pertama & Doa Penutup', ikon: 'music' }
        ],
        dresscode: [{ nama: 'Ivory', hex: '#FAF9F6' }, { nama: 'Champagne', hex: '#EFEAE2' }, { nama: 'Taupe', hex: '#A9A59E' }, { nama: 'Olive/Brown', hex: '#78591B' }],
        tata_tertib: [
          { ikon: 'clock', teks: 'Mohon hadir 15 menit sebelum Misa Kudus dimulai demi kekhidmatan sakramen.' },
          { ikon: 'shirt', teks: 'Berbusana formal, rapi, dan sopan sesuai tata cara liturgi Gereja Katolik.' },
          { ikon: 'no_photo', teks: 'Jaga keheningan dan hindari penggunaan lampu kilat kamera selama Misa berlangsung.' }
        ],
        teks_amplop: 'Doa restu Bapak/Ibu/Saudara/i merupakan karunia terindah bagi kami. Namun, apabila hendak memberikan tanda kasih, dapat disalurkan melalui:'
      },
      amplop: [{ id: 'A1', bank: 'Bank Central Asia (BCA)', nomor: '8270 1928 34', nama: 'Benediktus Pratama', qr: '' }],
      galeri: []
    },
    w: [
      { n: 'Keluarga Besar Bapak Yosef', s: 'Hadir', j: 3, u: 'Proficiat untuk Benediktus dan Maria. Semoga kasih Kristus senantiasa menjadi fondasi rumah tangga kalian.', t: new Date(Date.now() - 3600e3).toISOString() },
      { n: 'Theresia & Pasangan', s: 'Hadir', j: 2, u: 'Selamat menempuh hidup baru! Sampai bertemu di Misa Pemberkatan nanti.', t: new Date(Date.now() - 86400e3).toISOString() }
    ]
  };
})();
