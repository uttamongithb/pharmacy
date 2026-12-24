/* ==========================================================================
   Public disclosure site & Collection gallery — renders shared data into the
   customer-facing pages (index.html, hospital.html, collection.html).
   ========================================================================== */
(function () {
  'use strict';
  const S = window.FSDAStore;
  const QR = window.FSDAQR;
  const PAGE = document.body.dataset.page || 'public';
  const IS_COLLECTION = PAGE === 'collection';
  const params = new URLSearchParams(window.location.search);
  const MODE = document.body.dataset.mode === 'hospital' || params.get('hospital') === '1' ? 'hospital' : 'retail';
  const KEY = document.body.dataset.storeKey || (MODE === 'hospital' ? S.HOSPITAL_KEY : null);
  let state = S.load(KEY);
  let lang = S.getLang();
  let statusFilter = 'all';
  let query = '';
  let priceQuery = '';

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
    if (MODE === 'hospital' && lang === 'en') {
      const overrides = {
        'top.strip': 'UP FSDA Mandatory Public Disclosure · Hospital / In-patient Pharmacy',
        'hero.eyebrow': 'Hospital In-patient Pharmacy · Mathura, UP',
        'hero.subtitle': 'Purchase price (PTR), price to patient (PTC), drug licence, registered pharmacist and weekly stock — published for admitted patients and their families.',
        'sec.qr.title': 'Verify at the In-patient Counter',
        'sec.qr.sub': 'Scan the QR code displayed at the hospital in-patient medicine counter to open this disclosure page instantly.'
      };
      document.querySelectorAll('[data-i18n]').forEach(el => {
        const k = el.getAttribute('data-i18n');
        if (overrides[k]) el.textContent = overrides[k];
      });
      if ($('heroVerifyLabel')) $('heroVerifyLabel').textContent = 'Hospital Disclosure · At a glance';
      if ($('heroQrTitle')) $('heroQrTitle').textContent = 'Scan at in-patient counter';
      if ($('collectionStrip')) $('collectionStrip').textContent = 'UP FSDA Mandatory Public Disclosure · Hospital / In-patient Pharmacy';
      if ($('collectionTitle')) $('collectionTitle').textContent = 'Hospital Medicine Collection';
    }
    if (IS_COLLECTION) {
      const suffix = MODE === 'hospital' ? '?hospital=1' : '';
      $('navHome').href = MODE === 'hospital' ? 'hospital.html' : 'index.html';
      $('navFeatured').href = (MODE === 'hospital' ? 'hospital.html' : 'index.html') + '#featured';
      $('navCollection').href = 'collection.html' + suffix;
      $('navStock').href = (MODE === 'hospital' ? 'hospital.html' : 'index.html') + '#stock';
      $('navDisclosure').href = (MODE === 'hospital' ? 'hospital.html' : 'index.html') + '#disclosure';
      $('navQr').href = (MODE === 'hospital' ? 'hospital.html' : 'index.html') + '#qr';
      $('collectionHomeLink').href = MODE === 'hospital' ? 'hospital.html' : 'index.html';
      $('backHomeBtn').href = MODE === 'hospital' ? 'hospital.html' : 'index.html';
      $('modeSwitchLink').href = MODE === 'hospital' ? 'index.html' : 'hospital.html';
      $('modeSwitchLink').textContent = MODE === 'hospital' ? 'Retail version' : 'Hospital version';
      $('adminLink').href = MODE === 'hospital' ? 'admin.html?hospital=1' : 'admin.html';
      $('collectionHomeLink').querySelector('.brand__name').textContent = state.pharmacy.name;
    }
    document.querySelectorAll('.lang-switch button').forEach(b => {
      b.classList.toggle('is-active', b.dataset.lang === lang);
    });
  }

  function renderHeaderAndHero() {
    const p = state.pharmacy;
    if (!IS_COLLECTION) document.title = p.name + ' · Mandatory Public Disclosure';
    else document.title = (MODE === 'hospital' ? 'Hospital ' : '') + 'Medicine Collection · ' + p.name;
    setText('brandName', p.name);
    setText('heroTitle', p.name);
    setText('heroAddress', p.address);
    setText('heroHours', p.hours);
    setText('heroPhone', p.phone);
    setText('footerName', p.name);
    setText('footerYear', new Date().getFullYear());

    const call = $('heroCall');
    if (call) call.href = 'tel:' + String(p.phone || '').replace(/[^\+\d]/g, '');

    setText('sideLicence', p.licence20 || '—');
    const firstPh = state.pharmacists[0];
    setText('sidePharmacist', firstPh ? firstPh.name : '—');
    setText('sideStockDate', S.formatDate(state.meta.lastStockUpdate));
    setText('sideStockCount', state.stock.length + ' items');

    const heroQr = $('heroQr');
    if (heroQr) heroQr.innerHTML = QR.svg(p.url || window.location.href, { size: 124 });
    const publicQr = $('publicQr');
    if (publicQr) publicQr.innerHTML = QR.svg(p.url || window.location.href, { size: 220 }) +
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
    if (!host) return;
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

  function priceStrip(item) {
    return `<div class="med-card__prices">
      <span><small>PTR</small> <strong>${S.money(item.ptr)}</strong></span>
      <span><small>PTC</small> <strong>${S.money(item.ptc)}</strong></span>
      <span><small>MRP</small> <strong>${S.money(item.mrp)}</strong></span>
    </div>`;
  }

  function medicineCard(item) {
    const st = S.stockStatus(item.qty);
    const sched = item.schedule && item.schedule !== 'OTC'
      ? `<span class="schedule-tag" style="margin-left:5px">${S.esc(item.schedule)}</span>` : '';
    return `<article class="med-card">
      <div class="med-card__media" data-med-detail="${S.esc(item.id)}" role="button" tabindex="0" aria-label="View details for ${S.esc(item.brand)}">
        <img src="${S.esc(S.medicineImage(item))}" alt="Representative image for ${S.esc(item.brand)}" loading="lazy">
        <span class="med-form">${S.esc(S.medicineForm(item))}</span>
      </div>
      <div class="med-card__body">
        <div class="med-card__name">${S.esc(item.brand)}${sched}</div>
        <div class="med-card__salt">${S.esc(item.salt)}</div>
        <div class="med-card__meta"><span>${S.esc(item.manufacturer)}</span><strong>${S.money(item.mrp)}</strong></div>
        ${priceStrip(item)}
      </div>
      <div class="med-card__foot">
        ${statusBadge(st)} <span class="qty-pill" style="color:var(--muted)">${Number(item.qty || 0)}</span>
        <button type="button" class="med-card__detail" data-med-detail="${S.esc(item.id)}">Details <svg class="icon icon--sm"><use href="#i-arrow"/></svg></button>
      </div>
    </article>`;
  }

  function filteredStock() {
    const q = query.trim().toLowerCase();
    return state.stock.filter(item => {
      const st = S.stockStatus(item.qty);
      if (statusFilter !== 'all' && st !== statusFilter) return false;
      if (!q) return true;
      return [item.brand, item.salt, item.manufacturer, item.pack, item.schedule]
        .some(v => String(v || '').toLowerCase().includes(q));
    });
  }

  function renderFreshness() {
    setText('stockUpdatedDate', S.formatDate(state.meta.lastStockUpdate));
    const days = S.daysSince(state.meta.lastStockUpdate);
    const fresh = $('stockFreshness');
    if (!fresh) return;
    if (days === null) fresh.textContent = 'Update date not set';
    else if (days <= 7) fresh.innerHTML = '<span class="dot" style="color:var(--ok)"></span> Updated ' + (days === 0 ? 'today' : days + (days === 1 ? ' day ago' : ' days ago'));
    else fresh.innerHTML = '<span class="dot" style="color:var(--warn)"></span> Update overdue (' + days + ' days)';
  }

  function renderFeatured() {
    const row1 = $('featuredRow1');
    const row2 = $('featuredRow2');
    if (!row1 || !row2) return;
    const items = S.featuredItems(state, 8);
    row1.innerHTML = items.slice(0, 4).map(medicineCard).join('');
    row2.innerHTML = items.slice(4, 8).map(medicineCard).join('');
    const wrap = $('featuredGrid');
    if (wrap) wrap.hidden = items.length === 0;
  }

  // Whole product list: strictly columnar table with PTR, PTC and MRP (no cards)
  function renderStockTable() {
    const body = $('stockBody');
    if (!body) return;
    const rows = filteredStock();
    if (!rows.length) {
      body.innerHTML = '<tr><td colspan="8" style="text-align:center;padding:34px;color:var(--muted)">' + S.esc(S.t('stock.empty', lang)) + '</td></tr>';
    } else {
      body.innerHTML = rows.map(item => {
        const st = S.stockStatus(item.qty);
        const sched = item.schedule && item.schedule !== 'OTC'
          ? `<span class="schedule-tag" title="Prescription / schedule drug">${S.esc(item.schedule)}</span>` : '';
        return `<tr>
          <td class="cell-primary" data-label="Medicine / Brand">
            <div class="med-line">
              <img class="med-thumb" src="${S.esc(S.medicineImage(item))}" alt="Representative image for ${S.esc(item.brand)}" loading="lazy">
              <div style="min-width:0">
                <div class="med-name">${S.esc(item.brand)}${sched}</div>
                <div class="med-salt">${S.esc(item.salt)}</div>
                <span class="med-form">${S.esc(S.medicineForm(item))}</span>
              </div>
            </div>
          </td>
          <td data-label="Manufacturer"><span class="med-manufacturer">${S.esc(item.manufacturer)}</span></td>
          <td data-label="Pack">${S.esc(item.pack)}</td>
          <td class="num" data-label="PTR (₹)">${S.money(item.ptr)}</td>
          <td class="num" data-label="PTC (₹)"><strong>${S.money(item.ptc)}</strong></td>
          <td class="num" data-label="MRP (₹)">${S.money(item.mrp)}</td>
          <td data-label="Availability">${statusBadge(st)} <span class="qty-pill" style="margin-left:6px;color:${st === 'out' ? 'var(--danger)' : 'var(--muted)'}">${Number(item.qty || 0)}</span></td>
          <td class="num" data-label="Details"><button type="button" class="icon-btn" data-med-detail="${S.esc(item.id)}" title="View medicine details" aria-label="View details for ${S.esc(item.brand)}"><svg class="icon icon--sm"><use href="#i-eye"/></svg></button></td>
        </tr>`;
      }).join('');
    }
    $('stockCountText').textContent = S.t('stock.showing', lang) + ' ' + rows.length + ' of ' + state.stock.length + ' ' + S.t('stock.items', lang);
  }

  // Collection page: every medicine shown as an image tile with proper search
  function renderCollection() {
    const grid = $('collectionGrid');
    if (!grid) return;
    const rows = filteredStock();
    grid.innerHTML = rows.map(item => medicineCard(item)).join('');
    const empty = $('collectionEmpty');
    if (empty) empty.hidden = rows.length > 0;
    $('collectionCountText').textContent = 'Showing ' + rows.length + ' of ' + state.stock.length + ' products';
  }

  function openMedicineDetail(id) {
    const item = state.stock.find(m => m.id === id);
    if (!item) return;
    const st = S.stockStatus(item.qty);
    $('medModalTitle').textContent = item.brand;
    $('medModalBody').innerHTML = `
      <div class="med-detail">
        <div class="med-detail__image">
          <img src="${S.esc(S.medicineImage(item))}" alt="Representative image for ${S.esc(item.brand)}">
          <span class="med-detail__caption">${S.esc(S.t('detail.representative', lang))}</span>
        </div>
        <div class="med-detail__info">
          <div style="display:flex;gap:7px;flex-wrap:wrap;margin-bottom:12px">
            <span class="badge badge--primary">${S.esc(S.medicineForm(item))}</span>
            ${item.schedule && item.schedule !== 'OTC' ? `<span class="badge badge--warn">Schedule ${S.esc(item.schedule)} · Prescription</span>` : '<span class="badge badge--neutral">OTC</span>'}
            ${statusBadge(st)}
          </div>
          <div class="med-detail__salt">${S.esc(item.salt)}</div>
          <div class="kv-list">
            <div><span>${S.esc(S.t('detail.manufacturer', lang))}</span><strong>${S.esc(item.manufacturer)}</strong></div>
            <div><span>${S.esc(S.t('detail.pack', lang))}</span><strong>${S.esc(item.pack)}</strong></div>
            <div><span>${S.esc(S.t('detail.form', lang))}</span><strong>${S.esc(S.medicineForm(item))}</strong></div>
            <div><span>PTR (₹)</span><strong class="tabular">${S.money(item.ptr)}</strong></div>
            <div><span>PTC (₹)</span><strong class="tabular">${S.money(item.ptc)}</strong></div>
            <div><span>${S.esc(S.t('detail.mrp', lang))}</span><strong class="tabular">${S.money(item.mrp)}</strong></div>
            <div><span>${S.esc(S.t('detail.availability', lang))}</span><strong class="tabular">${Number(item.qty || 0)} units · ${S.esc(S.t('stock.' + st, lang))}</strong></div>
            <div><span>${S.esc(S.t('detail.updated', lang))}</span><strong>${S.esc(S.formatDate(item.updatedAt || state.meta.lastStockUpdate))}</strong></div>
          </div>
        </div>
      </div>`;
    $('medModalFoot').innerHTML = `
      <button type="button" class="btn btn--ghost" id="medModalSearchSalt">${S.esc(S.t('detail.searchSalt', lang))}</button>
      <button type="button" class="btn btn--primary" id="medModalDone">${S.esc(S.t('detail.close', lang))}</button>`;
    $('medModal').classList.add('is-open');
    $('medModalDone').addEventListener('click', closeMedicineDetail);
    $('medModalSearchSalt').addEventListener('click', () => {
      closeMedicineDetail();
      query = item.salt || '';
      $('globalSearch').value = query;
      statusFilter = 'all';
      $('statusChips').querySelectorAll('.chip').forEach(c => c.classList.toggle('is-active', c.dataset.status === 'all'));
      renderStockTable();
      renderCollection();
      const target = $('collectionGrid') || $('stockTableWrap');
      if (target) {
        const sec = target.closest('section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  }
  function closeMedicineDetail() { $('medModal').classList.remove('is-open'); }

  function renderPrices() {
    const section = $('prices');
    const navLink = document.querySelector('.site-nav a[href="#prices"]');
    const enabled = MODE === 'hospital' || (!!state.pharmacy.priceDisclosureEnabled && state.prices.length > 0);
    if (section) section.style.display = enabled ? '' : 'none';
    if (navLink) navLink.style.display = enabled ? '' : 'none';
    if (!enabled || !section) return;
    const q = priceQuery.trim().toLowerCase();
    const rows = state.prices.filter(p => !q ||
      [p.manufacturer, p.brand, p.generic].some(v => String(v || '').toLowerCase().includes(q)));
    $('priceBody').innerHTML = rows.length ? rows.map(p => `<tr>
      <td class="cell-primary" data-label="Manufacturer"><span class="med-manufacturer">${S.esc(p.manufacturer)}</span></td>
      <td data-label="Brand Name"><span class="med-name">${S.esc(p.brand)}</span></td>
      <td data-label="Generic / Salt">${S.esc(p.generic)}</td>
      <td class="num" data-label="PTR (₹)">${S.money(p.ptr)}</td>
      <td class="num" data-label="PTC (₹)"><strong>${S.money(p.ptc)}</strong></td>
      <td class="num" data-label="MRP (₹)">${S.money(p.mrp)}</td>
    </tr>`).join('') : '<tr><td colspan="6" style="text-align:center;padding:28px;color:var(--muted)">No price rows match your search.</td></tr>';
    if ($('priceUpdatedDate')) $('priceUpdatedDate').textContent = S.formatDate(state.meta.priceListUpdate || state.meta.lastStockUpdate);
    if ($('priceCountText')) $('priceCountText').textContent = 'Showing ' + rows.length + ' of ' + state.prices.length + ' price entries · PTR = purchase price, PTC = patient price';
  }

  function renderStockAndCollection() {
    renderStockTable();
    renderCollection();
  }

  function renderAll() {
    state = S.load(KEY);
    applyI18n();
    renderHeaderAndHero();
    renderFeatured();
    renderFreshness();
    renderStockAndCollection();
    renderDisclosure();
    renderPrices();
  }

  // Events
  const searchInput = $('globalSearch');
  if (searchInput) searchInput.addEventListener('input', e => { query = e.target.value; renderStockAndCollection(); });
  const priceSearch = $('priceSearch');
  if (priceSearch) priceSearch.addEventListener('input', e => { priceQuery = e.target.value; renderPrices(); });
  ['featuredGrid', 'collectionGrid', 'stockBody'].forEach(id => {
    const host = $(id);
    if (!host) return;
    host.addEventListener('click', e => {
      const btn = e.target.closest('[data-med-detail]');
      if (btn) openMedicineDetail(btn.dataset.medDetail);
    });
    host.addEventListener('keydown', e => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const btn = e.target.closest('[data-med-detail]');
      if (btn) { e.preventDefault(); openMedicineDetail(btn.dataset.medDetail); }
    });
  });
  $('medModalClose').addEventListener('click', closeMedicineDetail);
  $('medModal').addEventListener('click', e => { if (e.target === $('medModal')) closeMedicineDetail(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMedicineDetail(); });
  const chips = $('statusChips');
  if (chips) chips.addEventListener('click', e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    statusFilter = chip.dataset.status;
    chips.querySelectorAll('.chip').forEach(c => c.classList.toggle('is-active', c === chip));
    renderStockAndCollection();
  });
  document.querySelectorAll('.lang-switch button').forEach(btn => {
    btn.addEventListener('click', () => {
      lang = btn.dataset.lang;
      S.setLang(lang);
      renderAll();
    });
  });
  const navToggle = $('navToggle');
  function setNavOpen(open) {
    const nav = $('siteNav');
    const scrim = $('siteNavScrim');
    if (nav) nav.classList.toggle('is-open', open);
    if (scrim) scrim.classList.toggle('is-open', open);
    if (navToggle) navToggle.setAttribute('aria-expanded', String(open));
  }
  if (navToggle) navToggle.addEventListener('click', () => {
    setNavOpen(!$('siteNav').classList.contains('is-open'));
  });
  const navClose = $('siteNavClose');
  if (navClose) navClose.addEventListener('click', () => setNavOpen(false));
  const navScrim = $('siteNavScrim');
  if (navScrim) navScrim.addEventListener('click', () => setNavOpen(false));
  document.querySelectorAll('.site-nav a').forEach(a => {
    a.addEventListener('click', () => setNavOpen(false));
  });
  window.addEventListener('fsda:data-changed', renderAll);
  window.addEventListener('storage', e => { if (e.key === (KEY || S.STORAGE_KEY)) renderAll(); });

  // Active nav highlight on scroll (main disclosure page only)
  if (!IS_COLLECTION) {
    const links = Array.from(document.querySelectorAll('.site-nav a[href^="#"]'));
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + entry.target.id));
      });
    }, { rootMargin: '-20% 0px -65% 0px' });
    ['overview', 'featured', 'stock', 'prices', 'disclosure', 'qr'].forEach(id => {
      const el = $(id); if (el) observer.observe(el);
    });
  }

  renderAll();
})();
