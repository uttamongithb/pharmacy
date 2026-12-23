/* ==========================================================================
   Admin panel — frontend-only demo with localStorage persistence.
   No backend, no authentication: wire an API + login before production use.
   ========================================================================== */
(function () {
  'use strict';
  const S = window.FSDAStore;
  const QR = window.FSDAQR;
  const HOSPITAL_MODE = /[?&]hospital=1/.test(window.location.search) || document.body.dataset.mode === 'hospital';
  if (HOSPITAL_MODE) {
    document.body.dataset.mode = 'hospital';
    document.body.dataset.storeKey = S.HOSPITAL_KEY;
  }
  const KEY = document.body.dataset.storeKey || null;
  let state = S.load(KEY);
  let currentPage = 'dashboard';
  let editingPharmacistId = null;
  let pharmacistPhotoData = S.AVATAR_SVG;
  let stockQuery = '';
  let stockFilter = 'all';

  const $ = id => document.getElementById(id);
  const esc = S.esc;
  const icon = (name, cls) => `<svg class="icon ${cls || ''}"><use href="#i-${name}"/></svg>`;
  const PAGE_META = {
    dashboard: ['Dashboard', 'Admin / Dashboard'],
    disclosure: ['Mandatory Disclosure', 'Admin / Mandatory Disclosure'],
    pharmacist: ['Registered Pharmacists', 'Admin / Pharmacists'],
    stock: ['Stock Manager', 'Admin / Weekly Stock'],
    prices: ['Price Disclosure', 'Admin / PTR & PTC'],
    poster: ['Counter QR & Poster', 'Admin / Counter QR'],
    settings: ['Settings', 'Admin / Settings']
  };

  function persist(message) {
    state = S.save(state, KEY);
    syncSavePill();
    if (message) S.toast(message);
    renderAll();
  }
  function syncSavePill() {
    const pill = $('savePill');
    if (!S.checkStorage()) {
      pill.className = 'save-pill save-pill--session';
      pill.innerHTML = '<span class="dot"></span> Session mode (no browser storage)';
    } else {
      pill.className = 'save-pill';
      pill.innerHTML = '<span class="dot"></span> Saved in browser';
    }
  }

  // ---------- Navigation ----------
  function navigate(page, updateHash) {
    if (!PAGE_META[page]) page = 'dashboard';
    currentPage = page;
    document.querySelectorAll('.admin-page').forEach(el => el.classList.toggle('is-active', el.dataset.page === page));
    document.querySelectorAll('[data-page-link]').forEach(el => el.classList.toggle('is-active', el.dataset.pageLink === page));
    $('pageTitle').textContent = PAGE_META[page][0];
    $('pageCrumb').textContent = PAGE_META[page][1];
    if (updateHash !== false) {
      try { history.replaceState(null, '', '#' + page); } catch (e) {}
    }
    closeSidebar();
    renderPage();
  }
  function openSidebar() { $('sidebar').classList.add('is-open'); $('sidebarScrim').classList.add('is-open'); }
  function closeSidebar() { $('sidebar').classList.remove('is-open'); $('sidebarScrim').classList.remove('is-open'); }

  // ---------- Modal ----------
  function openModal(title, bodyHtml, footHtml) {
    $('modalTitle').textContent = title;
    $('modalBody').innerHTML = bodyHtml;
    $('modalFoot').innerHTML = footHtml || '<button type="button" class="btn btn--ghost" data-modal-close>Close</button>';
    $('modalBackdrop').classList.add('is-open');
  }
  function closeModal() { $('modalBackdrop').classList.remove('is-open'); $('modalBody').innerHTML = ''; }

  // ---------- Dashboard ----------
  function getChecks() {
    const p = state.pharmacy;
    const days = S.daysSince(state.meta.lastStockUpdate);
    const completePh = state.pharmacists.some(ph => ph.name && ph.regNo && ph.photo);
    return [
      {
        title: 'Pharmacy name & drug licence numbers',
        sub: p.name && p.licence20 ? (p.licence20 + (p.licence21 ? ' · ' + p.licence21 : '')) : 'Add Form 20 / 21 licence numbers',
        ok: !!(p.name && p.legalName && p.licence20), page: 'disclosure'
      },
      {
        title: 'Licence holder & licensed premises address',
        sub: p.holder && p.address ? p.address : 'Enter holder name and full premises address',
        ok: !!(p.holder && p.address), page: 'disclosure'
      },
      {
        title: 'Registered pharmacist (name, reg. no., photo)',
        sub: state.pharmacists.length ? state.pharmacists.map(x => x.name).join(', ') : 'Add at least one pharmacist',
        ok: completePh, page: 'pharmacist'
      },
      {
        title: 'Medicine stock list published',
        sub: state.stock.length + ' items listed on the public website',
        ok: state.stock.length > 0, page: 'stock'
      },
      {
        title: 'Weekly stock refreshed within 7 days',
        sub: days === null ? 'Set the last update date' : (days <= 7 ? 'Updated ' + S.formatDate(state.meta.lastStockUpdate) : 'Overdue — ' + days + ' days since last update'),
        ok: days !== null && days <= 7, page: 'stock'
      },
      {
        title: 'Website URL & counter QR code',
        sub: p.url ? p.url : 'Set the public URL to generate the counter QR',
        ok: /^https?:\/\/.+/i.test(p.url || ''), page: 'poster'
      }
    ];
  }

  function renderDashboard() {
    const p = state.pharmacy;
    const checks = getChecks();
    const passed = checks.filter(c => c.ok).length;
    $('welcomeName').textContent = p.name;
    $('scoreNum').textContent = passed;
    $('progressFill').style.width = Math.round(passed / checks.length * 100) + '%';
    $('progressCaption').textContent = passed === checks.length ? 'All checks complete ✓' : (checks.length - passed) + ' item(s) need attention';

    $('statLicence').textContent = p.licence20 ? 'Form 20 / 21' : 'Missing';
    $('statLicenceSub').textContent = p.licence20 || 'Add licence number';
    $('statPharmacists').textContent = state.pharmacists.length;
    $('statMedicines').textContent = state.stock.length;
    const inStock = state.stock.filter(m => Number(m.qty) > 0).length;
    $('statInStock').textContent = inStock + ' in stock · ' + (state.stock.length - inStock) + ' out';
    $('statUpdateDate').textContent = S.formatDate(state.meta.lastStockUpdate);
    const days = S.daysSince(state.meta.lastStockUpdate);
    const fresh = days !== null && days <= 7;
    $('statFreshIcon').className = 'stat__icon ' + (fresh ? 'stat__icon--ok' : 'stat__icon--warn');
    $('statUpdateSub').innerHTML = days === null ? 'Date not set' :
      (fresh ? '<span style="color:var(--ok);font-weight:700">Up to date</span> · ' + (days === 0 ? 'today' : days + ' day(s) ago')
             : '<span style="color:var(--warn);font-weight:700">Weekly update overdue</span> · ' + days + ' days');

    $('checklist').innerHTML = checks.map(c => `
      <div class="check-row">
        <span class="check-row__icon check-row__icon--${c.ok ? 'ok' : 'warn'}">${icon(c.ok ? 'check' : 'alert', 'icon--sm')}</span>
        <span class="check-row__text">
          <div class="check-row__title">${esc(c.title)}</div>
          <div class="check-row__sub">${esc(c.sub)}</div>
        </span>
        ${c.ok ? '<span class="badge badge--ok">Done</span>' : `<button type="button" class="btn btn--soft btn--sm" data-check-go="${c.page}">Fix</button>`}
      </div>`).join('');
  }

  // ---------- Mandatory disclosure form ----------
  function fillDisclosureForm() {
    const p = state.pharmacy;
    $('fName').value = p.name || '';
    $('fLegalName').value = p.legalName || '';
    $('fLic20').value = p.licence20 || '';
    $('fLic21').value = p.licence21 || '';
    $('fHolder').value = p.holder || '';
    $('fPhone').value = p.phone || '';
    $('fAddress').value = p.address || '';
    $('fHours').value = p.hours || '';
    $('fWhatsapp').value = p.whatsapp || '';
    renderDisclosurePreview();
  }
  function renderDisclosurePreview() {
    const p = state.pharmacy;
    $('disclosurePreview').innerHTML = `
      <div class="eyebrow" style="margin-bottom:10px">Public section preview</div>
      <div class="kv-grid" style="gap:13px">
        <div class="kv"><div class="kv__k">Pharmacy Name</div><div class="kv__v">${esc(p.name || '—')}</div></div>
        <div class="kv"><div class="kv__k">Licence Holder</div><div class="kv__v">${esc(p.holder || '—')}</div></div>
        <div class="kv"><div class="kv__k">Form 20</div><div class="kv__v kv__v--mono">${esc(p.licence20 || '—')}</div></div>
        <div class="kv"><div class="kv__k">Form 21</div><div class="kv__v kv__v--mono">${esc(p.licence21 || '—')}</div></div>
        <div class="kv" style="grid-column:1/-1"><div class="kv__k">Licensed Premises</div><div class="kv__v">${esc(p.address || '—')}</div></div>
      </div>
      <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--line);font-size:12.5px;color:var(--muted)">
        Website: <strong style="color:var(--primary-dark)">${esc(p.url || '—')}</strong><br>
        Phone: ${esc(p.phone || '—')} · ${esc(p.hours || '—')}
      </div>`;
  }

  // ---------- Pharmacists ----------
  function renderPharmacists() {
    $('navPharmCount').textContent = state.pharmacists.length;
    $('phCountBadge').textContent = state.pharmacists.length + ' listed';
    $('adminPharmList').innerHTML = state.pharmacists.length ? state.pharmacists.map(ph => `
      <div class="pharm-item">
        <img src="${esc(ph.photo || S.AVATAR_SVG)}" alt="${esc(ph.name)}">
        <div class="pharm-item__info">
          <div class="pharm-item__name">${esc(ph.name)}</div>
          <div class="pharm-item__reg">Reg. No. ${esc(ph.regNo)}</div>
          <div class="pharm-item__council">${esc(ph.council || '—')}</div>
        </div>
        <div class="row-actions">
          <button type="button" class="icon-btn" data-ph-edit="${esc(ph.id)}" title="Edit" aria-label="Edit pharmacist">${icon('edit', 'icon--sm')}</button>
          <button type="button" class="icon-btn icon-btn--danger" data-ph-del="${esc(ph.id)}" title="Delete" aria-label="Delete pharmacist">${icon('trash', 'icon--sm')}</button>
        </div>
      </div>`).join('') : '<div class="notice notice--warn">No pharmacist added yet. The order asks for name, registration number and photograph.</div>';
  }
  function resetPharmacistForm() {
    editingPharmacistId = null;
    $('pharmacistForm').reset();
    pharmacistPhotoData = S.AVATAR_SVG;
    $('phPhotoPreview').src = pharmacistPhotoData;
    $('phFormTitle').textContent = 'Add pharmacist';
    $('phSubmitBtn').innerHTML = icon('plus', 'icon--sm') + ' Add pharmacist';
    $('phCancelBtn').style.display = 'none';
  }
  function resizeImage(file, cb) {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 240;
        const canvas = document.createElement('canvas');
        canvas.width = size; canvas.height = size;
        const ctx = canvas.getContext('2d');
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale, h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        cb(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  // ---------- Stock manager ----------
  function statusBadgeAdmin(qty) {
    const st = S.stockStatus(qty);
    return st === 'out' ? '<span class="badge badge--danger">Out of stock</span>'
      : st === 'low' ? '<span class="badge badge--warn">Low stock</span>'
      : '<span class="badge badge--ok">In stock</span>';
  }
  function renderAdminStock() {
    const q = stockQuery.trim().toLowerCase();
    const rows = state.stock.filter(m => {
      if (stockFilter !== 'all' && S.stockStatus(m.qty) !== stockFilter) return false;
      if (!q) return true;
      return [m.brand, m.salt, m.manufacturer, m.pack].some(v => String(v || '').toLowerCase().includes(q));
    });
    $('navStockCount').textContent = state.stock.length;
    $('adminStockBody').innerHTML = rows.length ? rows.map(m => `
      <tr>
        <td class="cell-primary" data-label="Medicine"><div class="med-line"><img class="med-thumb" src="${esc(S.medicineImage(m))}" alt="Representative image for ${esc(m.brand)}"><div style="min-width:0"><div class="med-name">${esc(m.brand)}</div><div class="med-salt">${esc(m.pack || '')}</div></div></div></td>
        <td data-label="Generic / Salt">${esc(m.salt)}</td>
        <td data-label="Manufacturer"><span class="med-manufacturer">${esc(m.manufacturer)}</span></td>
        <td class="num" data-label="PTR (₹)">${S.money(m.ptr)}</td>
        <td class="num" data-label="PTC (₹)">${S.money(m.ptc)}</td>
        <td class="num" data-label="MRP">${S.money(m.mrp)}</td>
        <td class="num" data-label="Qty"><input class="qty-input" type="number" min="0" value="${Number(m.qty || 0)}" data-qty-id="${esc(m.id)}" aria-label="Quantity for ${esc(m.brand)}"></td>
        <td data-label="Status">${statusBadgeAdmin(m.qty)}</td>
        <td class="num" data-label="Actions"><div class="row-actions">
          <button type="button" class="icon-btn star-btn ${m.featured ? 'is-on' : ''}" data-med-feature="${esc(m.id)}" title="${m.featured ? 'Remove from featured rows' : 'Show in featured rows'}" aria-label="Toggle featured">${icon('star', 'icon--sm')}</button>
          <button type="button" class="icon-btn" data-med-edit="${esc(m.id)}" title="Edit" aria-label="Edit medicine">${icon('edit', 'icon--sm')}</button>
          <button type="button" class="icon-btn icon-btn--danger" data-med-del="${esc(m.id)}" title="Delete" aria-label="Delete medicine">${icon('trash', 'icon--sm')}</button>
        </div></td>
      </tr>`).join('') : '<tr><td colspan="9" style="text-align:center;padding:28px;color:var(--muted)">No medicines found. Try another search or upload a CSV.</td></tr>';
    $('adminStockCount').textContent = 'Showing ' + rows.length + ' of ' + state.stock.length + ' items · ' +
      (state.meta.lastStockUpdate ? 'last updated ' + S.formatDate(state.meta.lastStockUpdate) : 'no update date');
    const badge = $('featuredCountBadge');
    if (badge) badge.textContent = S.featuredItems(state, 8).length + ' featured';
  }

  function medicineModal(existing) {
    const m = existing || { brand: '', salt: '', manufacturer: '', pack: '', mrp: '', qty: '', schedule: 'OTC', image: '' };
    const selected = m.image || '';
    const options = [''].concat(Object.keys(S.MEDICINE_IMAGES));
    const body = `
      <form id="medicineForm" class="form-grid" style="grid-template-columns:1fr 1fr">
        <div class="field field--full"><label>Brand / Medicine name <span class="req">*</span></label><input name="brand" required value="${esc(m.brand)}" placeholder="Dolo 650 Tablet"></div>
        <div class="field"><label>Generic / Salt</label><input name="salt" value="${esc(m.salt)}" placeholder="Paracetamol 650mg"></div>
        <div class="field"><label>Manufacturer</label><input name="manufacturer" value="${esc(m.manufacturer)}" placeholder="Micro Labs Ltd"></div>
        <div class="field"><label>Pack</label><input name="pack" value="${esc(m.pack)}" placeholder="Strip of 15"></div>
        <div class="field"><label>PTR (₹) · purchase price</label><input name="ptr" type="number" step="0.01" min="0" value="${esc(m.ptr != null ? m.ptr : '')}" placeholder="Auto from MRP if blank"></div>
        <div class="field"><label>PTC (₹) · consumer price</label><input name="ptc" type="number" step="0.01" min="0" value="${esc(m.ptc != null ? m.ptc : '')}" placeholder="Auto from MRP if blank"></div>
        <div class="field"><label>MRP (₹)</label><input name="mrp" type="number" step="0.01" min="0" value="${esc(m.mrp)}"></div>
        <div class="field"><label>Quantity in stock <span class="req">*</span></label><input name="qty" type="number" min="0" required value="${esc(m.qty)}"></div>
        <div class="field"><label>Schedule / tag</label><select name="schedule">
          ${['OTC', 'H', 'H1', 'X'].map(s => `<option value="${s}" ${m.schedule === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select></div>
        <div class="field"><label>Show in featured rows</label>
          <label class="check-row"><input type="checkbox" name="featured" ${m.featured ? 'checked' : ''}> Feature on homepage (max 8)</label>
          <span class="field__hint">Up to 8 starred items form the two rows just below the hero.</span>
        </div>
        <div class="field"><label>Image</label>
          <select name="image" id="medicineImageSelect">
            ${options.map(k => `<option value="${k === '' ? '' : S.MEDICINE_IMAGES[k]}" ${selected === (k === '' ? '' : S.MEDICINE_IMAGES[k]) ? 'selected' : ''}>${esc(S.MEDICINE_IMAGE_LABELS[k])}</option>`).join('')}
          </select>
          <span class="field__hint">Representative pack illustration shown on the public site.</span>
        </div>
        <div class="field field--full">
          <label>Choose pack illustration</label>
          <div class="med-image-choice" id="medImageChoice">
            ${options.map(k => {
              const val = k === '' ? '' : S.MEDICINE_IMAGES[k];
              const img = k === '' ? S.MEDICINE_IMAGES[S.inferImageKey(m)] : S.MEDICINE_IMAGES[k];
              return `<label class="med-image-choice__opt ${selected === val ? 'is-selected' : ''}" data-img-val="${esc(val)}">
                <input type="radio" name="imageChoice" value="${esc(val)}" ${selected === val ? 'checked' : ''}>
                <img src="${esc(img)}" alt="${esc(S.MEDICINE_IMAGE_LABELS[k])}">
                <span>${esc(k === '' ? 'Auto' : S.MEDICINE_IMAGE_LABELS[k].split(' /')[0])}</span>
              </label>`;
            }).join('')}
          </div>
        </div>
      </form>`;
    openModal(existing ? 'Edit medicine' : 'Add medicine', body,
      `<button type="button" class="btn btn--ghost" data-modal-close>Cancel</button>
       <button type="button" class="btn btn--primary" id="saveMedicineBtn">${existing ? 'Save changes' : 'Add medicine'}</button>`);
    $('medImageChoice').addEventListener('click', e => {
      const opt = e.target.closest('.med-image-choice__opt');
      if (!opt) return;
      $('medicineImageSelect').value = opt.dataset.imgVal;
      $('medImageChoice').querySelectorAll('.med-image-choice__opt').forEach(o => o.classList.toggle('is-selected', o === opt));
    });
    $('medicineImageSelect').addEventListener('change', e => {
      $('medImageChoice').querySelectorAll('.med-image-choice__opt').forEach(o =>
        o.classList.toggle('is-selected', o.dataset.imgVal === e.target.value));
    });
    ['brand', 'salt', 'pack'].forEach(key => {
      const f = $('medicineForm').querySelector('[name="' + key + '"]');
      if (!f) return;
      f.addEventListener('input', () => {
        const fd = new FormData($('medicineForm'));
        const autoImg = $('medImageChoice').querySelector('.med-image-choice__opt[data-img-val=""] img');
        if (autoImg) autoImg.src = S.MEDICINE_IMAGES[S.inferImageKey({
          brand: fd.get('brand'), salt: fd.get('salt'), pack: fd.get('pack')
        })];
      });
    });
    $('saveMedicineBtn').addEventListener('click', () => {
      const form = $('medicineForm');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const wantFeatured = fd.get('featured') === 'on';
      if (wantFeatured && !existing && S.featuredItems(state, 8).length >= 8 && state.stock.some(m => m.featured)) {
        S.toast('Already 8 featured medicines. Unstar one in the stock table first.', 'error');
        return;
      }
      const entry = S.normalizePriceFields({
        id: existing ? existing.id : S.uid('m'),
        brand: String(fd.get('brand') || '').trim(),
        salt: String(fd.get('salt') || '').trim(),
        manufacturer: String(fd.get('manufacturer') || '').trim(),
        pack: String(fd.get('pack') || '').trim(),
        ptr: fd.get('ptr') === '' ? null : Number(fd.get('ptr')),
        ptc: fd.get('ptc') === '' ? null : Number(fd.get('ptc')),
        mrp: Number(fd.get('mrp') || 0),
        qty: Number(fd.get('qty') || 0),
        schedule: String(fd.get('schedule') || 'OTC'),
        image: String(fd.get('image') || ''),
        featured: wantFeatured,
        updatedAt: S.isoDate(0)
      });
      if (wantFeatured && state.stock.filter(m => m.featured && m.id !== entry.id).length >= 8) {
        S.toast('Only 8 medicines can be featured. Unstar one first.', 'error');
        return;
      }
      if (existing) {
        const i = state.stock.findIndex(x => x.id === existing.id);
        if (i >= 0) state.stock[i] = entry;
      } else state.stock.unshift(entry);
      state.meta.lastStockUpdate = S.isoDate(0);
      closeModal();
      persist(existing ? 'Medicine updated' : 'Medicine added · stock marked updated today');
    });
  }

  function parseStockCSV(text) {
    const rows = S.parseCSV(text);
    if (rows.length < 2) return { error: 'Please upload or paste a CSV with a header row and at least one item.' };
    const headers = rows[0].map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
    const used = new Set();
    const find = keys => {
      const i = headers.findIndex((h, pos) => !used.has(pos) && keys.some(k => h.includes(k)));
      if (i >= 0) used.add(i);
      return i;
    };
    const idx = {
      brand: find(['medicinename', 'productname', 'itemname', 'medicine', 'product', 'item', 'drugname', 'name']),
      ptr: find(['ptr', 'purchaserate', 'costprice', 'cprate']),
      ptc: find(['ptc', 'pricetoconsumer', 'patientprice', 'retailrate']),
      mrp: find(['mrp', 'salerate', 'sellingprice', 'price', 'rate', 'maxretailprice']),
      salt: find(['salt', 'generic', 'composition', 'strength']),
      manufacturer: find(['manufacturer', 'company', 'mfg', 'brand']),
      qty: find(['closingstock', 'currentstock', 'stockqty', 'balanceqty', 'quantity', 'qty', 'stock']),
      pack: find(['pack', 'unit', 'uom', 'packing']),
      schedule: find(['schedule', 'category']),
      image: find(['image', 'photo', 'picture']),
      featured: find(['featured', 'star', 'highlight'])
    };
    if (idx.brand < 0) return { error: 'Could not find a Medicine / Product / Item column in the header row.' };
    const get = (r, i) => i >= 0 && r[i] != null ? r[i].trim() : '';
    const num = v => { const n = parseFloat(String(v).replace(/[^\d.-]/g, '')); return isNaN(n) ? 0 : Math.max(0, n); };
    const isYes = v => /^(yes|y|1|true|★|starred|featured)$/i.test(String(v || '').trim());
    const imageOf = v => {
      const raw = String(v || '').trim();
      if (!raw) return '';
      const lower = raw.toLowerCase();
      const key = Object.keys(S.MEDICINE_IMAGES).find(k => lower === k || lower.includes(k));
      return key ? S.MEDICINE_IMAGES[key] : (/^(https?:|data:|\.\.?\/|assets\/)/i.test(raw) ? raw : '');
    };
    const parsed = rows.slice(1).map(r => S.normalizePriceFields({
      id: S.uid('m'),
      brand: get(r, idx.brand),
      salt: get(r, idx.salt) || '—',
      manufacturer: get(r, idx.manufacturer) || '—',
      pack: get(r, idx.pack) || '—',
      ptr: idx.ptr >= 0 && get(r, idx.ptr) !== '' ? num(get(r, idx.ptr)) : null,
      ptc: idx.ptc >= 0 && get(r, idx.ptc) !== '' ? num(get(r, idx.ptc)) : null,
      mrp: num(get(r, idx.mrp)),
      qty: Math.round(num(get(r, idx.qty))),
      schedule: get(r, idx.schedule) || 'OTC',
      image: imageOf(get(r, idx.image)),
      featured: isYes(get(r, idx.featured)),
      updatedAt: S.isoDate(0)
    })).filter(x => x.brand);
    if (!parsed.length) return { error: 'No valid rows found in the CSV.' };
    return { items: parsed, totalRows: rows.length - 1 };
  }

  function downloadCsvTemplate() {
    const headers = ['Brand Name', 'Salt / Generic', 'Manufacturer', 'Pack', 'PTR', 'PTC', 'MRP', 'Qty', 'Schedule', 'Image', 'Featured'];
    const sample = [
      ['Dolo 650 Tablet', 'Paracetamol 650mg', 'Micro Labs Ltd', 'Strip of 15', '22.30', '30.18', '30.18', '240', 'OTC', 'tablet', 'Yes'],
      ['Augmentin 625 Duo', 'Amoxycillin + Clavulanic Acid', 'GSK', 'Strip of 10', '168.40', '223.50', '223.50', '45', 'H', 'tablet', 'Yes'],
      ['Pan 40 Tablet', 'Pantoprazole 40mg', 'Alkem Labs', 'Strip of 15', '124.60', '165.00', '165.00', '30', 'H', 'tablet', 'No']
    ];
    S.downloadFile(S.toCSV(headers, sample), 'medicine-list-template.csv', 'text/csv;charset=utf-8');
    S.toast('CSV template downloaded — fill in your full medicine list');
  }

  function csvUploadModal() {
    const body = `
      <div class="dropzone" id="csvDropzone">
        ${icon('upload')}
        <strong>Choose your full medicine list CSV</strong>
        <p>Export from Marg, Vyapar, GoFrugal, Tally or eVitalRx and save as CSV — or download the template</p>
        <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap;margin-top:12px">
          <button type="button" class="btn btn--soft btn--sm" id="modalTemplateBtn">${icon('file', 'icon--sm')} Download CSV template</button>
        </div>
        <input type="file" id="csvFileInput" accept=".csv,.txt,text/csv" style="margin-top:12px;font-size:12.5px">
      </div>
      <div class="field" style="margin-top:16px"><label>Or paste CSV text</label>
        <textarea id="csvPaste" rows="4" placeholder="Brand Name,Salt / Generic,Manufacturer,Pack,PTR,PTC,MRP,Qty,Schedule,Image,Featured&#10;Dolo 650 Tablet,Paracetamol 650mg,Micro Labs Ltd,Strip of 15,22.30,30.18,30.18,240,OTC,tablet,Yes"></textarea>
        <span class="field__hint">Recognised headers: Brand / Medicine / Item, Salt / Generic, Manufacturer / Company, PTR / Purchase Rate, PTC / Patient Price, MRP / Sale Rate, Qty / Closing Stock, Pack, Schedule, Image, Featured (Yes / No). Extra columns in your software export are ignored automatically.</span>
      </div>
      <div class="field" style="margin-top:14px"><label>Import mode</label>
        <select id="csvMode"><option value="replace" selected>Replace entire list with this CSV (recommended for weekly stock)</option><option value="append">Append to existing list</option></select>
      </div>
      <div class="csv-preview" id="csvPreview" hidden></div>
      <div id="csvFeedback" style="margin-top:12px"></div>`;
    openModal('Upload full medicine list (CSV)', body,
      `<button type="button" class="btn btn--ghost" data-modal-close>Cancel</button>
       <button type="button" class="btn btn--primary" id="importCsvBtn">Import full list</button>`);

    let previewItems = [];
    function updatePreview() {
      const text = $('csvPaste').value.trim();
      const box = $('csvPreview');
      if (!text) { previewItems = []; box.hidden = true; $('csvFeedback').textContent = ''; return; }
      const res = parseStockCSV(text);
      if (res.error) {
        previewItems = []; box.hidden = true;
        $('csvFeedback').innerHTML = `<span style="color:var(--danger);font-size:12.5px">${esc(res.error)}</span>`;
        return;
      }
      previewItems = res.items;
      const starred = Math.min(8, previewItems.filter(m => m.featured).length || previewItems.length);
      $('csvFeedback').innerHTML = `<span style="color:var(--ok);font-size:12.5px;font-weight:650">${previewItems.length} medicines ready to import · ${res.totalRows - previewItems.length} blank/incomplete rows skipped · ${starred} will appear in the two featured rows.</span>`;
      box.hidden = false;
      box.innerHTML = `<div class="csv-preview__head">Preview — first 5 of ${previewItems.length} rows</div>
        <div class="table-scroll"><table><thead><tr><th>Brand</th><th>Salt / Generic</th><th>Manufacturer</th><th class="num">PTR</th><th class="num">PTC</th><th class="num">MRP</th><th class="num">Qty</th><th>Featured</th></tr></thead><tbody>
        ${previewItems.slice(0, 5).map(m => `<tr><td>${esc(m.brand)}</td><td>${esc(m.salt)}</td><td>${esc(m.manufacturer)}</td><td class="num">${S.money(m.ptr)}</td><td class="num">${S.money(m.ptc)}</td><td class="num">${S.money(m.mrp)}</td><td class="num">${m.qty}</td><td>${m.featured ? '★ Yes' : 'No'}</td></tr>`).join('')}
        </tbody></table></div>`;
    }

    const dz = $('csvDropzone');
    dz.addEventListener('dragover', e => { e.preventDefault(); dz.classList.add('is-dragover'); });
    dz.addEventListener('dragleave', () => dz.classList.remove('is-dragover'));
    dz.addEventListener('drop', e => {
      e.preventDefault(); dz.classList.remove('is-dragover');
      const file = e.dataTransfer.files[0];
      if (file) readCsvFile(file);
    });
    $('csvFileInput').addEventListener('change', e => { if (e.target.files[0]) readCsvFile(e.target.files[0]); });
    function readCsvFile(file) {
      const reader = new FileReader();
      reader.onload = () => { $('csvPaste').value = reader.result; updatePreview(); };
      reader.readAsText(file, 'UTF-8');
    }
    $('csvPaste').addEventListener('input', updatePreview);
    $('modalTemplateBtn').addEventListener('click', downloadCsvTemplate);
    $('importCsvBtn').addEventListener('click', () => {
      if (!previewItems.length) { updatePreview(); S.toast('Upload or paste a CSV with a header row and at least one medicine first.', 'error'); return; }
      const mode = $('csvMode').value;
      let items = previewItems;
      if (mode === 'replace') {
        const marked = items.filter(m => m.featured);
        if (marked.length > 8) {
          S.toast('More than 8 rows marked Featured — only the first 8 will be shown in the featured rows.', 'info');
          let allowed = 0;
          items = items.map(m => {
            if (!m.featured) return m;
            allowed++;
            return { ...m, featured: allowed <= 8 };
          });
        }
        state.stock = items;
      } else {
        const existingFeatured = state.stock.filter(m => m.featured).length;
        let allowed = existingFeatured;
        items = items.map(m => {
          if (!m.featured) return m;
          allowed++;
          return { ...m, featured: allowed <= 8 };
        });
        state.stock = items.concat(state.stock);
      }
      state.meta.lastStockUpdate = S.isoDate(0);
      closeModal();
      persist('Imported ' + items.length + ' medicines · stock marked updated today');
    });
  }

  // ---------- Price disclosure ----------
  function renderPrices() {
    const enabled = !!state.pharmacy.priceDisclosureEnabled;
    $('priceEnabledToggle').checked = enabled;
    $('adminPriceBody').innerHTML = state.prices.length ? state.prices.map(p => `
      <tr>
        <td class="cell-primary" data-label="Manufacturer">${esc(p.manufacturer)}</td>
        <td data-label="Brand"><span class="med-name">${esc(p.brand)}</span></td>
        <td data-label="Generic">${esc(p.generic)}</td>
        <td class="num" data-label="PTR">${S.money(p.ptr)}</td>
        <td class="num" data-label="PTC"><strong>${S.money(p.ptc)}</strong></td>
        <td class="num" data-label="MRP">${S.money(p.mrp)}</td>
        <td class="num" data-label="Actions"><div class="row-actions">
          <button type="button" class="icon-btn" data-price-edit="${esc(p.id)}" title="Edit" aria-label="Edit price">${icon('edit', 'icon--sm')}</button>
          <button type="button" class="icon-btn icon-btn--danger" data-price-del="${esc(p.id)}" title="Delete" aria-label="Delete price">${icon('trash', 'icon--sm')}</button>
        </div></td>
      </tr>`).join('') : '<tr><td colspan="7" style="text-align:center;padding:26px;color:var(--muted)">No price rows yet. Add a row to preview the hospital price-disclosure table.</td></tr>';
  }
  function priceModal(existing) {
    const p = existing || { manufacturer: '', brand: '', generic: '', ptr: '', ptc: '', mrp: '' };
    const body = `
      <form id="priceForm" class="form-grid" style="grid-template-columns:1fr 1fr">
        <div class="field"><label>Manufacturer <span class="req">*</span></label><input name="manufacturer" required value="${esc(p.manufacturer)}"></div>
        <div class="field"><label>Brand name <span class="req">*</span></label><input name="brand" required value="${esc(p.brand)}"></div>
        <div class="field field--full"><label>Generic / Salt name <span class="req">*</span></label><input name="generic" required value="${esc(p.generic)}"></div>
        <div class="field"><label>PTR — purchase price (₹) <span class="req">*</span></label><input name="ptr" type="number" step="0.01" min="0" required value="${esc(p.ptr)}"></div>
        <div class="field"><label>PTC — price to consumer (₹) <span class="req">*</span></label><input name="ptc" type="number" step="0.01" min="0" required value="${esc(p.ptc)}"></div>
        <div class="field"><label>MRP (₹)</label><input name="mrp" type="number" step="0.01" min="0" value="${esc(p.mrp)}"></div>
      </form>`;
    openModal(existing ? 'Edit price row' : 'Add price row', body,
      `<button type="button" class="btn btn--ghost" data-modal-close>Cancel</button>
       <button type="button" class="btn btn--primary" id="savePriceBtn">Save</button>`);
    $('savePriceBtn').addEventListener('click', () => {
      const form = $('priceForm');
      if (!form.reportValidity()) return;
      const fd = new FormData(form);
      const entry = {
        id: existing ? existing.id : S.uid('p'),
        manufacturer: String(fd.get('manufacturer')).trim(),
        brand: String(fd.get('brand')).trim(),
        generic: String(fd.get('generic')).trim(),
        ptr: Number(fd.get('ptr')), ptc: Number(fd.get('ptc')), mrp: Number(fd.get('mrp') || 0)
      };
      if (existing) {
        const i = state.prices.findIndex(x => x.id === existing.id);
        if (i >= 0) state.prices[i] = entry;
      } else state.prices.push(entry);
      closeModal();
      persist(existing ? 'Price row updated' : 'Price row added');
    });
  }

  // ---------- Poster ----------
  function renderPoster() {
    const p = state.pharmacy;
    $('siteUrl').value = p.url || '';
    $('setUrl').value = p.url || '';
    const url = p.url || window.location.href;
    let svg = '';
    try { svg = QR.svg(url, { size: 210 }); }
    catch (e) { svg = '<div style="padding:24px;color:var(--danger);font-size:13px">URL too long for QR code.</div>'; }
    $('posterPreview').innerHTML = `
      <div class="poster-preview__eyebrow">UP FSDA · Mandatory Public Disclosure</div>
      <div class="poster-preview__name">${esc(p.name)}</div>
      <div class="poster-preview__addr">${esc(p.address)}</div>
      <div class="poster-preview__qr">${svg}</div>
      <div class="poster-preview__url">${esc(url)}</div>
      <div class="poster-preview__scan">Scan to view our licence, pharmacist &amp; weekly stock</div>
      <div class="poster-preview__list">
        <span class="badge badge--primary">Drug Licence</span>
        <span class="badge badge--primary">Registered Pharmacist</span>
        <span class="badge badge--primary">Weekly Stock</span>
      </div>
      <div class="poster-preview__foot">Licence No. ${esc(p.licence20 || '—')} · Updated ${esc(S.formatDate(state.meta.lastStockUpdate))}<br>Display this poster prominently at the billing counter</div>`;
  }

  // ---------- Settings ----------
  function fillSettings() {
    $('setUrl').value = state.pharmacy.url || '';
    $('setDay').value = state.pharmacy.updateDay || 'Monday';
    $('setNotice').value = state.meta.notice || '';
  }

  // ---------- Confirm modal ----------
  function confirmModal(title, message, onConfirm) {
    openModal(title, `<p style="font-size:14px;color:var(--ink-2);line-height:1.6">${esc(message)}</p>`,
      `<button type="button" class="btn btn--ghost" data-modal-close>Cancel</button>
       <button type="button" class="btn btn--danger" id="confirmActionBtn">Confirm</button>`);
    $('confirmActionBtn').addEventListener('click', () => { closeModal(); onConfirm(); });
  }

  function renderPage() {
    renderAll();
  }
  function renderAll() {
    state = S.load(KEY);
    syncSavePill();
    renderDashboard();
    renderPharmacists();
    renderAdminStock();
    renderPrices();
    renderPoster();
    fillSettings();
    // Do not overwrite in-progress edits on disclosure form unless on that page
    if (currentPage === 'disclosure') { /* filled by handler */ }
  }

  // ================= EVENTS =================
  document.querySelectorAll('[data-page-link]').forEach(btn => {
    btn.addEventListener('click', () => navigate(btn.dataset.pageLink));
  });
  $('mobileMenu').addEventListener('click', openSidebar);
  $('sidebarScrim').addEventListener('click', closeSidebar);

  // Dashboard quick actions
  document.addEventListener('click', e => {
    const go = e.target.closest('[data-check-go], [data-go]');
    if (go) {
      const page = go.dataset.checkGo || go.dataset.go;
      navigate(page);
      const action = go.dataset.action;
      if (action === 'upload') setTimeout(csvUploadModal, 60);
      if (action === 'add') setTimeout(() => medicineModal(null), 60);
    }
    if (e.target.closest('[data-modal-close]') || e.target === $('modalBackdrop')) closeModal();
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });
  $('modalClose').addEventListener('click', closeModal);

  // Disclosure form
  $('disclosureForm').addEventListener('submit', e => {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.reportValidity()) return;
    Object.assign(state.pharmacy, {
      name: $('fName').value.trim(),
      legalName: $('fLegalName').value.trim(),
      licence20: $('fLic20').value.trim(),
      licence21: $('fLic21').value.trim(),
      holder: $('fHolder').value.trim(),
      phone: $('fPhone').value.trim(),
      address: $('fAddress').value.trim(),
      hours: $('fHours').value.trim(),
      whatsapp: $('fWhatsapp').value.trim()
    });
    persist('Mandatory disclosure saved · live on public site');
  });
  $('disclosureForm').addEventListener('input', () => {
    // Live preview of unsaved form values
    const snapshot = Object.assign({}, state.pharmacy, {
      name: $('fName').value, legalName: $('fLegalName').value, licence20: $('fLic20').value,
      licence21: $('fLic21').value, holder: $('fHolder').value, address: $('fAddress').value,
      phone: $('fPhone').value, hours: $('fHours').value
    });
    const tmp = state.pharmacy; state.pharmacy = snapshot; renderDisclosurePreview(); state.pharmacy = tmp;
  });
  $('resetDisclosure').addEventListener('click', () => { fillDisclosureForm(); S.toast('Changes discarded'); });

  // Pharmacists
  $('phPhotoInput').addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) resizeImage(file, data => { pharmacistPhotoData = data; $('phPhotoPreview').src = data; });
  });
  $('pharmacistForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = $('phName').value.trim(), regNo = $('phReg').value.trim();
    if (!name || !regNo) { S.toast('Name and registration number are required.', 'error'); return; }
    const council = $('phCouncil').value.trim() || 'Uttar Pradesh State Pharmacy Council';
    const wasEdit = !!editingPharmacistId;
    const entry = { id: editingPharmacistId || S.uid('ph'), name, regNo, council, photo: pharmacistPhotoData };
    if (wasEdit) {
      const i = state.pharmacists.findIndex(x => x.id === editingPharmacistId);
      if (i >= 0) state.pharmacists[i] = entry;
    } else state.pharmacists.push(entry);
    resetPharmacistForm();
    persist(wasEdit ? 'Pharmacist saved' : 'Pharmacist added');
  });
  $('phCancelBtn').addEventListener('click', resetPharmacistForm);
  $('adminPharmList').addEventListener('click', e => {
    const edit = e.target.closest('[data-ph-edit]');
    const del = e.target.closest('[data-ph-del]');
    if (edit) {
      const ph = state.pharmacists.find(x => x.id === edit.dataset.phEdit);
      if (!ph) return;
      editingPharmacistId = ph.id;
      $('phName').value = ph.name; $('phReg').value = ph.regNo; $('phCouncil').value = ph.council || '';
      pharmacistPhotoData = ph.photo || S.AVATAR_SVG;
      $('phPhotoPreview').src = pharmacistPhotoData;
      $('phFormTitle').textContent = 'Edit pharmacist';
      $('phSubmitBtn').innerHTML = icon('check', 'icon--sm') + ' Save changes';
      $('phCancelBtn').style.display = 'inline-flex';
      $('pharmacistForm').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
    if (del) {
      const ph = state.pharmacists.find(x => x.id === del.dataset.phDel);
      if (!ph) return;
      confirmModal('Remove pharmacist?', 'Remove ' + ph.name + ' from the public disclosure website?', () => {
        state.pharmacists = state.pharmacists.filter(x => x.id !== ph.id);
        if (editingPharmacistId === ph.id) resetPharmacistForm();
        persist('Pharmacist removed');
      });
    }
  });

  // Stock manager
  $('adminStockSearch').addEventListener('input', e => { stockQuery = e.target.value; renderAdminStock(); });
  $('adminStockFilter').addEventListener('change', e => { stockFilter = e.target.value; renderAdminStock(); });
  $('addMedicineBtn').addEventListener('click', () => medicineModal(null));
  $('openUploadBtn').addEventListener('click', csvUploadModal);
  $('downloadTemplateBtn').addEventListener('click', downloadCsvTemplate);
  $('adminStockBody').addEventListener('click', e => {
    const feat = e.target.closest('[data-med-feature]');
    const edit = e.target.closest('[data-med-edit]');
    const del = e.target.closest('[data-med-del]');
    if (feat) {
      const m = state.stock.find(x => x.id === feat.dataset.medFeature);
      if (!m) return;
      if (!m.featured && S.featuredItems(state, 8).length >= 8) {
        S.toast('Maximum 8 featured medicines. Unstar one first.', 'error');
        return;
      }
      m.featured = !m.featured;
      persist(m.featured ? 'Added to featured rows: ' + m.brand : 'Removed from featured rows: ' + m.brand);
    }
    if (edit) { const m = state.stock.find(x => x.id === edit.dataset.medEdit); if (m) medicineModal(m); }
    if (del) {
      const m = state.stock.find(x => x.id === del.dataset.medDel);
      if (!m) return;
      confirmModal('Delete medicine?', 'Remove "' + m.brand + '" from the published stock list?', () => {
        state.stock = state.stock.filter(x => x.id !== m.id);
        persist('Medicine removed');
      });
    }
  });
  $('adminStockBody').addEventListener('change', e => {
    const input = e.target.closest('[data-qty-id]');
    if (!input) return;
    const m = state.stock.find(x => x.id === input.dataset.qtyId);
    if (!m) return;
    m.qty = Math.max(0, Math.round(Number(input.value) || 0));
    m.updatedAt = S.isoDate(0);
    persist('Quantity updated for ' + m.brand);
  });
  function markUpdated() {
    state.meta.lastStockUpdate = S.isoDate(0);
    state.stock.forEach(m => { m.updatedAt = S.isoDate(0); });
    persist('Stock marked as updated today');
  }
  $('markUpdatedBtn').addEventListener('click', markUpdated);
  $('markUpdatedQuick').addEventListener('click', markUpdated);
  $('downloadStockCsv').addEventListener('click', () => {
    const headers = ['Brand Name', 'Salt / Generic', 'Manufacturer', 'Pack', 'PTR', 'PTC', 'MRP', 'Qty', 'Schedule', 'Image', 'Featured'];
    const rows = state.stock.map(m => [m.brand, m.salt, m.manufacturer, m.pack, m.ptr, m.ptc, m.mrp, m.qty, m.schedule,
      Object.keys(S.MEDICINE_IMAGES).find(k => S.MEDICINE_IMAGES[k] === m.image) || '', m.featured ? 'Yes' : 'No']);
    S.downloadFile(S.toCSV(headers, rows), 'pharmacy-stock-' + S.isoDate(0) + '.csv', 'text/csv;charset=utf-8');
    S.toast('Full stock CSV exported — ready to re-upload anytime');
  });

  // Price disclosure
  $('priceEnabledToggle').addEventListener('change', e => {
    state.pharmacy.priceDisclosureEnabled = e.target.checked;
    persist(e.target.checked ? 'Price disclosure section enabled' : 'Price disclosure section hidden from public site');
  });
  $('addPriceBtn').addEventListener('click', () => priceModal(null));
  $('adminPriceBody').addEventListener('click', e => {
    const edit = e.target.closest('[data-price-edit]');
    const del = e.target.closest('[data-price-del]');
    if (edit) { const p = state.prices.find(x => x.id === edit.dataset.priceEdit); if (p) priceModal(p); }
    if (del) {
      const p = state.prices.find(x => x.id === del.dataset.priceDel);
      if (!p) return;
      confirmModal('Delete price row?', 'Remove the price entry for "' + p.brand + '"?', () => {
        state.prices = state.prices.filter(x => x.id !== p.id);
        persist('Price row removed');
      });
    }
  });

  // Poster
  $('posterForm').addEventListener('submit', e => {
    e.preventDefault();
    let url = $('siteUrl').value.trim();
    if (!url) { S.toast('Enter the public website URL.', 'error'); return; }
    if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
    state.pharmacy.url = url;
    persist('QR code updated');
  });
  $('printPosterBtn').addEventListener('click', () => {
    $('printArea').innerHTML = $('posterPreview').innerHTML;
    $('printArea').style.display = 'block';
    window.print();
    setTimeout(() => { $('printArea').style.display = 'none'; }, 500);
  });
  $('downloadQrBtn').addEventListener('click', () => {
    const url = state.pharmacy.url || window.location.href;
    S.downloadFile(QR.svg(url, { size: 600, margin: 4 }), 'pharmacy-counter-qr.svg', 'image/svg+xml');
    S.toast('QR code downloaded');
  });

  // Settings
  $('settingsForm').addEventListener('submit', e => {
    e.preventDefault();
    let url = $('setUrl').value.trim();
    if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
    state.pharmacy.url = url;
    state.pharmacy.updateDay = $('setDay').value;
    state.meta.notice = $('setNotice').value.trim();
    persist('Settings saved');
  });
  $('exportJsonBtn').addEventListener('click', () => {
    S.downloadFile(JSON.stringify(state, null, 2), 'pharmacy-disclosure-backup-' + S.isoDate(0) + '.json', 'application/json');
    S.toast('Backup exported');
  });
  $('resetDemoBtn').addEventListener('click', () => {
    confirmModal('Reset demo data?', 'This will replace all changes in this browser with the original sample pharmacy data.', () => {
      S.reset(KEY);
      resetPharmacistForm();
      fillDisclosureForm();
      renderAll();
      S.toast('Demo data restored');
    });
  });

  // Mode-specific framing and cross-links
  if (HOSPITAL_MODE) {
    $('modeBadge').style.display = 'inline-block';
    $('retailBadge').style.display = 'none';
    document.querySelectorAll('.topbar__right a').forEach(a => { a.href = 'hospital.html'; });
    $('switchHospital').classList.add('btn--primary');
    $('switchRetail').classList.remove('btn--primary');
    $('pageCrumb').textContent = $('pageCrumb').textContent ? $('pageCrumb').textContent : 'Admin / Hospital';
  } else {
    $('switchRetail').classList.add('btn--primary');
    $('switchHospital').classList.remove('btn--primary');
  }

  // Init from hash
  const hash = (window.location.hash || '').replace('#', '');
  navigate(PAGE_META[hash] ? hash : 'dashboard', false);
  resetPharmacistForm();
  fillDisclosureForm();
  renderAll();
})();
