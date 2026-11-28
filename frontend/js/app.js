const API = '/api';
let user = null, favs = [], routes = [], buses = [], anns = [], operators = [];
let _heroCategoryFilter = 'all';
let _cachedNotifs = [];
let _adminNotifs = [];
let _lang = localStorage.getItem('gbd_lang') || 'bn';

const $ = id => document.getElementById(id);
const qs = (s, p) => (p || document).querySelector(s);
const qsa = (s, p) => [...((p || document).querySelectorAll(s))];

const I18N = {
  bn: {
    nav_home: 'হোম',
    nav_routes: 'রুট',
    nav_buses: 'বাস',
    nav_calc: 'ভাড়া',
    nav_favs: 'পছন্দ',
    nav_profile: 'প্রোফাইল',
    hero_badge: 'বাংলাদেশ বাস রুট ও বিআরটিএ ভাড়া ডিরেক্টরি',
    hero_title_1: 'ঢাকা সিটি ও সারা দেশের বাস রুট',
    hero_title_2: 'সহজেই খুঁজুন',
    hero_sub: 'ঢাকা সিটির অভ্যন্তরীণ রুট থেকে ৬৪ জেলার আন্তঃজেলা বাস সার্ভিস, স্টপেজ তালিকা, সরকারি ভাড়া এবং শিক্ষার্থীদের ৫০% হাফ পাস হিসেব।',
    search_btn: 'রুট খুঁজুন',
    from_ph: 'কোথা থেকে? (যেমন: মিরপুর ১০, উত্তরা)',
    to_ph: 'কোথায় যাবেন? (যেমন: মতিঝিল, চট্টগ্রাম)',
    popular_routes: 'নির্বাচিত জনপ্রিয় রুটসমূহ',
    view_all: 'সব দেখুন',
    calc_title: 'স্মার্ট বাস ভাড়া ও হাফ পাস ক্যালকুলেটর',
    calc_sub: 'বিআরটিএ নীতিমালা অনুযায়ী প্রতি কিলোমিটার ভিত্তিক ভাড়া ও শিক্ষার্থীদের ৫০% হাফ পাস হিসেব'
  },
  en: {
    nav_home: 'Home',
    nav_routes: 'Routes',
    nav_buses: 'Buses',
    nav_calc: 'Fare',
    nav_favs: 'Saved',
    nav_profile: 'Profile',
    hero_badge: 'Bangladesh Bus Route & BRTA Fare Directory',
    hero_title_1: 'Dhaka City & Nationwide Bus Routes',
    hero_title_2: 'Find in Seconds',
    hero_sub: 'Complete directory of Dhaka city & intercity bus routes, stoppages, official BRTA fares, and 50% student half-pass calculation.',
    search_btn: 'Search Routes',
    from_ph: 'From? (e.g. Mirpur 10, Uttara)',
    to_ph: 'Destination? (e.g. Motijheel, Chattogram)',
    popular_routes: 'Popular Bus Routes',
    view_all: 'View All',
    calc_title: 'Smart Bus Fare & Half-Pass Calculator',
    calc_sub: 'Official BRTA per-kilometer fare calculation with 50% student half-pass discount'
  }
};

function t(key) {
  return (I18N[_lang] && I18N[_lang][key]) || I18N.bn[key] || key;
}

function applyLangUI() {
  const lbl = $('lang-label');
  if (lbl) lbl.textContent = _lang.toUpperCase();
  qsa('[data-i18n]').forEach(elNode => {
    const k = elNode.getAttribute('data-i18n');
    if (k) elNode.textContent = t(k);
  });
}

let el = {};
function cacheEl() {
  el = {
    splash: $('splash-screen'),
    app: $('app'),
    main: $('main-content'),
    userBtn: $('user-btn'),
    modal: $('modal-overlay'),
    mcont: $('modal-content'),
    mclose: $('modal-close'),
    auth: $('auth-modal'),
    aclose: $('auth-close'),
    aform: $('auth-form'),
    atabs: qsa('.auth-tab'),
    nameFg: $('name-fg'),
    toast: $('toast-container'),
    offline: $('offline-banner')
  };
}

function init() {
  cacheEl();
  applySavedTheme();
  applyLangUI();
  bindToggles();
  bindAuth();
  bindModal();
  bindNav();
  bindOnline();

  const seenSplash = sessionStorage.getItem('gbd_splash_seen');
  const delay = seenSplash ? 50 : 680;
  sessionStorage.setItem('gbd_splash_seen', '1');

  setTimeout(() => {
    if (el.splash) el.splash.classList.add('fade-out');
    setTimeout(() => {
      if (el.splash) el.splash.style.display = 'none';
      if (el.app) el.app.classList.remove('hidden');
      loadAll();
    }, seenSplash ? 50 : 320);
  }, delay);
}

function applySavedTheme() {
  const saved = localStorage.getItem('gbd_theme');
  if (saved === 'light') {
    document.body.classList.add('light-mode');
  }
  updateThemeIcon();
}

function updateThemeIcon() {
  const ico = qs('#theme-toggle i');
  if (!ico) return;
  ico.className = document.body.classList.contains('light-mode') ? 'fas fa-moon' : 'fas fa-sun';
}

function bindToggles() {
  $('theme-toggle')?.addEventListener('click', () => {
    document.body.classList.toggle('light-mode');
    localStorage.setItem('gbd_theme', document.body.classList.contains('light-mode') ? 'light' : 'dark');
    updateThemeIcon();
  });

  $('lang-toggle')?.addEventListener('click', () => {
    _lang = _lang === 'bn' ? 'en' : 'bn';
    localStorage.setItem('gbd_lang', _lang);
    applyLangUI();
    const activeNav = qs('.nav-item.active')?.dataset?.page || 'home';
    showPage(activeNav);
    showToast(_lang === 'bn' ? 'ভাষা বাংলায় পরিবর্তন করা হয়েছে' : 'Language switched to English', 'info', 2000);
  });

  $('notif-btn')?.addEventListener('click', async () => {
    await Promise.all([fetchAnns(), fetchNotifications()]);
    const allItems = [];
    const seenKeys = new Set();

    [..._cachedNotifs, ...anns].forEach(item => {
      const key = `${item.title || ''}::${item.message || ''}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        allItems.push(item);
      }
    });

    allItems.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    // Mark all currently loaded notifications as seen
    const seenIds = getSeenNotifIds();
    allItems.forEach(x => { if (x._id && !seenIds.includes(x._id)) seenIds.push(x._id); });
    localStorage.setItem('gbd_seen_notifs', JSON.stringify(seenIds.slice(-100)));
    updateNotifBadge();

    const list = allItems.length ? allItems.map(a => {
      const isUrgent = a.type === 'urgent' || a.type === 'emergency';
      return `<div style="padding:12px 0;border-bottom:1px solid var(--border)">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
          <div style="font-weight:700;font-size:13.5px;color:var(--text)">${a.title || 'বিজ্ঞপ্তি'}</div>
          ${isUrgent ? `<span style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:99px;background:var(--danger-soft);color:var(--danger)">জরুরি</span>` : ''}
        </div>
        <div style="font-size:12.5px;color:var(--text-muted);margin-top:3px">${a.message}</div>
        <div style="font-size:11px;color:var(--text-dim);margin-top:4px">${a.createdAt ? new Date(a.createdAt).toLocaleDateString('bn-BD', { hour: '2-digit', minute: '2-digit' }) : ''}</div>
      </div>`;
    }).join('') : '<div style="color:var(--text-muted);text-align:center;padding:24px">কোনো বিজ্ঞপ্তি বা নোটিফিকেশন নেই</div>';

    showModal(`<div class="detail-card"><h3 style="margin-bottom:10px;font-size:16px"><i class="fas fa-bell" style="color:var(--accent)"></i> বিজ্ঞপ্তি ও আপডেট (${allItems.length})</h3>${list}</div>`);
  });
}

function bindOnline() {
  window.addEventListener('online', () => {
    if (el.offline) el.offline.classList.add('hidden');
    showToast('আবার অনলাইনে ফিরে এসেছেন', 'success');
  });
  window.addEventListener('offline', () => {
    if (el.offline) el.offline.classList.remove('hidden');
  });
}

window.toggleStudentRegFields = function(checked) {
  const fields = $('student-doc-fields');
  if (fields) fields.style.display = checked ? 'block' : 'none';
};

window.handleDocFileUpload = function(e) {
  const file = e?.target?.files?.[0];
  const badge = $('doc-preview-badge');
  const nameEl = $('doc-preview-name');
  if (badge && nameEl) {
    if (file) {
      nameEl.textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
      badge.style.display = 'block';
    } else {
      badge.style.display = 'none';
    }
  }
};

function setAuthTab(tabName) {
  el.atabs?.forEach(x => x.classList.toggle('active', x.dataset.tab === tabName));
  const isReg = tabName === 'register';
  if (el.nameFg) el.nameFg.style.display = isReg ? 'block' : 'none';
  const stuBox = $('student-reg-box');
  if (stuBox) stuBox.style.display = isReg ? 'block' : 'none';
  const btn = el.aform?.querySelector('button[type="submit"] span');
  if (btn) btn.textContent = isReg ? 'রেজিস্টার করুন' : 'লগইন করুন';
}

function bindAuth() {
  el.userBtn?.addEventListener('click', () => user ? showPage('profile') : showAuth());
  el.aclose?.addEventListener('click', () => el.auth?.classList.remove('active'));
  el.auth?.addEventListener('click', e => { if (e.target === el.auth) el.auth.classList.remove('active'); });

  el.atabs?.forEach(tab => tab.addEventListener('click', () => setAuthTab(tab.dataset.tab)));

  el.aform?.addEventListener('submit', async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const isReg = qs('.auth-tab.active')?.dataset?.tab === 'register';

    if (isReg) {
      const isStudent = $('reg-is-student')?.checked || false;
      const institution = $('reg-institution')?.value?.trim() || '';
      const studentId = $('reg-student-id')?.value?.trim() || '';
      const department = $('reg-dept')?.value?.trim() || '';
      const docFile = $('reg-doc-file')?.files?.[0];

      if (isStudent && !institution) {
        return showToast('অনুগ্রহ করে শিক্ষাপ্রতিষ্ঠানের নাম লিখুন', 'warning');
      }

      let documentName = '';
      let documentData = '';
      if (docFile) {
        documentName = docFile.name;
        try {
          documentData = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => resolve('');
            reader.readAsDataURL(docFile);
          });
        } catch (err) {}
      }

      const body = {
        username: fd.get('username')?.trim(),
        name: fd.get('name')?.trim() || fd.get('username')?.trim(),
        password: fd.get('password'),
        isStudent,
        institution,
        studentId,
        department,
        documentName,
        documentData
      };

      try {
        const r = await fetch(`${API}/auth/register`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const d = await r.json();
        if (d.success) {
          localStorage.setItem('gbd_token', d.token);
          user = d.user;
          favs = d.user.favorites || [];
          updateUI();
          el.auth?.classList.remove('active');
          el.aform.reset();
          toggleStudentRegFields(false);
          const badge = $('doc-preview-badge');
          if (badge) badge.style.display = 'none';
          showPage('home');
          showToast(user.isStudent ? 'শিক্ষার্থী অ্যাকাউন্ট তৈরি হয়েছে! ৫০% হাফ পাস সক্রিয়।' : 'অ্যাকাউন্ট তৈরি সফল হয়েছে!', 'success', 4000);
        } else {
          showToast(d.message || 'রেজিস্ট্রেশন ব্যর্থ হয়েছে', 'error');
        }
      } catch (err) {
        showToast('সার্ভার কানেকশন ত্রুটি', 'error');
      }
    } else {
      const body = {
        username: fd.get('username')?.trim(),
        password: fd.get('password')
      };
      try {
        const r = await fetch(`${API}/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        const d = await r.json();
        if (d.success) {
          localStorage.setItem('gbd_token', d.token);
          user = d.user;
          favs = d.user.favorites || [];
          updateUI();
          el.auth?.classList.remove('active');
          el.aform.reset();
          showPage('home');
          showToast(user.role === 'admin' ? 'অ্যাডমিন লগইন সফল!' : 'লগইন সফল! স্বাগতম।', 'success');
        } else {
          showToast(d.message || 'ভুল ইউজারনেম বা পাসওয়ার্ড', 'error');
        }
      } catch (err) {
        showToast('সার্ভার কানেকশন ত্রুটি', 'error');
      }
    }
  });
}

function bindModal() {
  el.mclose?.addEventListener('click', () => el.modal?.classList.remove('active'));
  el.modal?.addEventListener('click', e => { if (e.target === el.modal) el.modal.classList.remove('active'); });
}

function bindNav() {
  qsa('.nav-item').forEach(b => b.addEventListener('click', () => showPage(b.dataset.page)));
}

function showAuth() {
  setAuthTab('login');
  el.auth?.classList.add('active');
}

function showAuthReg() {
  setAuthTab('register');
  el.auth?.classList.add('active');
}

async function loadAll() {
  await Promise.all([fetchRoutes(), fetchBuses(), fetchAnns(), fetchOperators()]);
  await checkAuth();
  if (user) await fetchNotifications();
  updateNotifBadge();
  showPage('home');
}

async function checkAuth() {
  const tk = localStorage.getItem('gbd_token');
  if (tk) await fetchUser(tk);
  else updateUI();
}

async function fetchUser(tk) {
  try {
    const r = await fetch(`${API}/auth/me`, { headers: { Authorization: `Bearer ${tk}` } });
    if (!r.ok) { localStorage.removeItem('gbd_token'); updateUI(); return; }
    const d = await r.json();
    if (d.success) {
      user = d.user;
      favs = d.user.favorites || [];
      updateUI();
    }
  } catch (e) {}
}

function showToast(msg, type = 'info', duration = 3200) {
  const c = el.toast || $('toast-container');
  if (!c) return;
  const icons = {
    success: 'fa-check-circle',
    error: 'fa-exclamation-circle',
    warning: 'fa-exclamation-triangle',
    info: 'fa-info-circle'
  };
  const toastEl = document.createElement('div');
  toastEl.className = `toast ${type}`;
  toastEl.innerHTML = `<i class="fas ${icons[type] || 'fa-info-circle'}"></i><span>${msg}</span><button class="toast-close" onclick="this.parentElement.remove()"><i class="fas fa-times"></i></button>`;
  c.appendChild(toastEl);
  setTimeout(() => {
    toastEl.style.animation = 'toastOut 0.25s ease forwards';
    setTimeout(() => toastEl.remove(), 250);
  }, duration);
}

function updateUI() {
  if (!el.userBtn) return;
  if (user) {
    el.userBtn.textContent = (user.name || user.username).charAt(0).toUpperCase();
  } else {
    el.userBtn.innerHTML = '<i class="fas fa-user"></i>';
  }
}

async function fetchRoutes() {
  try {
    const r = await fetch(`${API}/routes?popular=true`);
    const d = await r.json();
    if (d.success) routes = d.routes;
  } catch (e) { showToast('রুট লোড করতে সমস্যা হয়েছে', 'error'); }
}

async function fetchBuses() {
  try {
    const r = await fetch(`${API}/buses`);
    const d = await r.json();
    if (d.success) buses = d.buses;
  } catch (e) {}
}

function getSeenNotifIds() {
  try { return JSON.parse(localStorage.getItem('gbd_seen_notifs') || '[]'); }
  catch (e) { return []; }
}

function updateNotifBadge() {
  const badge = qs('.notification-badge');
  if (!badge) return;
  const seen = new Set(getSeenNotifIds());
  const combinedIds = new Set();
  [...anns, ..._cachedNotifs].forEach(x => { if (x?._id) combinedIds.add(x._id); });
  let unread = 0;
  combinedIds.forEach(id => { if (!seen.has(id)) unread++; });
  badge.textContent = unread;
  badge.classList.toggle('empty', unread === 0);
}

