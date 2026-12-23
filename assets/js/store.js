/* ==========================================================================
   Shared data layer, helpers, demo seed data and bilingual labels.
   Frontend-only: data is saved in this browser (localStorage, with an
   in-memory fallback for sandboxed iframes). Connect a backend API to go live.
   ========================================================================== */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'fsda_pharmacy_demo_v1';
  const HOSPITAL_KEY = 'fsda_hospital_demo_v1';
  const LANG_KEY = 'fsda_pharmacy_lang';

  // In-memory fallback if localStorage is blocked (e.g. opaque-origin iframe)
  let memoryState = null;
  let storageWorks = null;
  function checkStorage() {
    if (storageWorks !== null) return storageWorks;
    try {
      const k = '__fsda_probe__';
      root.localStorage.setItem(k, '1');
      root.localStorage.removeItem(k);
      storageWorks = true;
    } catch (e) {
      storageWorks = false;
    }
    return storageWorks;
  }

  function isoDate(offsetDays) {
    const d = new Date();
    d.setDate(d.getDate() + (offsetDays || 0));
    return d.toISOString().slice(0, 10);
  }

  const HERO_IMAGE = 'assets/images/pharmacy-hero.jpg';
  const MEDICINE_IMAGES = {
    tablet: 'assets/images/med-tablet.jpg',
    capsule: 'assets/images/med-capsule.jpg',
    bottle: 'assets/images/med-bottle.jpg',
    sachet: 'assets/images/med-sachet.jpg',
    inhaler: 'assets/images/med-inhaler.jpg',
    pen: 'assets/images/med-pen.jpg'
  };
  const MEDICINE_IMAGE_LABELS = {
    '': 'Auto (from name)',
    tablet: 'Tablet strip',
    capsule: 'Capsule strip',
    bottle: 'Bottle / Syrup',
    sachet: 'Sachet / ORS',
    inhaler: 'Inhaler',
    pen: 'Injection / Pen'
  };

  function inferImageKey(item) {
    const text = [item && item.brand, item && item.salt, item && item.pack].join(' ').toLowerCase();
    if (/inhaler|respule|nebul/.test(text)) return 'inhaler';
    if (/insulin|pen|injection|inj\b/.test(text)) return 'pen';
    if (/sachet|ors\b|powder/.test(text)) return 'sachet';
    if (/suspension|syrup|gel|drops|bottle|ml\b|lotion/.test(text)) return 'bottle';
    if (/capsule|cap\b|softgel/.test(text)) return 'capsule';
    return 'tablet';
  }
  function medicineImage(item) {
    if (item && item.image && (item.image.startsWith('data:image/') || item.image.startsWith('assets/'))) return item.image;
    return MEDICINE_IMAGES[inferImageKey(item)] || MEDICINE_IMAGES.tablet;
  }
  function featuredItems(state, limit) {
    const n = limit || 8;
    const marked = (state.stock || []).filter(m => m.featured);
    const pool = marked.length ? marked : (state.stock || []);
    return pool.slice(0, n);
  }

  // Ensure every stock item carries PTR (purchase price) and PTC (consumer price).
  // Existing items saved before these columns were added are back-filled from MRP.
  function normalizePriceFields(item) {
    const m = Object.assign({}, item);
    const mrp = Number(m.mrp) || 0;
    m.ptr = m.ptr == null || m.ptr === '' ? Math.round(mrp * 0.75 * 100) / 100 : Number(m.ptr) || 0;
    m.ptc = m.ptc == null || m.ptc === '' ? mrp : Number(m.ptc) || 0;
    return m;
  }

  function normalizeState(state) {
    if (state && Array.isArray(state.stock)) state.stock = state.stock.map(normalizePriceFields);
    return state;
  }

  function medicineForm(item) {
    let key = item && item.imageKey;
    if (!key && item && item.image) {
      const found = Object.keys(MEDICINE_IMAGES).find(k => MEDICINE_IMAGES[k] === item.image);
      if (found) key = found;
    }
    if (!key) key = inferImageKey(item);
    return ({
      tablet: 'Tablet', capsule: 'Capsule', bottle: 'Liquid / Bottle',
      sachet: 'Sachet', inhaler: 'Inhaler', pen: 'Injection / Pen'
    })[key] || 'Medicine';
  }

  const AVATAR_SVG = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
      <rect width="160" height="160" fill="#e6f5f1"/>
      <circle cx="80" cy="62" r="28" fill="#0d7a68" opacity="0.85"/>
      <path d="M26 152c0-30 24-52 54-52s54 22 54 52" fill="#0d7a68" opacity="0.85"/>
      <path d="M80 44v36M62 62h36" stroke="#ffffff" stroke-width="4" stroke-linecap="round"/>
    </svg>`
  );

  function seedRetail() {
    const updated = isoDate(-1);
    return {
      pharmacy: {
        name: 'Sharma Medical Store',
        legalName: 'M/s Sharma Medical Store',
        licence20: '20-B/MTH/2024/1086',
        licence21: '21-B/MTH/2024/1086',
        holder: 'Rajesh Sharma',
        address: 'Near Dampier Park, Station Road, Mathura, Uttar Pradesh – 281001',
        phone: '0565-2440186',
        whatsapp: '9811001234',
        hours: 'Mon–Sun · 8:00 AM – 10:00 PM',
        url: 'https://sharmamedicals.in',
        updateDay: 'Monday',
        priceDisclosureEnabled: false
      },
      pharmacists: [
        {
          id: 'ph-1',
          name: 'R.Ph. Anjali Sharma',
          regNo: 'UP-PC/2019/04821',
          council: 'Uttar Pradesh State Pharmacy Council',
          photo: 'assets/images/pharmacist.jpg'
        }
      ],
      stock: [
        { id: 'm1', brand: 'Dolo 650 Tablet', salt: 'Paracetamol 650mg', manufacturer: 'Micro Labs Ltd', pack: 'Strip of 15', mrp: 30.18, qty: 240, schedule: 'OTC', updatedAt: updated, featured: true },
        { id: 'm2', brand: 'Calpol 500 Tablet', salt: 'Paracetamol 500mg', manufacturer: 'GSK Pharmaceuticals', pack: 'Strip of 15', mrp: 23.50, qty: 180, schedule: 'OTC', updatedAt: updated },
        { id: 'm3', brand: 'Augmentin 625 Duo', salt: 'Amoxicillin + Clavulanic Acid', manufacturer: 'GSK Pharmaceuticals', pack: 'Strip of 10', mrp: 223.68, qty: 64, schedule: 'H', updatedAt: updated, featured: true },
        { id: 'm4', brand: 'Azithral 500 Tablet', salt: 'Azithromycin 500mg', manufacturer: 'Alembic Pharmaceuticals', pack: 'Strip of 5', mrp: 132.60, qty: 42, schedule: 'H', updatedAt: updated },
        { id: 'm5', brand: 'Pan 40 Tablet', salt: 'Pantoprazole 40mg', manufacturer: 'Alkem Laboratories', pack: 'Strip of 15', mrp: 169.00, qty: 95, schedule: 'H', updatedAt: updated, featured: true },
        { id: 'm6', brand: 'Glycomet 500 SR', salt: 'Metformin 500mg SR', manufacturer: 'USV Pvt Ltd', pack: 'Strip of 20', mrp: 62.40, qty: 120, schedule: 'H', updatedAt: updated },
        { id: 'm7', brand: 'Atorva 10 Tablet', salt: 'Atorvastatin 10mg', manufacturer: 'Zydus Cadila', pack: 'Strip of 15', mrp: 108.50, qty: 8, schedule: 'H', updatedAt: updated },
        { id: 'm8', brand: 'Cetzine 10 Tablet', salt: 'Cetirizine 10mg', manufacturer: 'Dr. Reddy’s Labs', pack: 'Strip of 10', mrp: 35.70, qty: 150, schedule: 'OTC', updatedAt: updated },
        { id: 'm9', brand: 'Shelcal 500 Tablet', salt: 'Calcium + Vitamin D3', manufacturer: 'Torrent Pharmaceuticals', pack: 'Strip of 15', mrp: 141.30, qty: 76, schedule: 'OTC', updatedAt: updated },
        { id: 'm10', brand: 'Uprise D3 60K', salt: 'Cholecalciferol 60000 IU', manufacturer: 'Alkem Laboratories', pack: 'Capsule of 4', mrp: 124.00, qty: 24, schedule: 'OTC', updatedAt: updated, featured: true },
        { id: 'm11', brand: 'Electral ORS Sachet', salt: 'Oral Rehydration Salts', manufacturer: 'FDC Ltd', pack: 'Sachet of 21.8g', mrp: 22.00, qty: 300, schedule: 'OTC', updatedAt: updated, featured: true },
        { id: 'm12', brand: 'Lantus Solostar 100IU', salt: 'Insulin Glargine', manufacturer: 'Sanofi India Ltd', pack: 'Prefilled pen 3ml', mrp: 1350.00, qty: 6, schedule: 'H', updatedAt: updated, featured: true },
        { id: 'm13', brand: 'Telma 40 Tablet', salt: 'Telmisartan 40mg', manufacturer: 'Glenmark Pharmaceuticals', pack: 'Strip of 15', mrp: 188.40, qty: 54, schedule: 'H', updatedAt: updated },
        { id: 'm14', brand: 'Ecosprin 75 Tablet', salt: 'Aspirin 75mg', manufacturer: 'USV Pvt Ltd', pack: 'Strip of 14', mrp: 25.90, qty: 90, schedule: 'H', updatedAt: updated },
        { id: 'm15', brand: 'Crocin Advance 500', salt: 'Paracetamol 500mg', manufacturer: 'Haleon India', pack: 'Strip of 15', mrp: 26.50, qty: 210, schedule: 'OTC', updatedAt: updated },
        { id: 'm16', brand: 'Digene Gel 200ml', salt: 'Antacid + Simethicone', manufacturer: 'Abbott India Ltd', pack: 'Bottle of 200ml', mrp: 152.00, qty: 22, schedule: 'OTC', updatedAt: updated },
        { id: 'm17', brand: 'Revital H Capsule', salt: 'Multivitamin + Ginseng', manufacturer: 'Sun Pharmaceutical', pack: 'Strip of 15', mrp: 198.00, qty: 35, schedule: 'OTC', updatedAt: updated },
        { id: 'm18', brand: 'Nebivol 5 Tablet', salt: 'Nebivolol 5mg', manufacturer: 'Ajanta Pharma Ltd', pack: 'Strip of 10', mrp: 104.20, qty: 0, schedule: 'H', updatedAt: updated },
        { id: 'm19', brand: 'Ventorlin Inhaler', salt: 'Salbutamol 100mcg', manufacturer: 'GSK Pharmaceuticals', pack: 'Metered dose inhaler', mrp: 168.75, qty: 9, schedule: 'H', updatedAt: updated, featured: true },
        { id: 'm20', brand: 'Calpol 250 Suspension', salt: 'Paracetamol 250mg/5ml', manufacturer: 'GSK Pharmaceuticals', pack: 'Bottle of 60ml', mrp: 56.80, qty: 48, schedule: 'OTC', updatedAt: updated, featured: true }
      ],
      prices: [
        { id: 'p1', manufacturer: 'GSK Pharmaceuticals', brand: 'Augmentin 625 Duo', generic: 'Amoxicillin + Clavulanic Acid', ptr: 168.40, ptc: 223.68, mrp: 223.68 },
        { id: 'p2', manufacturer: 'Sanofi India Ltd', brand: 'Lantus Solostar 100IU', generic: 'Insulin Glargine', ptr: 1012.50, ptc: 1350.00, mrp: 1350.00 },
        { id: 'p3', manufacturer: 'Alkem Laboratories', brand: 'Pan 40 Tablet', generic: 'Pantoprazole 40mg', ptr: 124.60, ptc: 169.00, mrp: 169.00 },
        { id: 'p4', manufacturer: 'Micro Labs Ltd', brand: 'Dolo 650 Tablet', generic: 'Paracetamol 650mg', ptr: 22.30, ptc: 30.18, mrp: 30.18 },
        { id: 'p5', manufacturer: 'Glenmark Pharmaceuticals', brand: 'Telma 40 Tablet', generic: 'Telmisartan 40mg', ptr: 139.10, ptc: 188.40, mrp: 188.40 },
        { id: 'p6', manufacturer: 'USV Pvt Ltd', brand: 'Glycomet 500 SR', generic: 'Metformin 500mg SR', ptr: 46.80, ptc: 62.40, mrp: 62.40 }
      ],
      meta: {
        lastStockUpdate: updated,
        notice: 'Published for transparency as per UP FSDA directions. This is an information website, not an online medicine shop.'
      }
    };
  }

  function hospitalSeed() {
    const base = seed();
    const updated = isoDate(-1);
    base.pharmacy = Object.assign({}, base.pharmacy, {
      name: 'City Hospital Pharmacy',
      legalName: 'City Hospital Pharmacy – In-patient Drug Store',
      licence20: '20-B/MTH/2023/2419',
      licence21: '21-B/MTH/2023/2419',
      holder: 'City Hospital & Research Centre Ltd',
      address: 'City Hospital Campus, Dampier Park Road, Mathura, Uttar Pradesh – 281001',
      phone: '0565-2442200',
      whatsapp: '9811202200',
      hours: '24 × 7 · In-patient & Emergency Counter',
      url: 'https://cityhospitalpharmacy.in',
      updateDay: 'Monday',
      priceDisclosureEnabled: true,
      mode: 'hospital'
    });
    base.prices = [
      { id: 'p1', manufacturer: 'GSK Pharmaceuticals', brand: 'Augmentin 625 Duo Tablets', generic: 'Amoxicillin + Clavulanic Acid 625mg', ptr: 168.40, ptc: 223.68, mrp: 223.68 },
      { id: 'p2', manufacturer: 'Sanofi India Ltd', brand: 'Lantus Solostar 100IU Pen', generic: 'Insulin Glargine 100IU/ml', ptr: 1012.50, ptc: 1350.00, mrp: 1350.00 },
      { id: 'p3', manufacturer: 'Alkem Laboratories', brand: 'Pan 40 Tablets', generic: 'Pantoprazole 40mg', ptr: 124.60, ptc: 169.00, mrp: 169.00 },
      { id: 'p4', manufacturer: 'Micro Labs Ltd', brand: 'Dolo 650 Tablets', generic: 'Paracetamol 650mg', ptr: 22.30, ptc: 30.18, mrp: 30.18 },
      { id: 'p5', manufacturer: 'Glenmark Pharmaceuticals', brand: 'Telma 40 Tablets', generic: 'Telmisartan 40mg', ptr: 139.10, ptc: 188.40, mrp: 188.40 },
      { id: 'p6', manufacturer: 'USV Pvt Ltd', brand: 'Glycomet 500 SR', generic: 'Metformin 500mg SR', ptr: 46.80, ptc: 62.40, mrp: 62.40 },
      { id: 'p7', manufacturer: 'Alembic Pharmaceuticals', brand: 'Azithral 500 Tablets', generic: 'Azithromycin 500mg', ptr: 98.40, ptc: 132.60, mrp: 132.60 },
      { id: 'p8', manufacturer: 'Abbott India Ltd', brand: 'Digene Gel 200ml', generic: 'Antacid + Simethicone', ptr: 112.00, ptc: 152.00, mrp: 152.00 },
      { id: 'p9', manufacturer: 'FDC Ltd', brand: 'Electral ORS Sachet', generic: 'Oral Rehydration Salts', ptr: 16.20, ptc: 22.00, mrp: 22.00 },
      { id: 'p10', manufacturer: 'Sun Pharmaceutical', brand: 'Revital H Capsules', generic: 'Multivitamin + Ginseng', ptr: 146.80, ptc: 198.00, mrp: 198.00 }
    ];
    base.stock.forEach(m => { m.updatedAt = updated; });
    base.meta = {
      lastStockUpdate: updated,
      priceListUpdate: updated,
      notice: 'Mandatory self-disclosure for a hospital / in-patient pharmacy under UP FSDA directions. PTR and PTC are shown for transparency; this is not an online medicine shop.'
    };
    return base;
  }

  function mergePriceRows(state) {
    (state.stock || []).forEach(m => {
      const clean = String(m.brand || '').toLowerCase().replace(/\s+(tablet|tablets|capsule|capsules)$/, '');
      const p = (state.prices || []).find(x => {
        const b = String(x.brand || '').toLowerCase().replace(/\s+(tablet|tablets|capsule|capsules)$/, '');
        return b === clean || b.startsWith(clean) || clean.startsWith(b);
      });
      if (p) { m.ptr = p.ptr; m.ptc = p.ptc || p.mrp; }
    });
    return state;
  }

  function seed(key) {
    const s = key === HOSPITAL_KEY ? hospitalSeed() : seedRetail();
    return normalizeState(mergePriceRows(s));
  }

  function load(key) {
    const storeKey = key || STORAGE_KEY;
    const freshSeed = () => seed(storeKey);
    if (!checkStorage()) {
      if (!memoryState) memoryState = freshSeed();
      return memoryState;
    }
    try {
      const raw = root.localStorage.getItem(storeKey);
      if (!raw) {
        const fresh = freshSeed();
        root.localStorage.setItem(storeKey, JSON.stringify(fresh));
        return fresh;
      }
      const parsed = JSON.parse(raw);
      const base = freshSeed();
      return normalizeState({
        pharmacy: Object.assign({}, base.pharmacy, parsed.pharmacy || {}),
        pharmacists: Array.isArray(parsed.pharmacists) ? parsed.pharmacists : base.pharmacists,
        stock: Array.isArray(parsed.stock) ? parsed.stock : base.stock,
        prices: Array.isArray(parsed.prices) ? parsed.prices : base.prices,
        meta: Object.assign({}, base.meta, parsed.meta || {})
      });
    } catch (e) {
      memoryState = freshSeed();
      return memoryState;
    }
  }

  function save(state, key) {
    const storeKey = key || STORAGE_KEY;
    if (checkStorage()) {
      try { root.localStorage.setItem(storeKey, JSON.stringify(state)); }
      catch (e) { memoryState = state; return false; }
    } else {
      memoryState = state;
    }
    root.dispatchEvent(new CustomEvent('fsda:data-changed', { detail: { state, key: storeKey } }));
    return true;
  }

  function reset(key) {
    const storeKey = key || STORAGE_KEY;
    const fresh = seed(storeKey);
    if (checkStorage()) {
      try { root.localStorage.removeItem(storeKey); } catch (e) {}
    }
    memoryState = fresh;
    save(fresh, storeKey);
    return fresh;
  }

  function getLang() {
    if (!checkStorage()) return 'en';
    try { return root.localStorage.getItem(LANG_KEY) || 'en'; } catch (e) { return 'en'; }
  }
  function setLang(lang) {
    if (checkStorage()) {
      try { root.localStorage.setItem(LANG_KEY, lang); } catch (e) {}
    }
  }

  const I18N = {
    en: {
      'top.strip': 'UP FSDA Mandatory Public Disclosure · Self-declaration website',
      'nav.overview': 'Overview',
      'nav.disclosure': 'Mandatory Disclosure',
      'nav.stock': 'Weekly Stock',
      'nav.prices': 'Price Disclosure',
      'nav.qr': 'Counter QR',
      'hero.eyebrow': 'Licensed Retail Pharmacy · Mathura, UP',
      'hero.subtitle': 'Verify our licence, registered pharmacist and current medicine stock before you buy.',
      'hero.call': 'Call Pharmacy',
      'hero.stockBtn': 'Check Stock',
      'card.licence': 'Verified Licence',
      'card.pharmacist': 'Registered Pharmacist',
      'card.stock': 'Weekly Stock',
      'card.hours': 'Opening Hours',
      'sec.disclosure.title': 'Mandatory Disclosure',
      'sec.disclosure.sub': 'Details published as required by the Uttar Pradesh Food Safety and Drug Administration order.',
      'sec.stock.title': 'Weekly Medicine Stock',
      'sec.stock.sub': 'Search by brand name, salt / generic name or manufacturer.',
      'sec.prices.title': 'Price Disclosure (Hospital / In-patient Pharmacies)',
      'sec.prices.sub': 'Purchase price (PTR) and price to consumer (PTC) for hospital-based and in-patient pharmacies.',
      'sec.qr.title': 'Verify at the Counter',
      'sec.qr.sub': 'Scan the QR code displayed at our billing counter to open this disclosure page instantly.',
      'stock.search': 'Search medicines, salts or manufacturers…',
      'stock.all': 'All',
      'stock.in': 'In Stock',
      'stock.low': 'Low Stock',
      'stock.out': 'Out of Stock',
      'stock.updated': 'Last updated',
      'stock.brand': 'Medicine / Brand',
      'stock.manufacturer': 'Manufacturer',
      'stock.pack': 'Pack',
      'stock.mrp': 'MRP',
      'stock.availability': 'Availability',
      'stock.empty': 'No medicines match your search.',
      'stock.showing': 'Showing',
      'stock.items': 'items',
      'disclosure.pharmacy': 'Pharmacy & Licence',
      'disclosure.pharmacist': 'Registered Pharmacist',
      'disclosure.licenceNo': 'Drug Licence Number(s)',
      'disclosure.holder': 'Licence Holder',
      'disclosure.premises': 'Licensed Premises Address',
      'disclosure.regNo': 'Registration Number',
      'disclosure.council': 'State Pharmacy Council',
      'footer.disclaimer': 'This is a self-disclosure website, not an online medicine shop. Prescription medicines are dispensed only against a valid prescription of a Registered Medical Practitioner by a registered pharmacist. Please confirm the exact requirements of the order with your Drug Inspector.',
      'detail.form': 'Dosage form', 'detail.manufacturer': 'Manufacturer', 'detail.pack': 'Pack',
      'detail.schedule': 'Schedule / category', 'detail.mrp': 'Maximum Retail Price',
      'detail.availability': 'Current availability', 'detail.updated': 'Stock updated on',
      'detail.representative': 'Representative pack illustration — not an actual product photograph.',
      'detail.searchSalt': 'Show same salt / generic', 'detail.close': 'Close'
    },
    hi: {
      'top.strip': 'उप्र FSDA अनिवार्य सार्वजनिक प्रकटीकरण · स्व-घोषणा वेबसाइट',
      'nav.overview': 'सारांश',
      'nav.disclosure': 'अनिवार्य विवरण',
      'nav.stock': 'साप्ताहिक स्टॉक',
      'nav.prices': 'मूल्य विवरण',
      'nav.qr': 'काउंटर QR',
      'hero.eyebrow': 'लाइसेंस प्राप्त रिटेल फार्मेसी · मथुरा, उप्र',
      'hero.subtitle': 'खरीदने से पहले हमारा लाइसेंस, पंजीकृत फार्मासिस्ट और वर्तमान दवा स्टॉक जाँचें।',
      'hero.call': 'कॉल करें',
      'hero.stockBtn': 'स्टॉक देखें',
      'card.licence': 'सत्यापित लाइसेंस',
      'card.pharmacist': 'पंजीकृत फार्मासिस्ट',
      'card.stock': 'साप्ताहिक स्टॉक',
      'card.hours': 'खुलने के समय',
      'sec.disclosure.title': 'अनिवार्य प्रकटीकरण',
      'sec.disclosure.sub': 'उत्तर प्रदेश खाद्य सुरक्षा तथा औषधि प्रशासन के आदेशानुसार प्रकाशित विवरण।',
      'sec.stock.title': 'साप्ताहिक दवा स्टॉक',
      'sec.stock.sub': 'ब्रांड नाम, नमक / जeneric नाम या निर्माता से खोजें।',
      'sec.prices.title': 'मूल्य प्रकटीकरण (अस्पताल / इन-पेशेंट फार्मेसी)',
      'sec.prices.sub': 'अस्पताल परिसर में संचालित फार्मेसियों के लिए क्रय मूल्य (PTR) और ग्राहक मूल्य (PTC)।',
      'sec.qr.title': 'काउंटर पर सत्यापित करें',
      'sec.qr.sub': 'इस विवरण पेज को सीधे खोलने के लिए बिलिंग काउंटर पर लगा QR कोड स्कैन करें।',
      'stock.search': 'दवा, नमक या निर्माता खोजें…',
      'stock.all': 'सभी',
      'stock.in': 'स्टॉक में',
      'stock.low': 'कम स्टॉक',
      'stock.out': 'स्टॉक समाप्त',
      'stock.updated': 'अंतिम अपडेट',
      'stock.brand': 'दवा / ब्रांड',
      'stock.manufacturer': 'निर्माता',
      'stock.pack': 'पैक',
      'stock.mrp': 'MRP',
      'stock.availability': 'उपलब्धता',
      'stock.empty': 'आपकी खोज से मेल खाने वाली कोई दवा नहीं मिली।',
      'stock.showing': 'दिखाए जा रहे',
      'stock.items': 'आइटम',
      'disclosure.pharmacy': 'फार्मेसी तथा लाइसेंस',
      'disclosure.pharmacist': 'पंजीकृत फार्मासिस्ट',
      'disclosure.licenceNo': 'औषधि लाइसेंस संख्या',
      'disclosure.holder': 'लाइसेंस धारक',
      'disclosure.premises': 'लाइसेंस प्राप्त परिसर का पता',
      'disclosure.regNo': 'पंजीकरण संख्या',
      'disclosure.council': 'राज्य फार्मेसी परिषद',
      'footer.disclaimer': 'यह एक स्व-प्रकटीकरण वेबसाइट है, ऑनलाइन दवा बिक्री की दुकान नहीं। prescription दवाएँ केवल पंजीकृत चिकित्सक के वैध पर्चे पर पंजीकृत फार्मासिस्ट द्वारा दी जाती हैं। आदेश की सटीक शर्तें अपने ड्रग इंस्पेक्टर से पुष्टि करें।',
      'detail.form': 'खुराक रूप', 'detail.manufacturer': 'निर्माता', 'detail.pack': 'पैक',
      'detail.schedule': 'अनुसूची / श्रेणी', 'detail.mrp': 'अधिकतम खुदरा मूल्य (MRP)',
      'detail.availability': 'वर्तमान उपलब्धता', 'detail.updated': 'स्टॉक अपडेट तिथि',
      'detail.representative': 'यह प्रतिनिधि पैक चित्र है — वास्तविक उत्पाद फोटो नहीं।',
      'detail.searchSalt': 'समान नमक / जeneric दिखाएँ', 'detail.close': 'बंद करें'
    }
  };

  function t(key, lang) {
    return (I18N[lang || getLang()] || I18N.en)[key] || I18N.en[key] || key;
  }

  // ---------- Utilities ----------
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function money(value) {
    const n = Number(value || 0);
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function formatDate(iso) {
    if (!iso) return '—';
    const parts = String(iso).split('-').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) return String(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return parts[2] + ' ' + months[parts[1] - 1] + ' ' + parts[0];
  }
  function daysSince(iso) {
    if (!iso) return null;
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today - d) / 86400000);
  }
  function stockStatus(qty) {
    const q = Number(qty || 0);
    if (q <= 0) return 'out';
    if (q <= 10) return 'low';
    return 'in';
  }
  function uid(prefix) {
    return (prefix || 'id') + '-' + Math.random().toString(36).slice(2, 9);
  }
  function toast(message, type) {
    let host = document.getElementById('toastHost');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toastHost';
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    while (host.children.length >= 3) host.firstElementChild.remove();
    const el = document.createElement('div');
    el.className = 'toast toast--' + (type || 'success');
    el.innerHTML = `<span class="toast__icon">${type === 'error' ? '!' : '✓'}</span><span>${esc(message)}</span>`;
    host.appendChild(el);
    setTimeout(() => { el.classList.add('is-leaving'); setTimeout(() => el.remove(), 250); }, 3200);
  }

  // RFC-4180-ish CSV parser (handles quotes, commas inside quotes, CRLF, BOM)
  function parseCSV(text) {
    const str = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cell = '', quoted = false;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (quoted) {
        if (c === '"') {
          if (str[i + 1] === '"') { cell += '"'; i++; }
          else quoted = false;
        } else cell += c;
      } else if (c === '"') {
        quoted = true;
      } else if (c === ',') {
        row.push(cell.trim()); cell = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && str[i + 1] === '\n') i++;
        row.push(cell.trim());
        if (row.some(v => v !== '')) rows.push(row);
        row = []; cell = '';
      } else cell += c;
    }
    row.push(cell.trim());
    if (row.some(v => v !== '')) rows.push(row);
    return rows;
  }

  function toCSV(headers, rows) {
    const quote = v => {
      const s = String(v == null ? '' : v);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [headers.map(quote).join(',')].concat(rows.map(r => r.map(quote).join(','))).join('\r\n');
  }

  function downloadFile(content, filename, mime) {
    const blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  root.FSDAStore = {
    load, save, reset, getLang, setLang, t, esc, money, formatDate, daysSince,
    stockStatus, uid, toast, parseCSV, toCSV, downloadFile, checkStorage, AVATAR_SVG, isoDate,
    featuredItems, normalizePriceFields, HERO_IMAGE, MEDICINE_IMAGES, MEDICINE_IMAGE_LABELS, inferImageKey, medicineImage, medicineForm,
    STORAGE_KEY, HOSPITAL_KEY
  };
})(window);
