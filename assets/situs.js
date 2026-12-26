/* Situs MBS PAB: satu halaman, data dari data/katalog.json (dibuat _alat/susun_situs.py).
   Area Guru: berkas guru terenkripsi AES-256-GCM; kunci diturunkan dari kata sandi (PBKDF2-SHA256)
   di peramban dan hanya disimpan di memori halaman ini. */
(function () {
  'use strict';
  var main = document.getElementById('isi');
  var TABS = [{ key: 's2', sem: 2, ta: '2026/2027' }, { key: 's1', sem: 1, ta: '2027/2028' }];
  var K = null, kunci = null, terbuka = {};

  /* ---------- pembantu DOM ---------- */
  function h(tag, attrs) {
    var el = document.createElement(tag), kids = Array.prototype.slice.call(arguments, 2);
    Object.keys(attrs || {}).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'style') el.setAttribute('style', v);
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    kids.forEach(function add(c) {
      if (c === null || c === undefined || c === false) return;
      if (Array.isArray(c)) c.forEach(add);
      else el.appendChild(typeof c === 'string' || typeof c === 'number' ? document.createTextNode(String(c)) : c);
    });
    return el;
  }
  var PATH = {
    kembali: '<path d="M15 18l-6-6 6-6"/>',
    chevron: '<path d="M6 9l6 6 6-6"/>',
    mata: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    unduh: '<path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    jam: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bendera: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    berkas: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
    gembok: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>'
  };
  function ikon(n, s) {
    var w = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    w.setAttribute('width', s || 16); w.setAttribute('height', s || 16);
    w.setAttribute('viewBox', '0 0 24 24'); w.setAttribute('aria-hidden', 'true');
    w.innerHTML = PATH[n];   // konstanta di atas, bukan data luar
    return w;
  }
  function tunggu(teks) { return h('span', { class: 'tunggu' }, ikon('jam', 14), teks); }
  function tampil(nodes, judul, fokus) {
    main.replaceChildren.apply(main, nodes);
    document.title = judul;
    if (fokus) { main.focus({ preventScroll: true }); window.scrollTo(0, 0); }
  }
  function seriUntuk(kelas, tabKey) {
    var t = TABS.filter(function (x) { return x.key === tabKey; })[0] || TABS[0];
    var s = K.seri.filter(function (x) { return x.semester === t.sem && x.ta === t.ta && kelas.semester[x.id]; })[0];
    return { tab: t, seri: s, data: s ? kelas.semester[s.id] : null };
  }
  function labelTab(t) { return 'Semester ' + t.sem + ' · ' + t.ta; }

  /* ---------- beranda ---------- */
  function beranda(fokus) {
    var grup = [['smp', 'SMP', 'Fase D'], ['sma', 'SMA/SMK', 'Fase E–F']].map(function (g) {
      var kartu = Object.keys(K.kelas).map(function (k) { return K.kelas[k]; })
        .filter(function (k) { return k.jenjang === g[0]; })
        .sort(function (a, b) { return a.no - b.no; })
        .map(function (k) {
          var d = seriUntuk(k, 's2').data, n = 0;
          (d ? d.topik : []).forEach(function (t) { n += t.mbs.length; });
          return h('a', { class: 'kartu', href: '#/kelas/' + k.no + '/s2' },
            h('span', { class: 'kartu-strip', style: 'background:' + k.aksen }),
            h('span', { class: 'kartu-isi' },
              h('span', { class: 'lencana' }, h('b', {}, 'KELAS'), h('span', {}, k.no)),
              h('span', { class: 'kartu-teks' },
                h('small', {}, d ? n + ' MBS · ' + d.topik.length + ' topik' : 'Sedang disusun'),
                h('span', { class: 'chips' }, (d ? d.topik : []).map(function (t) {
                  return h('span', { class: 'chip', style: 'background:' + k.tint }, t.nama);
                })))));
        });
      return h('section', { class: 'grup', 'aria-labelledby': 'g-' + g[0] },
        h('div', { class: 'grup-h' }, h('h2', { id: 'g-' + g[0] }, g[1]), h('span', {}, g[2])),
        h('div', { class: 'kartu-baris' }, kartu));
    });
    tampil([h('h1', {}, 'Pilih kelasmu'),
      h('p', { class: 'lead' }, 'Buka MBS langsung di layar atau unduh PDF-nya.')].concat(grup),
      'MBS PAB · Modul Belajar Siswa Pendidikan Agama Buddha dan Budi Pekerti', fokus);
  }

  /* ---------- halaman kelas ---------- */
  function tombolBerkas(dir, html, pdf, nama) {
    return h('span', { class: 'aksi' },
      h('a', { class: 'btn btn-garis', href: dir + html, 'aria-label': 'Lihat ' + nama }, ikon('mata'), 'Lihat'),
      h('a', { class: 'btn btn-isi', href: dir + pdf, download: pdf, 'aria-label': 'Unduh PDF ' + nama }, ikon('unduh'), 'PDF'));
  }
  function kelas(no, tabKey, fokus) {
    var k = K.kelas[no], pil = seriUntuk(k, tabKey), d = pil.data;
    var tabs = h('nav', { class: 'tabs', 'aria-label': 'Pilih semester' }, TABS.map(function (t) {
      return h('a', { class: 'tab', href: '#/kelas/' + no + '/' + t.key, 'aria-current': t.key === pil.tab.key ? 'page' : null }, labelTab(t));
    }));
    var isi;
    if (!d) {
      isi = h('div', { class: 'kosong' }, ikon('jam', 40), h('h2', {}, 'Sedang disusun'),
        h('p', {}, 'MBS ' + labelTab(pil.tab) + ' untuk Kelas ' + no + ' belum tersedia. Berkasnya akan muncul di sini begitu siap.'));
    } else {
      isi = h('div', {}, d.topik.map(function (t, i) {
        var id = no + '-' + pil.tab.key + '-' + t.no, buka = terbuka[id] !== undefined ? terbuka[id] : i === 0;
        var baris = [];
        if (i === 0) {
          baris.push(h('div', { class: 'baris' }, h('span', { class: 'ikon' }, ikon('berkas', 22)),
            h('span', { class: 'ttl' }, 'Sampul'),
            d.sampul ? tombolBerkas(d.dir, d.sampul.img, d.sampul.pdf, 'Sampul') : tunggu('Menyusul')));
          if (d.petunjuk) baris.push(h('div', { class: 'baris' }, h('span', { class: 'ikon' }, ikon('berkas', 22)),
            h('span', { class: 'ttl' }, 'Petunjuk & Panduan Skor'), tombolBerkas(d.dir, d.petunjuk.html, d.petunjuk.pdf, 'Petunjuk & Panduan Skor')));
          /* format 4 halaman (K-18) tidak punya Rekap Skor */
          if (d.rekap) baris.push(h('div', { class: 'baris' }, h('span', { class: 'ikon' }, ikon('berkas', 22)),
            h('span', { class: 'ttl' }, 'Rekap Skor MBS-ku'), tombolBerkas(d.dir, d.rekap.html, d.rekap.pdf, 'Rekap Skor MBS-ku')));
        }
        t.mbs.forEach(function (m) {
          baris.push(h('div', { class: 'baris' },
            h('span', { class: 'badge', style: 'background:' + k.tint }, 'MBS ' + m.no),
            h('span', { class: 'ttl' }, m.judul), tombolBerkas(d.dir, m.html, m.pdf, 'MBS ' + m.no + ' ' + m.judul)));
        });
        t.proyek.forEach(function (p, j) {
          var nama = 'Proyek · ' + t.nama + (t.proyek.length > 1 ? ' (' + (j + 1) + ')' : '');
          baris.push(h('div', { class: 'baris proyek' }, h('span', { class: 'ikon' }, ikon('bendera', 22)),
            h('span', { class: 'ttl' }, nama), tombolBerkas(d.dir, p.html, p.pdf, nama)));
        });
        var panel = h('div', { id: 'tp-' + id, hidden: !buka }, baris);
        var tgl = h('button', { class: 'topik-tgl', type: 'button', 'aria-expanded': String(buka), 'aria-controls': 'tp-' + id,
          onclick: function () {
            var b = tgl.getAttribute('aria-expanded') !== 'true';
            terbuka[id] = b; tgl.setAttribute('aria-expanded', String(b)); panel.hidden = !b;
          } },
          h('span', { class: 'no' }, t.no + '.'),
          h('span', { class: 'nm' }, h('b', {}, t.nama),
            h('small', {}, t.mbs.length + ' MBS' + (t.proyek.length ? ' · ' + t.proyek.length + ' proyek' : ''))),
          ikon('chevron', 20));
        return h('section', { class: 'topik' },
          h('div', { class: 'topik-h', style: 'border-left-color:' + k.aksen }, h('h2', { class: 'topik-judul' }, tgl),
            t.unduh ? h('a', { class: 'btn btn-lembut', href: d.dir + t.unduh, download: t.unduh,
              'aria-label': 'Unduh topik ' + t.nama + ' (semua MBS, PDF)' }, ikon('unduh'), 'Unduh topik') : null),
          panel);
      }));
    }
    /* isi modul lengkap: format lama = sampul + rekap skor; format 4 halaman = sampul + petunjuk */
    var isiModul = d && d.rekap ? 'sampul, rekap skor, semua MBS, dan proyek' : 'sampul, petunjuk, semua MBS, dan proyek';
    tampil([
      h('a', { class: 'kembali', href: '#/' }, ikon('kembali', 18), 'Semua kelas'),
      h('div', { class: 'kelas-h' }, h('i', { style: 'background:' + k.aksen }),
        h('div', {}, h('h1', {}, 'Kelas ' + no), h('p', {}, k.label))),
      h('div', { class: 'tabs-bar' }, tabs, d && d.modul ? h('a', { class: 'btn btn-isi btn-modul', href: d.dir + d.modul.pdf, download: d.modul.pdf,
          title: isiModul.charAt(0).toUpperCase() + isiModul.slice(1) + ' dalam satu PDF',
          'aria-label': 'Unduh modul lengkap Kelas ' + no + ' ' + labelTab(pil.tab) + ': ' + isiModul + ' (PDF, '
            + d.modul.hal + ' halaman, ' + String(d.modul.mb).replace('.', ',') + ' MB)' },
          ikon('unduh'), 'Unduh modul lengkap',
          h('span', { class: 'meta', 'aria-hidden': 'true' }, 'PDF · ' + d.modul.hal + ' hal. · ' + String(d.modul.mb).replace('.', ',') + ' MB')) : null),
      isi], 'Kelas ' + no + ' · ' + labelTab(pil.tab) + ' · MBS PAB', fokus);
  }

  /* ---------- area guru ---------- */
  function b64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function buka(key, bytes) {
    var m = String.fromCharCode.apply(null, bytes.slice(0, 4));
    if (m !== 'MBS1') return Promise.reject(new Error('format'));
    return crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(4, 16) }, key, bytes.slice(16));
  }
  function turunkan(sandi) {
    return fetch('guru/kunci.json', { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('jaringan');
      return r.json();
    }).then(function (kj) {
      return crypto.subtle.importKey('raw', new TextEncoder().encode(sandi), 'PBKDF2', false, ['deriveKey']).then(function (base) {
        return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(kj.salt), iterations: kj.iter },
          base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
      }).then(function (key) {
        return buka(key, b64(kj.uji)).then(function (p) {
          if (new TextDecoder().decode(p) !== 'MBS-PAB-GURU-OK') throw new Error('uji');
          return key;
        });
      });
    });
  }
  function unduhGuru(file, nama, status) {
    status.textContent = 'Menyiapkan ' + nama + '…';
    fetch(file, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('http');
      return r.arrayBuffer();
    }).then(function (buf) { return buka(kunci, new Uint8Array(buf)); }).then(function (plain) {
      var tipe = /\.xlsx$/.test(nama) ? 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' : 'application/pdf';
      var url = URL.createObjectURL(new Blob([plain], { type: tipe }));
      var a = h('a', { href: url, download: nama }); document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 60000);   // beri waktu peramban HP membaca berkas besar
      status.textContent = nama + ' sudah diunduh.';
    }).catch(function () { status.textContent = 'Berkas gagal dibuka. Muat ulang halaman lalu masukkan kata sandi lagi.'; });
  }
  function guru(fokus) {
    if (!kunci) return masukGuru(fokus);
    var status = h('p', { class: 'status', role: 'status' });
    var adm = K.guru.admin.map(function (a) {
      return h('div', { class: 'adm' }, h('div', { class: 'jen' }, a.label.toUpperCase()), h('div', { class: 'jdl' }, a.judul),
        h('div', { class: 'chips' }, a.isi.map(function (x) { return h('span', { class: 'tag' }, x); })),
        h('div', {}, a.file
          ? h('button', { class: 'btn btn-isi', type: 'button', 'aria-label': 'Unduh Excel ' + a.judul,
              onclick: function () { unduhGuru(a.file, a.nama, status); } }, ikon('unduh'), 'Unduh Excel')
          : tunggu('Isi sedang disusun')));
    });
    var vg = Object.keys(K.kelas).map(function (n) { return K.kelas[n]; }).sort(function (a, b) { return a.no - b.no; }).map(function (k) {
      return h('div', { class: 'baris' }, h('span', { class: 'strip', style: 'background:' + k.aksen }),
        h('span', { class: 'ttl' }, h('b', {}, 'Kelas ' + k.no)),
        TABS.map(function (t) {
          var s = seriUntuk(k, t.key).seri;
          var e = s && K.guru.versiGuru.filter(function (v) { return v.kelas === k.no && v.seri === s.id; })[0];
          var lab = 'Sem ' + t.sem + ' · ' + t.ta.replace(/(\d{4})\/\d\d(\d\d)/, '$1/$2');
          return e ? h('button', { class: 'btn btn-garis', type: 'button', onclick: function () { unduhGuru(e.file, e.nama, status); },
            'aria-label': lab + ' · PDF, MBS Versi Guru Kelas ' + k.no }, ikon('unduh'), lab + ' · PDF') : tunggu(lab + ' · disusun');
        }));
    });
    tampil([
      h('div', { class: 'guru-h' }, h('h1', {}, 'Area Guru'),
        h('button', { class: 'btn btn-garis', type: 'button', onclick: function () { kunci = null; location.hash = '#/'; } }, ikon('gembok'), 'Kunci lagi')),
      h('h2', {}, 'Pemetaan dan Administrasi Mengajar'),
      h('p', { class: 'sub' }, 'Satu berkas Excel per jenjang untuk tahun pelajaran berjalan (Semester 1 dan 2).'),
      h('div', { class: 'adm-baris' }, adm),
      h('h2', {}, 'Materi + Kunci Jawaban'),
      h('p', { class: 'sub' }, 'MBS Versi Guru: kunci jawaban, contoh jawaban, dan pedoman skor. Jangan dibagikan ke siswa.'),
      h('div', { class: 'tabel-guru' }, vg), status], 'Area Guru · MBS PAB', fokus);
  }
  function masukGuru(fokus) {
    if (!(window.crypto && crypto.subtle)) {
      return tampil([h('div', { class: 'panel' }, h('h1', {}, 'Area Guru'),
        h('p', {}, 'Peramban ini tidak dapat membuka berkas guru. Buka situs lewat alamat https dengan Chrome, Edge, Firefox, atau Safari terbaru.'))],
        'Area Guru · MBS PAB', fokus);
    }
    var inp = h('input', { id: 'sandi', type: 'password', autocomplete: 'current-password', required: true, 'aria-describedby': 'sandi-galat' });
    var galat = h('p', { class: 'galat', id: 'sandi-galat', role: 'alert' });
    var tombol = h('button', { class: 'btn btn-isi btn-lebar', type: 'submit' }, 'Buka Area Guru');
    var form = h('form', { class: 'panel', novalidate: true, onsubmit: function (ev) {
      ev.preventDefault();
      if (!inp.value) { galat.textContent = 'Kata sandi belum diisi.'; inp.focus(); return; }
      tombol.disabled = true; tombol.textContent = 'Memeriksa…'; galat.textContent = '';
      turunkan(inp.value).then(function (key) { kunci = key; guru(true); }).catch(function (e) {
        tombol.disabled = false; tombol.textContent = 'Buka Area Guru';
        // gagal memuat kunci.json (offline / berkas hilang) berbeda dengan kata sandi salah
        var jaringan = e && (e.message === 'jaringan' || e instanceof TypeError || e instanceof SyntaxError);
        galat.textContent = jaringan ? 'Area Guru gagal dimuat. Periksa koneksi internet lalu coba lagi.'
                                     : 'Kata sandi salah. Periksa ejaannya lalu coba lagi.';
        inp.select(); inp.focus();
      });
    } },
      h('h1', {}, 'Area Guru'),
      h('p', {}, 'Berisi perangkat administrasi mengajar serta materi MBS dengan kunci jawaban.'),
      h('label', { for: 'sandi' }, 'Kata sandi guru'), inp, galat, tombol);
    tampil([form], 'Area Guru · MBS PAB', fokus);
    if (fokus) inp.focus();
  }

  /* ---------- rute ---------- */
  function rute(ev) {
    var p = location.hash.replace(/^#\/?/, '').split('/'), fokus = !!ev;
    if (p[0] === 'kelas' && Object.prototype.hasOwnProperty.call(K.kelas, p[1])) {
      var tab = p[2];
      K.seri.forEach(function (s) {   // tautan kembali dari halaman MBS memakai id seri: cocokkan semester DAN tahun ajaran
        if (s.id !== tab) return;
        var t = TABS.filter(function (x) { return x.sem === s.semester && x.ta === s.ta; })[0];
        if (t) tab = t.key;
      });
      return kelas(p[1], tab, fokus);
    }
    if (p[0] === 'guru') return guru(fokus);
    return beranda(fokus);
  }
  fetch('data/katalog.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (k) {
    K = k; window.addEventListener('hashchange', rute); rute();
  }).catch(function () {
    tampil([h('p', {}, 'Daftar MBS gagal dimuat. Periksa koneksi internet lalu muat ulang halaman.')], 'MBS PAB', false);
  });
})();