async function fetchAnns() {
  try {
    const r = await fetch(`${API}/announcements`);
    const d = await r.json();
    if (d.success) {
      anns = d.announcements;
      updateNotifBadge();
    }
  } catch (e) {}
}

async function fetchOperators() {
  try {
    const r = await fetch(`${API}/operators`);
    const d = await r.json();
    if (d.success) operators = d.operators;
  } catch (e) {}
}

function catLabel(c) {
  if (_lang === 'en') {
    return { dhaka_city: 'Dhaka City', intercity: 'Intercity', long_route: 'Long Route' }[c] || c;
  }
  return { dhaka_city: 'ঢাকা সিটি', intercity: 'ইন্টারসিটি', long_route: 'দূরপাল্লা' }[c] || c;
}

function getOperatorName(opId) {
  if (!opId) return '';
  const op = operators.find(o => o._id === opId);
  return op ? op.name : '';
}

function getRecentSearches() {
  try {
    return JSON.parse(localStorage.getItem('gbd_recent_searches') || '[]');
  } catch (e) { return []; }
}

function saveRecentSearch(from, to) {
  if (!from && !to) return;
  let list = getRecentSearches();
  list = list.filter(x => !(x.from === from && x.to === to));
  list.unshift({ from, to });
  if (list.length > 5) list = list.slice(0, 5);
  localStorage.setItem('gbd_recent_searches', JSON.stringify(list));
}

function renderRouteCardHtml(r) {
  const minFare = r.fareRange?.min || Math.max(10, Math.round(r.distance * 2.45));
  const maxFare = r.fareRange?.max || Math.round(minFare * 1.25);
  const halfPass = Math.max(5, Math.round(minFare * 0.5));
  const busCount = r.buses?.length || 0;
  const isFav = favs.includes(r._id);
  const trafficMap = {
    high: { label: _lang === 'en' ? 'Heavy Traffic' : 'বেশি জ্যাম', color: 'var(--danger)' },
    medium: { label: _lang === 'en' ? 'Moderate' : 'মাঝারি', color: 'var(--warn)' },
    low: { label: _lang === 'en' ? 'Normal' : 'স্বাভাবিক', color: 'var(--accent)' }
  };
  const tr = trafficMap[r.trafficStatus || 'low'] || trafficMap.low;

  return `
  <div class="route-card" onclick="showRoute('${r._id}')">
    <div class="route-top">
      <span class="route-name">${r.name}</span>
      <div style="display:flex;align-items:center;gap:6px">
        <span class="route-badge ${r.category}">${catLabel(r.category)}</span>
        <button onclick="event.stopPropagation();toggleFav('${r._id}',this)" title="পছন্দে যোগ করুন" style="border:none;background:none;cursor:pointer;color:${isFav ? 'var(--danger)' : 'var(--text-dim)'};font-size:14px;padding:2px 4px">
          <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
        </button>
      </div>
    </div>
    <div class="route-path">
      <span class="dot green"></span><span class="label">${r.from}</span>
      <span class="line"></span>
      <span class="dot red"></span><span class="label">${r.to}</span>
    </div>
    <div class="route-meta">
      <div class="route-meta-items">
        <span><i class="fas fa-road"></i> ${r.distance} কি.মি</span>
        <span><i class="fas fa-clock"></i> ${r.estimatedTime} মি.</span>
        <span><i class="fas fa-bus"></i> ${busCount}টি বাস</span>
        <span style="color:${tr.color}"><i class="fas fa-circle" style="font-size:7px"></i> ${tr.label}</span>
      </div>
      <div class="fare-pill-row">
        <span class="fare-regular-tag">৳${minFare}${maxFare > minFare ? '-' + maxFare : ''}</span>
        <span class="fare-student-tag">হাফ পাস ৳${halfPass}</span>
      </div>
    </div>
  </div>`;
}

function renderRoutes(list, container) {
  const c = container || $('popular-routes');
  if (!c) return;
  if (!list || !list.length) {
    c.innerHTML = `<div class="surface-card" style="text-align:center;color:var(--text-muted);padding:28px">কোনো রুট পাওয়া যায়নি</div>`;
    return;
  }
  c.innerHTML = list.map(renderRouteCardHtml).join('');
}

// ================ CARTOON TRANSIT ILLUSTRATION ================
function renderTransitCartoonScene() {
  return `
  <section class="transit-scene-card" aria-label="Animated Dhaka Bus & Passengers Scene">
    <svg class="transit-scene-svg" viewBox="0 0 920 215" fill="none" xmlns="http://www.w3.org/2000/svg">
      <!-- Sky Sun/Glow -->
      <circle cx="820" cy="46" r="24" fill="#fbbf24" opacity="0.85"/>
      <circle cx="820" cy="46" r="36" fill="#fbbf24" opacity="0.18"/>

      <!-- Drifting Cartoon Clouds & Flying Birds -->
      <g class="anim-cloud-1" opacity="0.65">
        <path d="M120 50 C120 38 134 32 145 37 C151 25 170 25 176 37 C188 35 198 44 196 54 L120 54 Z" fill="#94a3b8"/>
      </g>
      <g class="anim-cloud-2" opacity="0.5">
        <path d="M560 40 C560 30 572 25 581 29 C586 19 603 19 608 29 C618 27 626 35 624 44 L560 44 Z" fill="#94a3b8"/>
      </g>
      <g class="anim-bird" opacity="0.7" stroke="#64748b" stroke-width="1.8" stroke-linecap="round" fill="none">
        <path d="M290 36 Q295 30 300 36 Q305 30 310 36"/>
        <path d="M318 46 Q322 41 326 46 Q330 41 334 46"/>
      </g>

      <!-- Dhaka City Skyline Silhouette -->
      <g opacity="0.22" fill="#64748b">
        <rect x="28" y="88" width="38" height="72" rx="3"/>
        <rect x="74" y="64" width="46" height="96" rx="3"/>
        <rect x="130" y="96" width="34" height="64" rx="3"/>
        <rect x="275" y="76" width="44" height="84" rx="3"/>
        <rect x="328" y="54" width="52" height="106" rx="3"/>
        <rect x="390" y="84" width="36" height="76" rx="3"/>
        <rect x="590" y="72" width="48" height="88" rx="3"/>
        <rect x="646" y="58" width="56" height="102" rx="3"/>
        <rect x="712" y="90" width="40" height="70" rx="3"/>
        <rect x="835" y="78" width="48" height="82" rx="3"/>
      </g>

      <!-- Swaying Trees -->
      <g class="anim-tree-sway">
        <rect x="196" y="128" width="7" height="32" rx="3" fill="#78350f"/>
        <circle cx="199" cy="116" r="19" fill="#10b981"/>
        <circle cx="187" cy="123" r="13" fill="#059669"/>
        <circle cx="211" cy="123" r="13" fill="#059669"/>
      </g>
      <g class="anim-tree-sway" style="animation-delay:-1.5s">
        <rect x="780" y="130" width="7" height="30" rx="3" fill="#78350f"/>
        <circle cx="783" cy="118" r="18" fill="#10b981"/>
        <circle cx="772" cy="125" r="12" fill="#059669"/>
        <circle cx="794" cy="125" r="12" fill="#059669"/>
      </g>

      <!-- Bus Stop Shelter -->
      <g>
        <!-- Shelter Roof & Pillars -->
        <rect x="448" y="92" width="112" height="8" rx="4" fill="#0ea5e9"/>
        <rect x="456" y="100" width="5" height="60" fill="#64748b"/>
        <rect x="546" y="100" width="5" height="60" fill="#64748b"/>
        <!-- Glass Back Panel -->
        <rect x="461" y="102" width="85" height="44" fill="#38bdf8" opacity="0.16"/>
        <!-- Bench -->
        <rect x="468" y="142" width="70" height="5" rx="2" fill="#f59e0b"/>
        <rect x="474" y="147" width="4" height="13" fill="#64748b"/>
        <rect x="528" y="147" width="4" height="13" fill="#64748b"/>
        <!-- Bus Stop Sign Pole -->
        <rect x="570" y="88" width="4" height="72" fill="#94a3b8"/>
        <rect x="556" y="76" width="32" height="18" rx="4" fill="#10b981"/>
        <text x="572" y="88" text-anchor="middle" fill="#ffffff" font-size="7.5" font-weight="bold" font-family="sans-serif">BUS</text>
      </g>

      <!-- Cartoon Person 1: Student with Backpack & Waving Arm -->
      <g class="anim-person-1">
        <!-- Backpack -->
        <rect x="480" y="122" width="9" height="16" rx="4" fill="#f59e0b"/>
        <!-- Legs -->
        <rect x="487" y="142" width="4" height="18" rx="2" fill="#1e293b"/>
        <rect x="493" y="142" width="4" height="18" rx="2" fill="#1e293b"/>
        <!-- Torso -->
        <rect x="485" y="121" width="14" height="22" rx="5" fill="#0ea5e9"/>
        <!-- Waving Arm -->
        <g class="anim-wave-arm">
          <rect x="498" y="114" width="4" height="14" rx="2" fill="#fcd34d" transform="rotate(25 498 124)"/>
        </g>
        <!-- Head -->
        <circle cx="492" cy="112" r="7.5" fill="#fcd34d"/>
        <!-- Hair -->
        <path d="M484 111 C484 103 500 103 500 111 C496 108 488 108 484 111 Z" fill="#1e293b"/>
        <!-- Smile -->
        <path d="M489 114 Q492 117 495 114" stroke="#1e293b" stroke-width="1.2" fill="none" stroke-linecap="round"/>
      </g>

      <!-- Speech Bubble over Student -->
      <g class="anim-bubble-pop">
        <rect x="462" y="70" width="66" height="20" rx="10" fill="#ffffff" stroke="#10b981" stroke-width="1.5"/>
        <text x="495" y="83" text-anchor="middle" fill="#0f172a" font-size="8.5" font-weight="bold" font-family="sans-serif">বাস আসছে!</text>
      </g>

      <!-- Cartoon Person 2: Commuter Lady -->
      <g class="anim-person-2">
        <!-- Legs -->
        <rect x="515" y="144" width="4" height="16" rx="2" fill="#334155"/>
        <rect x="521" y="144" width="4" height="16" rx="2" fill="#334155"/>
        <!-- Dress / Kurta -->
        <path d="M512 122 L528 122 L531 146 L509 146 Z" fill="#ec4899"/>
        <!-- Handbag -->
        <rect x="526" y="133" width="7" height="8" rx="2" fill="#fbbf24"/>
        <!-- Head & Scarf -->
        <circle cx="520" cy="113" r="7" fill="#fcd34d"/>
        <path d="M513 113 C513 104 527 104 527 113 C527 119 525 122 520 122 C515 122 513 119 513 113 Z" fill="#14b8a6" opacity="0.85"/>
        <circle cx="520" cy="113" r="5" fill="#fcd34d"/>
      </g>

      <!-- Cartoon Person 3: Walking Passenger -->
      <g class="anim-person-3">
        <rect x="380" y="142" width="4" height="18" rx="2" fill="#1e293b" transform="rotate(10 380 142)"/>
        <rect x="386" y="142" width="4" height="18" rx="2" fill="#334155" transform="rotate(-10 386 142)"/>
        <rect x="377" y="121" width="14" height="22" rx="5" fill="#10b981"/>
        <circle cx="384" cy="112" r="7" fill="#fcd34d"/>
        <path d="M377 110 C378 103 390 103 391 110 Z" fill="#0f172a"/>
      </g>

      <!-- Sidewalk & Road -->
      <rect x="0" y="158" width="920" height="8" fill="#475569"/>
      <rect x="0" y="166" width="920" height="49" fill="#1e293b"/>
      <line x1="0" y1="191" x2="920" y2="191" stroke="#fbbf24" stroke-width="3" stroke-dasharray="24 24" class="anim-road-dash"/>

      <!-- Animated Cartoon Bus -->
      <g class="anim-bus-group">
        <g class="anim-bus-body">
          <!-- Shadow -->
          <ellipse cx="115" cy="178" rx="108" ry="6" fill="#000000" opacity="0.28"/>

          <!-- Headlight Glow -->
          <polygon points="218,144 268,132 268,162 218,154" fill="#fde047" opacity="0.22"/>

          <!-- Bus Main Body (Bangladesh Green & Red Accent) -->
          <rect x="12" y="88" width="206" height="78" rx="14" fill="#10b981"/>
          <!-- Roof AC Unit -->
          <rect x="58" y="80" width="90" height="9" rx="4" fill="#cbd5e1"/>
          <!-- Red Heritage Stripe -->
          <rect x="12" y="136" width="206" height="10" fill="#ef4444"/>
          <!-- Front Bumper -->
          <rect x="206" y="150" width="16" height="12" rx="4" fill="#334155"/>
          <rect x="8" y="150" width="12" height="12" rx="3" fill="#334155"/>

          <!-- Bus Windows with Cartoon Passengers Inside -->
          <rect x="24" y="98" width="32" height="28" rx="5" fill="#e0f2fe"/>
          <circle cx="40" cy="115" r="5.5" fill="#fcd34d"/>
          <path d="M33 126 C33 120 47 120 47 126 Z" fill="#6366f1"/>

          <rect x="64" y="98" width="32" height="28" rx="5" fill="#e0f2fe"/>
          <circle cx="80" cy="115" r="5.5" fill="#fcd34d"/>
          <path d="M73 126 C73 120 87 120 87 126 Z" fill="#ec4899"/>

          <rect x="104" y="98" width="32" height="28" rx="5" fill="#e0f2fe"/>
          <circle cx="120" cy="115" r="5.5" fill="#fcd34d"/>
          <path d="M113 126 C113 120 127 120 127 126 Z" fill="#0ea5e9"/>

          <rect x="144" y="98" width="26" height="28" rx="5" fill="#e0f2fe"/>

          <!-- Windshield & Driver -->
          <path d="M178 96 L206 96 C212 96 216 102 216 110 L216 128 L178 128 Z" fill="#bae6fd"/>
          <circle cx="195" cy="115" r="5.5" fill="#fcd34d"/>
          <path d="M188 128 C188 121 202 121 202 128 Z" fill="#1e293b"/>

          <!-- Destination LED Sign -->
          <rect x="178" y="90" width="32" height="7" rx="2" fill="#0f172a"/>
          <text x="194" y="95.5" text-anchor="middle" fill="#34d399" font-size="5" font-weight="bold" font-family="sans-serif">DHAKA</text>

          <!-- Headlight & Taillight -->
          <circle cx="215" cy="149" r="4.5" fill="#fef08a"/>
          <rect x="11" y="144" width="4" height="8" rx="1" fill="#fca5a5"/>
        </g>

        <!-- Rotating Front & Rear Wheels -->
        <g class="anim-wheel">
          <circle cx="56" cy="166" r="15" fill="#0f172a"/>
          <circle cx="56" cy="166" r="8" fill="#94a3b8"/>
          <line x1="56" y1="158" x2="56" y2="174" stroke="#334155" stroke-width="2"/>
          <line x1="48" y1="166" x2="64" y2="166" stroke="#334155" stroke-width="2"/>
        </g>
        <g class="anim-wheel">
          <circle cx="174" cy="166" r="15" fill="#0f172a"/>
          <circle cx="174" cy="166" r="8" fill="#94a3b8"/>
          <line x1="174" y1="158" x2="174" y2="174" stroke="#334155" stroke-width="2"/>
          <line x1="166" y1="166" x2="182" y2="166" stroke="#334155" stroke-width="2"/>
        </g>
      </g>
    </svg>
    <div class="scene-caption-bar">
      <span><i class="fas fa-bus" style="color:var(--accent)"></i> ঢাকা সিটি ও আন্তঃজেলা স্মার্ট বাস নেটওয়ার্ক — রিয়েলটাইম রুট ও ভাড়া</span>
      <span style="color:var(--accent);font-weight:700">শিক্ষার্থী ৫০% হাফ পাস সাপোর্টেড</span>
    </div>
  </section>`;
}

