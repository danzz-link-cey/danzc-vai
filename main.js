/* DANZC VAI — interaksi halaman. Tanpa library, tanpa build. */
(() => {
  'use strict';

  /* ===== PENGATURAN YANG BOLEH KAMU UBAH ===== */
  const CONFIG = {
    // Isi dengan tautan WhatsApp / Telegram admin, contoh:
    // 'https://wa.me/6281234567890?text=Halo%20admin%2C%20saya%20mau%20beli%20DANZC%20VAI'
    // Kalau diisi, tombol "Bayar sekarang" akan membuka tautan ini.
    adminLink: '',

    // Alamat backend pembayaran QRIS otomatis (lihat PEMBAYARAN.md), contoh:
    // 'https://bayar.domainmu.com'   (wajib https, tanpa garis miring di akhir)
    // Kalau diisi, tombol "Bayar sekarang" membuka jendela QRIS otomatis.
    // Kalau kosong, halaman memakai cara manual (kirim bukti ke admin).
    apiBase: ''
  };

  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const lerp = (a, b, t) => a + (b - a) * t;

  root.classList.add('ready');

  /* ===== tautan admin ===== */
  if (CONFIG.adminLink) {
    $$('[data-admin]').forEach(a => { a.href = CONFIG.adminLink; a.target = '_blank'; a.rel = 'noopener'; });
  }

  /* ===== judul hero: huruf naik satu per satu ===== */
  const mega = $('#mega');
  if (mega && !reduce) {
    let n = 0;
    const split = (node, wrap) => {
      [...node.childNodes].forEach(child => {
        if (child.nodeType === 3) {
          const frag = document.createDocumentFragment();
          [...child.textContent].forEach(c => {
            if (c === ' ') { const s = document.createElement('span'); s.className = 'sp'; frag.append(s); return; }
            const w = document.createElement('span'); w.className = 'ch'; w.setAttribute('aria-hidden', 'true');
            const i = document.createElement('i'); i.textContent = c; i.style.setProperty('--ci', n++);
            w.append(i); frag.append(w);
          });
          child.replaceWith(frag);
        } else if (child.nodeType === 1) split(child);
      });
    };
    split(mega);
  }
  const start = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('loaded')));
  if (document.fonts && document.fonts.ready) {
    Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 900))]).then(start);
  } else start();

  /* ===== reveal saat scroll ===== */
  const revealEls = $$('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach(el => io.observe(el));
  } else revealEls.forEach(el => el.classList.add('in'));

  /* ===== satu loop animasi halus: parallax, progress bar, tilt ===== */
  const nav = $('#nav');
  const bar = $('#progress');
  const par = $$('[data-parallax]').map(el => ({ el, s: parseFloat(el.dataset.parallax), cur: 0 }));
  const tilts = $$('[data-tilt]').map(el => ({ el, dir: parseFloat(el.dataset.tilt), rx: 0, ry: 0, trx: 0, try: 0 }));
  let prog = 0, progTarget = 0, running = false;

  const isNarrow = () => innerWidth < 720;

  function tick() {
    const vh = innerHeight;
    let busy = false;

    // progress bar
    const max = document.documentElement.scrollHeight - vh;
    progTarget = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    prog = lerp(prog, progTarget, 0.14);
    if (Math.abs(progTarget - prog) > 0.0005) busy = true; else prog = progTarget;
    bar.style.transform = `scaleX(${prog})`;

    // parallax (diredam di layar kecil)
    par.forEach(p => {
      const r = p.el.getBoundingClientRect();
      const center = r.top + r.height / 2 - p.cur;
      const target = reduce ? 0 : (vh / 2 - center) * p.s * (isNarrow() ? 0.5 : 1);
      p.cur = lerp(p.cur, target, 0.09);
      if (Math.abs(target - p.cur) > 0.05) busy = true;
      p.el.style.translate = `0 ${p.cur.toFixed(2)}px`;
    });

    // tilt mengikuti kursor
    tilts.forEach(t => {
      t.rx = lerp(t.rx, t.trx, 0.08);
      t.ry = lerp(t.ry, t.try, 0.08);
      if (Math.abs(t.trx - t.rx) > 0.01 || Math.abs(t.try - t.ry) > 0.01) busy = true;
      t.el.style.setProperty('--rx', t.rx.toFixed(2) + 'deg');
      t.el.style.setProperty('--ry', t.ry.toFixed(2) + 'deg');
    });

    if (busy) requestAnimationFrame(tick); else running = false;
  }
  const kick = () => { if (!running) { running = true; requestAnimationFrame(tick); } };

  addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', scrollY > 8);
    kick();
  }, { passive: true });
  addEventListener('resize', kick, { passive: true });
  nav.classList.toggle('scrolled', scrollY > 8);
  kick();

  // tilt hanya untuk perangkat dengan kursor
  const hero = $('.hero');
  if (hero && tilts.length && !reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      tilts.forEach(t => { t.try = x * 10 * t.dir; t.trx = -y * 8; });
      kick();
    });
    hero.addEventListener('pointerleave', () => { tilts.forEach(t => { t.try = 0; t.trx = 0; }); kick(); });
  }

  /* ===== sorotan cahaya yang mengikuti kursor di kartu ===== */
  $$('.card').forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      c.style.setProperty('--my', (e.clientY - r.top) + 'px');
    });
  });

  /* ===== menu aktif saat scroll ===== */
  const links = $$('.nl');
  const map = new Map(links.map(a => [a.getAttribute('href').slice(1), a]));
  if ('IntersectionObserver' in window) {
    const so = new IntersectionObserver(entries => {
      entries.forEach(e => {
        const a = map.get(e.target.id);
        if (a && e.isIntersecting) { links.forEach(l => l.classList.remove('active')); a.classList.add('active'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    map.forEach((_, id) => { const s = document.getElementById(id); if (s) so.observe(s); });
  }

  /* ===== panel interaktif ===== */
  const info = {
    ai: ['Ask AI', 'Buka jendela AI kecil di atas aplikasi apa pun. Tanya, baca jawabannya, lalu tutup.'],
    scan: ['Scan', 'Baca teks di layar dengan OCR. Hasilnya masuk ke kolom Teks soal, siap disalin untuk dibahas.'],
    translate: ['Translate', 'Terjemahkan teks langsung dari panel, tanpa berpindah aplikasi.'],
    calc: ['Calculator', 'Kalkulator kecil yang ikut melayang, jadi kamu bisa menghitung sambil membaca.'],
    clicker: ['Clicker', 'Auto Clicker yang mengetuk layar otomatis lewat layanan Aksesibilitas Android.'],
    draw: ['Draw', 'Coret dan tandai langsung di atas layar yang sedang terbuka.'],
    rekam: ['Rekam', 'Rekam layar, dengan pilihan suara dari mikrofon.'],
    tangkap: ['Tangkap', 'Ambil screenshot dari panel, lalu rapikan di Editor screenshot.'],
    salin: ['Salin', 'Salin teks hasil scan dengan satu ketukan.'],
    qr: ['QR', 'Pindai kode QR tanpa meninggalkan aplikasi yang sedang dibuka.'],
    kunci: ['Kunci', 'Kunci panel di tempatnya supaya tidak bergeser sendiri.'],
    kontrol: ['Kontrol', 'Atur panel dan pintasan dari satu tempat.']
  };
  const order = Object.keys(info);
  const btns = $$('.tbtn');
  const swap = $('#toolSwap'), tTitle = $('#toolTitle'), tDesc = $('#toolDesc'), tBar = $('#toolBar').parentElement;
  let current = 'ai', userTook = false, swapTimer = 0, panelVisible = false;

  function setTool(id, fromUser) {
    if (id === current && !fromUser) return;
    current = id;
    btns.forEach(b => {
      const on = b.dataset.tool === id;
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-pressed', on);
    });
    clearTimeout(swapTimer);
    swap.classList.add('out');
    swapTimer = setTimeout(() => {
      tTitle.textContent = info[id][0];
      tDesc.textContent = info[id][1];
      swap.classList.remove('out');
    }, reduce ? 0 : 240);
    if (id === 'scan') scanTyping(true);
  }

  function runBar() {
    tBar.classList.remove('run');
    void tBar.offsetWidth;          // mulai ulang animasi
    tBar.classList.add('show', 'run');
  }
  function stopBar() { tBar.classList.remove('run', 'show'); }

  btns.forEach(b => b.addEventListener('click', () => {
    userTook = true; stopBar();
    setTool(b.dataset.tool, true);
  }));

  // demo otomatis: berpindah alat sendiri sampai pengunjung menyentuh panel
  tBar.querySelector('i').addEventListener('animationend', () => {
    if (userTook || !panelVisible) return;
    const next = order[(order.indexOf(current) + 1) % order.length];
    setTool(next);
    runBar();
  });
  const panel = $('#panel');
  if ('IntersectionObserver' in window && !reduce) {
    new IntersectionObserver(([e]) => {
      panelVisible = e.isIntersecting;
      if (userTook) return;
      if (panelVisible) runBar(); else stopBar();
    }, { threshold: 0.5 }).observe(panel);
    panel.addEventListener('pointerenter', () => { if (!userTook) stopBar(); });
    panel.addEventListener('pointerleave', () => { if (!userTook && panelVisible) runBar(); });
  }
  btns.forEach(b => b.setAttribute('aria-pressed', b.classList.contains('is-on')));

  /* ===== demo OCR: teks diketik setelah scan ===== */
  const ocr = $('#ocrText'), chip = $('.chip');
  const sample = 'Soal 3. Sebuah lingkaran berjari-jari 14 cm. Hitung luas dan kelilingnya.';
  let typeToken = 0, scanVisible = false;
  function scanTyping(force) {
    if (reduce) { ocr.textContent = sample; return; }
    const my = ++typeToken;
    ocr.textContent = '';
    chip.classList.remove('pop');
    let i = 0;
    const step = () => {
      if (my !== typeToken) return;
      if (i <= sample.length) {
        ocr.textContent = sample.slice(0, i++);
        setTimeout(step, 28 + Math.random() * 30);
      } else {
        chip.classList.add('pop');
        setTimeout(() => chip.classList.remove('pop'), 700);
        setTimeout(() => { if (my === typeToken && scanVisible) scanTyping(); }, 3800);
      }
    };
    setTimeout(step, force ? 100 : 500);
  }
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      scanVisible = e.isIntersecting;
      if (scanVisible) scanTyping(); else typeToken++;
    }, { threshold: 0.4 }).observe($('.scan-demo'));
  } else scanTyping();

  /* ===== FAQ ===== */
  const items = $$('.faq-item');
  items.forEach(it => {
    const b = $('.faqb', it);
    b.addEventListener('click', () => {
      const open = it.classList.contains('is-open');
      items.forEach(o => { o.classList.remove('is-open'); $('.faqb', o).setAttribute('aria-expanded', 'false'); });
      if (!open) { it.classList.add('is-open'); b.setAttribute('aria-expanded', 'true'); }
    });
  });

  /* ===== pembayaran QRIS otomatis ===== */
  const apiBase = (CONFIG.apiBase || '').replace(/\/+$/, '');
  const modal = $('#checkout');
  if (apiBase && modal && window.QR) {
    const card = $('.modal-card', modal);
    const steps = $$('.co-step', modal);
    const el = (id) => document.getElementById(id);
    const rupiah = (n) => 'Rp' + Number(n).toLocaleString('id-ID');
    const KEY = 'dvai_order';
    const store = {
      get() { try { return JSON.parse(localStorage.getItem(KEY)); } catch (_) { return null; } },
      set(v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (_) {} },
      clear() { try { localStorage.removeItem(KEY); } catch (_) {} }
    };
    let cur = null, pollT = 0, tickT = 0, isOpen = false, lastFocus = null;

    // teks bagian Beli menyesuaikan alur otomatis
    const bk = $$('.beli-right .card');
    const copy = [
      ['1. Ketuk Bayar', 'Kode QRIS muncul di layar. Scan pakai e-wallet atau m-banking apa pun.'],
      ['2. Terdeteksi otomatis', 'Tanpa kirim bukti. Status berubah sendiri dalam hitungan detik.'],
      ['3. Unduh APK', 'Tombol unduh langsung muncul setelah lunas. Ada kendala? Hubungi admin lewat Instagram atau TikTok di bawah.']
    ];
    bk.forEach((c, i) => { if (copy[i]) { $('.k', c).textContent = copy[i][0]; $('.t', c).textContent = copy[i][1]; } });
    const bp = $('.beli-left p'); if (bp) bp.textContent = 'Sekali bayar untuk DANZC VAI versi 1.30 dengan semua fitur di atas. Bayar lewat QRIS, lalu APK bisa langsung diunduh.';

    const show = (name) => steps.forEach(s => s.classList.toggle('on', s.dataset.step === name));
    const err = (msg) => { const e = el('coErr'); e.textContent = msg || ''; e.hidden = !msg; };
    const stopAll = () => { clearTimeout(pollT); clearInterval(tickT); };

    function open() {
      lastFocus = document.activeElement;
      modal.hidden = false; isOpen = true; document.body.classList.add('lock');
      requestAnimationFrame(() => requestAnimationFrame(() => { modal.classList.add('open'); card.focus({ preventScroll: true }); }));
      const saved = store.get();
      if (saved && saved.id) { show('pay'); el('coStatus').textContent = 'Memeriksa pesanan…'; cur = saved; fetchStatus(true); }
      else { cur = null; show('start'); err(''); }
    }
    function close() {
      isOpen = false; stopAll(); modal.classList.remove('open'); document.body.classList.remove('lock');
      setTimeout(() => { if (!isOpen) modal.hidden = true; }, 450);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    async function api(path, opt) {
      const r = await fetch(apiBase + path, Object.assign({ cache: 'no-store' }, opt));
      let j = {}; try { j = await r.json(); } catch (_) {}
      if (!r.ok) { const e = new Error(j.error || 'Gagal (' + r.status + ')'); e.status = r.status; throw e; }
      return j;
    }

    async function create() {
      const b = el('coGo'); b.disabled = true; err('');
      try {
        const o = await api('/api/order', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ contact: el('coContact').value.trim() }) });
        cur = { id: o.orderId, token: o.token }; store.set(cur); render(o);
      } catch (e) {
        err(e.status ? e.message : 'Tidak bisa terhubung ke server pembayaran. Periksa koneksi lalu coba lagi.');
      } finally { b.disabled = false; }
    }

    function render(o) {
      if (o.status === 'paid') {
        stopAll();
        const dl = el('coDl');
        dl.href = o.download ? apiBase + o.download : '#';
        dl.style.display = o.download ? '' : 'none';
        el('coId2').textContent = 'Kode pesanan: ' + o.orderId;
        show('done'); return;
      }
      if (o.status === 'expired') {
        stopAll(); store.clear(); show('fail');
        el('coFailT').textContent = 'Waktu habis';
        el('coFailP').textContent = 'Kode QRIS sudah kedaluwarsa. Kalau kamu sudah terlanjur membayar, hubungi admin dan sebutkan kode ' + o.orderId + '.';
        return;
      }
      // pending
      try { el('coQr').innerHTML = QR.svg(o.qr, 1); } catch (_) { el('coQr').textContent = 'QR gagal dibuat'; }
      el('coTotal').textContent = rupiah(o.total);
      const fee = el('coFee'); fee.hidden = !(o.fee > 0); if (o.fee > 0) fee.textContent = 'Sudah termasuk biaya layanan ' + rupiah(o.fee) + '.';
      el('coId').textContent = 'Kode pesanan: ' + o.orderId;
      el('coStatus').textContent = 'Menunggu pembayaran';
      show('pay');
      cur.expiresAt = o.expiresAt; startTimer();
      schedulePoll(3000);
    }

    function startTimer() {
      clearInterval(tickT);
      const t = el('coTimer');
      const upd = () => {
        const left = Math.max(0, Math.round((cur.expiresAt - Date.now()) / 1000));
        t.textContent = String(Math.floor(left / 60)).padStart(2, '0') + ':' + String(left % 60).padStart(2, '0');
        if (left === 0) { clearInterval(tickT); el('coStatus').textContent = 'Memeriksa pembayaran terakhir…'; }
      };
      upd(); tickT = setInterval(upd, 1000);
    }

    function schedulePoll(ms) { clearTimeout(pollT); if (isOpen) pollT = setTimeout(() => fetchStatus(), ms); }
    async function fetchStatus(first) {
      if (!cur) return;
      try {
        const o = await api('/api/order/' + encodeURIComponent(cur.id) + '?token=' + encodeURIComponent(cur.token));
        render(o);
      } catch (e) {
        if (e.status === 404) { store.clear(); cur = null; show('start'); return; }
        el('coStatus').textContent = 'Koneksi bermasalah, mencoba lagi…';
        schedulePoll(4000);
      }
    }

    $$('[data-pay]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); open(); }));
    $$('[data-close]', modal).forEach(b => b.addEventListener('click', close));
    el('coGo').addEventListener('click', create);
    el('coContact').addEventListener('keydown', e => { if (e.key === 'Enter') create(); });
    el('coRetry').addEventListener('click', () => { store.clear(); cur = null; show('start'); });
    addEventListener('keydown', e => { if (e.key === 'Escape' && isOpen) close(); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden && isOpen && cur) fetchStatus(); });
  }
})();
