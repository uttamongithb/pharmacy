/* ==========================================================================
   Public disclosure site — renders shared data into the customer-facing page.
   ========================================================================== */
(function () {
  'use strict';
  const S = window.FSDAStore;
  const QR = window.FSDAQR;
  let state = S.load();
  let lang = S.getLang();
  let statusFilter = 'all';
  let query = '';

  const $ = id => document.getElementById(id);
  const setText = (id, val) => { const el = $(id); if (el) el.textContent = val || '—'; };

  function applyI18n() {
    document.documentElement.lang = lang;
    document.body.setAttribute('data-lang', lang);
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      el.textContent = S.t(key, lang);
    });
    const search = $('globalSearch');
    if (search) search.placeholder = S.t('stock.search', lang);
    document.querySelectorAll('.lang-switch button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.lang === lang);
    });
  }

  function renderHeaderAndHero() {
    const p = state.pharmacy;
    document.title = p.name + ' · Mandatory Public Disclosure';
    setText('brandName', p.name);
    setText('heroTitle', p.name);
    setText('heroAddress', p.address);
    setText('heroHours', p.hours);
    setText('heroPhone', p.phone);
    setText('footerName', p.name);
    $('footerYear').textContent = new Date().getFullYear();

    const call = $('heroCall');
    if (call) call.href = 'tel:' + String(p.phone || '').replace(/[^+\d]/g, '');

    setText('sideLicence', p.licence20 || '—');
    const firstPh = state.pharmacists[0];
    setText('sidePharmacist', firstPh ? firstPh.name : '—');
    setText('sideStockDate', S.formatDate(state.meta.lastStockUpdate));
    setText('sideStockCount', state.stock.length + ' items');

    const qrs = QR.svg(p.url || window.location.href, { size: 124 });
    $('heroQr').innerHTML = qrs;
    $('publicQr').innerHTML = QR.svg(p.url || window.location.href, { size: 220 }) +
      '<div class="qr-frame__url">' + S.esc(p.url || window.location.href) + '</div>';
  }

  function renderDisclosure() {
    const p = state.pharmacy;
    setText('dLegalName', p.legalName || p.name);
    setText('dHolder', p.holder);
    setText('dLic20', p.licence20);
    setText('dLic21', p.licence21);
    setText('dAddress', p.address);

    const host = $('pharmacistList');
    if (!state.pharmacists.length) {
      host.innerHTML = '<div style="font-size:13.5px;color:var(--muted)">No pharmacist details published yet.</div>';
      return;
    }
    host.innerHTML = state.pharmacists.map(ph => `
      <div class="pharmacist-card">
        <img class="pharmacist-card__photo" src="${S.esc(ph.photo || S.AVATAR_SVG)}" alt="Photo of ${S.esc(ph.name)}">
        <div>
          <div class="pharmacist-card__name">${S.esc(ph.name)}</div>
          <div class="pharmacist-card__reg">Reg. No. ${S.esc(ph.regNo)}</div>
          <div class="pharmacist-card__council">${S.esc(ph.council)}</div>
        </div>
      </div>`).join('');
  }

  function statusBadge(status) {
    if (status === 'out') return '<span class="badge badge--danger"><span class="dot"></span> ' + S.esc(S.t('stock.out', lang)) + '</span>';
    if (status === 'low') return '<span class="badge badge--warn"><span class="dot"></span> ' + S.esc(S.t('stock.low', lang)) + '</span>';
    return '<span class="badge badge--ok"><span class="dot"></span> ' + S.esc(S.t('stock.in', lang)) + '</span>';
  }

  function renderStock() {
    const q = query.trim().toLowerCase();
    const rows = state.stock.filter(item => {
      const st = S.stockStatus(item.qty);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return [item.brand, item.salt, item.manufacturer, item.pack, item.schedule]
        .some(v => String(v || '').toLowerCase().includes(q));
    });

    setText('stockUpdatedDate', S.formatDate(state.meta.lastStockUpdate));
    const days = S.daysSince(state.meta.lastStockUpdate);
    const fresh = $('stockFreshness');
    if (days === null) fresh.textContent = 'Update date not set';
    else if (days <= 7) fresh.innerHTML = '<span class="dot" style="color:var(--ok)"></span> Updated ' + (days === 0 ? 'today' : days + (days === 1 ? ' day ago' : ' days ago'));
    else fresh.innerHTML = '<span class="dot" style="color:var(--warn)"></span> Update overdue (' + days + ' days)';

    const body = $('stockBody');
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:34px;color:var(--muted)">' + S.esc(S.t('stock.empty', lang)) + '</td></tr>';
    } else {
      body.innerHTML = rows.map(item => {
        const st = S.stockStatus(item.qty);
        const sched = item.schedule && item.schedule !== 'OTC'
          ? `<span class="schedule-tag" title="Prescription / schedule drug">${S.esc(item.schedule)}</span>` : '';
        return `<tr>
          <td class="cell-primary" data-label="Medicine / Brand">
            <div class="med-name">${S.esc(item.brand)}${sched}</div>
            <div class="med-salt">${S.esc(item.salt)}</div>
          </td>
          <td data-label="Manufacturer"><span class="med-manufacturer">${S.esc(item.manufacturer)}</span></td>
          <td data-label="Pack">${S.esc(item.pack)}</td>
          <td class="num" data-label="MRP">${S.money(item.mrp)}</td>
          <td data-label="Availability">${statusBadge(st)} <span class="qty-pill" style="margin-left:6px;color:${st === 'out' ? 'var(--danger)' : 'var(--muted)'}">${Number(item.qty || 0)}</span></td>
        </tr>`;
      }).join('');
    }
    $('stockCountText').textContent = S.t('stock.showing', lang) + ' ' + rows.length + ' of ' + state.stock.length + ' ' + S.t('stock.items', lang);
  }

  function renderPrices() {
    const section = $('prices');
    const navLink = document.querySelector('.site-nav a[href="#prices"]');
    const enabled = !!state.pharmacy.priceDisclosureEnabled && state.prices.length > 0;
    section.style.display = enabled ? '' : 'none';
    if (navLink) navLink.style.display = enabled ? '' : 'none';
    if (!enabled) return;
    $('priceBody').innerHTML = state.prices.map(p => `<tr>
      <td class="cell-primary" data-label="Manufacturer"><span class="med-manufacturer">${S.esc(p.manufacturer)}</span></td>
      <td data-label="Brand Name"><span class="med-name">${S.esc(p.brand)}</span></td>
      <td data-label="Generic / Salt">${S.esc(p.generic)}</td>
      <td class="num" data-label="PTR (₹)">${S.money(p.ptr)}</td>
      <td class="num" data-label="PTC (₹)"><strong>${S.money(p.ptc)}</strong></td>
      <td class="num" data-label="MRP (₹)">${S.money(p.mrp)}</td>
    </tr>`).join('');
  }

  function renderAll() {
    state = S.load();
    applyI18n();
    renderHeaderAndHero();
    renderDisclosure();
    renderStock();
    renderPrices();
  }

  // Events
  $('globalSearch').addEventListener('input', e => { query = e.target.value; renderStock(); });
  $('statusChips').addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    statusFilter = chip.dataset.status;
    $('statusChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('is-active', c === chip));
    renderStock();
  });
  document.querySelectorAll('.lang-switch button').forEach(btn => {
    btn.addEventListener('click', () => {
      lang = btn.dataset.lang;
      S.setLang(lang);
      renderAll();
    });
  });
  $('navToggle').addEventListener('click', () => {
    const nav = $('siteNav');
    const open = nav.classList.toggle('is-open');
    $('navToggle').setAttribute('aria-expanded', String(open));
  });
  document.querySelectorAll('.site-nav a').forEach(a => {
    a.addEventListener('click', () => $('siteNav').classList.remove('is-open'));
  });
  window.addEventListener('fsda:data-changed', renderAll);
  window.addEventListener('storage', e => { if (e.key === 'fsda_pharmacy_demo_v1') renderAll(); });

  // Active nav highlight on scroll
  const links = Array.from(document.querySelectorAll('.site-nav a'));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
    });
  }, { rootMargin: '-20% 0px -65% 0px' });
  ['overview', 'disclosure', 'stock', 'prices', 'qr'].forEach(id => {
    const el = $(id); if (el) observer.observe(el);
  });

  renderAll();
})();