// ================ LANDING PAGE ================
function showLanding() {
  cacheEl();
  const samplePopular = routes.slice(0, 6);
  const recent = getRecentSearches();
  const hour = new Date().getHours();
  const isPeak = (hour >= 8 && hour <= 10) || (hour >= 17 && hour <= 20);

  el.main.innerHTML = `
  <div class="portal-wrapper page-enter">
    ${renderTransitCartoonScene()}

    <section class="hero-split" id="search-anchor">
      <div>
        <div class="hero-badge">
          <span class="badge-dot"></span>
          <span>${t('hero_badge')}</span>
        </div>
        <h1 class="hero-title">${t('hero_title_1')} — <span class="accent">${t('hero_title_2')}</span></h1>
        <p class="hero-subtitle">${t('hero_sub')}</p>

        <div class="surface-card">
          <div class="hero-cat-tabs">
            <button class="hero-cat-btn ${_heroCategoryFilter === 'all' ? 'active' : ''}" onclick="filterHeroCategory('all', this)">সকল রুট</button>
            <button class="hero-cat-btn ${_heroCategoryFilter === 'dhaka_city' ? 'active' : ''}" onclick="filterHeroCategory('dhaka_city', this)">ঢাকা সিটি</button>
            <button class="hero-cat-btn ${_heroCategoryFilter === 'intercity' ? 'active' : ''}" onclick="filterHeroCategory('intercity', this)">ইন্টারসিটি</button>
            <button class="hero-cat-btn ${_heroCategoryFilter === 'long_route' ? 'active' : ''}" onclick="filterHeroCategory('long_route', this)">দূরপাল্লা</button>
          </div>

          <div class="search-row-grid">
            <div class="input-wrap">
              <i class="fas fa-map-marker-alt from-icon"></i>
              <input type="text" id="hero-from" class="text-input" placeholder="${t('from_ph')}" autocomplete="off">
            </div>
            <button class="swap-btn" onclick="swapLandingSearch()" title="স্থান অদলবদল করুন"><i class="fas fa-exchange-alt"></i></button>
            <div class="input-wrap">
              <i class="fas fa-flag-checkered to-icon"></i>
              <input type="text" id="hero-to" class="text-input" placeholder="${t('to_ph')}" autocomplete="off">
            </div>
            <button class="btn-primary" onclick="executeLandingSearch()">
              <i class="fas fa-search"></i> <span>${t('search_btn')}</span>
            </button>
          </div>

          <div class="shortcut-strip">
            <span class="shortcut-label">জনপ্রিয়:</span>
            <span class="shortcut-pill" onclick="setLandingSearch('মিরপুর ১০', 'মতিঝিল')">মিরপুর ১০ ⇄ মতিঝিল</span>
            <span class="shortcut-pill" onclick="setLandingSearch('উত্তরা', 'মতিঝিল')">উত্তরা ⇄ মতিঝিল</span>
            <span class="shortcut-pill" onclick="setLandingSearch('ঢাকা', 'চট্টগ্রাম')">ঢাকা ⇄ চট্টগ্রাম</span>
            <span class="shortcut-pill" onclick="setLandingSearch('ঢাকা', 'সিলেট')">ঢাকা ⇄ সিলেট</span>
            <span class="shortcut-pill" onclick="setLandingSearch('গাবতলী', 'সাভার')">গাবতলী ⇄ সাভার</span>
            ${recent.map(rc => `<span class="shortcut-pill" style="border-color:var(--accent-2)" onclick="setLandingSearch('${rc.from}','${rc.to}')"><i class="fas fa-history" style="font-size:10px"></i> ${rc.from} → ${rc.to}</span>`).join('')}
          </div>
        </div>
      </div>

      <aside class="snapshot-card">
        <div class="snapshot-head">
          <h3>লাইভ ট্রানজিট সারসংক্ষেপ</h3>
          <span class="live-tag"><span class="live-dot"></span> ${isPeak ? 'পিক আওয়ার' : 'স্বাভাবিক সময়'}</span>
        </div>

        <div class="mini-stats-grid">
          <div class="mini-stat">
            <div class="val">${routes.length || '১৫৪+'}</div>
            <div class="lbl">সক্রিয় বাস রুট</div>
          </div>
          <div class="mini-stat">
            <div class="val">${buses.length || '৭৭৯+'}</div>
            <div class="lbl">নিবন্ধিত বাস সার্ভিস</div>
          </div>
          <div class="mini-stat">
            <div class="val">${operators.length || '৪৬'}টি</div>
            <div class="lbl">পরিবহন অপারেটর</div>
          </div>
          <div class="mini-stat">
            <div class="val" style="color:var(--accent)">৫০%</div>
            <div class="lbl">শিক্ষার্থী হাফ পাস</div>
          </div>
        </div>

        <div class="demo-access-box">
          <div class="demo-access-title"><i class="fas fa-bolt" style="color:var(--accent)"></i> ১-ক্লিক ডেমো প্রিভিউ</div>
          <div class="demo-access-btns">
            <button class="demo-chip" onclick="directDemoLogin('user')"><i class="fas fa-user"></i> সাধারণ যাত্রী</button>
            <button class="demo-chip" onclick="directDemoLogin('student')"><i class="fas fa-graduation-cap"></i> শিক্ষার্থী</button>
            <button class="demo-chip" onclick="directDemoLogin('admin')"><i class="fas fa-shield-alt"></i> অ্যাডমিন</button>
          </div>
        </div>

        <button class="btn-secondary" style="width:100%" onclick="showAuth()">
          <i class="fas fa-sign-in-alt"></i> নিজস্ব অ্যাকাউন্টে লগইন / রেজিস্টার
        </button>
      </aside>
    </section>

    <section id="hero-search-results">
      <div class="section-header">
        <h2>${t('popular_routes')}</h2>
        <button class="link-btn" onclick="showPage('routes')">${t('view_all')} (${routes.length}) <i class="fas fa-arrow-right"></i></button>
      </div>
      <div class="routes-grid" id="hero-results-list">
        ${samplePopular.map(renderRouteCardHtml).join('')}
      </div>
    </section>

    <section class="surface-card" id="calc-anchor">
      <div class="section-header" style="margin-bottom:18px">
        <div>
          <h2>${t('calc_title')}</h2>
          <p style="font-size:13px;color:var(--text-muted)">${t('calc_sub')}</p>
        </div>
      </div>

      <div class="calc-split">
        <div>
          <div class="fg">
            <label>ভ্রমণের দূরত্ব (কিলোমিটার)</label>
            <input type="number" id="landing-calc-dist" class="text-input" value="15" min="1" oninput="calcLandingFare()">
          </div>
          <div class="fg-grid-2">
            <div class="fg">
              <label>রুটের ধরন</label>
              <select id="landing-calc-cat" class="select-input" onchange="calcLandingFare()">
                <option value="dhaka_city">ঢাকা/চট্টগ্রাম সিটি (৳২.৪৫/কি.মি)</option>
                <option value="dtca">ডিটিসিএ এলাকা (৳২.৪০/কি.মি)</option>
                <option value="intercity">ইন্টারসিটি (৳২.১৫/কি.মি)</option>
                <option value="long_route">দূরপাল্লা (৳২.১৫/কি.মি)</option>
              </select>
            </div>
            <div class="fg">
              <label>বাসের ধরন</label>
              <select id="landing-calc-type" class="select-input" onchange="calcLandingFare()">
                <option value="non_ac">নন-এসি সাধারণ</option>
                <option value="ac">এসি কোচ (+৬০%)</option>
                <option value="sleeper">স্লিপার কোচ (+১১০%)</option>
              </select>
            </div>
          </div>
          <div class="student-toggle-box">
            <div>
              <h4>শিক্ষার্থী হাফ পাস (৫০% ছাড়)</h4>
              <p>সরকারি প্রজ্ঞাপন অনুযায়ী বৈধ আইডি কার্ডধারীদের জন্য</p>
            </div>
            <label class="switch-ui">
              <input type="checkbox" id="landing-student-toggle" onchange="calcLandingFare()">
              <span class="slider-round"></span>
            </label>
          </div>
        </div>

        <div class="calc-result-card">
          <div style="font-size:12px;font-weight:700;color:var(--text-muted)">আনুমানিক যাত্রী ভাড়া</div>
          <div class="result-big-price" id="calc-preview-price">৳৩৭</div>
          <div id="calc-student-saving-container" style="display:none">
            <span class="student-saving-badge"><i class="fas fa-check-circle"></i> শিক্ষার্থী সাশ্রয়: <strong id="calc-saved-amount">৳১৯</strong></span>
          </div>
          <div class="breakdown-grid">
            <div><strong>বেস রেট:</strong> <span id="calc-preview-rate">৳২.৪৫</span>/কি.মি</div>
            <div><strong>সর্বনিম্ন:</strong> ৳১০ (হাফ ৳৫)</div>
            <div><strong>দূরত্ব চার্জ:</strong> <span id="calc-preview-dist-charge">৳৩৭</span></div>
            <div><strong>সময়:</strong> <span id="calc-peak-status">স্বাভাবিক</span></div>
          </div>
        </div>
      </div>
    </section>

    <section>
      <div class="section-header">
        <h3>জনপ্রিয় পরিবহন অপারেটর</h3>
        <button class="link-btn" onclick="showPage('buses')">সকল বাস দেখুন <i class="fas fa-arrow-right"></i></button>
      </div>
      <div class="operators-grid">
        ${renderOperatorChips()}
      </div>
    </section>

    <section class="brta-notice">
      <i class="fas fa-shield-alt"></i>
      <div>
        <h3>সরকারি বিআরটিএ ভাড়া নীতিমালা</h3>
        <p>ঢাকা ও চট্টগ্রাম মহানগরীতে ডিজেল চালিত বাসে প্রতি কি.মি ভাড়া ২.৪৫ টাকা (সর্বনিম্ন ১০ টাকা) এবং দূরপাল্লায় ২.১৫ টাকা। শিক্ষার্থীদের জন্য বৈধ পরিচয়পত্র প্রদর্শনে ৫০% হাফ পাস প্রযোজ্য। অতিরিক্ত ভাড়া আদায়ে ১৬১০৭ নম্বরে অভিযোগ করুন।</p>
      </div>
    </section>

    <footer class="portal-footer">
      <p>© ২০২৬ গন্তব্য BD — স্মার্ট বাস রুট ও ভাড়া ডিরেক্টরি | Developed by Sams Alif</p>
    </footer>
  </div>`;

  bindHeroAutocomplete();
  calcLandingFare();
}

function bindHeroAutocomplete() {
  const fIn = $('hero-from');
  const tIn = $('hero-to');
  if (fIn) {
    fIn.addEventListener('input', debounce(e => acSuggest(e, 'from'), 180));
    fIn.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        if (tIn && !tIn.value) tIn.focus();
        else executeLandingSearch();
      }
    });
  }
  if (tIn) {
    tIn.addEventListener('input', debounce(e => acSuggest(e, 'to'), 180));
    tIn.addEventListener('keydown', e => { if (e.key === 'Enter') executeLandingSearch(); });
  }
}

function renderOperatorChips() {
  const defaultOps = [
    'গ্রীন লাইন পরিবহন', 'সোহাগ পরিবহন', 'হানিফ এন্টারপ্রাইজ', 'শ্যামলী এন আর ট্রাভেলস',
    'এনা ট্রান্সপোর্ট', 'দেশ ট্রাভেলস', 'তুরাগ পরিবহন', 'বিকাশ পরিবহন',
    'বিহঙ্গ পরিবহন', 'প্রজাপতি পরিবহন', 'শিকড় পরিবহন', 'রাইদা এন্টারপ্রাইজ',
    'লাব্বাইক পরিবহন', 'স্বাধীন এক্সপ্রেস', 'আল-মক্কা পরিবহন', 'দিশারী পরিবহন'
  ];
  const list = operators.length ? operators.map(o => o.name) : defaultOps;
  return list.slice(0, 18).map(name =>
    `<button class="operator-chip" onclick="searchByOperator('${name}')"><i class="fas fa-bus" style="color:var(--accent)"></i> ${name}</button>`
  ).join('');
}

window.searchByOperator = function(name) {
  showPage('buses');
  setTimeout(() => {
    const input = $('bus-search');
    if (input) {
      input.value = name;
      applyBusFilters();
    }
  }, 60);
};

window.filterHeroCategory = function(cat, btn) {
  _heroCategoryFilter = cat;
  qsa('.hero-cat-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  executeLandingSearch();
};

window.swapLandingSearch = function() {
  const f = $('hero-from');
  const tIn = $('hero-to');
  if (f && tIn) {
    [f.value, tIn.value] = [tIn.value, f.value];
    if (f.value || tIn.value) executeLandingSearch();
  }
};

window.setLandingSearch = function(from, to) {
  const f = $('hero-from');
  const tIn = $('hero-to');
  if (f && tIn) {
    f.value = from;
    tIn.value = to;
    executeLandingSearch();
    $('search-anchor')?.scrollIntoView({ behavior: 'smooth' });
  }
};

window.executeLandingSearch = async function() {
  const fromVal = $('hero-from')?.value?.trim();
  const toVal = $('hero-to')?.value?.trim();
  const resContainer = $('hero-results-list') || $('dash-search-results');
  if (!resContainer) return;

  if (!fromVal && !toVal) {
    let filtered = routes;
    if (_heroCategoryFilter !== 'all') {
      filtered = routes.filter(r => r.category === _heroCategoryFilter);
    }
    resContainer.innerHTML = filtered.slice(0, 8).map(renderRouteCardHtml).join('');
    return;
  }

  if (fromVal && toVal) {
    saveRecentSearch(fromVal, toVal);
    if (user) {
      const tk = localStorage.getItem('gbd_token');
      fetch(`${API}/users/search-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
        body: JSON.stringify({ from: fromVal, to: toVal })
      }).catch(() => {});
    }
  }

  resContainer.innerHTML = `<div class="surface-card" style="grid-column:1/-1;text-align:center;padding:28px;color:var(--accent)"><i class="fas fa-spinner fa-spin fa-lg"></i> <span style="margin-left:8px">রুট খোঁজা হচ্ছে...</span></div>`;

  try {
    let searchUrl = '';
    if (fromVal && toVal) {
      searchUrl = `${API}/routes/search/from/${encodeURIComponent(fromVal)}/to/${encodeURIComponent(toVal)}`;
    } else {
      searchUrl = `${API}/routes?search=${encodeURIComponent(fromVal || toVal)}`;
    }

    const r = await fetch(searchUrl);
    const d = await r.json();

    if (d.success) {
      let matched = d.routes || [];
      if (_heroCategoryFilter !== 'all') {
        matched = matched.filter(rt => rt.category === _heroCategoryFilter);
      }
      if (matched.length > 0) {
        resContainer.innerHTML = matched.map(renderRouteCardHtml).join('');
        showToast(`${matched.length}টি রুট পাওয়া গেছে`, 'success');
      } else if (d.transits && d.transits.length > 0) {
        resContainer.innerHTML = `
        <div class="surface-card" style="grid-column:1/-1;border-color:var(--warn)">
          <h4 style="color:var(--warn);margin-bottom:10px;font-size:15px"><i class="fas fa-exchange-alt"></i> সরাসরি রুট নেই — ট্রানজিট সংযোগ দেখুন</h4>
          ${d.transits.map(tr => `
            <div style="background:var(--surface-2);border:1px solid var(--border);padding:12px;border-radius:12px;margin-bottom:8px;font-size:13px">
              <div><strong>১ম বাস:</strong> ${tr.firstRoute.name} (${tr.firstRoute.from} → ${tr.firstRoute.to})</div>
              <div style="color:var(--accent);margin:5px 0;font-weight:700"><i class="fas fa-arrow-down"></i> ${tr.interchangeStop} স্টপেজে নামুন</div>
              <div><strong>২য় বাস:</strong> ${tr.secondRoute.name} (${tr.secondRoute.from} → ${tr.secondRoute.to})</div>
              <div style="margin-top:6px;font-size:12px;color:var(--text-muted)">মোট দূরত্ব: ${tr.totalDistance} কি.মি | আনুমানিক সময়: ${tr.totalTime} মিনিট</div>
            </div>`).join('')}
        </div>`;
        showToast('ট্রানজিট সংযোগ পাওয়া গেছে', 'info');
      } else {
        resContainer.innerHTML = `
        <div class="surface-card" style="grid-column:1/-1;text-align:center;padding:30px">
          <i class="fas fa-search-location" style="font-size:32px;color:var(--text-dim);margin-bottom:10px"></i>
          <h4 style="margin-bottom:4px">কোনো সরাসরি রুট পাওয়া যায়নি</h4>
          <p style="font-size:13px;color:var(--text-muted)">বানান পরীক্ষা করুন অথবা কাছাকাছি প্রধান স্টপেজের নাম দিন</p>
        </div>`;
        showToast('কোনো রুট পাওয়া যায়নি', 'warning');
      }
    }
  } catch (e) {
    resContainer.innerHTML = `<div class="surface-card" style="grid-column:1/-1;text-align:center;color:var(--danger)">অনুসন্ধানে সমস্যা হয়েছে</div>`;
  }
};

window.calcLandingFare = async function() {
  const dist = parseFloat($('landing-calc-dist')?.value) || 15;
  const cat = $('landing-calc-cat')?.value || 'dhaka_city';
  const type = $('landing-calc-type')?.value || 'non_ac';
  const isStudent = $('landing-student-toggle')?.checked || false;

  try {
    const r = await fetch(`${API}/fares/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ distance: dist, category: cat, busType: type, isStudent })
    });
    const d = await r.json();
    if (d.success) {
      const priceEl = $('calc-preview-price');
      if (priceEl) {
        priceEl.textContent = `৳${d.fare}`;
        priceEl.classList.remove('fare-pop');
        void priceEl.offsetWidth;
        priceEl.classList.add('fare-pop');
      }
      if ($('calc-preview-rate')) $('calc-preview-rate').textContent = `৳${d.breakdown.baseRate}`;
      if ($('calc-preview-dist-charge')) $('calc-preview-dist-charge').textContent = `৳${d.breakdown.distanceCharge}`;
      if ($('calc-peak-status')) {
        $('calc-peak-status').textContent = d.isPeakHour ? 'পিক আওয়ার (+১৫%)' : 'স্বাভাবিক';
        $('calc-peak-status').style.color = d.isPeakHour ? 'var(--warn)' : 'var(--accent)';
      }
      const saveBox = $('calc-student-saving-container');
      const saveAmt = $('calc-saved-amount');
      if (isStudent && d.studentDiscount > 0) {
        if (saveBox) saveBox.style.display = 'block';
        if (saveAmt) saveAmt.textContent = `৳${d.studentDiscount}`;
      } else if (saveBox) {
        saveBox.style.display = 'none';
      }
    }
  } catch (e) {}
};

window.directDemoLogin = async function(role) {
  let username = 'user', password = 'user123';
  if (role === 'admin') { username = 'ADMIN'; password = 'admin123'; }
  else if (role === 'student') { username = 'student'; password = 'student123'; }

  try {
    const r = await fetch(`${API}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const d = await r.json();
    if (d.success) {
      localStorage.setItem('gbd_token', d.token);
      user = d.user;
      favs = d.user.favorites || [];
      updateUI();
      el.auth?.classList.remove('active');
      showPage('home');
      showToast(user.isStudent ? 'শিক্ষার্থী ডেমো অ্যাকাউন্টে স্বাগতম!' : (user.role === 'admin' ? 'অ্যাডমিন প্যানেলে স্বাগতম!' : 'সাধারণ যাত্রী ড্যাশবোর্ডে স্বাগতম!'), 'success');
    } else {
      showToast(d.message || 'লগইন ব্যর্থ হয়েছে', 'error');
    }
  } catch (e) {
    showToast('সার্ভার কানেকশন ত্রুটি', 'error');
  }
};

// ================ LOGGED-IN DASHBOARD ================
function getTripLogKey() {
  return `gbd_trips_${user?.username || 'guest'}`;
}

function getUserTrips() {
  try {
    return JSON.parse(localStorage.getItem(getTripLogKey()) || '[]');
  } catch (e) { return []; }
}

window.logCommuteTrip = function(from, to, dist, regularFare) {
  const trips = getUserTrips();
  const isStu = Boolean(user?.isStudent);
  const paid = isStu ? Math.max(5, Math.round(regularFare * 0.5)) : regularFare;
  const saved = isStu ? Math.max(0, regularFare - paid) : 0;
  trips.unshift({ from, to, dist, regularFare, paid, saved, date: new Date().toISOString() });
  if (trips.length > 100) trips.length = 100;
  localStorage.setItem(getTripLogKey(), JSON.stringify(trips));
  showToast(`${from} → ${to} ট্রিপ লগ হয়েছে (ভাড়া ৳${paid})`, 'success');
  showDashboard();
};

window.clearUserTrips = function() {
  localStorage.removeItem(getTripLogKey());
  showToast('ট্রিপ হিস্ট্রি রিসেট করা হয়েছে', 'info');
  showDashboard();
};

async function fetchNotifications() {
  const tk = localStorage.getItem('gbd_token');
  if (!tk) return;
  try {
    const r = await fetch(`${API}/users/notifications`, { headers: { Authorization: `Bearer ${tk}` } });
    const d = await r.json();
    if (d.success) _cachedNotifs = d.notifications;
  } catch (e) {}
}

function renderRoleCartoonBanner(role) {
  if (role === 'admin') {
    return `
    <div class="role-hero-banner admin">
      <div class="role-hero-copy">
        <span class="pass-seal" style="background:var(--warn-soft);color:var(--warn);margin-bottom:8px;display:inline-block">অ্যাডমিন কন্ট্রোল সেন্টার</span>
        <h2>গন্তব্য BD ফ্লিট ও রুট মনিটর</h2>
        <p>রুট, বাস, ট্রাফিক আপডেট এবং জরুরি বিজ্ঞপ্তি রিয়েলটাইমে পরিচালনা করুন</p>
      </div>
      <svg class="role-hero-svg" viewBox="0 0 200 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <circle cx="155" cy="36" r="24" stroke="#f59e0b" stroke-width="1.5" opacity="0.35" class="anim-radar-ring"/>
        <circle cx="155" cy="36" r="14" stroke="#f59e0b" stroke-width="1.5" opacity="0.5" class="anim-radar-ring" style="animation-delay:0.8s"/>
        <circle cx="155" cy="36" r="5" fill="#f59e0b"/>
        <line x1="18" y1="84" x2="188" y2="84" stroke="#64748b" stroke-width="3" stroke-dasharray="10 8" class="anim-road-dash"/>
        <g class="anim-mini-bus">
          <rect x="28" y="48" width="76" height="28" rx="7" fill="#f59e0b"/>
          <rect x="34" y="54" width="14" height="10" rx="2" fill="#fef3c7"/>
          <rect x="52" y="54" width="14" height="10" rx="2" fill="#fef3c7"/>
          <rect x="70" y="54" width="24" height="10" rx="2" fill="#fde68a"/>
          <circle cx="44" cy="77" r="6" fill="#0f172a" class="anim-wheel"/>
          <circle cx="86" cy="77" r="6" fill="#0f172a" class="anim-wheel"/>
        </g>
        <g class="anim-float-slow">
          <rect x="118" y="54" width="54" height="22" rx="6" fill="#10b981"/>
          <rect x="124" y="59" width="12" height="8" rx="2" fill="#e0f2fe"/>
          <rect x="140" y="59" width="22" height="8" rx="2" fill="#bae6fd"/>
          <circle cx="130" cy="77" r="5" fill="#0f172a"/>
          <circle cx="158" cy="77" r="5" fill="#0f172a"/>
        </g>
      </svg>
    </div>`;
  }

  if (role === 'student') {
    return `
    <div class="role-hero-banner student">
      <div class="role-hero-copy">
        <span class="doc-verified-badge" style="margin-bottom:8px"><i class="fas fa-graduation-cap"></i> ৫০% হাফ পাস সক্রিয়</span>
        <h2>শুভ যাত্রা, ${user?.name || user?.username}!</h2>
        <p>${user?.institution || 'শিক্ষাপ্রতিষ্ঠান'} • আপনার ডিজিটাল স্টুডেন্ট পাস ও সাশ্রয় ট্র্যাকার</p>
      </div>
      <svg class="role-hero-svg" viewBox="0 0 200 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="12" y1="86" x2="188" y2="86" stroke="#64748b" stroke-width="3" stroke-dasharray="10 8" class="anim-road-dash"/>
        <!-- Cartoon Student with Graduation Cap & Half Pass -->
        <g class="anim-person-1">
          <rect x="26" y="54" width="8" height="14" rx="3" fill="#f59e0b"/>
          <rect x="33" y="70" width="4" height="14" rx="2" fill="#1e293b"/>
          <rect x="39" y="70" width="4" height="14" rx="2" fill="#1e293b"/>
          <rect x="31" y="52" width="14" height="20" rx="5" fill="#10b981"/>
          <g class="anim-wave-arm">
            <rect x="44" y="46" width="4" height="12" rx="2" fill="#fcd34d" transform="rotate(24 44 54)"/>
          </g>
          <circle cx="38" cy="43" r="7" fill="#fcd34d"/>
          <polygon points="28,37 38,32 48,37 38,41" fill="#0f172a"/>
        </g>
        <!-- Student Bus -->
        <g class="anim-mini-bus">
          <rect x="74" y="42" width="104" height="36" rx="9" fill="#10b981"/>
          <rect x="74" y="64" width="104" height="5" fill="#ef4444"/>
          <rect x="82" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
          <rect x="104" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
          <rect x="126" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
          <rect x="148" y="48" width="22" height="13" rx="3" fill="#bae6fd"/>
          <rect x="84" y="30" width="42" height="12" rx="6" fill="#0f172a"/>
          <text x="105" y="39" text-anchor="middle" fill="#34d399" font-size="7" font-weight="bold">50% OFF</text>
          <circle cx="96" cy="79" r="7" fill="#0f172a" class="anim-wheel"/>
          <circle cx="156" cy="79" r="7" fill="#0f172a" class="anim-wheel"/>
        </g>
      </svg>
    </div>`;
  }

  return `
  <div class="role-hero-banner user">
    <div class="role-hero-copy">
      <span class="pass-seal regular" style="margin-bottom:8px;display:inline-block">নিয়মিত যাত্রী ড্যাশবোর্ড</span>
      <h2>সহজ ও নিরাপদ বাস যাত্রা, ${user?.name || user?.username}</h2>
      <p>রুট খুঁজুন, স্টপেজের লাইভ বাস দেখুন এবং প্রতিদিনের যাতায়াত ট্র্যাক করুন</p>
    </div>
    <svg class="role-hero-svg" viewBox="0 0 200 100" fill="none" xmlns="http://www.w3.org/2000/svg">
      <line x1="12" y1="86" x2="188" y2="86" stroke="#64748b" stroke-width="3" stroke-dasharray="10 8" class="anim-road-dash"/>
      <g class="anim-person-2">
        <rect x="30" y="70" width="4" height="14" rx="2" fill="#334155"/>
        <rect x="36" y="70" width="4" height="14" rx="2" fill="#334155"/>
        <rect x="28" y="52" width="14" height="20" rx="5" fill="#0ea5e9"/>
        <circle cx="35" cy="44" r="6.5" fill="#fcd34d"/>
        <rect x="43" y="61" width="7" height="9" rx="2" fill="#f59e0b"/>
      </g>
      <g class="anim-mini-bus">
        <rect x="74" y="42" width="104" height="36" rx="9" fill="#0ea5e9"/>
        <rect x="74" y="64" width="104" height="5" fill="#10b981"/>
        <rect x="82" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
        <rect x="104" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
        <rect x="126" y="48" width="18" height="12" rx="3" fill="#e0f2fe"/>
        <rect x="148" y="48" width="22" height="13" rx="3" fill="#bae6fd"/>
        <circle cx="96" cy="79" r="7" fill="#0f172a" class="anim-wheel"/>
        <circle cx="156" cy="79" r="7" fill="#0f172a" class="anim-wheel"/>
      </g>
    </svg>
  </div>`;
}

window.showRegularPassModal = function() {
  showModal(`
  <div style="text-align:center">
    <span class="pass-seal regular" style="margin-bottom:12px;display:inline-block">ডিজিটাল যাত্রী ট্রানজিট কার্ড</span>
    <h2 style="font-size:20px;font-weight:800;margin-bottom:4px">${user?.name || user?.username || 'সম্মানিত যাত্রী'}</h2>
    <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:14px">রেফারেন্স: PASS-${(user?.username || '1024').toUpperCase()}</p>
    <div style="width:110px;height:110px;background:#fff;color:#0f172a;border-radius:14px;display:flex;align-items:center;justify-content:center;margin:0 auto 14px">
      <i class="fas fa-qrcode" style="font-size:84px"></i>
    </div>
    <p style="font-size:12px;color:var(--text-muted);margin-bottom:14px">ঢাকা সিটি ও আন্তঃজেলা সকল বাস সার্ভিসে প্রযোজ্য</p>
    <button class="btn-primary" style="width:100%" onclick="el.modal.classList.remove('active')">বন্ধ করুন</button>
  </div>`);
};

window.clearDashSearch = function() {
  if ($('hero-from')) $('hero-from').value = '';
  if ($('hero-to')) $('hero-to').value = '';
  const box = $('dash-search-results');
  if (box) box.innerHTML = '';
};

function showDashboard() {
  if (user?.role === 'admin') {
    el.main.innerHTML = `
    <div class="page-enter">
      ${renderRoleCartoonBanner('admin')}
      <div id="admin-panel-root">অ্যাডমিন প্যানেল লোড হচ্ছে...</div>
    </div>`;
    renderAdminPanel();
    return;
  }

  const myF = routes.filter(r => favs.includes(r._id));
  const urgentNotifs = _cachedNotifs.filter(n => n.type === 'urgent');
  const complaints = getLocalComplaints();
  const trips = getUserTrips();
  const totalRegular = trips.reduce((acc, x) => acc + (x.regularFare || 0), 0);
  const totalPaid = trips.reduce((acc, x) => acc + (x.paid || x.regularFare || 0), 0);
  const totalSaved = trips.reduce((acc, x) => acc + (x.saved || 0), 0);
  const totalDist = trips.reduce((acc, x) => acc + (x.dist || 0), 0);
  const isStu = Boolean(user?.isStudent);

  el.main.innerHTML = `
  <div class="page-enter">
    ${renderRoleCartoonBanner(isStu ? 'student' : 'user')}

    ${urgentNotifs.length ? `
    <div class="surface-card" style="border-color:var(--danger);margin-bottom:18px">
      <div style="font-size:13px;font-weight:700;color:var(--danger);margin-bottom:8px"><i class="fas fa-exclamation-triangle"></i> জরুরি নোটিফিকেশন</div>
      ${urgentNotifs.slice(0, 3).map(n => `<div style="padding:6px 0;border-top:1px solid var(--border)"><strong>${n.title}</strong><p style="font-size:12.5px;color:var(--text-muted)">${n.message}</p></div>`).join('')}
    </div>` : ''}

    <!-- Quick Search inside Dashboard -->
    <div class="surface-card" style="margin-bottom:18px" id="search-anchor">
      <div class="search-row-grid">
        <div class="input-wrap">
          <i class="fas fa-map-marker-alt from-icon"></i>
          <input type="text" id="hero-from" class="text-input" placeholder="${t('from_ph')}" autocomplete="off">
        </div>
        <button class="swap-btn" onclick="swapLandingSearch()" title="স্থান অদলবদল করুন"><i class="fas fa-exchange-alt"></i></button>
        <div class="input-wrap">
          <i class="fas fa-flag-checkered to-icon"></i>
          <input type="text" id="hero-to" class="text-input" placeholder="${t('to_ph')}" autocomplete="off">
        </div>
        <button class="btn-primary" onclick="executeLandingSearch()"><i class="fas fa-search"></i> <span>খুঁজুন</span></button>
      </div>
      <div class="routes-grid" id="dash-search-results"></div>
    </div>

    <div class="dash-grid">
      <div class="dash-col">
        <!-- Digital Transit Pass -->
        ${isStu ? `
        <div class="transit-pass-card student">
          <div class="pass-header">
            <div>
              <h3 style="font-size:15.5px;font-weight:800"><i class="fas fa-graduation-cap" style="color:var(--accent)"></i> ডিজিটাল শিক্ষার্থী হাফ পাস</h3>
              <p style="font-size:11.5px;color:var(--text-muted)">${user?.institution || 'BRTA Student Transit Pass'}</p>
            </div>
            <span class="pass-seal">৫০% হাফ পাস</span>
          </div>
          <div class="pass-body">
            <div>
              <div style="font-size:16px;font-weight:700">${user?.name || user?.username}</div>
              <div style="font-size:12.5px;color:var(--text-muted)">আইডি: <strong>${user?.studentId || 'STU-2026'}</strong></div>
              <div style="font-size:12px;color:var(--accent);margin-top:4px"><i class="fas fa-check-circle"></i> নন-এসি বাসে ৫০% ছাড় সক্রিয়</div>
            </div>
            <div class="pass-qr-box" onclick="showStudentPassModal()" title="বড় করে দেখুন">
              <i class="fas fa-qrcode"></i>
            </div>
          </div>
          <div class="pass-footer">
            <span>মেয়াদ: ২০২৬-২০২৭</span>
            <button class="btn-secondary" style="height:34px;font-size:12px" onclick="showStudentPassModal()"><i class="fas fa-expand-alt"></i> কন্ডাক্টরকে দেখান</button>
          </div>
        </div>` : `
        <div class="transit-pass-card">
          <div class="pass-header">
            <div>
              <h3 style="font-size:15.5px;font-weight:800"><i class="fas fa-id-card" style="color:var(--accent-2)"></i> যাত্রী ট্রানজিট কার্ড</h3>
              <p style="font-size:11.5px;color:var(--text-muted)">REGULAR COMMUTER PASS</p>
            </div>
            <span class="pass-seal regular">সাধারণ যাত্রী</span>
          </div>
          <div class="pass-body">
            <div>
              <div style="font-size:16px;font-weight:700">${user?.name || user?.username}</div>
              <div style="font-size:12.5px;color:var(--text-muted)">রেফারেন্স: <strong>PASS-${(user?.username || '1024').toUpperCase()}</strong></div>
            </div>
            <div class="pass-qr-box" onclick="showRegularPassModal()" title="বড় করে দেখুন"><i class="fas fa-qrcode"></i></div>
          </div>
          <div class="pass-footer">
            <span>শিক্ষার্থী? ৫০% হাফ পাস নিন</span>
            <button class="btn-secondary" style="height:34px;font-size:12px" onclick="showPage('profile')"><i class="fas fa-graduation-cap"></i> আবেদন করুন</button>
          </div>
        </div>`}

        <!-- Daily Commutes & Role-Specific Trip Tracker -->
        <div class="surface-card">
          <div class="section-header">
            <h3><i class="fas fa-route" style="color:var(--accent)"></i> ${isStu ? 'নিয়মিত রুট ও হাফ পাস সাশ্রয়' : 'নিয়মিত রুট ও ভ্রমণ খরচ'}</h3>
            ${trips.length ? `<button class="link-btn" onclick="clearUserTrips()" style="color:var(--text-dim);font-size:12px">রিসেট</button>` : ''}
          </div>
          <div class="commute-card" onclick="setLandingSearch('মিরপুর ১০','মতিঝিল')">
            <div>
              <div style="font-weight:700;font-size:13.5px">মিরপুর ১০ ⇄ মতিঝিল</div>
              <div style="font-size:12px;color:var(--text-muted)">১৫ কি.মি • ${isStu ? 'হাফ পাস ৳১৯ (সাধারণ ৳৩৭)' : 'ভাড়া ৳৩৭'}</div>
            </div>
            <button class="btn-secondary" style="height:32px;font-size:11.5px" onclick="event.stopPropagation();logCommuteTrip('মিরপুর ১০','মতিঝিল',15,37)">+ ট্রিপ লগ</button>
          </div>
          <div class="commute-card" onclick="setLandingSearch('উত্তরা','ফার্মগেট')">
            <div>
              <div style="font-weight:700;font-size:13.5px">উত্তরা ⇄ ফার্মগেট</div>
              <div style="font-size:12px;color:var(--text-muted)">১৮ কি.মি • ${isStu ? 'হাফ পাস ৳২২ (সাধারণ ৳৪৪)' : 'ভাড়া ৳৪৪'}</div>
            </div>
            <button class="btn-secondary" style="height:32px;font-size:11.5px" onclick="event.stopPropagation();logCommuteTrip('উত্তরা','ফার্মগেট',18,44)">+ ট্রিপ লগ</button>
          </div>

          <div class="mini-stats-grid" style="grid-template-columns:repeat(3,1fr);margin-top:12px">
            <div class="mini-stat" style="text-align:center">
              <div class="val">${trips.length}টি</div>
              <div class="lbl">লগকৃত ট্রিপ</div>
            </div>
            ${isStu ? `
            <div class="mini-stat" style="text-align:center">
              <div class="val" style="color:var(--warn)">৳${totalRegular}</div>
              <div class="lbl">সাধারণ ভাড়া</div>
            </div>
            <div class="mini-stat" style="text-align:center">
              <div class="val" style="color:var(--accent)">৳${totalSaved}</div>
              <div class="lbl">হাফ পাস সাশ্রয়</div>
            </div>` : `
            <div class="mini-stat" style="text-align:center">
              <div class="val" style="color:var(--accent-2)">${totalDist} কি.মি</div>
              <div class="lbl">মোট দূরত্ব</div>
            </div>
            <div class="mini-stat" style="text-align:center">
              <div class="val" style="color:var(--accent)">৳${totalPaid}</div>
              <div class="lbl">মোট খরচ</div>
            </div>`}
          </div>
        </div>

        ${myF.length ? `
        <div class="surface-card">
          <div class="section-header">
            <h3><i class="fas fa-heart" style="color:var(--danger)"></i> পছন্দের রুট (${myF.length})</h3>
            <button class="link-btn" onclick="showPage('favorites')">সব দেখুন <i class="fas fa-arrow-right"></i></button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${myF.slice(0, 3).map(renderRouteCardHtml).join('')}
          </div>
        </div>` : `
        <div class="surface-card">
          <div class="section-header">
            <h3>জনপ্রিয় রুটসমূহ</h3>
            <button class="link-btn" onclick="showPage('routes')">সব দেখুন <i class="fas fa-arrow-right"></i></button>
          </div>
          <div style="display:flex;flex-direction:column;gap:10px">
            ${routes.slice(0, 4).map(renderRouteCardHtml).join('')}
          </div>
        </div>`}
      </div>

      <div class="dash-col">
        <!-- Live Bus Radar -->
        <div class="surface-card">
          <div class="section-header">
            <h3><i class="fas fa-satellite-dish" style="color:var(--accent)"></i> স্টপেজ বাস রাডার</h3>
            <span class="live-tag"><span class="live-dot"></span> আনুমানিক ETA</span>
          </div>
          <div class="fg">
            <select id="radar-stop-select" class="select-input" onchange="changeRadarStop(this.value)">
              <option value="মিরপুর ১০">মিরপুর ১০ (গোলচত্বর)</option>
              <option value="ফার্মগেট">ফার্মগেট (আনন্দ সিনেমা)</option>
              <option value="মতিঝিল">মতিঝিল (শাপলা চত্বর)</option>
              <option value="উত্তরা">উত্তরা (আজমপুর)</option>
            </select>
          </div>
          <div class="radar-bus-list" id="radar-bus-container"></div>
        </div>

        <!-- Emergency Helplines -->
        <div class="surface-card">
          <div class="section-header">
            <h3><i class="fas fa-phone-alt" style="color:var(--danger)"></i> জরুরি ট্রানজিট হটলাইন</h3>
          </div>
          <div class="helpline-grid">
            <a href="tel:999" class="helpline-card">
              <div><div style="font-size:13px;font-weight:700">জাতীয় জরুরি সেবা</div><div style="font-size:11px;color:var(--text-muted)">পুলিশ ও অ্যাম্বুলেন্স</div></div>
              <span class="helpline-number">৯৯৯</span>
            </a>
            <a href="tel:16107" class="helpline-card">
              <div><div style="font-size:13px;font-weight:700">বিআরটিএ হটলাইন</div><div style="font-size:11px;color:var(--text-muted)">অতিরিক্ত ভাড়া অভিযোগ</div></div>
              <span class="helpline-number">১৬১০৭</span>
            </a>
            <a href="tel:01713373111" class="helpline-card">
              <div><div style="font-size:13px;font-weight:700">ডিএমপি ট্রাফিক</div><div style="font-size:11px;color:var(--text-muted)">ট্রাফিক কন্ট্রোল</div></div>
              <span class="helpline-number">কল</span>
            </a>
            <a href="tel:109" class="helpline-card">
              <div><div style="font-size:13px;font-weight:700">নারী ও শিশু সেল</div><div style="font-size:11px;color:var(--text-muted)">২৪/৭ সহায়তা</div></div>
              <span class="helpline-number">১০৯</span>
            </a>
          </div>
          <button onclick="triggerEmergencySos()" class="btn-primary" style="width:100%;margin-top:12px;background:var(--danger)">
            <i class="fas fa-exclamation-triangle"></i> জরুরি SOS সহায়তা খুলুন
          </button>
        </div>

        <!-- Passenger Complaint Diary -->
        <div class="surface-card">
          <div class="section-header">
            <h3><i class="fas fa-clipboard-list" style="color:var(--accent-2)"></i> অভিযোগ ও হারানো মালামাল ডায়েরি</h3>
          </div>
          <form onsubmit="submitPassengerComplaint(event)" style="margin-bottom:12px">
            <div class="fg-grid-2" style="margin-bottom:8px">
              <input class="text-input" id="comp-bus" placeholder="বাসের নাম" required>
              <select class="select-input" id="comp-type">
                <option value="fare_overcharge">অতিরিক্ত ভাড়া দাবি</option>
                <option value="lost_item">মালামাল হারিয়ে গেছে</option>
                <option value="half_pass_denied">হাফ পাস অস্বীকৃতি</option>
                <option value="misbehavior">দুর্ব্যবহার</option>
              </select>
            </div>
            <input class="text-input" id="comp-desc" placeholder="বিস্তারিত বিবরণ ও স্টপেজ..." required style="margin-bottom:8px">
            <button class="btn-primary" type="submit" style="width:100%"><i class="fas fa-save"></i> রিপোর্ট সংরক্ষণ করুন</button>
          </form>
          <div id="complaint-list-container">${renderPassengerComplaints(complaints)}</div>
        </div>
      </div>
    </div>
  </div>`;

  bindHeroAutocomplete();
  changeRadarStop('মিরপুর ১০');
}

function getLocalComplaints() {
  try { return JSON.parse(localStorage.getItem('gbd_complaints') || '[]'); }
  catch (e) { return []; }
}

function renderPassengerComplaints(list) {
  if (!list || !list.length) {
    return `<div style="text-align:center;padding:10px;color:var(--text-dim);font-size:12.5px">এখনও কোনো অভিযোগ যুক্ত করা হয়নি</div>`;
  }
  const typeMap = {
    fare_overcharge: 'অতিরিক্ত ভাড়া',
    lost_item: 'হারানো মালামাল',
    half_pass_denied: 'হাফ পাস অস্বীকৃতি',
    misbehavior: 'দুর্ব্যবহার'
  };
  return list.map((c, idx) => `
  <div class="complaint-item-card">
    <div>
      <div style="font-weight:700;font-size:13px">${c.bus} — <span style="color:var(--accent)">${typeMap[c.type] || c.type}</span></div>
      <div style="font-size:12px;color:var(--text-muted);margin-top:2px">${c.desc}</div>
      <div style="font-size:10.5px;color:var(--text-dim);margin-top:3px">${c.time}</div>
    </div>
    <button onclick="deletePassengerComplaint(${idx})" style="background:none;border:none;color:var(--danger);cursor:pointer;padding:4px" title="মুছে ফেলুন"><i class="fas fa-trash"></i></button>
  </div>`).join('');
}

window.submitPassengerComplaint = function(e) {
  e.preventDefault();
  const bus = $('comp-bus')?.value?.trim();
  const type = $('comp-type')?.value;
  const desc = $('comp-desc')?.value?.trim();
  if (!bus || !desc) return showToast('বাসের নাম ও বিবরণ দিন', 'warning');
  const list = getLocalComplaints();
  list.unshift({
    bus, type, desc,
    time: new Date().toLocaleDateString('bn-BD', { hour: '2-digit', minute: '2-digit' })
  });
  localStorage.setItem('gbd_complaints', JSON.stringify(list));
  const c = $('complaint-list-container');
  if (c) c.innerHTML = renderPassengerComplaints(list);
  $('comp-bus').value = '';
  $('comp-desc').value = '';
  showToast('অভিযোগ সংরক্ষিত হয়েছে', 'success');
};

window.deletePassengerComplaint = function(idx) {
  const list = getLocalComplaints();
  list.splice(idx, 1);
  localStorage.setItem('gbd_complaints', JSON.stringify(list));
  const c = $('complaint-list-container');
  if (c) c.innerHTML = renderPassengerComplaints(list);
  showToast('অভিযোগ মুছে ফেলা হয়েছে', 'info');
};

window.changeRadarStop = function(stop) {
  const container = $('radar-bus-container');
  if (!container) return;
  const sampleData = {
    'মিরপুর ১০': [
      { name: 'বিহঙ্গ পরিবহন', route: 'মিরপুর ১০ → আজিমপুর', time: '৩ মিনিট', speed: '৩৫ কি.মি/ঘণ্টা', seat: '১২টি ফাঁকা', status: 'green' },
      { name: 'শিকড় পরিবহন', route: 'মিরপুর ১০ → মতিঝিল', time: '৬ মিনিট', speed: '৩০ কি.মি/ঘণ্টা', seat: '৬টি ফাঁকা', status: 'yellow' },
      { name: 'মিরপুর সুপার লিংক', route: 'মিরপুর ১০ → সদরঘাট', time: '১১ মিনিট', speed: '২৮ কি.মি/ঘণ্টা', seat: 'আসন পূর্ণ', status: 'red' }
    ],
    'ফার্মগেট': [
      { name: 'বিকাশ পরিবহন', route: 'আজিমপুর → গাজীপুর', time: '২ মিনিট', speed: '৪০ কি.মি/ঘণ্টা', seat: '১৫টি ফাঁকা', status: 'green' },
      { name: 'তুরাগ এক্সপ্রেস', route: 'যাত্রাবাড়ী → টঙ্গী', time: '৫ মিনিট', speed: '২৭ কি.মি/ঘণ্টা', seat: '৮টি ফাঁকা', status: 'yellow' },
      { name: 'লাব্বাইক পরিবহন', route: 'সাভার → গুলিস্তান', time: '৯ মিনিট', speed: '৩৩ কি.মি/ঘণ্টা', seat: 'আসন পূর্ণ', status: 'red' }
    ],
    'মতিঝিল': [
      { name: 'প্রজাপতি পরিবহন', route: 'মোহাম্মদপুর → মতিঝিল', time: '৪ মিনিট', speed: '২৫ কি.মি/ঘণ্টা', seat: '১০টি ফাঁকা', status: 'green' },
      { name: 'দেওয়ান পরিবহন', route: 'গাবতলী → মতিঝিল', time: '৭ মিনিট', speed: '৩০ কি.মি/ঘণ্টা', seat: '৫টি ফাঁকা', status: 'yellow' },
      { name: 'স্বাধীন এক্সপ্রেস', route: 'মিরপুর ১২ → মতিঝিল', time: '১২ মিনিট', speed: '৩৫ কি.মি/ঘণ্টা', seat: '২০টি ফাঁকা', status: 'green' }
    ],
    'উত্তরা': [
      { name: 'আজমিরী গ্লোরী', route: 'চন্দ্রা → সায়েদাবাদ', time: '৩ মিনিট', speed: '৪৫ কি.মি/ঘণ্টা', seat: '১৪টি ফাঁকা', status: 'green' },
      { name: 'এনা ট্রান্সপোর্ট', route: 'মহাখালী → ময়মনসিংহ', time: '৮ মিনিট', speed: '৪৮ কি.মি/ঘণ্টা', seat: '২২টি ফাঁকা', status: 'green' },
      { name: 'গাজীপুর পরিবহন', route: 'গাজীপুর → গুলিস্তান', time: '১১ মিনিট', speed: '৩৬ কি.মি/ঘণ্টা', seat: '৭টি ফাঁকা', status: 'yellow' }
    ]
  };
  const list = sampleData[stop] || sampleData['মিরপুর ১০'];
  container.innerHTML = list.map(b => `
  <div class="radar-bus-card">
    <div class="radar-bus-info">
      <h4>${b.name}</h4>
      <p>${b.route} • ${b.speed}</p>
    </div>
    <div style="text-align:right">
      <div class="radar-eta-time">${b.time} পর</div>
      <span class="radar-eta-seat ${b.status}">${b.seat}</span>
    </div>
  </div>`).join('');
};

window.showStudentPassModal = function() {
  showModal(`
  <div style="text-align:center">
    <span class="doc-verified-badge" style="margin-bottom:12px"><i class="fas fa-check-circle"></i> বিআরটিএ অনুমোদিত শিক্ষার্থী কার্ড</span>
    <h2 style="font-size:20px;font-weight:800;margin-bottom:4px">${user?.name || user?.username || 'শিক্ষার্থী'}</h2>
    <p style="font-size:13px;color:var(--accent);font-weight:700">${user?.institution || 'শিক্ষাপ্রতিষ্ঠান'}</p>
    <p style="font-size:12px;color:var(--text-muted);margin-bottom:14px">আইডি: ${user?.studentId || 'BD-STU-2026'}</p>

    <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:14px;text-align:left;font-size:13px;margin-bottom:16px">
      <div class="fare-row"><span>অধিকার:</span><strong style="color:var(--accent)">৫০% হাফ পাস</strong></div>
      <div class="fare-row"><span>এলাকা:</span><strong>ঢাকা সিটি ও আন্তঃজেলা (নন-এসি)</strong></div>
      <div class="fare-row"><span>সর্বনিম্ন ভাড়া:</span><strong>৳৫</strong></div>
      <div class="fare-row"><span>মেয়াদ:</span><strong>২০২৬-২০২৭ সেশন</strong></div>
    </div>

    <div style="width:110px;height:110px;background:#fff;color:#0f172a;border-radius:14px;display:flex;align-items:center;justify-content:center;margin:0 auto 14px">
      <i class="fas fa-qrcode" style="font-size:84px"></i>
    </div>
    <p style="font-size:11.5px;color:var(--text-dim);margin-bottom:14px">* সরকারি প্রজ্ঞাপন অনুযায়ী বৈধ স্টুডেন্ট আইডি কার্ড প্রদর্শনে ৫০% ভাড়া ছাড় প্রযোজ্য।</p>
    <div style="display:flex;gap:10px">
      ${user?.documentData ? `<button class="btn-secondary" style="flex:1" onclick="viewStudentDocumentModal()"><i class="fas fa-file-alt"></i> ডকুমেন্ট দেখুন</button>` : ''}
      <button class="btn-primary" style="flex:1" onclick="el.modal.classList.remove('active')">বন্ধ করুন</button>
    </div>
  </div>`);
};

window.viewStudentDocumentModal = function() {
  if (!user) return;
  const docName = user.documentName || 'student_id_document.pdf';
  const hasData = user.documentData && user.documentData.length > 20;
  const isImage = hasData && user.documentData.startsWith('data:image/');

  const content = hasData ? (
    isImage
      ? `<div style="max-height:340px;overflow:auto;margin:12px 0;border-radius:12px;background:var(--surface-2);padding:8px"><img src="${user.documentData}" style="max-width:100%;height:auto;border-radius:8px;display:block;margin:0 auto" alt="Student Document"></div>`
      : `<div style="margin:12px 0;height:300px;border-radius:12px;overflow:hidden"><iframe src="${user.documentData}" style="width:100%;height:100%;border:none"></iframe></div>`
  ) : `<div style="padding:24px;margin:12px 0;border-radius:14px;background:var(--surface-2);border:1px dashed var(--border-strong)"><i class="fas fa-file-alt" style="font-size:36px;color:var(--accent);margin-bottom:8px"></i><div style="font-size:13px;font-weight:700">${docName}</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px">${user.institution || ''}</div></div>`;

  showModal(`
  <div style="text-align:center">
    <h3 style="font-size:17px;font-weight:700">শিক্ষার্থী ভেরিফিকেশন নথি</h3>
    <p style="font-size:12.5px;color:var(--text-muted)">${user.name || user.username} • ${user.institution || ''}</p>
    ${content}
    <div style="display:flex;gap:10px;margin-top:12px">
      ${hasData ? `<a href="${user.documentData}" download="${docName}" class="btn-primary" style="flex:1;text-decoration:none"><i class="fas fa-download"></i> ডাউনলোড</a>` : ''}
      <button class="btn-secondary" style="flex:1" onclick="el.modal.classList.remove('active')">বন্ধ করুন</button>
    </div>
  </div>`);
};

window.handleUpgradeDocChange = function(input) {
  const file = input?.files?.[0];
  const p = $('upgrade-doc-preview');
  if (p) {
    if (file) {
      p.textContent = `${file.name} (${Math.round(file.size / 1024)} KB)`;
      p.style.display = 'block';
    } else {
      p.style.display = 'none';
    }
  }
};

window.submitStudentUpgrade = async function(e) {
  e.preventDefault();
  const tk = localStorage.getItem('gbd_token');
  if (!tk) return showToast('প্রথমে লগইন করুন', 'warning');

  const institution = $('upgrade-institution')?.value?.trim();
  const studentId = $('upgrade-student-id')?.value?.trim() || '';
  const department = $('upgrade-department')?.value?.trim() || '';
  const file = $('upgrade-document-file')?.files?.[0];

  if (!institution) return showToast('শিক্ষাপ্রতিষ্ঠানের নাম লিখুন', 'warning');

  let documentName = '', documentData = '';
  if (file) {
    documentName = file.name;
    try {
      documentData = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    } catch (err) {}
  }

  try {
    const r = await fetch(`${API}/users/verify-student`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
      body: JSON.stringify({ institution, studentId, department, documentName, documentData })
    });
    const d = await r.json();
    if (d.success) {
      user = d.user;
      updateUI();
      showPage('profile');
      showToast('অভিনন্দন! শিক্ষার্থী প্রোফাইল ও ৫০% হাফ পাস সক্রিয় হয়েছে।', 'success', 4500);
    } else {
      showToast(d.message || 'যাচাই ব্যর্থ হয়েছে', 'error');
    }
  } catch (err) {
    showToast('সার্ভার কানেকশন ত্রুটি', 'error');
  }
};

window.triggerEmergencySos = function() {
  showModal(`
  <div style="text-align:center">
    <div style="width:58px;height:58px;border-radius:50%;background:var(--danger-soft);color:var(--danger);display:flex;align-items:center;justify-content:center;font-size:26px;margin:0 auto 12px">
      <i class="fas fa-exclamation-triangle"></i>
    </div>
    <h3 style="font-size:19px;font-weight:800;margin-bottom:6px">জরুরি নিরাপত্তা সহায়তা</h3>
    <p style="font-size:13px;color:var(--text-muted);margin-bottom:16px">যাত্রাপথে যেকোনো জরুরি প্রয়োজনে সরাসরি জাতীয় হেল্পলাইনে কল করুন:</p>
    <div style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px">
      <a href="tel:999" class="btn-primary" style="background:var(--danger);text-decoration:none"><i class="fas fa-phone-alt"></i> ৯৯৯ — পুলিশ / অ্যাম্বুলেন্স</a>
      <a href="tel:109" class="btn-secondary" style="text-decoration:none"><i class="fas fa-female"></i> ১০৯ — নারী ও শিশু সহায়তা</a>
      <a href="tel:16107" class="btn-secondary" style="text-decoration:none"><i class="fas fa-bus"></i> ১৬১০৭ — বিআরটিএ অভিযোগ কেন্দ্র</a>
    </div>
    <button class="btn-secondary" style="width:100%" onclick="el.modal.classList.remove('active')">বাতিল করুন</button>
  </div>`);
};

// ================ AUTOCOMPLETE & ROUTE / BUS DETAILS ================
function debounce(fn, delay) {
  let timer;
  return (...args) => { clearTimeout(timer); timer = setTimeout(() => fn(...args), delay); };
}

async function acSuggest(e, field) {
  const v = e.target.value.trim();
  const dd = e.target.parentElement.querySelector('.autocomplete-dropdown');
  if (dd) dd.remove();
  if (v.length < 1) return;
  try {
    const r = await fetch(`${API}/routes/suggest/stops?q=${encodeURIComponent(v)}`);
    const d = await r.json();
    if (d.success && d.suggestions.length) {
      const drop = document.createElement('div');
      drop.className = 'autocomplete-dropdown';
      drop.innerHTML = d.suggestions.map(s =>
        `<div class="autocomplete-item" onclick="selectSuggestion(this,'${field}')"><i class="fas fa-map-marker-alt"></i> ${s}</div>`
      ).join('');
      e.target.parentElement.appendChild(drop);
    }
  } catch (e) {}
}

window.selectSuggestion = function(item, field) {
  const input = item.parentElement.parentElement.querySelector('input');
  if (input) input.value = item.textContent.trim();
  item.parentElement.remove();
  if (field === 'from' && $('hero-to')?.value) executeLandingSearch();
};

let _currentModalRoute = null;
async function showRoute(id) {
  try {
    const r = await fetch(`${API}/routes/${id}`);
    const d = await r.json();
    if (!d.success) return;
    const rt = d.route;
    _currentModalRoute = rt;
    const isFav = favs.includes(id);
    const stops = rt.busStops || [];
    const trafficLabel = rt.trafficStatus === 'high' ? 'বেশি জ্যাম' : rt.trafficStatus === 'medium' ? 'মাঝারি জ্যাম' : 'স্বাভাবিক';

    showModal(`
    <div class="detail-card">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:14px">
        <div>
          <div class="detail-title">${rt.name}</div>
          <div class="detail-sub">${rt.from} → ${rt.to} • <span class="route-badge ${rt.category}">${catLabel(rt.category)}</span></div>
        </div>
        <button onclick="toggleFav('${rt._id}',this)" class="icon-btn" style="color:${isFav ? 'var(--danger)' : 'var(--text-muted)'}">
          <i class="${isFav ? 'fas' : 'far'} fa-heart"></i>
        </button>
      </div>

      <div class="mini-stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">
        <div class="mini-stat" style="text-align:center"><div class="val">${rt.distance} কি.মি</div><div class="lbl">দূরত্ব</div></div>
        <div class="mini-stat" style="text-align:center"><div class="val">${rt.estimatedTime} মি.</div><div class="lbl">আনুমানিক সময়</div></div>
        <div class="mini-stat" style="text-align:center"><div class="val" style="font-size:15px">${trafficLabel}</div><div class="lbl">ট্রাফিক অবস্থা</div></div>
      </div>

      ${stops.length >= 2 ? `
      <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:14px;padding:12px;margin-bottom:14px">
        <div style="font-size:12.5px;font-weight:700;margin-bottom:8px"><i class="fas fa-calculator" style="color:var(--accent)"></i> স্টপেজ অনুযায়ী ভাড়া দেখুন</div>
        <div class="fg-grid-2" style="margin-bottom:8px">
          <select id="seg-from" class="select-input" style="height:38px;font-size:12.5px" onchange="calcSegmentFare()">
            ${stops.map((s, idx) => `<option value="${idx}" ${idx === 0 ? 'selected' : ''}>উঠবেন: ${s.name}</option>`).join('')}
          </select>
          <select id="seg-to" class="select-input" style="height:38px;font-size:12.5px" onchange="calcSegmentFare()">
            ${stops.map((s, idx) => `<option value="${idx}" ${idx === stops.length - 1 ? 'selected' : ''}>নামবেন: ${s.name}</option>`).join('')}
          </select>
        </div>
        <div id="seg-fare-output" style="display:flex;justify-content:space-between;align-items:center;font-size:12.5px;padding-top:6px;border-top:1px solid var(--border)"></div>
      </div>` : ''}

      ${stops.length ? `
      <div style="margin-bottom:14px">
        <h4 style="font-size:13.5px;font-weight:700;margin-bottom:8px">স্টপেজ তালিকা (${stops.length}টি)</h4>
        <div class="stops-timeline">
          ${stops.map(s => `<div class="stop-item"><span>${s.name}</span><span class="stop-dist">${s.distance} কি.মি</span></div>`).join('')}
        </div>
      </div>` : ''}

      ${rt.buses?.length ? `
      <div>
        <h4 style="font-size:13.5px;font-weight:700;margin-bottom:8px">এই রুটের বাসসমূহ (${rt.buses.length}টি)</h4>
        <div style="display:flex;flex-direction:column;gap:8px;max-height:200px;overflow-y:auto">
          ${rt.buses.map(b => {
            const opName = getOperatorName(b.operator);
            return `<div onclick="showBus('${b._id}')" style="padding:10px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;cursor:pointer;display:flex;justify-content:space-between;align-items:center">
              <div><div style="font-weight:700;font-size:13px">${b.name}</div><div style="font-size:11.5px;color:var(--text-muted)">${opName || b.operator || ''}</div></div>
              <div style="text-align:right"><div style="font-weight:800;color:var(--accent)">৳${b.fare}</div><span class="bus-badge ${b.type}" style="margin:0">${b.type.replace('_', ' ')}</span></div>
            </div>`;
          }).join('')}
        </div>
      </div>` : ''}
    </div>`);

    if (stops.length >= 2) calcSegmentFare();
  } catch (e) {}
}

window.calcSegmentFare = function() {
  if (!_currentModalRoute) return;
  const stops = _currentModalRoute.busStops || [];
  const i1 = parseInt($('seg-from')?.value || '0', 10);
  const i2 = parseInt($('seg-to')?.value || String(stops.length - 1), 10);
  const out = $('seg-fare-output');
  if (!out || !stops[i1] || !stops[i2]) return;

  const segDist = Math.max(1, Math.abs((stops[i2].distance || 0) - (stops[i1].distance || 0)));
  const rate = _currentModalRoute.category === 'dhaka_city' ? 2.45 : 2.15;
  const minF = _currentModalRoute.category === 'dhaka_city' ? 10 : 15;
  const regFare = Math.max(minF, Math.round(segDist * rate));
  const stuFare = Math.max(5, Math.round(regFare * 0.5));

  out.innerHTML = `
    <span style="color:var(--text-muted)">দূরত্ব: <strong>${segDist.toFixed(1)} কি.মি</strong></span>
    <span>সাধারণ: <strong style="color:var(--text)">৳${regFare}</strong> • হাফ পাস: <strong style="color:var(--accent)">৳${stuFare}</strong></span>
  `;
};

async function showBus(id) {
  try {
    const r = await fetch(`${API}/buses/${id}`);
    const d = await r.json();
    if (!d.success) return;
    const b = d.bus;
    const opName = getOperatorName(b.operator);
    const route = b.route;
    const routeStops = route?.busStops || [];
    const fromName = route?.from || '';
    const toName = route?.to || '';

    showModal(`
    <div class="detail-card">
      <span class="bus-badge ${b.type}">${b.type.replace('_', ' ').toUpperCase()}</span>
      ${b.image ? `<div style="width:100%;height:160px;border-radius:12px;overflow:hidden;margin-bottom:12px;background:var(--surface-2)"><img src="${b.image}" alt="${b.name}" style="width:100%;height:100%;object-fit:cover"></div>` : ''}
      <div class="detail-title">${b.name}</div>
      <div class="detail-sub">${opName || b.operator || 'অপারেটর'}</div>
      ${fromName && toName ? `<div style="padding:10px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;margin:12px 0;font-size:13.5px;font-weight:700;text-align:center">${fromName} → ${toName}</div>` : ''}
      <div class="mini-stats-grid" style="grid-template-columns:repeat(3,1fr);margin-bottom:14px">
        <div class="mini-stat" style="text-align:center"><div class="val" style="color:var(--accent)">৳${b.fare}</div><div class="lbl">ভাড়া</div></div>
        <div class="mini-stat" style="text-align:center"><div class="val">${b.seatCapacity || 40}</div><div class="lbl">আসন</div></div>
        <div class="mini-stat" style="text-align:center"><div class="val" style="font-size:14px">${b.departureTime || 'নিয়মিত'}</div><div class="lbl">সময়সূচি</div></div>
      </div>
      ${routeStops.length ? `
      <div style="margin-bottom:12px">
        <h4 style="font-size:13.5px;font-weight:700;margin-bottom:8px">স্টপেজসমূহ (${routeStops.length}টি)</h4>
        <div class="stops-timeline">
          ${routeStops.map(s => `<div class="stop-item"><span>${s.name}</span><span class="stop-dist">${s.distance} কি.মি</span></div>`).join('')}
        </div>
      </div>` : ''}
      ${route ? `<button class="btn-primary" style="width:100%" onclick="showRoute('${route._id || b.route}')"><i class="fas fa-route"></i> সম্পূর্ণ রুট ও ভাড়া দেখুন</button>` : ''}
    </div>`);
  } catch (e) {}
}

async function toggleFav(id, btn) {
  if (!user) return showAuth();
  const tk = localStorage.getItem('gbd_token');
  const isFav = favs.includes(id);
  try {
    const r = await fetch(`${API}/users/favorites/${id}`, {
      method: isFav ? 'DELETE' : 'POST',
      headers: { Authorization: `Bearer ${tk}` }
    });
    const d = await r.json();
    if (d.success) {
      if (isFav) {
        favs = favs.filter(f => f !== id);
        if (btn) { btn.style.color = 'var(--text-dim)'; const ico = btn.querySelector('i'); if (ico) ico.className = 'far fa-heart'; }
        showToast('পছন্দ তালিকা থেকে সরানো হয়েছে', 'info');
      } else {
        favs.push(id);
        if (btn) {
          btn.style.color = 'var(--danger)';
          const ico = btn.querySelector('i');
          if (ico) ico.className = 'fas fa-heart';
          btn.classList.remove('fav-pop');
          void btn.offsetWidth;
          btn.classList.add('fav-pop');
        }
        showToast('পছন্দ তালিকায় যুক্ত হয়েছে', 'success');
      }
    }
  } catch (e) {}
}

// ================ PAGES ================
let _routesPageCat = 'all';
let _busesPageType = 'all';

function showPage(page) {
  qsa('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  qsa('.dnav-item').forEach(b => b.classList.toggle('active', b.dataset.page === page));
  cacheEl();

  if (page === 'home') {
    if (user) {
      showDashboard();
    } else {
      showLanding();
    }
    return;
  }

  let html = '';

  if (page === 'routes') {
    _routesPageCat = 'all';
    html = `
    <div class="page-hero-banner">
      <div>
        <h2>সকল বাস রুট (${routes.length})</h2>
        <p>ঢাকা সিটি ও সারা দেশের রুট, স্টপেজ ও ট্রাফিক অবস্থা খুঁজুন</p>
      </div>
      <svg class="page-hero-svg" viewBox="0 0 180 76" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 52 C55 18, 125 18, 162 52" stroke="#10b981" stroke-width="3" stroke-dasharray="6 6" class="anim-road-dash"/>
        <circle cx="18" cy="52" r="7" fill="#10b981"/>
        <circle cx="162" cy="52" r="7" fill="#ef4444"/>
        <g class="anim-mini-bus">
          <rect x="70" y="22" width="40" height="20" rx="5" fill="#10b981"/>
          <rect x="74" y="26" width="10" height="8" rx="2" fill="#e0f2fe"/>
          <rect x="87" y="26" width="10" height="8" rx="2" fill="#e0f2fe"/>
          <rect x="100" y="26" width="7" height="8" rx="2" fill="#bae6fd"/>
          <circle cx="79" cy="43" r="4" fill="#0f172a"/>
          <circle cx="101" cy="43" r="4" fill="#0f172a"/>
        </g>
      </svg>
    </div>
    <div class="surface-card" style="margin-bottom:16px">
      <div class="fg-grid-2" style="margin-bottom:12px">
        <div class="input-wrap">
          <i class="fas fa-search"></i>
          <input type="text" id="route-dir-search" class="text-input" placeholder="রুট বা স্টপেজের নাম লিখুন..." oninput="applyRouteFilters()">
        </div>
        <select id="route-dir-sort" class="select-input" onchange="applyRouteFilters()">
          <option value="popular">জনপ্রিয়তা অনুযায়ী</option>
          <option value="distance_asc">কম দূরত্ব আগে</option>
          <option value="time_asc">কম সময় আগে</option>
        </select>
      </div>
      <div class="hero-cat-tabs" style="margin-bottom:0">
        <button class="hero-cat-btn active" onclick="setRoutePageCat('all', this)">সব</button>
        <button class="hero-cat-btn" onclick="setRoutePageCat('dhaka_city', this)">ঢাকা সিটি</button>
        <button class="hero-cat-btn" onclick="setRoutePageCat('intercity', this)">ইন্টারসিটি</button>
        <button class="hero-cat-btn" onclick="setRoutePageCat('long_route', this)">দূরপাল্লা</button>
      </div>
    </div>
    <div class="routes-grid" id="all-routes"></div>`;
  } else if (page === 'buses') {
    _busesPageType = 'all';
    const busTypes = [...new Set(buses.map(b => b.type))];
    html = `
    <div class="page-hero-banner">
      <div>
        <h2>সকল বাস সার্ভিস (${buses.length})</h2>
        <p>এসি, নন-এসি ও স্লিপার কোচসহ সকল পরিবহন অপারেটর</p>
      </div>
      <svg class="page-hero-svg" viewBox="0 0 180 76" fill="none" xmlns="http://www.w3.org/2000/svg">
        <line x1="8" y1="60" x2="172" y2="60" stroke="#64748b" stroke-width="3" stroke-dasharray="10 8" class="anim-road-dash"/>
        <g class="anim-mini-bus">
          <rect x="34" y="18" width="108" height="38" rx="8" fill="#0ea5e9"/>
          <rect x="34" y="42" width="108" height="5" fill="#f59e0b"/>
          <rect x="42" y="24" width="18" height="14" rx="3" fill="#e0f2fe"/>
          <rect x="64" y="24" width="18" height="14" rx="3" fill="#e0f2fe"/>
          <rect x="86" y="24" width="18" height="14" rx="3" fill="#e0f2fe"/>
          <rect x="110" y="24" width="24" height="15" rx="3" fill="#bae6fd"/>
          <circle cx="56" cy="57" r="7" fill="#0f172a" class="anim-wheel"/>
          <circle cx="118" cy="57" r="7" fill="#0f172a" class="anim-wheel"/>
        </g>
      </svg>
    </div>
    <div class="surface-card" style="margin-bottom:16px">
      <div class="input-wrap" style="margin-bottom:12px">
        <i class="fas fa-search"></i>
        <input type="text" id="bus-search" class="text-input" placeholder="বাস বা অপারেটরের নাম লিখুন..." oninput="applyBusFilters()">
      </div>
      <div class="hero-cat-tabs" style="margin-bottom:0">
        <button class="hero-cat-btn active" onclick="setBusPageType('all', this)">সব ধরন</button>
        ${busTypes.map(tp => `<button class="hero-cat-btn" onclick="setBusPageType('${tp}', this)">${tp.replace(/_/g, ' ').toUpperCase()}</button>`).join('')}
      </div>
    </div>
    <div class="bus-grid" id="all-buses"></div>`;
  } else if (page === 'calculator') {
    html = `
    <div class="page-hero-banner">
      <div>
        <h2>বিস্তারিত ভাড়া ক্যালকুলেটর</h2>
        <p>বিআরটিএ নীতিমালা অনুযায়ী সঠিক ভাড়া ও ৫০% হাফ পাস হিসেব</p>
      </div>
      <svg class="page-hero-svg" viewBox="0 0 160 76" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect x="44" y="12" width="72" height="52" rx="10" fill="#10b981" opacity="0.2" stroke="#10b981" stroke-width="2"/>
        <circle cx="80" cy="38" r="16" fill="#10b981" opacity="0.25" class="anim-radar-ring"/>
        <text x="80" y="44" text-anchor="middle" fill="#10b981" font-size="22" font-weight="bold">৳</text>
      </svg>
    </div>
    <div class="surface-card">
      <div class="fg">
        <label>দূরত্ব (কিলোমিটার)</label>
        <input class="text-input" type="number" id="cal-dist" placeholder="যেমন: ২৫" value="15">
      </div>
      <div class="fg-grid-2">
        <div class="fg"><label>রুটের ধরন</label><select id="cal-cat" class="select-input"><option value="dhaka_city">ঢাকা/চট্টগ্রাম সিটি</option><option value="dtca">ডিটিসিএ এলাকা</option><option value="intercity">ইন্টারসিটি</option><option value="long_route">দূরপাল্লা</option></select></div>
        <div class="fg"><label>বাসের ধরন</label><select id="cal-type" class="select-input"><option value="non_ac">নন এসি</option><option value="ac">এসি</option><option value="sleeper">স্লিপার</option></select></div>
      </div>
      <div class="fg-grid-2">
        <div class="fg"><label>আসন সংখ্যা</label><input class="text-input" type="number" id="cal-seats" value="52"></div>
        <div class="fg"><label>টোল (টাকা)</label><input class="text-input" type="number" id="cal-toll" value="0"></div>
      </div>
      <div class="student-toggle-box">
        <div><h4>শিক্ষার্থী হাফ পাস (৫০% ছাড়)</h4><p>বৈধ স্টুডেন্ট আইডি কার্ডধারীদের জন্য</p></div>
        <label class="switch-ui"><input type="checkbox" id="cal-student"><span class="slider-round"></span></label>
      </div>
      <button class="btn-primary" style="width:100%" onclick="calcManual()"><i class="fas fa-calculator"></i> ভাড়া হিসেব করুন</button>
    </div>
    <div id="cal-result" style="margin-top:16px"></div>`;
  } else if (page === 'favorites') {
    if (!user) {
      html = `<div class="surface-card" style="text-align:center;padding:44px 20px"><i class="fas fa-lock" style="font-size:38px;color:var(--text-dim);margin-bottom:12px"></i><h3>পছন্দের রুট দেখতে লগইন করুন</h3><button class="btn-primary" style="margin-top:14px" onclick="showAuth()">লগইন করুন</button></div>`;
    } else {
      const fr = routes.filter(r => favs.includes(r._id));
      html = `<div class="section-header"><h2>পছন্দের রুট (${fr.length})</h2></div>
      ${fr.length ? `<div class="routes-grid">${fr.map(renderRouteCardHtml).join('')}</div>` : `<div class="surface-card" style="text-align:center;padding:44px 20px;color:var(--text-muted)"><i class="far fa-heart" style="font-size:38px;margin-bottom:10px"></i><h3>পছন্দের তালিকা খালি</h3><p style="font-size:13px">যেকোনো রুটের হার্ট আইকনে ক্লিক করে সংরক্ষণ করুন</p></div>`}`;
    }
  } else if (page === 'profile') {
    if (!user) {
      html = `<div class="surface-card" style="text-align:center;padding:44px 20px"><i class="fas fa-user-circle" style="font-size:44px;color:var(--text-dim);margin-bottom:12px"></i><h3>প্রোফাইল দেখতে লগইন করুন</h3><button class="btn-primary" style="margin-top:14px" onclick="showAuth()">লগইন / রেজিস্টার</button></div>`;
    } else {
      const isStu = user.isStudent || user.userType === 'student';
      const isAdm = user.role === 'admin' || user.username?.toUpperCase() === 'ADMIN';
      html = `
      <div class="surface-card" style="text-align:center;margin-bottom:16px">
        <div class="dash-av" style="width:72px;height:72px;font-size:28px;margin:0 auto 12px">${(user.name || user.username).charAt(0).toUpperCase()}</div>
        <h2 style="font-size:20px;font-weight:800">${user.name || user.username}</h2>
        <p style="font-size:13px;color:var(--text-muted)">@${user.username}</p>
        <div style="margin-top:10px;display:flex;justify-content:center;gap:8px;flex-wrap:wrap">
          ${isAdm ? `<span class="pass-seal" style="background:var(--warn-soft);color:var(--warn)">সিস্টেম অ্যাডমিন</span>` : ''}
          ${isStu ? `<span class="doc-verified-badge"><i class="fas fa-graduation-cap"></i> ভেরিফাইড শিক্ষার্থী (৫০% হাফ পাস)</span>` : `<span class="pass-seal regular">সাধারণ যাত্রী</span>`}
        </div>
      </div>

      ${isStu ? `
      <div class="surface-card" style="margin-bottom:16px">
        <div class="section-header"><h3>শিক্ষার্থী তথ্য ও ডকুমেন্ট</h3><span class="doc-verified-badge">অনুমোদিত</span></div>
        <div class="fare-row"><span>শিক্ষাপ্রতিষ্ঠান</span><strong>${user.institution || '—'}</strong></div>
        <div class="fare-row"><span>আইডি / রোল</span><strong style="color:var(--accent)">${user.studentId || '—'}</strong></div>
        ${user.department ? `<div class="fare-row"><span>বিভাগ / শ্রেণি</span><strong>${user.department}</strong></div>` : ''}
        <div class="fare-row"><span>প্রমাণপত্র</span><button class="doc-view-btn" onclick="viewStudentDocumentModal()"><i class="fas fa-eye"></i> দেখুন</button></div>
        <button class="btn-primary" style="width:100%;margin-top:12px" onclick="showStudentPassModal()"><i class="fas fa-qrcode"></i> ডিজিটাল হাফ পাস কার্ড দেখান</button>
      </div>` : `
      <div class="surface-card" style="margin-bottom:16px">
        <h3 style="font-size:15.5px;font-weight:700;margin-bottom:6px">শিক্ষার্থী হাফ পাসের জন্য আবেদন করুন</h3>
        <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:12px">আপনার স্টুডেন্ট আইডি কার্ড আপলোড করে ৫০% হাফ পাস সক্রিয় করুন।</p>
        <form onsubmit="submitStudentUpgrade(event)">
          <div class="fg"><label>শিক্ষাপ্রতিষ্ঠানের নাম *</label><input class="text-input" id="upgrade-institution" placeholder="যেমন: ঢাকা বিশ্ববিদ্যালয়" required></div>
          <div class="fg-grid-2">
            <div class="fg"><label>স্টুডেন্ট আইডি</label><input class="text-input" id="upgrade-student-id" placeholder="DU-2022-89"></div>
            <div class="fg"><label>বিভাগ / শ্রেণি</label><input class="text-input" id="upgrade-department" placeholder="সিএসই"></div>
          </div>
          <div class="fg">
            <label>আইডি কার্ড / প্রত্যয়নপত্র</label>
            <input type="file" id="upgrade-document-file" accept="image/*,.pdf" onchange="handleUpgradeDocChange(this)" class="file-input-clean">
            <span id="upgrade-doc-preview" class="doc-preview-badge" style="display:none"></span>
          </div>
          <button class="btn-primary" type="submit" style="width:100%">যাচাই ও শিক্ষার্থী প্রোফাইলে রূপান্তর করুন</button>
        </form>
      </div>`}

      <div class="surface-card">
        <div style="display:flex;flex-direction:column;gap:8px">
          <button class="btn-secondary" style="justify-content:flex-start" onclick="showPage('favorites')"><i class="fas fa-heart" style="color:var(--danger)"></i> পছন্দের রুট তালিকা</button>
          ${user.role === 'admin' ? `<button class="btn-secondary" style="justify-content:flex-start" onclick="showPage('admin')"><i class="fas fa-shield-alt" style="color:var(--warn)"></i> অ্যাডমিন কন্ট্রোল প্যানেল</button>` : ''}
          <button class="btn-secondary" style="justify-content:flex-start;color:var(--danger)" onclick="logout()"><i class="fas fa-sign-out-alt"></i> লগ আউট</button>
        </div>
      </div>`;
    }
  } else if (page === 'admin' && user?.role === 'admin') {
    html = `<div id="admin-panel-root">লোড হচ্ছে...</div>`;
    setTimeout(() => renderAdminPanel(), 50);
  }

  el.main.innerHTML = `<div class="page-enter">${html}</div>`;

  if (page === 'routes') applyRouteFilters();
  if (page === 'buses') applyBusFilters();
}

window.setRoutePageCat = function(cat, btn) {
  _routesPageCat = cat;
  qsa('.hero-cat-btn', btn?.parentElement).forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  applyRouteFilters();
};

window.applyRouteFilters = function() {
  const c = $('all-routes');
  if (!c) return;
  const q = ($('route-dir-search')?.value || '').trim().toLowerCase();
  const sort = $('route-dir-sort')?.value || 'popular';
  let list = [...routes];
  if (_routesPageCat !== 'all') list = list.filter(r => r.category === _routesPageCat);
  if (q) {
    list = list.filter(r =>
      (r.name || '').toLowerCase().includes(q) ||
      (r.from || '').toLowerCase().includes(q) ||
      (r.to || '').toLowerCase().includes(q) ||
      (r.busStops || []).some(s => (s.name || '').toLowerCase().includes(q))
    );
  }
  if (sort === 'distance_asc') list.sort((a, b) => (a.distance || 0) - (b.distance || 0));
  else if (sort === 'time_asc') list.sort((a, b) => (a.estimatedTime || 0) - (b.estimatedTime || 0));
  renderRoutes(list, c);
};

window.setBusPageType = function(type, btn) {
  _busesPageType = type;
  qsa('.hero-cat-btn', btn?.parentElement).forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  applyBusFilters();
};

window.applyBusFilters = function() {
  const c = $('all-buses');
  if (!c) return;
  const q = ($('bus-search')?.value || '').trim().toLowerCase();
  let list = buses;
  if (_busesPageType !== 'all') list = list.filter(b => b.type === _busesPageType);
  if (q) {
    list = list.filter(b =>
      (b.name || '').toLowerCase().includes(q) ||
      (b.en || '').toLowerCase().includes(q) ||
      (b.operator || '').toLowerCase().includes(q)
    );
  }
  c.innerHTML = list.length ? list.map(b => {
    const route = routes.find(r => r._id === b.route);
    const fromTo = route ? `${route.from} → ${route.to}` : '';
    return `<div class="bus-card" onclick="showBus('${b._id}')">
      <span class="bus-badge ${b.type}">${b.type.replace(/_/g, ' ')}</span>
      <div class="bus-name">${b.name}</div>
      <div class="bus-op">${b.operator || ''}</div>
      ${fromTo ? `<div style="font-size:11.5px;color:var(--text-dim);margin-bottom:6px">${fromTo}</div>` : ''}
      <div class="bus-fare">৳${b.fare} <small>থেকে</small></div>
    </div>`;
  }).join('') : `<div class="surface-card" style="grid-column:1/-1;text-align:center;color:var(--text-muted)">কোনো বাস পাওয়া যায়নি</div>`;
};

function showModal(h) {
  cacheEl();
  if (el.mcont) el.mcont.innerHTML = h;
  if (el.modal) el.modal.classList.add('active');
}

async function calcManual() {
  const d = $('cal-dist')?.value;
  if (!d || d <= 0) return showToast('সঠিক দূরত্ব লিখুন', 'warning');
  const cat = $('cal-cat')?.value || 'dhaka_city';
  const type = $('cal-type')?.value || 'non_ac';
  const seats = parseInt($('cal-seats')?.value || '52', 10);
  const toll = parseFloat($('cal-toll')?.value || '0');
  const isStudent = $('cal-student')?.checked || false;

  try {
    const r = await fetch(`${API}/fares/calculate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ distance: parseFloat(d), category: cat, busType: type, seatCount: seats, toll, isStudent })
    });
    const res = await r.json();
    if (res.success) {
      const b = res.breakdown;
      const out = $('cal-result');
      if (out) out.innerHTML = `
      <div class="surface-card">
        <h3 style="margin-bottom:10px;font-size:15.5px">ভাড়ার বিস্তারিত বিবরণ</h3>
        <div class="fare-row"><span>দূরত্ব</span><span>${d} কি.মি</span></div>
        <div class="fare-row"><span>বেস রেট</span><span>৳${b.baseRate}/কি.মি</span></div>
        <div class="fare-row"><span>দূরত্ব চার্জ</span><span>৳${b.distanceCharge}</span></div>
        ${b.seatAdjustment > 0 ? `<div class="fare-row"><span>আসন সমন্বয়</span><span>+ ৳${b.seatAdjustment}</span></div>` : ''}
        ${b.studentDiscount > 0 ? `<div class="fare-row"><span>শিক্ষার্থী ছাড় (-৫০%)</span><span style="color:var(--accent)">- ৳${b.studentDiscount}</span></div>` : ''}
        ${b.tollAmount > 0 ? `<div class="fare-row"><span>টোল</span><span>+ ৳${b.tollAmount}</span></div>` : ''}
        ${b.peakHourCharge > 0 ? `<div class="fare-row"><span>পিক আওয়ার চার্জ</span><span>+ ৳${b.peakHourCharge}</span></div>` : ''}
        <div class="fare-row" style="border-top:1px solid var(--border);margin-top:8px;padding-top:10px;color:var(--text)">
          <strong>মোট প্রদেয় ভাড়া</strong>
          <strong style="font-size:22px;color:var(--accent)">৳${res.fare}</strong>
        </div>
      </div>`;
    }
  } catch (e) { showToast('ক্যালকুলেশন ত্রুটি', 'error'); }
}

function logout() {
  localStorage.removeItem('gbd_token');
  user = null;
  favs = [];
  updateUI();
  showPage('home');
  showToast('লগ আউট করা হয়েছে', 'info');
}

// ================ ADMIN PANEL ================
window.addRoute = async function(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/routes`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(Object.fromEntries(fd)) });
    const d = await r.json();
    if (d.success) { showToast('নতুন রুট যোগ হয়েছে', 'success'); e.target.reset(); fetchRoutes(); }
  } catch (e) {}
};

window.addBus = async function(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/buses`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(Object.fromEntries(fd)) });
    const d = await r.json();
    if (d.success) { showToast('নতুন বাস যোগ হয়েছে', 'success'); e.target.reset(); fetchBuses(); }
  } catch (e) {}
};

window.updateBusImage = async function(e) {
  e.preventDefault();
  const busId = $('bus-select')?.value;
  const imageUrl = $('bus-image-url')?.value;
  if (!busId) return showToast('বাস নির্বাচন করুন', 'warning');
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/admin/buses/${busId}/image`, { method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify({ image: imageUrl }) });
    const d = await r.json();
    if (d.success) showToast('ইমেজ আপডেট হয়েছে', 'success');
  } catch (e) { showToast('ইমেজ আপডেট ত্রুটি', 'error'); }
};

window.addTrafficAlert = async function(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/admin/traffic`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(Object.fromEntries(fd)) });
    const d = await r.json();
    if (d.success) { showToast('ট্রাফিক এলার্ট যোগ হয়েছে', 'success'); e.target.reset(); }
  } catch (e) {}
};

window.addAnnouncement = async function(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const tk = localStorage.getItem('gbd_token');
  try {
    const data = Object.fromEntries(fd);
    const r = await fetch(`${API}/admin/announcements`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` }, body: JSON.stringify(data) });
    const d = await r.json();
    if (d.success) { showToast('বিজ্ঞপ্তি যোগ হয়েছে', 'success'); e.target.reset(); fetchAnns(); }
  } catch (e) {}
};

async function renderAdminPanel() {
  const root = $('admin-panel-root');
  if (!root) return;
  const tk = localStorage.getItem('gbd_token');
  let dashStats = { totalUsers: 0, topRoutes: [], recentUsers: [] };

  try {
    const [notifRes, dashRes] = await Promise.all([
      fetch(`${API}/admin/notifications`, { headers: { Authorization: `Bearer ${tk}` } }),
      fetch(`${API}/admin/dashboard`, { headers: { Authorization: `Bearer ${tk}` } })
    ]);
    const notifData = await notifRes.json();
    const dashData = await dashRes.json();
    if (notifData.success) _adminNotifs = notifData.notifications;
    if (dashData.success && dashData.stats) dashStats = dashData.stats;
  } catch (e) { _adminNotifs = []; }

  root.innerHTML = `
  <div class="panel-stat-grid">
    <div class="panel-stat"><div class="num">${routes.length}</div><div class="lbl">মোট রুট</div></div>
    <div class="panel-stat"><div class="num">${buses.length}</div><div class="lbl">মোট বাস</div></div>
    <div class="panel-stat"><div class="num">${dashStats.totalUsers || 0}</div><div class="lbl">নিবন্ধিত ইউজার</div></div>
    <div class="panel-stat"><div class="num">${_adminNotifs.length}</div><div class="lbl">নোটিফিকেশন</div></div>
  </div>
  <div class="dash-grid">
    <div class="dash-col">
      <div class="panel-glass">
        <h3><i class="fas fa-bullhorn" style="color:var(--warn)"></i> জরুরি নোটিফিকেশন পাঠান</h3>
        <form onsubmit="sendNotification(event)">
          <input class="panel-input" name="title" placeholder="শিরোনাম">
          <textarea class="panel-input" name="message" placeholder="বার্তা লিখুন" required style="height:70px;padding:10px 12px;resize:none"></textarea>
          <button class="panel-btn" type="submit">সব ইউজারকে পাঠান</button>
        </form>
      </div>
      <div class="panel-glass">
        <h3><i class="fas fa-plus-circle" style="color:var(--accent)"></i> নতুন রুট যোগ করুন</h3>
        <form onsubmit="addRoute(event)">
          <input class="panel-input" name="name" placeholder="রুটের নাম" required>
          <div class="fg-grid-2">
            <input class="panel-input" name="from" placeholder="কোথা থেকে" required>
            <input class="panel-input" name="to" placeholder="কোথায়" required>
          </div>
          <div class="fg-grid-2">
            <input class="panel-input" type="number" name="distance" placeholder="দূরত্ব (কি.মি)" required>
            <select class="panel-select" name="category"><option value="dhaka_city">ঢাকা সিটি</option><option value="intercity">ইন্টারসিটি</option><option value="long_route">দূরপাল্লা</option></select>
          </div>
          <button class="panel-btn" type="submit">রুট যোগ করুন</button>
        </form>
      </div>
      <div class="panel-glass">
        <h3><i class="fas fa-fire" style="color:var(--danger)"></i> সর্বাধিক খোঁজা রুট</h3>
        ${(dashStats.topRoutes || []).length ? dashStats.topRoutes.map(rt => `
          <div class="admin-list-row">
            <span><strong>${rt.name}</strong> (${rt.from} → ${rt.to})</span>
            <span class="route-badge ${rt.category}">${rt.searchCount || 0} বার</span>
          </div>`).join('') : '<div style="color:var(--text-dim);font-size:12.5px">তথ্য নেই</div>'}
      </div>
    </div>
    <div class="dash-col">
      <div class="panel-glass">
        <h3><i class="fas fa-bus" style="color:var(--accent-2)"></i> নতুন বাস যোগ করুন</h3>
        <form onsubmit="addBus(event)">
          <input class="panel-input" name="name" placeholder="বাসের নাম" required>
          <input class="panel-input" name="operator" placeholder="অপারেটর">
          <div class="fg-grid-2">
            <select class="panel-select" name="type"><option value="non_ac">নন এসি</option><option value="ac">এসি</option><option value="sleeper">স্লিপার</option></select>
            <input class="panel-input" type="number" name="fare" placeholder="ভাড়া" required>
          </div>
          <button class="panel-btn" type="submit">বাস যোগ করুন</button>
        </form>
      </div>
      <div class="panel-glass">
        <h3><i class="fas fa-users" style="color:var(--accent)"></i> সাম্প্রতিক নিবন্ধিত ইউজার</h3>
        ${(dashStats.recentUsers || []).length ? dashStats.recentUsers.map(u => `
          <div class="admin-list-row">
            <div><strong>${u.name || u.username}</strong> <span style="color:var(--text-dim);font-size:11.5px">@${u.username}</span></div>
            <span class="pass-seal ${u.isStudent ? '' : 'regular'}" style="font-size:10.5px">${u.role === 'admin' ? 'ADMIN' : (u.isStudent ? 'শিক্ষার্থী' : 'যাত্রী')}</span>
          </div>`).join('') : '<div style="color:var(--text-dim);font-size:12.5px">কোনো ইউজার নেই</div>'}
      </div>
      <div class="panel-glass">
        <h3><i class="fas fa-bell" style="color:var(--warn)"></i> পাঠানো নোটিফিকেশন</h3>
        <div>${_adminNotifs.length ? _adminNotifs.map(n => `
          <div class="notif-item">
            <div><div class="notif-title">${n.title || 'বিজ্ঞপ্তি'}</div><div class="notif-msg">${n.message}</div></div>
            <button class="panel-btn-sm danger" onclick="deleteNotification('${n._id}')"><i class="fas fa-trash"></i></button>
          </div>`).join('') : '<div style="text-align:center;padding:16px;color:var(--text-dim)">কোনো নোটিফিকেশন নেই</div>'}</div>
      </div>
    </div>
  </div>`;
}

window.sendNotification = async function(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/admin/notify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tk}` },
      body: JSON.stringify({ title: fd.get('title') || 'জরুরি বিজ্ঞপ্তি', message: fd.get('message'), type: 'urgent' })
    });
    const d = await r.json();
    if (d.success) {
      showToast('নোটিফিকেশন পাঠানো হয়েছে', 'success');
      e.target.reset();
      _adminNotifs.unshift(d.notification);
      _cachedNotifs.unshift(d.notification);
      fetchAnns();
      updateNotifBadge();
      renderAdminPanel();
    }
  } catch (e) { showToast('নেটওয়ার্ক ত্রুটি', 'error'); }
};

window.deleteNotification = async function(id) {
  const tk = localStorage.getItem('gbd_token');
  try {
    const r = await fetch(`${API}/admin/notifications/${id}`, { method: 'DELETE', headers: { Authorization: `Bearer ${tk}` } });
    const d = await r.json();
    if (d.success) {
      _adminNotifs = _adminNotifs.filter(n => n._id !== id);
      _cachedNotifs = _cachedNotifs.filter(n => n._id !== id);
      updateNotifBadge();
      renderAdminPanel();
      showToast('নোটিফিকেশন ডিলিট হয়েছে', 'info');
    }
  } catch (e) {}
};

document.addEventListener('click', e => {
  qsa('.autocomplete-dropdown').forEach(dd => {
    if (!dd.contains(e.target) && !dd.parentElement?.contains(e.target)) dd.remove();
  });
});

init();
