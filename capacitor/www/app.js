// RTL = -1 when the app runs right-to-left (Arabic): horizontal slides and swipes mirror
const RTL = document.getElementById('device').dir === 'rtl' ? -1 : 1;
// Saba Wallet prototype — screen flow, keypads, card stack. Sample data only.
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const device = $('#device');
const screens = Object.fromEntries($$('.screen').map(s => [s.dataset.screen, s]));
let current = null, splashTimer = null;

function go(name) {
  const next = screens[name];
  if (!next || next === current) return;
  if (current) { const prev = current; prev.classList.add('leaving'); prev.classList.remove('active'); setTimeout(() => prev.classList.remove('leaving'), 340); }
  next.classList.add('active');
  current = next;
  $('#jump').value = name;
  onEnter[name]?.();
  placeTabbar(name);
}

const onEnter = {
  splash() { $$('.splash-mark, .splash-bank', screens.splash).forEach(e => e.replaceWith(e.cloneNode(true))); /* replay the intro each time */ clearTimeout(splashTimer); splashTimer = setTimeout(() => current === screens.splash && (localStorage.getItem('sw-user') ? signinReturning() : go('onboarding')), 3700); },
  onboarding() { setSlide(0); },
  signin() { setTimeout(() => phone.focus(), 350); },
  otp() { otp.reset(); },
  pin() { pin.reset(); },
  unlock() { unlock.reset(); },
  register() { reg.show(1); },
  forgot() { $$('#forgotForm .f').forEach(f => f.classList.remove('err')); },
  bio() { $('#bioArt').classList.remove('done'); },
  home() { $('.tabbar').classList.remove('tb-hide'); localStorage.setItem('sw-user', DEMO_WALLET); /* remember this wallet on the device (sample number) */ stack.layout(false); if (flow.notice) { flow.notice = false; setTimeout(securityNotice, 450); } }
};

// review controls
$('#jump').innerHTML = $$('.screen').map(s => `<option value="${s.dataset.screen}">${s.dataset.name}</option>`).join('');
$('#jump').addEventListener('change', e => go(e.target.value));
$('#restart').addEventListener('click', () => go('splash'));
$('#themeToggle').addEventListener('click', e => {
  const dark = device.dataset.theme !== 'dark';
  device.dataset.theme = dark ? 'dark' : 'light';
  e.target.textContent = dark ? '☀️ Light' : '🌙 Dark';
  e.target.setAttribute('aria-pressed', dark);
});
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go);
  const s = e.target.closest('[data-soon]'); if (s) toast(`${s.dataset.soon}: الشاشة قيد التصميم، بانتظار خريطة التطبيق من المطوّر.`);
});

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

// onboarding
let slide = 0;
function setSlide(i) {
  slide = i;
  $('#obTrack').style.transform = `translateX(${RTL * -100 * i}%)`;
  $$('#obDots span').forEach((d, k) => d.classList.toggle('on', k === i));
  $('#obNext').textContent = i === 2 ? 'ابدأ الآن' : 'التالي';
}
$('#obNext').addEventListener('click', () => slide < 2 ? setSlide(slide + 1) : go('signin'));
(() => { // swipe between slides
  let x0 = null;
  const t = $('#obTrack');
  const arts = $$('.ob-art img');
  const tilt = (dx, dy = 0) => arts.forEach(a => a.style.transform = `translate(${dx * .12}px, ${dy}px) rotate(${dx * .03}deg)`); // glass drifts a little against the finger
  t.addEventListener('pointerdown', e => { x0 = e.clientX; arts.forEach(a => a.style.transition = 'none'); });
  t.addEventListener('pointermove', e => { if (x0 !== null) tilt(Math.max(-120, Math.min(120, e.clientX - x0))); });
  const settle = () => { arts.forEach(a => a.style.transition = ''); tilt(0); };
  t.addEventListener('pointercancel', () => { x0 = null; settle(); });
  // phone tilt: a few pixels of drift, like light moving through the glass (Android; iOS needs a permission prompt, so it stays still)
  addEventListener('deviceorientation', e => { if (x0 === null && e.gamma != null && $('[data-screen=onboarding]').classList.contains('on')) tilt(Math.max(-40, Math.min(40, e.gamma)), Math.max(-6, Math.min(6, (e.beta - 45) / 5))); });
  t.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; settle();
    if (RTL * dx < -40 && slide < 2) setSlide(slide + 1); else if (RTL * dx > 40 && slide > 0) setSlide(slide - 1); });
})();

// flow state: which journey the shared screens (phone, OTP, PIN) belong to
const DEMO_WALLET = '77123412', DEMO_PIN = '1234'; // sample data only
const flow = { mode: 'login', notice: false };     // mode: login | signup | reset
const icon = n => `<svg class="i"><use href="assets/icons.svg#${n}"/></svg>`;

function signinReturning() { setMode('login'); go('unlock'); } // this device knows the wallet: straight to the PIN
function setMode(mode) {
  flow.mode = mode;
  const up = mode === 'signup';
  $('#signinTitle').textContent = up ? 'افتح محفظتك' : 'تسجيل الدخول';
  $('#signinSub').textContent = up ? 'أدخل رقم هاتفك، وسنرسل إليك رمز تأكيد.' : 'أدخل رقم هاتفك المسجّل في محفظة سبأ.';
  $('#switchTxt').textContent = up ? 'لديك محفظة؟' : 'ليس لديك محفظة؟';
  $('#switchMode').textContent = up ? 'تسجيل الدخول' : 'افتح محفظة';
  phone.dispatchEvent(new Event('input'));
}
$('#switchMode').addEventListener('click', () => { setMode(flow.mode === 'signup' ? 'login' : 'signup'); phone.focus(); });
$('#signinBack').addEventListener('click', () => go('onboarding'));

const phone = $('#phone');
const digits = () => phone.value.replace(/\D/g, '');
phone.addEventListener('input', () => {
  const d = digits().slice(0, 8);
  phone.value = d.replace(/(\d{2})(?=\d)/g, '$1 ');
  const ok = /^77\d{6}$/.test(d), bad = d.length === 8 && !ok;
  $('#phoneNext').disabled = !ok;
  $('#phoneHelp').textContent = bad ? 'أرقام محفظة سبأ تبدأ بـ 77.' : '8 أرقام تبدأ بـ 77.';
  $('#phoneHelp').classList.toggle('danger', bad); $('#phoneBox').classList.toggle('invalid', bad);
});
phone.addEventListener('keydown', e => { if (e.key === 'Enter' && !$('#phoneNext').disabled) $('#phoneNext').click(); });
const masked = d => `+253 ${d.slice(0, 2)} •• •• ${d.slice(6)}`; // numbers are masked on screen
function busy(btn, ms, then) { btn.classList.add('loading'); setTimeout(() => { btn.classList.remove('loading'); then(); }, ms); }
$('#phoneNext').addEventListener('click', e => busy(e.currentTarget, 600, () => {
  const d = digits(), known = d === DEMO_WALLET;
  $('#otpPhone').textContent = masked(d);
  if (flow.mode === 'login' && !known) return sheet(`
    <div class="sheet-ic">${icon('user-plus')}</div>
    <h2 id="sheetTitle">لا توجد محفظة بهذا الرقم</h2>
    <p>الرقم <b dir="ltr">${masked(d)}</b> غير مسجّل بعد. يمكنك فتح محفظة سبأ الآن في دقائق.</p>
    <button class="btn primary" type="button" data-sheet="signup">افتح محفظة</button>
    <button class="btn ghost" type="button" data-sheet="close">تغيير الرقم</button>`);
  if (flow.mode === 'signup' && known) return sheet(`
    <div class="sheet-ic">${icon('wallet')}</div>
    <h2 id="sheetTitle">لديك محفظة بالفعل</h2>
    <p>الرقم <b dir="ltr">${masked(d)}</b> مرتبط بمحفظة سبأ. سجّل الدخول بدلاً من ذلك.</p>
    <button class="btn primary" type="button" data-sheet="login">تسجيل الدخول</button>
    <button class="btn ghost" type="button" data-sheet="close">تغيير الرقم</button>`);
  go('otp');
}));

// bottom sheet
function sheet(html) { $('#sheet').innerHTML = html; $('#sheetWrap').hidden = false; setTimeout(() => $('#sheet .btn')?.focus(), 50); }
function closeSheet() { $('#sheetWrap').hidden = true; clearTimeout(bioTimer); }
$('#sheetWrap').addEventListener('click', e => {
  if (e.target.id === 'sheetWrap') return closeSheet();
  const a = e.target.closest('[data-sheet]')?.dataset.sheet; if (!a) return;
  closeSheet();
  if (a === 'signup') { setMode('signup'); go('otp'); }
  if (a === 'login') { setMode('login'); go('otp'); } // a new device always confirms the number first
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheetWrap').hidden) closeSheet(); });
function securityNotice() { sheet(`
  <div class="sheet-ic">${icon('shield-check')}</div>
  <h2 id="sheetTitle">حافظ على أمان حسابك</h2>
  <p>حماية حسابك تبدأ منك.</p>
  <ul>
    <li>${icon('warning')}<span><b>لا تشارك رمزك السري أو رمز التحقق</b> مع أي شخص، حتى لو ادّعى أنه من موظفي بنك سبأ الأفريقي.</span></li>
    <li>${icon('warning')}<span><b>لا ننظّم أي مسابقات</b> تطلب رقم حسابك أو رمزك السري أو رمز التحقق.</span></li>
  </ul>
  <button class="btn primary" type="button" data-sheet="close">فهمت</button>`); }

// keypads
const backIcon = '<svg viewBox="0 0 24 24"><path d="M9 6h11v12H9l-6-6zM12 10l4 4m0-4-4 4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
$$('.keypad').forEach(k => {
  k.innerHTML = [1,2,3,4,5,6,7,8,9].map(n => `<button type="button" data-k="${n}">${n}</button>`).join('') +
    (k.dataset.target === 'unlock' ? `<button type="button" class="kp-bio" data-k="bio" aria-label="${BIO ? BIO.login : 'الدخول بالبصمة'}">${icon(BIO ? BIO.icon : 'face-id')}</button>` : '<span></span>') +
    '<button type="button" data-k="0">0</button>' + `<button type="button" data-k="del" aria-label="حذف">${backIcon}</button>`;
  k.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) pads[k.dataset.target].key(b.dataset.k); });
});
document.addEventListener('keydown', e => {
  const f = pads[current?.dataset.screen]; if (!f || !$('#sheetWrap').hidden) return;
  if (/^\d$/.test(e.key)) f.key(e.key); else if (e.key === 'Backspace') f.key('del');
});

const otp = {
  v: '', timer: null,
  reset() { this.v = ''; this.draw(); $('#otpBoxes').classList.remove('ok'); this.count(45); },
  key(k) { if (this.v.length === 6 && k !== 'del') return; this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length === 6) { $('#otpBoxes').classList.add('ok'); setTimeout(() => go({ login: 'unlock', signup: 'register', reset: 'pin' }[flow.mode]), 550); } },
  draw() { $$('#otpBoxes span').forEach((s, i) => { s.textContent = this.v[i] || ''; s.classList.toggle('filled', i < this.v.length); s.classList.toggle('cur', i === this.v.length); }); },
  count(n) { clearInterval(this.timer); const el = $('#otpTimer');
    const tick = () => { el.innerHTML = n > 0 ? `إعادة الإرسال بعد 0:${String(n).padStart(2, '0')}` : '<button class="link" type="button" id="resend">إعادة إرسال الرمز</button>'; n--; if (n < -1) clearInterval(this.timer); };
    tick(); this.timer = setInterval(tick, 1000); }
};
document.addEventListener('click', e => { if (e.target.id === 'resend') { otp.count(45); toast('أرسلنا رمزاً جديداً.'); } });

const pin = {
  v: '', first: null,
  reset() { this.v = ''; this.first = null; this.title(); this.draw(); },
  title() { const r = flow.mode === 'reset'; $('#pinTitle').textContent = this.first ? (r ? 'أكّد رمزك السري الجديد' : 'أكّد رمزك السري') : (r ? 'أنشئ رمزاً سرياً جديداً' : 'أنشئ رمزك السري');
    $('#pinSub').textContent = this.first ? 'أدخل الأرقام الأربعة نفسها مرة أخرى.' : '4 أرقام تستخدمها لفتح التطبيق وتأكيد عملياتك.'; },
  key(k) { if (this.v.length === 4 && k !== 'del') return; $('#pinErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (!this.first) { this.first = this.v; this.v = ''; this.title(); this.draw(); }
      else if (this.first === this.v) { if (flow.mode === 'reset') { signinReturning(); toast('تم تغيير رمزك السري. أدخل الرمز الجديد.'); } else if (flow.mode === 'change') { setMode('login'); go('profile'); toast('تم تغيير رمزك السري.'); } else go('bio'); }
      else { $('#pinDots').classList.add('shake'); $('#pinErr').hidden = false;
        setTimeout(() => { $('#pinDots').classList.remove('shake'); this.first = null; this.v = ''; this.title(); this.draw(); }, 450); }
    }, 180); },
  draw() { $$('#pinDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};

$('#bioYes').addEventListener('click', () => { flow.notice = true; $('#bioArt').classList.add('done'); toast('تم تفعيل البصمة.'); setTimeout(() => go('home'), 900); });

// unlock (returning user): PIN or Face ID
const unlock = {
  v: '',
  reset() { this.v = ''; this.draw(); $('#unlockErr').hidden = true; },
  key(k) {
    if (k === 'bio') return faceId();
    if (this.v.length === 4 && k !== 'del') return; $('#unlockErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (this.v === DEMO_PIN) { flow.notice = true; go('home'); return; }
      $('#unlockDots').classList.add('shake'); $('#unlockErr').hidden = false;
      setTimeout(() => { $('#unlockDots').classList.remove('shake'); this.v = ''; this.draw(); }, 450);
    }, 180);
  },
  draw() { $$('#unlockDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};
function faceId() {
  sheet(`<div class="bio-art" id="sheetBio" aria-hidden="true">${$('#bioArt').innerHTML}</div><h2 id="sheetTitle">${BIO.name}</h2><p>${BIO.signin}</p>`);
  setTimeout(() => { $('#sheetBio')?.classList.add('done'); }, 1100);
  setTimeout(() => { if ($('#sheetBio')) { closeSheet(); flow.notice = true; go('home'); } }, 1600);
}
$('#notYou').addEventListener('click', () => { localStorage.removeItem('sw-user'); setMode('login'); phone.value = ''; phone.dispatchEvent(new Event('input')); go('signin'); });
$('#toForgot').addEventListener('click', () => go('forgot'));
$('#otpBack').addEventListener('click', () => go(flow.mode === 'reset' ? 'forgot' : 'signin'));
const pads = { otp, pin, unlock };

// form helpers: each .f shows its own bold error under the field
const today = new Date().toISOString().slice(0, 10);
function check(scope, rules) {
  let first = null;
  for (const [key, ok] of Object.entries(rules)) {
    const f = $(`.f[data-f="${key}"]`, scope); const good = ok();
    f.classList.toggle('err', !good);
    if (!good && !first) first = f;
  }
  if (first) { first.scrollIntoView({ block: 'center', behavior: 'smooth' }); $('input, button, select', first)?.focus({ preventScroll: true }); }
  return !first;
}
$$('.f input, .f select').forEach(el => el.addEventListener('input', () => el.closest('.f').classList.remove('err')));
$$('.f input[type=checkbox]').forEach(el => el.addEventListener('change', () => el.closest('.f').classList.remove('err')));

// forgot PIN
$('#forgotNext').addEventListener('click', e => {
  const s = $('#forgotForm');
  if (!check(s, { idnum: () => $('#fId').value.trim().length >= 4, dob: () => $('#fDob').value && $('#fDob').value < today })) return;
  busy(e.currentTarget, 600, () => { flow.mode = 'reset'; $('#otpPhone').textContent = masked(DEMO_WALLET); go('otp'); });
});

// open a wallet: 3 steps
const reg = {
  step: 1,
  show(n) {
    this.step = n;
    $$('.reg-step').forEach(s => s.hidden = +s.dataset.step !== n);
    $$('.steps span').forEach((s, i) => s.classList.toggle('on', i < n));
    $('#stepOf').textContent = `${n}/3`;
    $('#regNext').textContent = n === 3 ? 'إنشاء محفظتي' : 'متابعة';
    $('#regBody').scrollTop = 0;
  },
  rules: {
    1: s => ({ name: () => $('#rName').value.trim().split(/\s+/).length >= 2, gender: () => !!$('.seg [aria-checked="true"]', s), dob: () => $('#rDob').value && $('#rDob').value < today }),
    2: () => ({ idnum: () => $('#rId').value.trim().length >= 4, issue: () => $('#rIssue').value && $('#rIssue').value <= today, expiry: () => $('#rExp').value && $('#rExp').value > today }),
    3: () => ({ addr: () => $('#rAddr').value.trim().length >= 3, terms: () => $('#rTerms').checked })
  }
};
$('#regNext').addEventListener('click', e => {
  const s = $(`.reg-step[data-step="${reg.step}"]`);
  if (!check(s, reg.rules[reg.step](s))) return;
  if (reg.step < 3) return reg.show(reg.step + 1);
  busy(e.currentTarget, 800, () => go('pin'));
});
$('#regBack').addEventListener('click', () => reg.step > 1 ? reg.show(reg.step - 1) : go('signin'));
$$('.seg').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('[role=radio]'); if (!b) return;
  $$('[role=radio]', g).forEach(x => x.setAttribute('aria-checked', x === b));
  g.closest('.f').classList.remove('err');
}));

// money: decimals smaller, like a bank statement ('185.40' → 185<small>.40</small>)
const amtHTML = s => String(s).replace(/(\.\d+)$/, '<small>$1</small>');
// card stack — spec: Handoff/motion-card-stack.md
const stack = (() => {
  const el = $('#stack');
  let cards = $$('.card', el);            // cards[0] = front
  const H = 196, STACK_H = 222, S = 0.92, LIFT_Y = -56, LIFT_MS = 190, DROP_MS = 340;
  const backY = STACK_H - H * S;           // back card bottom-aligned under the front card
  const EASE = 'cubic-bezier(.22,.8,.3,1)';
  let busy = false, drag = null;

  const pose = (c, y, s, o, z, ms) => {
    c.style.transition = ms ? `transform ${ms}ms ${EASE}, opacity ${ms}ms ${EASE}` : 'none';
    c.style.transformOrigin = 'top center';
    c.style.transform = `translateY(${y}px) scale(${s})`;
    c.style.opacity = o; c.style.zIndex = z;
    c.classList.toggle('back', z < 3 && y > 0.5);
  };
  function layout(anim = true) { cards.forEach((c, i) => i === 0 ? pose(c, 0, 1, 1, 3, anim ? 250 : 0) : pose(c, backY, S, i === 1 ? 0.6 : 0, 3 - i, anim ? 250 : 0)); }
  function follow(p, dy) { // p 0..1 drag progress
    pose(cards[0], dy, 1, 1 - p * 0.4, 3, 0);
    if (cards[1]) pose(cards[1], backY * (1 - p), S + (1 - S) * p, 0.6 + 0.4 * p, 2, 0);
  }
  function next(fromY = 0) {
    if (busy || cards.length < 2) return; busy = true;
    const [front, back] = cards, D = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : LIFT_MS + DROP_MS;
    const top = Math.min(fromY, LIFT_Y);
    pose(back, 0, 1, 1, 2, D);                         // the next card comes forward the whole time
    front.style.transition = 'none';
    const a = front.animate([                          // one keyframed move: up, under, down. No pause at the top.
      { transform: `translateY(${fromY}px) scale(1)`, opacity: 1, zIndex: 3, easing: 'cubic-bezier(.25,.6,.35,1)' },
      { offset: .36, transform: `translateY(${top}px) scale(.97)`, opacity: 1, zIndex: 3, easing: 'steps(1, end)' },
      { offset: .37, transform: `translateY(${top + 2}px) scale(.968)`, opacity: .95, zIndex: 1, easing: 'cubic-bezier(.45,0,.25,1)' },
      { transform: `translateY(${backY}px) scale(${S})`, opacity: .6, zIndex: 1 }], { duration: D, fill: 'forwards' });
    setTimeout(() => front.classList.add('back'), D * .37); // its text fades as it goes under
    a.onfinish = () => { pose(front, backY, S, 0.6, 1, 0); a.cancel(); cards = [...cards.slice(1), front]; layout(false); busy = false; };
  }
  el.addEventListener('pointerdown', e => { if (busy || e.target.closest('.eye')) return; drag = { y0: e.clientY, t0: performance.now(), dy: 0 }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag) return; let dy = e.clientY - drag.y0; if (dy > 0) dy = dy * 0.25; drag.dy = dy; follow(Math.min(1, Math.max(0, -dy / H)), dy); });
  el.addEventListener('pointerup', e => {
    if (!drag) return; const { dy, t0 } = drag; drag = null;
    const v = dy / Math.max(1, performance.now() - t0); // px per ms
    if (Math.abs(dy) < 6) return next();                // tap
    if (-dy > H * 0.3 || v < -0.7) next(dy); else layout(true);
  });
  el.addEventListener('pointercancel', () => { drag = null; layout(true); });
  el.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'Enter') { e.preventDefault(); next(); } });
  // hide / show balance
  el.addEventListener('click', e => { const b = e.target.closest('.eye'); if (!b) return; e.stopPropagation();
    const off = !b.classList.contains('off');
    $$('.eye', el).forEach(x => { x.classList.toggle('off', off); x.setAttribute('aria-label', off ? 'إظهار الرصيد' : 'إخفاء الرصيد'); });
    $$('.card-bal b', el).forEach(x => x.innerHTML = off ? '••••••' : amtHTML(x.dataset.amt)); });
  $$('.card-bal b', el).forEach(x => x.innerHTML = amtHTML(x.dataset.amt));
  return { layout, next, order: () => cards.map(c => c.dataset.cur) };
})();
window.__stack = stack; // for testing

go('splash');

/* Ad carousel: auto-advance every 6 s, pauses while touched or hidden, swipe and dots */
(() => {
  const root = document.getElementById('ads'); if (!root) return;
  const slides = [...root.querySelectorAll('.ad-slide')], dots = root.querySelector('.ads-dots'), n = slides.length;
  const EVERY = 6000; // shortcut: fixed 6 s (brief says 5–7 s); make per-banner if marketing asks
  let cur = 0, timer = 0, held = false, x0 = null, moved = false;
  dots.innerHTML = slides.map((_, i) => `<button type="button" role="tab" aria-label="العرض ${i + 1}"></button>`).join('');
  const off = k => { let o = (k - cur + n) % n; return o > n / 2 ? o - n : o; };
  const place = (prev) => slides.forEach((s, k) => {
    const o = off(k), was = prev == null ? o : ((k - prev + n) % n > n / 2 ? (k - prev + n) % n - n : (k - prev + n) % n);
    s.style.transition = Math.abs(o - was) > 1 ? 'none' : '';           // wrap-around slide jumps without crossing
    s.style.transform = `translateX(${RTL * o * 104}%)`;
    s.setAttribute('aria-hidden', o !== 0); s.tabIndex = o === 0 ? 0 : -1;
    dots.children[k].setAttribute('aria-selected', o === 0);
  });
  const show = k => { const prev = cur; cur = (k + n) % n; place(prev); };
  const arm = () => { clearInterval(timer); timer = setInterval(() => { if (!held && !document.hidden && root.closest('.screen.active')) show(cur + 1); }, EVERY); };
  dots.addEventListener('click', e => { const i = [...dots.children].indexOf(e.target.closest('button')); if (i >= 0) { show(i); arm(); } });
  const track = root.querySelector('.ads-track');
  track.addEventListener('pointerdown', e => { held = true; x0 = e.clientX; moved = false; });
  track.addEventListener('pointermove', e => { if (x0 != null && Math.abs(e.clientX - x0) > 8) moved = true; });
  const end = e => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; held = false;
    if (Math.abs(dx) > 40) { show(cur + (RTL * dx < 0 ? 1 : -1)); arm(); } };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', () => { x0 = null; held = false; });
  track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true); // a swipe is not a tap
  place(); arm();
  window.__ads = { show, current: () => cur };
})();
$('#bioNo').addEventListener('click', () => { flow.notice = true; go('home'); });

/* ===== Services: same menus as the developer build (Screenshots/, 21-12-2026). Sample data only. ===== */
const remit = () => [
  { id: 'send', t: 'إرسال حوالة', i: 'remittance-send', form: 'remit' },
  { id: 'status', t: 'حالة الحوالة', i: 'remittance-search', form: 'code-remit' },
  { id: 'cancel', t: 'إلغاء حوالة', i: 'remittance-cancel', form: 'code-remit' },
  { id: 'reports', t: 'التقارير', i: 'reports', info: 'reports' }];
// shortcut: partner logos (D-MONEY, IRMAAN, Saba Express) and country flags use icons until the official files arrive
const SVC = [
  { id: 'transfer', t: 'تحويل', i: 'transfer', kids: [
    { id: 'wallet', t: 'محفظة أخرى', i: 'wallet', form: 'wallet' },
    { id: 'bank', t: 'حساب بنكي', i: 'bank', form: 'bank' },
    { id: 'merchant', t: 'التاجر', i: 'merchant', form: 'merchant' },
    { id: 'dmoney', t: 'D-MONEY', i: 'wallet-out', kids: [
      { id: 'out', t: 'إلى D-MONEY', i: 'wallet-out', form: 'dmoney-out' },
      { id: 'in', t: 'من D-MONEY', i: 'wallet-in', form: 'dmoney-in' }] },
    { id: 'express', t: 'سبأ إكسبرس', i: 'remittance-send', kids: remit() },
    { id: 'irmaan', t: 'IRMAAN', i: 'international', kids: remit() },
    { id: 'ye', t: 'اليمن', i: 'international', kids: remit() },
    { id: 'so', t: 'الصومال', i: 'international', kids: remit() },
    { id: 'et', t: 'إثيوبيا', i: 'international', kids: remit() },
    { id: 'ae', t: 'الإمارات', i: 'international', kids: remit() },
    { id: 'world', t: 'العالم', i: 'international', kids: remit() },
    { id: 'mine', t: 'حساباتي', i: 'between-accounts', form: 'between' }] },
  { id: 'pay', t: 'سبأ باي', i: 'qr-code', form: 'pay' },
  { id: 'bills', t: 'سداد الفواتير', i: 'bills', empty: 'قائمة الجهات والمفوترين تُضاف عند وصول شعاراتها الرسمية.' },
  { id: 'cash', t: 'سحب نقدي', i: 'cash-withdraw', kids: [
    { id: 'bank', t: 'عبر البنك', i: 'bank', form: 'cash-bank' },
    { id: 'agent', t: 'عبر وكيل', i: 'agent', form: 'cash-agent' },
    { id: 'atm', t: 'الصراف الآلي', i: 'atm', kids: [
      { id: 'issue', t: 'إصدار قسيمة', i: 'voucher-add', form: 'voucher-issue' },
      { id: 'cancel', t: 'إلغاء قسيمة', i: 'voucher-cancel', form: 'code-voucher' },
      { id: 'check', t: 'استعلام عن قسيمة', i: 'voucher-search', form: 'code-voucher' }] }] },
  { id: 'topup', t: 'تغذية المحفظة', i: 'wallet-topup', kids: [
    { id: 'dmoney', t: 'من D-MONEY', i: 'wallet-in', form: 'dmoney-in' },
    { id: 'bank', t: 'عن طريق البنك', i: 'branch', info: 'branches' },
    { id: 'agent', t: 'عن طريق الوكيل', i: 'agent', info: 'agents' }] },
  { id: 'store', t: 'المتجر الرقمي', i: 'store', kids: [
    { id: 'apps', t: 'التطبيقات', i: 'apps', empty: true }, { id: 'shop', t: 'التسوق', i: 'cart', empty: true },
    { id: 'tel', t: 'الاتصالات', i: 'airtime', empty: true }, { id: 'pay', t: 'المحافظ والدفع', i: 'wallet', empty: true },
    { id: 'fun', t: 'الترفيه والخدمات', i: 'entertainment', empty: true }, { id: 'fav', t: 'المفضلة', i: 'star', empty: true }] },
  { id: 'history', t: 'سجل العمليات', i: 'history', go: 'history' }];

const svc = { path: [] };
const findPath = ids => { let list = SVC, node = null, trail = []; for (const id of ids) { node = list.find(n => n.id === id); if (!node) return null; trail.push(node); list = node.kids || []; } return trail; };
function drawSvc() {
  const trail = findPath(svc.path) || [], here = trail.at(-1), list = here ? here.kids : SVC;
  $('#svc').innerHTML = (here ? `<div class="svc-head"><button class="back" type="button" id="svcUp" aria-label="رجوع">${icon('chevron-left')}</button><h2>${here.t}</h2></div>` : '') +
    `<div class="svc-list">${list.map(n => `<button type="button" class="tile" data-id="${n.id}">${icon(n.i)}<span>${n.t}</span>${n.kids ? icon('chevron-left').replace('class="i"', 'class="i more"') : ''}</button>`).join('')}</div>`;
  fitLabels();
}
function openNode(trail) {
  const n = trail.at(-1), ids = trail.map(x => x.id);
  if (n.kids) { svc.path = ids; drawSvc(); $('#svc').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (n.go) return go(n.go);
  if (n.soon) return toast(`${n.t}: الشاشة قيد التصميم.`);
  if (n.empty) return sheet(`<div class="sheet-ic">${icon(n.i)}</div><h2 id="sheetTitle">${n.t}</h2><p>${n.empty === true ? 'المنتجات تُضاف من قائمة المطوّر.' : n.empty}</p><button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
  if (n.info === 'branches') return sheet(`<div class="sheet-ic">${icon('branch')}</div><h2 id="sheetTitle">التغذية عن طريق البنك</h2><p>يمكنك تغذية محفظتك من أحد فروع بنك سبأ الأفريقي:</p>
    <ul class="plain"><li>الفرع الرئيسي</li><li>فرع حمودي</li><li>فرع شارع 13</li><li>فرع فريزون</li></ul><button class="btn primary" type="button" data-sheet="close">إغلاق</button>`);
  if (n.info === 'agents') return sheet(`<div class="sheet-ic">${icon('agent')}</div><h2 id="sheetTitle">التغذية عن طريق الوكيل</h2><p>يمكنك تغذية محفظتك عبر وكلائنا المعتمدين في مدينة جيبوتي وجميع محافظات البلاد.</p><button class="btn primary" type="button" data-sheet="close">موافق</button>`);
  if (n.info === 'reports') return reportsSheet(n, trail.at(-2));
  openForm(trail);
}
$('#svc').addEventListener('click', e => {
  if (e.target.closest('#svcUp')) { svc.path.pop(); return drawSvc(); }
  const b = e.target.closest('.tile'); if (!b) return;
  openNode(findPath([...svc.path, b.dataset.id]));
});
document.addEventListener('click', e => { const b = e.target.closest('[data-path]'); if (b) openNode(findPath(b.dataset.path.split('/'))); });
/* quick access: 3 slots the user fills with any service; empty (+) on a new wallet. Kept on the device. */
const quickGet = () => { try { const q = JSON.parse(localStorage.getItem('sw-quick')); if (Array.isArray(q) && q.length === 3) return q; } catch {} return [null, null, null]; };
const quickSet = q => { localStorage.setItem('sw-quick', JSON.stringify(q)); drawQuick(); };
function drawQuick() {
  $('#quick').innerHTML = quickGet().map((p, i) => {
    const n = p && findPath(p.split('/'))?.at(-1);
    return n ? `<button type="button" data-path="${p}" data-slot="${i}">${icon(n.i)}<span${n.t.length > 11 ? ' class="long"' : ''}>${n.t}</span></button>`
             : `<button type="button" class="qa-empty" data-slot="${i}" aria-label="إضافة اختصار">${icon('plus')}<span>إضافة</span></button>`;
  }).join('');
}
let quickSlot = 0, quickHold = null, quickHeld = false;
function pickQuick(slot) {
  quickSlot = slot; const used = quickGet();
  const groups = [{ t: 'خدمات رئيسية', items: SVC.filter(n => !n.kids).map(n => ({ p: n.id, n })) },
    ...SVC.filter(n => n.kids).map(t => ({ t: t.t, items: t.kids.map(k => ({ p: `${t.id}/${k.id}`, n: k })) }))];
  sheet(`<h2 id="sheetTitle">اختر خدمة للوصول السريع</h2><div class="qpick">${groups.map(g => `<h3>${g.t}</h3><div class="qpick-grid">${g.items.map(it =>
    `<button type="button" class="tile" data-qp="${it.p}"${used.includes(it.p) ? ' disabled' : ''}>${icon(it.n.i)}<span>${it.n.t}</span></button>`).join('')}</div>`).join('')}</div>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60);
}
function manageQuick(slot) {
  quickSlot = slot;
  sheet(`<h2 id="sheetTitle">الوصول السريع</h2><ul class="plain">
    <li><button type="button" data-qm="change">${icon('edit')}<span>تغيير الخدمة</span></button></li>
    <li><button type="button" data-qm="remove" class="danger">${icon('trash')}<span>إزالة من الوصول السريع</span></button></li></ul>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60);
}
$('#quick').addEventListener('click', e => {
  const b = e.target.closest('[data-slot]'); if (!b) return;
  if (quickHeld) { quickHeld = false; e.stopPropagation(); return; }           // a long press already opened the menu
  if (b.classList.contains('qa-empty')) { e.stopPropagation(); pickQuick(+b.dataset.slot); }
}, true);
$('#quick').addEventListener('pointerdown', e => { const b = e.target.closest('[data-path]'); if (!b) return;
  quickHold = setTimeout(() => { quickHeld = true; manageQuick(+b.dataset.slot); }, 550); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(t => $('#quick').addEventListener(t, () => clearTimeout(quickHold)));
$('#quick').addEventListener('contextmenu', e => e.preventDefault());
$('#sheet').addEventListener('click', e => {
  const p = e.target.closest('[data-qp]')?.dataset.qp, m = e.target.closest('[data-qm]')?.dataset.qm;
  if (p) { const q = quickGet(), first = !q.some(Boolean); q[quickSlot] = p; quickSet(q); closeSheet();
    toast(first ? 'أُضيفت. اضغط مطولاً على الاختصار لتغييره.' : 'أُضيفت إلى الوصول السريع.'); }
  if (m === 'change') pickQuick(quickSlot);
  if (m === 'remove') { const q = quickGet(); q[quickSlot] = null; quickSet(q); closeSheet(); toast('أُزيلت من الوصول السريع.'); }
});
drawQuick();
// tab bar hides while the user reads down the home screen and comes back as soon as they scroll up (or reach the top)
let tbY = 0;
$('#homeScroll').addEventListener('scroll', e => {
  const y = e.target.scrollTop, bar = $('.tabbar'); if (Math.abs(y - tbY) < 8) return;
  bar.classList.toggle('tb-hide', y > tbY && y > 60); tbY = y;
}, { passive: true });
$('#tabHome').addEventListener('click', () => { svc.path = []; drawSvc(); $('#homeScroll').scrollTo({ top: 0, behavior: 'smooth' }); });
drawSvc();

/* all services in one place: every group with its services, plus a search */
function drawAll(q = '') {
  q = q.trim(); const hit = n => !q || n.t.includes(q);
  const tile = (n, p) => `<button type="button" class="tile" data-p="${p}">${icon(n.i)}<span>${n.t}</span></button>`;
  const groups = SVC.filter(n => n.kids).map(g => [g.t, g.kids.filter(hit).map(k => tile(k, g.id + '/' + k.id))]);
  groups.push(['خدمات أخرى', SVC.filter(n => !n.kids && hit(n)).map(n => tile(n, n.id))]);
  const html = groups.filter(g => g[1].length).map(([t, tiles]) => `<section class="all-grp"><h3>${t}</h3><div class="svc-list">${tiles.join('')}</div></section>`).join('');
  $('#allSvc').innerHTML = html || '<p class="muted center">لا توجد خدمة بهذا الاسم.</p>';
  fitLabels();
}
onEnter.services = () => { $('#allSearch').value = ''; drawAll(); };
$('#allSearch').addEventListener('input', e => drawAll(e.target.value));
$('#allSvc').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b) return; const trail = findPath(b.dataset.p.split('/'));
  if (trail.at(-1).kids) go('home');   // a group inside a group opens in the home grid
  openNode(trail);
});

/* one form for every service: fields per type */
const F = {
  amount: () => `<div class="f" data-f="amount"><label for="fAmt">المبلغ</label><div class="f-box"><input id="fAmt" inputmode="decimal" placeholder="0" dir="ltr"><span class="unit" id="fUnit">DJF</span></div><p class="helper amt-words" id="fWords" aria-live="polite"></p><p class="f-err">${icon('error')}<span>أدخل المبلغ.</span></p></div>`,
  from: (l = 'من حساب') => `<div class="f" data-f="from"><label for="fFrom">${l}</label><div class="f-row"><div class="f-box">${icon('wallet')}<select id="fFrom"><option value="DJF">الحساب الرئيسي · DJF</option><option value="USD">حساب الدولار · USD</option></select>${icon('chevron-down')}</div><button class="sq" type="button" id="fBal" aria-label="إظهار الرصيد" aria-pressed="false">${icon('eye')}</button></div><p class="bal" id="fBalTxt">الرصيد: ••••••</p></div>`,
  to: () => `<div class="f" data-f="to"><label for="fTo">إلى حساب</label><div class="f-box">${icon('wallet')}<select id="fTo"><option>حساب الدولار · USD</option><option>الحساب الرئيسي · DJF</option></select>${icon('chevron-down')}</div></div>`,
  text: (k, l, ic, ph = '', err = 'هذا الحقل مطلوب.', extra = '', mode = '') => `<div class="f" data-f="${k}" data-req><label for="f_${k}">${l}</label><div class="f-row"><div class="f-box">${icon(ic)}<input id="f_${k}" ${mode} placeholder="${ph}" autocomplete="off"></div>${extra}</div><p class="f-err">${icon('error')}<span>${err}</span></p></div>`,
  select: (k, l, ic, opts) => `<div class="f" data-f="${k}" data-req><label for="f_${k}">${l}</label><div class="f-box">${icon(ic)}<select id="f_${k}"><option value="">اختر</option>${opts.map(o => `<option>${o}</option>`).join('')}</select>${icon('chevron-down')}</div><p class="f-err">${icon('error')}<span>اختر من القائمة.</span></p></div>`,
  note: txt => `<p class="note">${icon('info')}<span>${txt}</span></p>`
};
const PICK = { contacts: 'contacts', heart: 'fav', scan: 'scan' };
const sq = (ic, label) => `<button class="sq" type="button" aria-label="${label}" data-pick="${PICK[ic]}">${icon(ic)}</button>`;
const phoneMode = 'inputmode="numeric" dir="ltr"';
const FORMS = {
  wallet: () => F.amount() + F.from() + F.text('to', 'رقم المحفظة', 'phone', '77 00 00 00', 'أدخل رقم المحفظة.', sq('contacts', 'جهات الاتصال') + sq('heart', 'المفضلة'), phoneMode),
  bank: () => F.amount() + F.from() + F.select('bankName', 'البنك', 'bank', ['بنك سبأ الأفريقي', 'بنك آخر']) + F.text('to', 'رقم حساب المستفيد', 'id-card', '', 'أدخل رقم الحساب.', '', 'dir="ltr"'),
  merchant: () => F.amount() + F.from() + F.text('to', 'رمز التاجر', 'merchant', '', 'أدخل رمز التاجر.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  pay: () => F.amount() + F.from() + F.text('to', 'رمز الكاشير', 'qr-code', '', 'أدخل رمز الكاشير أو امسح الرمز.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  between: () => F.amount() + F.from() + F.to(),
  'dmoney-out': () => F.amount() + F.from() + F.text('to', 'رقم D-MONEY', 'phone', '77 00 00 00', 'أدخل رقم D-MONEY.', '', phoneMode),
  'dmoney-in': () => F.amount() + F.from('إلى حساب') + F.text('to', 'رقم D-MONEY', 'phone', '77 00 00 00', 'أدخل رقم D-MONEY.', '', phoneMode),
  remit: () => F.amount() + F.from() + F.text('name', 'اسم المستفيد', 'user', 'الاسم كما في الهوية', 'أدخل اسم المستفيد.') + F.text('to', 'هاتف المستفيد', 'phone', '', 'أدخل رقم هاتف المستفيد.', sq('contacts', 'جهات الاتصال'), phoneMode),
  'code-remit': () => F.text('to', 'رقم الحوالة', 'remittance-search', '', 'أدخل رقم الحوالة.', '', 'dir="ltr"'),
  'cash-bank': () => F.amount() + F.from() + F.text('to', 'رقم الصندوق', 'branch', '', 'أدخل رقم الصندوق.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  'cash-agent': () => F.amount() + F.from() + F.text('to', 'رمز الوكيل', 'agent', '', 'أدخل رمز الوكيل.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  'voucher-issue': () => F.from() + F.amount() + F.note('تحصل على رمز القسيمة بعد التأكيد، واستخدمه في الصراف الآلي بدون بطاقة.'),
  'code-voucher': () => F.text('to', 'رقم القسيمة', 'voucher-search', '', 'أدخل رقم القسيمة.', '', 'dir="ltr"')
};
const form = { trail: null };
function openForm(trail) {
  form.trail = trail; const n = trail.at(-1), parent = trail.at(-2);
  $('#formTitle').textContent = parent && parent.id !== 'transfer' && !['cash', 'topup'].includes(parent.id) ? `${n.t} · ${parent.t}` : n.t;
  $('#formIcon').innerHTML = icon(n.i);
  $('#svcFields').innerHTML = FORMS[n.form]();
  $('#formNext').textContent = 'متابعة';
  go('svcform');
}
$('#formBack').addEventListener('click', () => go('home'));
$('#svcFields').addEventListener('input', e => e.target.closest('.f')?.classList.remove('err'));
$('#svcFields').addEventListener('change', e => { e.target.closest('.f')?.classList.remove('err'); if (e.target.id === 'fFrom' && $('#fUnit')) $('#fUnit').textContent = e.target.value; });
$('#svcFields').addEventListener('click', e => {
  const b = e.target.closest('#fBal'); if (!b) return;
  const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
  b.querySelector('use').setAttribute('href', `assets/icons.svg#${on ? 'eye-off' : 'eye'}`);
  $('#fBalTxt').innerHTML = 'الرصيد: <bdi dir="ltr">' + (on ? ($('#fFrom').value === 'USD' ? '185.40 USD' : '24,750 DJF') : '••••••') + '</bdi>';
});
$('#formNext').addEventListener('click', () => {
  const s = $('#svcFields'), rules = {};
  if ($('#fAmt', s)) rules.amount = () => parseFloat($('#fAmt').value.replace(/,/g, '')) > 0;
  $$('.f[data-req]', s).forEach(f => rules[f.dataset.f] = () => $('input, select', f).value.trim() !== '');
  if (!check(s, rules)) return;
  const n = form.trail.at(-1), amt = parseFloat(($('#fAmt')?.value || '0').replace(/,/g, '')), cur = $('#fFrom')?.value || 'DJF', to = $('#f_to')?.value || $('#fTo')?.value || '';
  // wallet-type numbers: 8 digits starting with 77
  const toF = $('#f_to')?.closest('.f');
  if (toF && $('#f_to').getAttribute('inputmode') === 'numeric') {
    const d = to.replace(/\D/g, '');
    if (d.length !== 8 || !d.startsWith('77')) { $('.f-err span', toF).textContent = 'رقم غير صحيح: 8 أرقام تبدأ بـ 77.'; toF.classList.add('err'); return; }
    $('.f-err span', toF).textContent = 'هذا الحقل مطلوب.';
  }
  if (net.off) return noInternet();
  if (amt && $('#fFrom') && n.form !== 'dmoney-in' && amt > BAL[cur]) return failSheet('الرصيد غير كافٍ', 'رصيد الحساب لا يغطي مبلغ العملية.', [['الحساب', `${cur === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · <bdi dir="ltr">77 •• •• 12</bdi>`], ['الرصيد المتاح', `<bdi dir="ltr">${fmt(BAL[cur])} ${cur}</bdi>`], ['مبلغ العملية', `<bdi dir="ltr">${fmt(amt)} ${cur}</bdi>`]]);
  if (n.form === 'wallet' && to.replace(/\D/g, '') === '77000000') return failSheet('لا توجد محفظة بهذا الرقم', 'تأكد من الرقم وحاول مرة أخرى.', [['رقم المحفظة', `<bdi dir="ltr">${to}</bdi>`]]);
  const name = PERSON_FORMS.includes(n.form) ? (n.form === 'remit' ? $('#f_name').value : nameOf(to)) : (n.form === 'pay' || n.form === 'merchant' ? 'سوبرماركت النخيل' : '');
  form.sum = { amt, phone: $('#f_to')?.value || '', bank: $('#f_bankName')?.value || '', partner: form.trail.at(-2)?.t || '', service: $('#formTitle').textContent, form: n.form, amount: amt ? `${fmt(amt)} ${cur}` : '', cur, to, name, fromAcct: $('#fFrom') ? `${cur === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · 77 •• •• 12` : '' };
  sheet(`<h2 id="sheetTitle">بيانات العملية</h2>
    ${amt ? `<div class="big-amt"><b dir="ltr">${fmt(amt)}</b><span>${cur === 'USD' ? 'دولار أمريكي' : 'فرنك جيبوتي'}</span></div>` : ''}
    <dl class="sum">
    <div><dt>الخدمة</dt><dd>${form.sum.service}</dd></div>
    ${form.sum.fromAcct ? `<div><dt>من حساب</dt><dd>${form.sum.fromAcct.replace('77 •• •• 12', '<bdi dir="ltr">77 •• •• 12</bdi>')}</dd></div>` : ''}
    ${to ? `<div><dt>${n.form.startsWith('code') ? 'الرقم' : 'إلى'}</dt><dd dir="ltr">${to}</dd></div>` : ''}
    ${name ? `<div><dt>${n.form === 'pay' || n.form === 'merchant' ? 'التاجر' : 'اسم المستفيد'}</dt><dd>${name}</dd></div>` : ''}</dl>
    <p class="note">${icon('info')}<span>تأكد من البيانات قبل التنفيذ؛ لا يمكن إلغاء التحويل بعد تنفيذه.</span></p>
    <button class="btn primary" type="button" data-sheet="confirm">تنفيذ</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`);
});
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('[data-sheet="confirm"]')) $('#bioConfirm').checked ? bioConfirm() : go('confirm'); });

/* confirm the transaction with biometrics; the PIN is the fallback */
var bioTimer = null;
function bioConfirm() {
  const s = form.sum || {};
  sheet(`<div class="bioc">
    <h2 id="sheetTitle">تأكيد العملية</h2>
    ${s.amount ? `<p class="bioc-sum"><bdi dir="ltr">${s.amount}</bdi>${s.name ? ` · ${s.name}` : ''}</p>` : ''}
    <button class="bio-art bioc-art${BIO === BIO_SET.ios ? ' idle' : ''}" id="sheetBio" type="button" aria-label="${BIO.confirmBtn}">${$('#bioArt').innerHTML}</button>
    <p class="bioc-hint" id="bioHint">${BIO === BIO_SET.ios ? BIO.tap : BIO.scanning}</p>
    <button class="btn secondary" type="button" id="bioUsePin">${icon('lock')}استخدم الرمز السري</button>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button></div>`);
  const done = () => {
    clearTimeout(bioTimer); const a = $('#sheetBio'); if (!a || a.classList.contains('done')) return;
    a.classList.add('done'); $('#bioHint').textContent = 'تم التحقق';
    setTimeout(() => { closeSheet(); go('home'); setTimeout(receipt, 300); }, 650);
  };
  setTimeout(() => document.activeElement?.blur(), 60);  // no focus ring on open; keyboard users still tab in
  $('#sheetBio').addEventListener('click', e => {
    const a = e.currentTarget;
    if (!a.classList.contains('idle')) { bioTimer = setTimeout(done, 350); return; }   // Android: the tap stands in for the finger on the sensor
    a.classList.remove('idle'); $('#bioHint').textContent = BIO.scanning;            // iPhone: tap starts Face ID, the scan runs at once
    bioTimer = setTimeout(done, 1200);                      // shortcut: the real app waits for the OS prompt's result, not a timer
  });
  $('#bioUsePin').addEventListener('click', () => { clearTimeout(bioTimer); closeSheet(); go('confirm'); });
  $('#sheet [data-sheet="close"]').addEventListener('click', () => clearTimeout(bioTimer));
}
$('#confirmUseBio').addEventListener('click', bioConfirm);

/* platform biometrics: Face ID on iPhone, fingerprint on Android (review bar can switch for testing) */
var BIO;
const FACE_ART = `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><g stroke="currentColor"><path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><path d="M15 9h.01"/></g><g style="stroke:var(--icon-accent, currentColor)"><path d="M9 9h.01"/></g></svg><span class="scanline"></span>`;  // Lucide scan-face
const FINGER_ART = `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><g stroke="currentColor"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></g><g style="stroke:var(--icon-accent, currentColor)"><path d="M2 16h.01"/></g></svg><span class="scanline"></span>`;  // Lucide fingerprint
const BIO_SET = {
  ios: { icon: 'face-id', art: FACE_ART, name: 'بصمة الوجه', login: 'الدخول ببصمة الوجه', auto: 'إظهار بصمة الوجه تلقائياً', confirm: 'تأكيد العمليات ببصمة الوجه',
    use: 'استخدم بصمة الوجه', on: 'تفعيل بصمة الوجه', why: 'استخدم بصمة الوجه بدلاً من الرمز السري.', off: 'بصمة الوجه غير مفعّلة بعد', confirmBtn: 'تأكيد ببصمة الوجه',
    tap: 'اضغط على الأيقونة ثم انظر إلى هاتفك', scanning: 'انظر إلى هاتفك…', signin: 'انظر إلى هاتفك لتسجيل الدخول.' },
  android: { icon: 'fingerprint', art: FINGER_ART, name: 'البصمة', login: 'الدخول بالبصمة', auto: 'إظهار البصمة تلقائياً', confirm: 'تأكيد العمليات بالبصمة',
    use: 'استخدم البصمة', on: 'تفعيل البصمة', why: 'استخدم بصمة الإصبع بدلاً من الرمز السري.', off: 'البصمة غير مفعّلة بعد', confirmBtn: 'تأكيد بالبصمة',
    tap: 'ضع إصبعك على المستشعر', scanning: 'ضع إصبعك على المستشعر', signin: 'ضع إصبعك على المستشعر لتسجيل الدخول.' } };
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function applyBio() {
  const os = localStorage.getItem('sw-os') || (IS_IOS ? 'ios' : 'android'); BIO = BIO_SET[os];
  $('#device').dataset.os = os; // per-platform shapes (ad banner corners)
  const setIcon = (el, n) => el?.querySelector('use')?.setAttribute('href', `assets/icons.svg#${n}`);
  $('#bioArt').innerHTML = BIO.art;
  $$('.kp-bio').forEach(b => { setIcon(b, BIO.icon); b.setAttribute('aria-label', BIO.login); });
  const rows = $$('.profile label.row');
  rows.forEach(r => { const s = r.querySelector('span'), t = r.dataset.bio || (r.dataset.bio = { 'الدخول بالبصمة': 'login', 'إظهار البصمة تلقائياً': 'auto', 'تأكيد العمليات بالبصمة': 'confirm' }[s.dataset.arText || s.textContent.trim()] || '');
    if (!t) return; s.textContent = BIO[t]; if (t !== 'confirm') setIcon(r, BIO.icon); });
  $('#confirmUseBio').textContent = BIO.use;
  $('#bioYes').textContent = BIO.on;
  $('[data-screen="bio"] .a-p').textContent = BIO.why;
  $('#osToggle').textContent = os === 'ios' ? '📱 iPhone' : '📱 Android';
}
$('#osToggle').addEventListener('click', () => { localStorage.setItem('sw-os', BIO === BIO_SET.ios ? 'android' : 'ios'); applyBio(); });
applyBio();

/* confirm with PIN, then the receipt */
const confirmPad = {
  v: '',
  reset() { this.v = ''; this.draw(); $('#confirmErr').hidden = true; },
  key(k) {
    if (k === 'bio') return;
    if (this.v.length === 4 && k !== 'del') return; $('#confirmErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (this.v === DEMO_PIN) { go('home'); setTimeout(receipt, 300); return; }
      $('#confirmDots').classList.add('shake'); $('#confirmErr').hidden = false;
      setTimeout(() => { $('#confirmDots').classList.remove('shake'); this.v = ''; this.draw(); }, 450);
    }, 180);
  },
  draw() { $$('#confirmDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};
pads.confirm = confirmPad;
// Receipt: only the details each operation needs (info model from a reference app, design ours). Fees come from the bank: shown as a label only.
const RC = {
  wallet:        { title: 'تم التحويل إلى محفظة', rows: ['dest:محفظة سبأ', 'name:اسم المستلم', 'to:رقم المحفظة', 'time', 'net', 'fees'] },
  bank:          { title: 'تم التحويل إلى حساب بنكي', rows: ['bank', 'name:اسم المستفيد', 'to:رقم الحساب', 'time', 'net', 'fees'] },
  between:       { title: 'تم التحويل بين حساباتي', rows: ['from', 'toAcct', 'time'] },
  merchant:      { title: 'تم الدفع للتاجر', rows: ['name:التاجر', 'to:رمز التاجر', 'time'] },
  pay:           { title: 'تم الدفع عبر سبأ باي', rows: ['name:التاجر', 'to:رمز الكاشير', 'time'] },
  'dmoney-out':  { title: 'تم التحويل إلى D-MONEY', rows: ['name:اسم المستلم', 'to:رقم D-MONEY', 'time', 'net', 'fees'] },
  'dmoney-in':   { title: 'تمت التغذية من D-MONEY', rows: ['to:رقم D-MONEY', 'into', 'time'] },
  remit:         { title: 'تم إرسال الحوالة', rows: ['partner', 'name:اسم المستفيد', 'phone:هاتف المستفيد', 'remitNo', 'time', 'net', 'fees'] },
  'code-remit':  { title: 'نتيجة طلب الحوالة', rows: ['to:رقم الحوالة', 'partner', 'time'], noAmount: true },
  'cash-bank':   { title: 'تم طلب السحب من البنك', rows: ['to:رقم الصندوق', 'time', 'net', 'fees'] },
  'cash-agent':  { title: 'تم السحب عبر الوكيل', rows: ['to:رمز الوكيل', 'time', 'net', 'fees'] },
  'voucher-issue': { title: 'تم إصدار قسيمة السحب', rows: ['voucher', 'time'] },
  'code-voucher':  { title: 'نتيجة طلب القسيمة', rows: ['to:رقم القسيمة', 'time'], noAmount: true }
};
const money = (v, cur) => `<bdi dir="ltr" class="m">${amtHTML(v)} <small>${cur}</small></bdi>`;
// success mark on every receipt (user 22-12): the logo's bills in the success colour, a gust through them on a loop
const RC_BILLS = `<svg class="bills" viewBox="0 0 11.18 6.38" aria-hidden="true" focusable="false"><polygon class="b-back1" points="2.57 1.01 1.03 .72 0 6.38 .42 6.38 2.57 1.01"/><polygon class="b-back2" points="5.03 .81 3.34 .12 .84 6.38 1.38 6.38 5.03 .81"/><path class="b-front" d="M5.87,1.97c.12.08.26.11.4.11.27,0,.51-.14.66-.33l2.3,1.51c-.06.11-.11.25-.11.4,0,.27.14.5.34.66l-1.36,2.06h1.14l1.94-2.97L6.01,0,1.83,6.38h1.14L5.87,1.97Z"/><path class="b-coin" d="M5.75,5.16c-.68,0-1.22.54-1.23,1.22h2.44C6.96,5.7,6.42,5.16,5.75,5.16"/></svg>`;
function ticket({ title, amount, cur, rows, tone = '' }) {
  return `<article class="rc">
    <header class="rc-head"><img class="lt" src="assets/logos/emblem-color.svg" alt="محفظة سبأ"><img class="dk" src="assets/logos/emblem-white.svg" alt=""></header>
    <div class="rc-done">${RC_BILLS}<span class="rc-ok">${icon('check-circle')}ناجحة</span></div>
    <div class="rc-hero"><h2 id="sheetTitle" class="rc-title">${title}</h2>${amount ? `<p class="rc-amt ${tone}" dir="ltr"><b>${amtHTML(amount)}</b><span>${cur}</span></p>` : ''}</div>
    <dl class="rc-rows">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>
    <p class="rc-foot">محفظة سبأ · بنك سبأ الأفريقي</p>
  </article>`;
}
const copyBtn = v => `<button class="copy" type="button" data-copy="${v}" aria-label="نسخ">${icon('copy')}</button>`;
function receipt() {
  const d = new Date(), pad = x => String(x).padStart(2, '0'), s = form.sum, spec = RC[s.form] || RC.wallet;
  const ref = String(Math.floor(10000000 + Math.random() * 90000000));
  const acct = n => `${n === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · <bdi dir="ltr">77 •• •• 12</bdi>`;
  const cell = {
    dest: l => [ 'الجهة', l ], bank: () => ['البنك', s.bank], partner: () => [s.form === 'remit' || s.form === 'code-remit' ? 'الجهة / الدولة' : 'الجهة', s.partner],
    name: l => [l, `<span class="rc-name" data-full="${s.name}">${s.name}</span>`], to: l => [l, `<bdi dir="ltr">${s.to}</bdi>`], phone: l => [l, `<bdi dir="ltr">${s.phone}</bdi>`],
    from: () => ['من حساب', acct(s.cur)], toAcct: () => ['إلى حساب', acct(s.cur === 'USD' ? 'DJF' : 'USD')], into: () => ['إلى حساب', acct(s.cur)],
    remitNo: () => { const v = String(Math.floor(1e9 + Math.random() * 9e9)); return ['رقم الحوالة للمستلم', `<bdi dir="ltr">${v}</bdi>${copyBtn(v)}`]; },
    voucher: () => { const v = String(Math.floor(100000 + Math.random() * 900000)); return ['رمز القسيمة', `<b class="rc-code" dir="ltr">${v}</b>${copyBtn(v)}`]; },
    time: () => ['الوقت', `<bdi dir="ltr">${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} - ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}</bdi>`],
    net: () => ['الصافي', money(fmt(s.amt), s.cur)], fees: () => ['الرسوم', '<span class="muted">حسب تعرفة البنك</span>']
  };
  const rows = [['رقم العملية', `<bdi dir="ltr">${ref}</bdi>${copyBtn(ref)}`]].concat(spec.rows.map(r => { const [k, l] = r.split(':'); return cell[k](l); }).filter(r => r[1] && !r[1].includes('undefined')));
  const after = s.amt && s.fromAcct && s.form !== 'dmoney-in' ? money(fmt(BAL[s.cur] - s.amt), s.cur) : '';
  form.last = { trail: form.trail, amt: s.amt, to: s.to };
  const tone = s.form === 'dmoney-in' ? 'pos' : s.form === 'between' ? '' : 'neg'; // money in / out of this wallet
  sheet(`${ticket({ title: spec.title, amount: s.amount && !spec.noAmount ? ({ pos: '+', neg: '−' }[tone] ?? '') + fmt(s.amt) : '', cur: s.cur, rows, tone })}
    ${after ? `<div class="rc-after"><span>الرصيد بعد العملية:</span><b data-v='${after}'>••••</b><button class="sq sm" type="button" id="rcBal" aria-pressed="false" aria-label="إظهار الرصيد">${icon('eye')}</button></div>` : ''}
    <div class="rc-actions">
      <button class="rc-act" type="button" id="rcShare">${icon('share')}<span>مشاركة</span></button>
      <button class="rc-act" type="button" data-done="تم تنزيل الإيصال بصيغة PDF.">${icon('pdf')}<span>PDF</span></button>
      ${spec.noAmount ? '' : `<button class="rc-act" type="button" id="rcRepeat">${icon('repeat')}<span>تكرار</span></button>`}
    </div>
    <div class="share-opts" id="shareOpts" hidden>
      ${s.name ? `<label class="row"><span>إظهار الاسم عند المشاركة</span><input type="checkbox" class="switch" id="rcName" checked></label>` : ''}
      <div class="two"><button class="btn secondary" type="button" data-done="تم فتح قائمة المشاركة.">${icon('image')} صورة</button><button class="btn secondary" type="button" data-done="تم فتح قائمة المشاركة.">${icon('pdf')} PDF</button></div>
    </div>
    <button class="btn primary rc-back" type="button" data-sheet="close">رجوع</button>`);
  successChime();
}
/* a short, soft rising chime when the receipt appears (user 22-12); synthesised, so no sound file */
function successChime() {
  try {
    const c = successChime.c ||= new (window.AudioContext || window.webkitAudioContext)(); c.resume();
    const t = c.currentTime + .05;
    [[1046.5, 0], [1318.5, .11], [1568, .22]].forEach(([f, d]) => {
      const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + d); g.gain.linearRampToValueAtTime(.16, t + d + .015); g.gain.exponentialRampToValueAtTime(.001, t + d + .7);
      o.connect(g).connect(c.destination); o.start(t + d); o.stop(t + d + .75);
    });
  } catch (e) { /* no audio: the receipt still shows */ }
}
$('#sheetWrap').addEventListener('click', e => {
  const c = e.target.closest('[data-copy]'); if (c) { navigator.clipboard?.writeText(c.dataset.copy).catch(() => {}); return toast('تم النسخ.'); }
  if (e.target.closest('#rcShare')) { const o = $('#shareOpts'); o.hidden = !o.hidden; return; }
  const b = e.target.closest('#rcBal');
  if (b) { const on = b.getAttribute('aria-pressed') !== 'true', v = $('.rc-after b'); b.setAttribute('aria-pressed', on); v.innerHTML = on ? v.dataset.v : '••••'; $('use', b).setAttribute('href', `assets/icons.svg#${on ? 'eye-off' : 'eye'}`); return; }
  if (e.target.closest('#rcRepeat')) { const l = form.last; closeSheet(); openForm(l.trail); if (l.amt && $('#fAmt')) $('#fAmt').value = l.amt; if (l.to && $('#f_to')) $('#f_to').value = l.to; toast('تم تعبئة بيانات العملية السابقة.'); }
});
onEnter.confirm = () => { confirmPad.reset(); $('#confirmUseBio').hidden = !$('#bioConfirm').checked; };

/* history (sample rows only) */
const HIST = [['سبأ باي · سوبرماركت', 'اليوم، 19:09', '−230 DJF', 'neg', 'qr-code'], ['من البنك إلى المحفظة', 'أمس، 02:20', '+500 DJF', 'pos', 'wallet-in'],
  ['تحويل إلى أ. م.', '14 ديسمبر، 21:43', '−1,000 DJF', 'neg', 'transfer'], ['إصدار قسيمة سحب', '12 ديسمبر، 10:05', '−2,000 DJF', 'neg', 'atm'],
  ['سداد الفواتير', '30 نوفمبر، 20:15', '−2,450 DJF', 'neg', 'bills'],
  ['شحن الرصيد', '28 نوفمبر، 09:40', '−1,000 DJF', 'neg', 'airtime'],
  ['استلام تحويل من س. ع.', '27 نوفمبر، 16:05', '+5,000 DJF', 'pos', 'receive-money'],
  ['سبأ باي · صيدلية', '26 نوفمبر، 13:22', '−1,250 DJF', 'neg', 'qr-code'],
  ['من البنك إلى المحفظة', '25 نوفمبر، 08:10', '+10,000 DJF', 'pos', 'wallet-in'],
  ['سحب نقدي', '24 نوفمبر، 19:48', '−2,000 DJF', 'neg', 'cash-withdraw'],
  ['تحويل إلى ف. ح.', '22 نوفمبر، 11:30', '−1,500 DJF', 'neg', 'transfer'],
  ['سبأ باي · مطعم', '21 نوفمبر، 21:02', '−800 DJF', 'neg', 'qr-code'],
  ['المتجر الرقمي', '19 نوفمبر، 17:44', '−1,000 DJF', 'neg', 'store'],
  ['سداد الفواتير', '17 نوفمبر، 10:20', '−1,200 DJF', 'neg', 'bills'],
  ['استلام تحويل من م. ي.', '15 نوفمبر، 14:55', '+1,400 DJF', 'pos', 'receive-money'],
  ['شحن الرصيد', '13 نوفمبر، 07:35', '−500 DJF', 'neg', 'airtime'],
  ['سبأ باي · سوبرماركت', '11 نوفمبر، 18:12', '−650 DJF', 'neg', 'qr-code'],
  ['سحب نقدي', '8 نوفمبر، 12:00', '−600 DJF', 'neg', 'cash-withdraw'],
  ['تحويل إلى أ. م.', '5 نوفمبر، 20:30', '−500 DJF', 'neg', 'transfer'],
  ['سبأ باي · محطة وقود', '2 نوفمبر، 09:05', '−450 DJF', 'neg', 'qr-code']]; // 20 sample rows (user 22-12); the November ones add up to November in the statistics
const drawHist = () => $$('.hist-rows').forEach(ul => ul.innerHTML = HIST.slice(0, +ul.dataset.max || 99).map((h, i) => `<li data-h="${i}" tabindex="0">${icon(h[4])}<div><b>${h[0]}</b><small>${h[1]}</small></div><span class="${h[3]}">${money(...h[2].split(/ (?=[A-Z]+$)/))}</span></li>`).join(''));
drawHist();
$('#histRefresh').addEventListener('click', () => { drawHist(); toast('تم تحديث السجل.'); });

/* profile & settings */
$('#myQr').addEventListener('click', () => sheet(`<div class="sheet-ic big">${icon('qr-code')}</div><h2 id="sheetTitle">رمز QR الخاص بك</h2><p>شارك الرمز ليحوّل إليك الآخرون مباشرة. يظهر الرمز الحقيقي في التطبيق.</p><p class="center" dir="ltr"><b>77 •• •• 12 · DJF</b></p><button class="btn primary" type="button" data-done="تم فتح قائمة المشاركة.">مشاركة</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`));
$('#changePin').addEventListener('click', () => { flow.mode = 'change'; go('pin'); });
$('#trustedDevice').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('device')}</div><h2 id="sheetTitle">تغيير الجهاز المعتمد</h2><p>استخدم هذه الخدمة لاعتماد هذا الجهاز للدخول إلى حسابك. بعد التأكيد يصبح هذا الجهاز هو الجهاز المعتمد الوحيد.</p>
  <ul><li>${icon('warning')}<span><b>تنبيه أمني:</b> لا تؤكد الطلب إلا إذا كنت أنت من طلب تغيير الجهاز.</span></li></ul><button class="btn primary" type="button" data-done="تم إرسال رمز التحقق إلى رقمك المسجّل.">تأكيد الطلب</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`));
const langSheet = () => sheet(`<h2 id="sheetTitle">اللغة</h2><div class="choices">${[['ar', 'العربية'], ['fr', 'Français'], ['en', 'English']].map(([l, n]) => `<button type="button" data-lang="${l}"${getLang() === l ? ' class="on"' : ''}>${n}${getLang() === l ? ' ' + icon('check') : ''}</button>`).join('')}</div>`);
$('#langRow').addEventListener('click', langSheet);
$('#signinLang').addEventListener('click', langSheet); // language chip on the phone screen
const langPill = () => { $('#signinLang span').textContent = { ar: 'العربية', fr: 'Français', en: 'English' }[getLang()]; };
$('#sheetWrap').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; closeSheet(); setLang(b.dataset.lang); langPill(); applyBio(); });
langPill();
$('#themeRow').addEventListener('click', () => {
  const dark = $('#device').dataset.theme === 'dark';
  sheet(`<h2 id="sheetTitle">اختر المظهر</h2><div class="choices"><button type="button" data-theme-pick="light" class="${dark ? '' : 'on'}">${icon('sun')} نهاري${dark ? '' : ' ' + icon('check')}</button><button type="button" data-theme-pick="dark" class="${dark ? 'on' : ''}">${icon('moon')} ليلي${dark ? ' ' + icon('check') : ''}</button></div>`);
});
$('#sheetWrap').addEventListener('click', e => {
  const b = e.target.closest('[data-theme-pick]'); if (!b) return;
  if (($('#device').dataset.theme === 'dark') !== (b.dataset.themePick === 'dark')) $('#themeToggle').click();
  $('#themeVal').textContent = b.dataset.themePick === 'dark' ? 'ليلي' : 'نهاري'; closeSheet();
});
$('#aboutRow').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('info')}</div><h2 id="sheetTitle">حول التطبيق</h2><p>مع محفظة سبأ تدير أموالك بسهولة: تحويل داخل جيبوتي وخارجها، الدفع بالرمز، سداد الفواتير، تعبئة الرصيد، والمتجر الرقمي.</p><button class="btn primary" type="button" data-sheet="close">إغلاق</button>`));
$('#logout').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('logout')}</div><h2 id="sheetTitle">تسجيل الخروج</h2><p>هل تريد تسجيل الخروج من محفظة سبأ؟</p><button class="btn primary" type="button" data-sheet="logout">تسجيل الخروج</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`));
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('[data-sheet="logout"]')) signinReturning(); });


/* ===== Remaining screens from the developer build (21-12-2026). Sample data only. ===== */
// one-tap actions that end in a confirmation (share, save, send code…)
document.addEventListener('click', e => { const d = e.target.closest('[data-done]'); if (d) { closeSheet(); toast(d.dataset.done); } });
document.addEventListener('click', e => {
  const bn = e.target.closest('[data-banner]'); if (bn) { e.preventDefault(); openBanner(bn.dataset.banner); }
  const l = e.target.closest('[data-legal]'); if (l) { e.preventDefault(); sheet(`<div class="sheet-ic">${icon('info')}</div><h2 id="sheetTitle">${l.dataset.legal}</h2><p>يُضاف النص الرسمي من الإدارة القانونية للبنك.</p><button class="btn primary" type="button" data-sheet="close">إغلاق</button>`); }
});

/* contacts, favourites and QR scan for the beneficiary field */
const PEOPLE = [['سارة م.', '77 10 20 30'], ['عمر ك.', '77 45 61 08'], ['ليلى ع.', '77 92 33 15'], ['يوسف ح.', '77 58 70 44']];
const FAVS = [PEOPLE[1], PEOPLE[3]];
const peopleList = (list, kind) => `<div class="choices">${list.map(p => `<button type="button" data-fill="${p[1]}">${icon(kind === 'fav' ? 'heart' : 'user')}<span>${p[0]}</span><em dir="ltr">${p[1]}</em></button>`).join('')}</div>`;
$('#svcFields').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const k = b.dataset.pick;
  if (k === 'scan') { scan.target = true; return go('scan'); }
  const list = k === 'fav' ? FAVS : PEOPLE;
  sheet(`<h2 id="sheetTitle">${k === 'fav' ? 'المفضلة' : 'جهات الاتصال'} <span class="count">${list.length}</span></h2><div class="f-box search">${icon('search')}<input id="pplSearch" placeholder="بحث بالاسم أو الرقم" aria-label="بحث"></div><div id="pplList">${peopleList(list, k)}</div><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`);
  $('#pplSearch').addEventListener('input', e => { const q = e.target.value.trim().replace(/\s/g, ''); $('#pplList').innerHTML = peopleList(list.filter(p => p[0].includes(q) || p[1].replace(/\s/g, '').includes(q)), k) || ''; if (!$('#pplList [data-fill]')) $('#pplList').innerHTML = '<p class="muted center">لا توجد نتائج.</p>'; });
});
$('#sheetWrap').addEventListener('click', e => {
  const b = e.target.closest('[data-fill]'); if (!b) return;
  const f = $('#f_to'); f.value = b.dataset.fill; f.closest('.f').classList.remove('err'); closeSheet();
});

/* scan QR: simulated camera, finds a code after 2 s or on tap */
const scan = { target: false, timer: null };
const CODE = 'CSH-20418';
function scanFound() {
  if (current !== screens.scan) return; clearTimeout(scan.timer);
  $('#viewfinder').classList.add('found'); $('#scanHint').textContent = 'تم التعرّف على الرمز.';
  setTimeout(() => {
    if (scan.target) { scan.target = false; go('svcform'); $('#f_to').value = CODE; $('#f_to').closest('.f').classList.remove('err'); return; }
    openForm(findPath(['pay'])); $('#f_to').value = CODE;
  }, 500);
}
onEnter.scan = () => {
  $('#viewfinder').classList.remove('found'); $('#scanHint').textContent = 'وجّه الكاميرا نحو رمز الكاشير أو التاجر أو الوكيل.';
  clearTimeout(scan.timer); scan.timer = setTimeout(scanFound, 2000);
};
$('#viewfinder').addEventListener('click', scanFound);
$('#scanGallery').addEventListener('click', scanFound);
$('#scanFlash').addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); $('#viewfinder').classList.toggle('lit', on); });
$('#scanMine').addEventListener('click', () => { clearTimeout(scan.timer); $('#myQr').click(); });

/* notifications */
const NOTIF = [['transfer', 'تم استلام تحويل', 'وصلك تحويل بقيمة 1,500 DJF إلى محفظتك.', 'منذ 5 دقائق', true],
  ['shield-check', 'تسجيل دخول جديد', 'تم تسجيل الدخول إلى حسابك من هذا الجهاز.', 'اليوم، 08:12', true],
  ['gift', 'محفظة سبأ', 'اكتشف خدمات المتجر الرقمي الجديدة.', 'أمس', false]];
const drawNotif = () => {
  $('#notifList').innerHTML = NOTIF.map((n, i) => `<li data-n="${i}" class="${n[4] ? 'unread' : ''}" tabindex="0">${icon(n[0])}<div><b>${n[1]}</b><span>${n[2]}</span><small>${n[3]}</small></div></li>`).join('');
  $('.home-head .badge').hidden = !NOTIF.some(n => n[4]);
};
drawNotif();
$('#notifList').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const n = NOTIF[li.dataset.n]; n[4] = false; drawNotif(); openNotif(n); });
/* notification content (user 22-12): sample data only; the first notification carries a full demo with its transfer details */
function openNotif(n) {
  const demo = n === NOTIF[0];
  sheet(`<div class="nt-head">${icon(n[0])}<small>${n[3]}</small></div>
    <h2 id="sheetTitle" class="nt-title">${n[1]}</h2><p class="nt-body">${n[2]}</p>
    ${demo ? `<dl class="rc-rows nt-rows"><div><dt>من</dt><dd>س. ع. · <bdi dir="ltr">77 •• •• 48</bdi></dd></div><div><dt>المبلغ</dt><dd>${money('+1,500', 'DJF')}</dd></div><div><dt>إلى حساب</dt><dd>الحساب الرئيسي</dd></div><div><dt>رقم العملية</dt><dd><bdi dir="ltr">82014456</bdi></dd></div></dl>
    <button class="btn primary" type="button" id="ntHist">عرض في سجل العمليات</button>` : ''}
    <button class="btn ${demo ? 'ghost' : 'primary'}" type="button" data-sheet="close">إغلاق</button>`);
}
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('#ntHist')) { closeSheet(); go('history'); } });
$('#notifRead').addEventListener('click', () => { NOTIF.forEach(n => n[4] = false); drawNotif(); toast('تم تحديد كل الإشعارات كمقروءة.'); });

/* support chat (local demo: replies are canned) */
const REPLIES = { 'حالة حوالة': 'أرسل لي رقم الحوالة وسأتحقق من حالتها.', 'مشكلة في عملية': 'نأسف لذلك. أرسل رقم المرجع الموجود في الإيصال.', 'نسيت الرمز السري': 'يمكنك استعادته من شاشة الدخول عبر «نسيت الرمز السري؟».', 'التحدث مع موظف': 'سيتواصل معك أحد موظفينا خلال دقائق.' };
const bubble = (txt, me) => { const d = document.createElement('div'); d.className = 'bubble' + (me ? ' me' : ''); d.textContent = txt; $('#msgs').append(d); $('#msgs').scrollTop = 1e6; return d; };
function say(txt) {
  bubble(txt, true); const w = bubble('…'); w.classList.add('typing');
  setTimeout(() => { w.classList.remove('typing'); w.textContent = REPLIES[txt] || 'شكراً لتواصلك. سيرد عليك أحد موظفي خدمة العملاء قريباً.'; $('#msgs').scrollTop = 1e6; }, 900);
}
onEnter.chat = () => { if (!$('#msgs').children.length) bubble('مرحباً بك في خدمة عملاء محفظة سبأ. كيف يمكننا مساعدتك؟'); };
$('#chips').innerHTML = Object.keys(REPLIES).map(k => `<button type="button">${k}</button>`).join('');
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) say(b.textContent); });
$('#composer').addEventListener('submit', e => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (!v) return; $('#chatIn').value = ''; say(v); });

/* remittance reports */
function reportsSheet(n, parent) {
  sheet(`<h2 id="sheetTitle">تقارير الحوالات · ${parent.t}</h2><div class="fields"><div class="f"><label for="rpFrom">من تاريخ</label><div class="f-box">${icon('calendar')}<input type="date" id="rpFrom"></div></div><div class="f"><label for="rpTo">إلى تاريخ</label><div class="f-box">${icon('calendar')}<input type="date" id="rpTo"></div></div></div><p class="msg center" id="rpOut" hidden></p><button class="btn primary" type="button" id="rpShow">عرض التقرير</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`);
}
$('#sheetWrap').addEventListener('click', e => { if (!e.target.closest('#rpShow')) return; const o = $('#rpOut'); o.hidden = false; o.textContent = 'لا توجد حوالات في هذه الفترة.'; });

/* history: tap a row for its details; print */
document.addEventListener('click', e => {
  const li = e.target.closest('.hist-rows li'); if (!li) return; const h = HIST[li.dataset.h];
  const [v, cur] = h[2].split(/ (?=[A-Z]+$)/), ref = String(84317562 + li.dataset.h * 7919);
  sheet(`${ticket({ title: h[0], amount: v, cur, tone: h[3], rows: [['رقم العملية', `<bdi dir="ltr">${ref}</bdi>${copyBtn(ref)}`], ['الوقت', h[1]], ['المبلغ', money(v, cur)]] })}
    <div class="rc-actions"><button class="rc-act" type="button" data-done="تم فتح قائمة المشاركة.">${icon('share')}<span>مشاركة</span></button><button class="rc-act" type="button" data-done="تم تنزيل الإيصال بصيغة PDF.">${icon('pdf')}<span>PDF</span></button></div>
    <button class="btn primary" type="button" data-sheet="close">رجوع</button>`);
});
$('#histPrint').addEventListener('click', () => toast('تم تجهيز كشف العمليات بصيغة PDF.'));

/* profile rows */
$('#updateRow').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('update')}</div><h2 id="sheetTitle">تحديث التطبيق</h2><p>أنت تستخدم أحدث إصدار من محفظة سبأ.</p><button class="btn primary" type="button" data-sheet="close">حسناً</button>`));
$('#socialRow').addEventListener('click', () => sheet(`<h2 id="sheetTitle">تابعنا</h2><div class="choices">${['Facebook', 'Instagram', 'TikTok', 'LinkedIn'].map(s => `<button type="button" data-done="يفتح حساب محفظة سبأ على ${s}.">${icon('soc-' + s.toLowerCase())}<span dir="ltr">${s}</span></button>`).join('')}</div><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`));
$('#shareRow').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('share')}</div><h2 id="sheetTitle">مشاركة التطبيق</h2><p>شارك رابط تحميل محفظة سبأ مع أصدقائك.</p><button class="btn primary" type="button" data-done="تم فتح قائمة المشاركة.">مشاركة الرابط</button><button class="btn ghost" type="button" data-done="تم نسخ الرابط.">نسخ الرابط</button>`));

// one-line labels in equal columns: a long label shrinks a little (min 11 px) instead of being cut
function fitLabels() { $$('.svc .tile span').forEach(s => { s.style.fontSize = ''; let f = parseFloat(getComputedStyle(s).fontSize); while (s.scrollWidth > s.clientWidth + 1 && f > 11) s.style.fontSize = (f -= .5) + 'px'; }); }

/* ===== Errors and checks from the developer's screenshots (21-12-2026). Sample data only. ===== */
const BAL = { DJF: 24750, USD: 185.40 };
const fmt = v => (Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
const PERSON_FORMS = ['wallet', 'bank', 'dmoney-out', 'dmoney-in', 'remit'];
const SAMPLE_NAMES = ['محمد ع.', 'فاطمة ح.', 'علي س.', 'هدى م.'];
const nameOf = num => { const d = num.replace(/\D/g, ''); const p = PEOPLE.find(x => x[1].replace(/\D/g, '') === d); return p ? p[0] : SAMPLE_NAMES[+d.slice(-1) % SAMPLE_NAMES.length]; };
function failSheet(title, text, rows = []) {
  sheet(`<div class="sheet-ic err">${icon('error')}</div><h2 id="sheetTitle">${title}</h2><p>${text}</p>
    ${rows.length ? `<dl class="sum">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>` : ''}
    <button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
}
// no connection: the review bar can switch the network off to show this state
const net = { off: false };
function noInternet() { sheet(`<div class="sheet-ic err">${icon('wifi-off')}</div><h2 id="sheetTitle">لا يوجد اتصال بالإنترنت</h2><p>تأكد من اتصالك بشبكة Wi-Fi أو بيانات الجوال، ثم حاول مرة أخرى.</p><button class="btn primary" type="button" id="netRetry">إعادة المحاولة</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`); }
$('#sheetWrap').addEventListener('click', e => { if (!e.target.closest('#netRetry')) return; if (net.off) toast('ما زال الاتصال غير متوفر.'); else { closeSheet(); toast('تم الاتصال.'); } });
$('#netToggle').addEventListener('click', e => { net.off = !net.off; e.target.textContent = net.off ? '📵 Offline' : '📶 Online'; e.target.setAttribute('aria-pressed', net.off); if (net.off && current === screens.home) noInternet(); });
// hide or show the beneficiary name on the receipt before sharing
$('#sheetWrap').addEventListener('change', e => {
  if (e.target.id !== 'rcName') return;
  $$('.rc-name').forEach(n => { const full = n.dataset.shown ??= n.textContent;   // the name as shown, already in the app's language
    n.textContent = e.target.checked ? full : full.split(' ').map(w => w[0] + '***').join(' '); });
});
// clear button on text fields, and saved beneficiaries while typing a wallet number
$('#svcFields').addEventListener('input', e => {
  const inp = e.target; if (inp.tagName !== 'INPUT') return;
  const box = inp.closest('.f-box'); let x = $('.clear', box);
  if (!x) { box.insertAdjacentHTML('beforeend', `<button class="clear" type="button" aria-label="مسح">${icon('close')}</button>`); x = $('.clear', box); }
  x.hidden = !inp.value;
  if (inp.id === 'f_to' && inp.getAttribute('inputmode') === 'numeric') suggest(inp);
});
$('#svcFields').addEventListener('click', e => {
  const x = e.target.closest('.clear'); if (x) { const inp = $('input', x.closest('.f-box')); inp.value = ''; x.hidden = true; $('.suggest')?.remove(); inp.focus(); return; }
  const s = e.target.closest('[data-sug]'); if (s) { $('#f_to').value = s.dataset.sug; $('.suggest')?.remove(); $('#f_to').closest('.f').classList.remove('err'); }
});
function suggest(inp) {
  $('.suggest')?.remove(); const q = inp.value.replace(/\D/g, ''); if (!q) return;
  const hits = FAVS.filter(p => p[1].replace(/\D/g, '').startsWith(q)); if (!hits.length) return;
  inp.closest('.f').insertAdjacentHTML('beforeend', `<div class="suggest">${hits.map(p => `<button type="button" data-sug="${p[1]}"><b>${p[0]}</b><span dir="ltr">${p[1]}</span></button>`).join('')}</div>`);
}

/* amount in words under the amount field (from the developer build): cuts typing mistakes */
const AR1 = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'],
  AR10 = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'],
  AR100 = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
const w100 = n => n < 20 ? AR1[n] : (n % 10 ? AR1[n % 10] + ' و' : '') + AR10[Math.floor(n / 10)];
const w1000 = n => [AR100[Math.floor(n / 100)], w100(n % 100)].filter(Boolean).join(' و');
const scale = (n, one, two, few, many) => n === 1 ? one : n === 2 ? two : n <= 10 ? w1000(n) + ' ' + few : w1000(n) + ' ' + many;
function words(n) {
  n = Math.floor(n); if (!n) return 'صفر';
  const m = Math.floor(n / 1e6), k = Math.floor(n / 1000) % 1000, r = n % 1000;
  return [m && scale(m, 'مليون', 'مليونان', 'ملايين', 'مليون'), k && scale(k, 'ألف', 'ألفان', 'آلاف', 'ألف'), r && w1000(r)].filter(Boolean).join(' و');
}
console.assert(words(1500) === 'ألف وخمسمائة' && words(24750) === 'أربعة وعشرون ألف وسبعمائة وخمسون' && words(2000) === 'ألفان', 'words()');
function amtWords() {
  const out = $('#fWords'); if (!out) return; const v = parseFloat(($('#fAmt').value || '').replace(/,/g, ''));
  if (!(v > 0) || getLang() !== 'ar') return out.textContent = ''; // shortcut: FR/EN words not written yet, add with the Flutter intl package
  const usd = ($('#fFrom')?.value || 'DJF') === 'USD', c = Math.round(v * 100) % 100;
  out.textContent = 'فقط ' + words(v) + (usd ? ' دولار أمريكي' + (c ? ' و' + words(c) + ' سنتاً' : '') : ' فرنك جيبوتي') + ' لا غير';
}
['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target.matches('#fAmt, #fFrom')) amtWords(); }));

/* profile photo: kept on the device, shown in every avatar of the user */
function showAvatar() {
  const v = localStorage.getItem('sw-avatar'), src = v === 'none' ? '' : v || 'assets/avatars/avatar-1.png'; // sample character until the user picks a photo
  $$('.avatar.user').forEach(a => { a.classList.toggle('has-photo', !!src); a.style.backgroundImage = src ? `url(${src})` : ''; });
}
function pickAvatar(file) {
  if (!file || !file.type.startsWith('image/')) return toast('اختر صورة بصيغة JPG أو PNG.');
  const img = new Image();
  img.onload = () => {                                   // square crop, 256 px, so the stored copy stays small
    const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 256;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
    try { localStorage.setItem('sw-avatar', c.toDataURL('image/jpeg', .85)); } catch { return toast('تعذّر حفظ الصورة. جرّب صورة أخرى.'); }
    URL.revokeObjectURL(img.src); showAvatar(); toast('تم تحديث صورتك.');
  };
  img.onerror = () => toast('تعذّر فتح هذه الصورة.');
  img.src = URL.createObjectURL(file);
}
$('#avatarEdit').addEventListener('click', () => sheet(`
  <h2 id="sheetTitle">الصورة الشخصية</h2>
  <ul class="plain">
    <li><button type="button" data-av="cam">${icon('camera')}<span>التقاط صورة</span></button></li>
    <li><button type="button" data-av="lib">${icon('image')}<span>اختيار من المعرض</span></button></li>
    <li><button type="button" data-av="char">${icon('user')}<span>اختيار شخصية</span></button></li>
    ${localStorage.getItem('sw-avatar') !== 'none' ? `<li><button type="button" data-av="del" class="danger">${icon('trash')}<span>إزالة الصورة</span></button></li>` : ''}
  </ul>
  <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60));
$('#sheet').addEventListener('click', e => {
  const c = e.target.closest('[data-avc]')?.dataset.avc;
  if (c) { closeSheet(); localStorage.setItem('sw-avatar', c); showAvatar(); return toast('تم تحديث صورتك.'); }
  const a = e.target.closest('[data-av]')?.dataset.av; if (!a) return;
  if (a !== 'char') closeSheet();
  if (a === 'cam') $('#avatarCam').click();
  if (a === 'lib') $('#avatarLib').click();
  if (a === 'char') return sheet(`<h2 id="sheetTitle">اختر شخصية</h2>
    <div class="char-grid">${['1.png', '2.svg', '3.svg', '4.svg', '5.svg', '6.svg', '7.svg'].map((f, i) =>
      `<button type="button" data-avc="assets/avatars/avatar-${f}" aria-label="شخصية ${i + 1}" class="${(localStorage.getItem('sw-avatar') || 'assets/avatars/avatar-1.png').endsWith(f) ? 'on' : ''}"><img src="assets/avatars/avatar-${f}" alt=""></button>`).join('')}</div>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60);
  if (a === 'del') { localStorage.setItem('sw-avatar', 'none'); showAvatar(); toast('تمت إزالة الصورة.'); }
});
['#avatarCam', '#avatarLib'].forEach(id => $(id).addEventListener('change', e => { pickAvatar(e.target.files[0]); e.target.value = ''; }));
showAvatar();

// ===== Branches & ATMs (22-12). Coordinates: developer's app code (branches; ATMs as updated 24-09-2026). =====
// shortcut: hand-rolled slippy map on OpenStreetMap tiles (drag, buttons, wheel); Flutter uses google_maps_flutter / flutter_map.
const PLACES = {
  branch: [['الفرع الرئيسي', 11.5922001, 43.1438326], ['مكتب الرياض', 11.5772354, 43.1363041], ['مكتب حمودي', 11.591861, 43.145861], ['فرع 13', 11.581972, 43.130389], ['الفرايزون', 11.557389, 43.081028], ['بيكادوز', 11.588694, 43.146028], ['الرحمة', 11.559139, 43.096556]],
  atm: [['Napoleon Bonaparte', 11.5878824, 43.1521234], ['Saba African Bank - PK12 Office', 11.5574768, 43.0810428], ['Peltier General Hospital', 11.6078972, 43.1536029],
    ['Saba African Bank - Main Branch', 11.5922001, 43.1438326, 3], ['NOC Gas Station', 11.5970167, 43.1482448], ['Building SABA', 11.6073915, 43.1507973],
    ['Sudani Hospital', 11.5707251, 43.1325479], ['Center Commercial LIBAN', 11.5671298, 43.1034569], ['Bawadi Mall', 11.5906539, 43.132479],
    ['Al Moulk Center', 11.5685164, 43.1524661], ['Kempinski Hotel', 11.6190299, 43.1458821], ['Balbala Gas Station - DJEMBER', 11.5493929, 43.1176991],
    ['Saba African Bank - Avn13 Office', 11.588505, 43.146019], ['Saba African Bank - Alrahma Office', 11.5590952, 43.0965875],
    ['Saba African Bank - Hamodi Office', 11.5921464, 43.1456672], ['Djibouti Airport', 11.5521447, 43.1496251]],   // the main branch's 3 ATMs share one pin
};
const pl = { type: 'branch', layer: 'map', sel: 0, z: 14, lat: 11.58, lng: 43.13, tiles: new Map() };
// OSM's own tile server refuses pages opened as a file (403), CARTO needs a key: both views use Esri, which needs neither
const esri = s => k => { const [z, x, y] = k.split('/'); return `https://server.arcgisonline.com/ArcGIS/rest/services/${s}/MapServer/tile/${z}/${y}/${x}`; };
const TILE = { map: esri('World_Street_Map'), sat: esri('World_Imagery') };
const T = 256, wx = (lng, z) => (lng + 180) / 360 * T * 2 ** z,
  wy = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * T * 2 ** z; },
  unx = (x, z) => x / (T * 2 ** z) * 360 - 180, uny = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (T * 2 ** z); return 180 / Math.PI * Math.atan(Math.sinh(n)); };
const plList = () => PLACES[pl.type];
function plDraw() {
  const m = $('#map'), W = m.clientWidth, H = m.clientHeight; if (!W) return;
  const cx = wx(pl.lng, pl.z), cy = wy(pl.lat, pl.z), x0 = cx - W / 2, y0 = cy - H / 2, n = 2 ** pl.z, keep = new Set();
  for (let tx = Math.floor(x0 / T); tx <= Math.floor((x0 + W) / T); tx++) for (let ty = Math.floor(y0 / T); ty <= Math.floor((y0 + H) / T); ty++) {
    if (ty < 0 || ty >= n) continue; const k = `${pl.z}/${(tx % n + n) % n}/${ty}`; keep.add(k);
    let im = pl.tiles.get(k); if (!im) { im = new Image(); im.alt = ''; im.draggable = false; im.className = 'map-tile';
      im.onerror = () => { im.style.visibility = 'hidden'; m.classList.add('no-tiles'); }; im.src = TILE[pl.layer](k); pl.tiles.set(k, im); $('#mapTiles').append(im); }
    im.style.transform = `translate(${tx * T - x0}px,${ty * T - y0}px)`;
  }
  for (const [k, im] of pl.tiles) if (!keep.has(k)) { im.remove(); pl.tiles.delete(k); }
  const shown = [];                                       // names sit above their pin; a name that would cover another is left out
  const order = plList().map((p, i) => i).sort((a, b) => (b === pl.sel) - (a === pl.sel));
  $('#mapPins').innerHTML = plList().map(([name, lat, lng], i) =>
    `<button class="pin${i === pl.sel ? ' on' : ''}" type="button" data-pin="${i}" style="transform:translate(${wx(lng, pl.z) - x0}px,${wy(lat, pl.z) - y0}px)" aria-label="${name}">
      <span class="pin-name">${name}</span><svg class="pin-drop" viewBox="0 0 32 44" aria-hidden="true"><path d="M16 43C12.6 35.2 2 26 2 16a14 14 0 0 1 28 0c0 10-10.6 19.2-14 27Z"/><circle cx="16" cy="15.5" r="6.4"/></svg></button>`).join('');
  const drops = $$('.pin-drop', m).map(d => d.getBoundingClientRect());   // a name may not cover another pin either
  for (const i of order) { const b = $(`[data-pin="${i}"] .pin-name`, m).getBoundingClientRect(), hits = r => b.left < r.right && b.right > r.left && b.top < r.bottom && b.bottom > r.top;
    if (i !== pl.sel && drops.some((r, j) => j !== i && hits(r)) || shown.some(r => b.left < r.right + 4 && b.right > r.left - 4 && b.top < r.bottom + 2 && b.bottom > r.top - 2)) $(`[data-pin="${i}"]`, m).classList.add('quiet'); else shown.push(b); }
}
function plFit() {                                        // zoom so every pin fits between the top bar and the card
  const m = $('#map'), W = m.clientWidth - 60, H = m.clientHeight - 330, L = plList();
  const la = L.map(p => p[1]), lo = L.map(p => p[2]);
  for (pl.z = 16; pl.z > 11; pl.z--) if (wx(Math.max(...lo), pl.z) - wx(Math.min(...lo), pl.z) < W && wy(Math.min(...la), pl.z) - wy(Math.max(...la), pl.z) < H) break;
  const midY = (wy(Math.min(...la), pl.z) + wy(Math.max(...la), pl.z)) / 2 + 55;    // card is taller than the top bar: push the pins up a little
  pl.lat = uny(midY, pl.z); pl.lng = unx((wx(Math.min(...lo), pl.z) + wx(Math.max(...lo), pl.z)) / 2, pl.z);
}
function plFly(lat, lng) {                                // glide to a place, keeping it above the card
  const z = pl.z, fy = uny(wy(lat, z) + 70, z), a = [pl.lat, pl.lng], t0 = performance.now(), d = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420;
  const step = t => { const k = d ? Math.min(1, (t - t0) / d) : 1, e = 1 - (1 - k) ** 3; pl.lat = a[0] + (fy - a[0]) * e; pl.lng = a[1] + (lng - a[1]) * e; plDraw(); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
const plMaps = p => `https://www.google.com/maps/dir/?api=1&destination=${p[1]},${p[2]}`;
const plKind = p => pl.type === 'atm' ? (p[3] ? `${p[3]} صرافات آلية` : 'صراف آلي') : 'فرع';
function plCard() {                                       // one glass card per place in a swipe track; the next card peeks at the edge
  const L = plList(), atm = pl.type === 'atm';
  $('#plCard').innerHTML = `<div class="pl-track" id="plTrack">${L.map((p, i) => `<div class="pl-slide${i === pl.sel ? ' on' : ''}" data-slide="${i}">
      <div class="pl-row"><div class="pl-ic">${icon(atm ? 'cash' : 'bank')}</div>
        <div class="pl-txt"><b>${p[0]}</b><span><span>${plKind(p)}</span> · <bdi dir="ltr">${i + 1} / ${L.length}</bdi></span></div></div>
      <div class="pl-acts"><a class="btn primary" href="${plMaps(p)}" target="_blank" rel="noopener">${icon('directions')}<span>الاتجاهات</span></a>
        <button class="btn secondary" type="button" data-info="${i}">${icon('info')}<span>${atm ? 'معلومات الصراف' : 'معلومات الفرع'}</span></button></div></div>`).join('')}</div>
    <div class="pl-dots" aria-hidden="true">${L.map((p, i) => `<i${i === pl.sel ? ' class="on"' : ''}></i>`).join('')}</div>`;
  const tr = $('#plTrack'); let t = 0, drag = null;
  tr.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(() => {     // the card nearest the middle is the chosen place
    const c = tr.getBoundingClientRect(), mid = c.left + c.width / 2;
    const i = $$('.pl-slide', tr).reduce((best, s, k, all) => Math.abs(s.getBoundingClientRect().left + s.offsetWidth / 2 - mid) < Math.abs(all[best].getBoundingClientRect().left + all[best].offsetWidth / 2 - mid) ? k : best, 0);
    if (i !== pl.sel) plSelect(i, true, false);
  }, 90); }, { passive: true });
  tr.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse' || e.target.closest('a,button')) return;   // mouse drag for the desktop demo; touch scrolls natively
    drag = { x: e.clientX, s: tr.scrollLeft }; tr.style.scrollSnapType = 'none'; tr.setPointerCapture(e.pointerId); });
  tr.addEventListener('pointermove', e => { if (drag) tr.scrollLeft = drag.s - (e.clientX - drag.x); });
  const end = () => { if (!drag) return; const dx = tr.scrollLeft - drag.s; drag = null; tr.style.scrollSnapType = '';
    const go = Math.abs(dx) > 40 ? pl.sel + Math.sign(dx) * (tr.scrollLeft < 0 || getComputedStyle(tr).direction === 'rtl' ? -1 : 1) : pl.sel; plSelect(go); };
  tr.addEventListener('pointerup', end); tr.addEventListener('pointercancel', end);
  requestAnimationFrame(() => plShow(false));
}
function plShow(smooth = true) { const s = $(`.pl-slide[data-slide="${pl.sel}"]`); if (!s) return; const tr = $('#plTrack');
  tr.scrollTo({ left: tr.scrollLeft + (s.getBoundingClientRect().left + s.offsetWidth / 2) - (tr.getBoundingClientRect().left + tr.clientWidth / 2), behavior: smooth ? 'smooth' : 'instant' }); }
function plSelect(i, fly = true, scroll = true) {
  const L = plList(); pl.sel = Math.max(0, Math.min(L.length - 1, i));
  $$('.pl-slide').forEach((s, k) => s.classList.toggle('on', k === pl.sel)); $$('.pl-dots i').forEach((d, k) => d.classList.toggle('on', k === pl.sel));
  if (scroll) plShow(); fly ? plFly(L[pl.sel][1], L[pl.sel][2]) : plDraw();
}
function plThumb(animate) {                               // the glass thumb slides under the chosen option and squishes on the way
  const sc = screens.places, b = $(`[data-pt="${pl.type}"]`, sc), th = $('.pl-thumb', sc);  // scoped: the stats switch reuses .pl-thumb
  th.style.width = b.offsetWidth + 'px'; th.style.transform = `translateX(${b.offsetLeft}px)`;
  if (animate) { th.classList.remove('go'); void th.offsetWidth; th.classList.add('go'); }
}
function plType(t, animate) {
  pl.type = t; pl.sel = 0; $$('[data-pt]').forEach(b => b.setAttribute('aria-selected', b.dataset.pt === t)); plThumb(animate); plFit(); plCard(); plDraw();
}
function plLayer(l) {
  pl.layer = l; $$('[data-layer]').forEach(b => b.setAttribute('aria-pressed', b.dataset.layer === l));
  $('#map').classList.toggle('sat', l === 'sat'); $('#map').classList.remove('no-tiles');
  for (const im of pl.tiles.values()) im.remove(); pl.tiles.clear(); $('.map-osm').textContent = l === 'sat' ? '© Esri, Maxar' : '© Esri, OpenStreetMap'; plDraw();
}
onEnter.places = () => requestAnimationFrame(() => plType(pl.type));
screens.places.addEventListener('click', e => {
  const t = e.target.closest('[data-pt],[data-pin],[data-zoom],[data-layer],[data-info],.pl-slide:not(.on)'); if (!t) return;
  if (t.dataset.pt) { if (t.dataset.pt !== pl.type) plType(t.dataset.pt, true); }
  else if (t.dataset.layer) plLayer(t.dataset.layer);
  else if (t.dataset.pin) plSelect(+t.dataset.pin);
  else if (t.dataset.slide) plSelect(+t.dataset.slide);          // tap a peeking card to bring it in
  else if (t.dataset.zoom) { pl.z = Math.min(18, Math.max(11, pl.z + +t.dataset.zoom)); plDraw(); }
  else if (t.dataset.info) { const p = plList()[+t.dataset.info], atm = pl.type === 'atm';
    sheet(`<h2 id="sheetTitle">${p[0]}</h2><p class="muted">${atm ? (p[3] ? `${p[3]} صرافات آلية` : 'صراف آلي') : 'فرع'}</p>
      <div class="pl-info">
        <div>${icon('phone')}<span>رقم التواصل</span><em>يُضاف من البنك</em></div>
        <div>${icon('clock')}<span>أوقات العمل</span><em>تُضاف من البنك</em></div>
        <div>${icon('map-pin')}<span>الإحداثيات</span><em><bdi dir="ltr">${p[1].toFixed(5)}, ${p[2].toFixed(5)}</bdi></em></div></div>
      <a class="btn primary" href="${plMaps(p)}" target="_blank" rel="noopener">${icon('directions')}<span>فتح في الخرائط</span></a>
      <button class="btn secondary" type="button" id="plCopy">${icon('copy')}<span>نسخ رابط الموقع</span></button>`);
    $('#plCopy').addEventListener('click', () => navigator.clipboard?.writeText(plMaps(p)).then(() => toast('تم نسخ الرابط.'), () => toast('تعذّر النسخ.')));
  }
});
{ // drag to pan, wheel to zoom
  const m = $('#map'); let d = null;
  m.addEventListener('pointerdown', e => { if (e.target.closest('.pin')) return; d = { x: e.clientX, y: e.clientY, cx: wx(pl.lng, pl.z), cy: wy(pl.lat, pl.z) }; m.setPointerCapture(e.pointerId); });
  m.addEventListener('pointermove', e => { if (!d) return; pl.lng = unx(d.cx - (e.clientX - d.x), pl.z); pl.lat = uny(d.cy - (e.clientY - d.y), pl.z); plDraw(); });
  m.addEventListener('pointerup', () => d = null); m.addEventListener('pointercancel', () => d = null);
  m.addEventListener('wheel', e => { e.preventDefault(); pl.z = Math.min(18, Math.max(11, pl.z + (e.deltaY < 0 ? 1 : -1))); plDraw(); }, { passive: false });
}

// ===== Statistics & reports (22-12). Sample figures: December = the HIST rows above; earlier months are sample values. =====
const ST = {
  months: [['يوليو', 18000, 15400], ['أغسطس', 12500, 14200], ['سبتمبر', 20000, 16750], ['أكتوبر', 9800, 11300], ['نوفمبر', 16400, 13900], ['ديسمبر', 500, 3230]],
  cats: { m: [['سحب نقدي', 'cash-withdraw', 2000], ['تحويل', 'transfer', 1000], ['سبأ باي', 'qr-code', 230]],
          6: [['تحويل', 'transfer', 28400], ['سحب نقدي', 'cash-withdraw', 16000], ['سداد الفواتير', 'bills', 14650], ['سبأ باي', 'qr-code', 9230], ['شحن الرصيد', 'airtime', 4500], ['المتجر الرقمي', 'store', 2000]] },
};
let stPer = 'm';
const nf = n => Math.abs(n).toLocaleString('en-US'), sg = n => (n < 0 ? '−' : '+') + nf(n);
function stDraw() {
  const M = ST.months, six = stPer === '6', last = M.at(-1);
  const inn = six ? M.reduce((s, m) => s + m[1], 0) : last[1], out = six ? M.reduce((s, m) => s + m[2], 0) : last[2], net = inn - out;
  const max = Math.max(...M.flatMap(m => [m[1], m[2]])), cats = ST.cats[stPer], tot = cats.reduce((s, c) => s + c[2], 0);
  console.assert(tot === out, 'categories must add up to money out');
  $('#stBody').innerHTML = `
    <div class="st-hero"><span class="st-lbl"><span>صافي الحركة</span> · <span>${six ? 'آخر 6 أشهر' : last[0]}</span></span>
      <b class="st-net"><bdi dir="ltr">${sg(net)}</bdi> <small>DJF</small></b>
      <div class="st-io"><div><i class="st-dot in"></i><span>الداخل</span><b><bdi dir="ltr">+${nf(inn)}</bdi></b></div>
        <div><i class="st-dot out"></i><span>الخارج</span><b><bdi dir="ltr">−${nf(out)}</bdi></b></div></div></div>
    <div class="st-card"><div class="st-head"><h2>الداخل والخارج</h2><span class="st-legend"><i class="st-dot in"></i><span>الداخل</span><i class="st-dot out"></i><span>الخارج</span></span></div>
      <div class="st-chart">${M.map((m, i) => `<div class="st-col${six || i === M.length - 1 ? ' on' : ''}">
        <div class="st-bars"><i class="in" style="height:${m[1] / max * 100}%;animation-delay:${i * 50}ms"></i><i class="out" style="height:${m[2] / max * 100}%;animation-delay:${i * 50 + 25}ms"></i></div><span>${m[0]}</span></div>`).join('')}</div></div>
    <div class="st-card"><div class="st-head"><h2>توزيع المصروفات</h2><span class="st-sub"><bdi dir="ltr">${nf(tot)} DJF</bdi></span></div>
      <ul class="st-cats">${cats.map((c, i) => `<li>${icon(c[1])}<div><p><span>${c[0]}</span><b><bdi dir="ltr">${nf(c[2])} DJF</bdi></b></p>
        <div class="st-track"><i style="width:${c[2] / tot * 100}%;animation-delay:${i * 60}ms"></i></div></div><em><bdi dir="ltr">${Math.round(c[2] / tot * 100)}%</bdi></em></li>`).join('')}</ul></div>
    <div class="st-card"><div class="st-head"><h2>التقارير</h2></div>
      <div class="st-rows">
        <button type="button" data-rep="pdf">${icon('statement')}<span>كشف العمليات (PDF)</span>${icon('chevron-left')}</button>
        <button type="button" data-rep="remit">${icon('remittance-search')}<span>تقارير الحوالات</span>${icon('chevron-left')}</button>
        <button type="button" data-rep="hist">${icon('history')}<span>سجل العمليات</span>${icon('chevron-left')}</button></div></div>`;
}
function stThumb(animate) {
  const sc = screens.stats, b = $(`[data-per="${stPer}"]`, sc), th = $('.st-thumb', sc);
  th.style.width = b.offsetWidth + 'px'; th.style.transform = `translateX(${b.offsetLeft}px)`;
  if (animate) { th.classList.remove('go'); void th.offsetWidth; th.classList.add('go'); }
}
onEnter.stats = () => { stDraw(); requestAnimationFrame(() => stThumb(false)); };
screens.stats.addEventListener('click', e => {
  const p = e.target.closest('[data-per]'), r = e.target.closest('[data-rep]');
  if (p && p.dataset.per !== stPer) { stPer = p.dataset.per; $$('[data-per]').forEach(b => b.setAttribute('aria-selected', b === p)); stThumb(true); stDraw(); }
  if (!r) return;
  if (r.dataset.rep === 'pdf') toast('تم تجهيز كشف العمليات بصيغة PDF.');
  else if (r.dataset.rep === 'hist') go('history');
  else {                                                  // remittance reports live per partner: pick one, then the existing date-range report
    const parts = findPath(['transfer'])[0].kids.filter(k => k.kids?.some(x => x.id === 'reports'));
    sheet(`<h2 id="sheetTitle">تقارير الحوالات</h2><p class="muted">اختر جهة الحوالة</p><div class="st-rows st-pick">${parts.map(k => `<button type="button" data-rp="${k.id}">${icon(k.i)}<span>${k.t}</span>${icon('chevron-left')}</button>`).join('')}</div>`);
  }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-rp]'); if (!b) return;
  const t = findPath(['transfer', b.dataset.rp, 'reports']); closeSheet(); setTimeout(() => reportsSheet(t.at(-1), t.at(-2)), 320); });

/* Tab bar on every tab page (user 22-12): the one bar moves into the active tab screen; a light pill slides to the current tab. */
var TABS = { home: '#tabHome', stats: '[data-go="stats"]', places: '[data-go="places"]', services: '[data-go="services"]' };
var tabbar = $('.tabbar'), tbInd = document.createElement('span');
tbInd.className = 'tb-ind'; tbInd.setAttribute('aria-hidden', 'true'); tabbar.prepend(tbInd);
$('#device').append(tabbar); // one bar on the device, outside the screens: it stays still while pages slide (user 22-12)
function placeTabbar(name) {
  if (!TABS) return; // var: go() runs before this block on load
  tabbar.classList.toggle("tb-off", !TABS[name]); if (!TABS[name]) return;
  tabbar.classList.remove('tb-hide');
  const b = $(TABS[name], tabbar);
  $$('button', tabbar).forEach(x => x.toggleAttribute('aria-current', x === b));
  requestAnimationFrame(() => { tbInd.style.width = b.offsetWidth + 'px'; tbInd.style.transform = `translateX(${b.offsetLeft}px)`; tbInd.classList.add('on'); });
}
if (current) placeTabbar(Object.keys(screens).find(k => screens[k] === current));
// the tab order flips with the language (RTL/LTR): move the indicator back under the current tab
new MutationObserver(() => { const k = Object.keys(TABS).find(n => screens[n] === current); if (k) placeTabbar(k); }).observe($('#device'), { attributes: true, attributeFilter: ['dir'] });

/* Pull to refresh on home (user 22-12): pull down at the top, let go past 64 px, the logo's bills wave while it refreshes. */
const hs = $('#homeScroll'), ptr = document.createElement('div');
ptr.className = 'ptr'; ptr.setAttribute('aria-hidden', 'true'); ptr.append($('.splash .bills').cloneNode(true)); screens.home.append(ptr);
let pY = null, pull = 0, pBusy = false;
function setPull(v, drag) {
  pull = v; hs.style.setProperty('--pull', v + 'px'); ptr.style.setProperty('--pull', v + 'px'); ptr.style.setProperty('--p', Math.min(v / 64, 1));
  hs.classList.toggle('pulling', v > 0); hs.classList.toggle('dragging', !!drag); ptr.style.opacity = Math.min(v / 40, 1);
}
const pStart = (y, t) => { if (!pBusy && hs.scrollTop <= 0) pY = y; };
const pMove = (y, e) => { if (pY == null) return; const d = y - pY;
  if (d <= 0) { if (pull) setPull(0, true); return; } if (e.cancelable) e.preventDefault(); setPull(Math.min(d * .5, 110), true); };
const pEnd = () => { if (pY == null) return; pY = null;
  if (pull > 4) { const eat = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true)); }
  if (pull < 64) return setPull(0);
  pBusy = true; setPull(64); ptr.classList.add('loading');
  pTimer = setTimeout(pDone, 1900); /* one gust (1.6 s + front delay), then settle */ };
let pTimer = null;
function pDone() { clearTimeout(pTimer); ptr.classList.remove('loading'); setPull(0); pBusy = false; }
hs.addEventListener('scroll', () => { if (pBusy && hs.scrollTop > 2) pDone(); }, { passive: true }); // scrolling hides the loader and puts the page back
hs.addEventListener('touchstart', e => pStart(e.touches[0].clientY, e.target), { passive: true });
hs.addEventListener('touchmove', e => pMove(e.touches[0].clientY, e), { passive: false });
hs.addEventListener('touchend', pEnd); hs.addEventListener('touchcancel', pEnd);
hs.addEventListener('mousedown', e => pStart(e.clientY, e.target));
addEventListener('mousemove', e => pMove(e.clientY, e)); addEventListener('mouseup', pEnd);

/* Home banners open their own target (user 22-12). Store links: the official Saba Wallet listings (Saba Wallet/qr saba wallet).
   shortcut: the Linktree address is not in the project yet; paste it in BANNER_LINKS.linktree when marketing sends it. */
const BANNER_LINKS = {
  ios: 'https://apps.apple.com/sa/app/saba-wallet/id6745034560',
  android: 'https://play.google.com/store/apps/details?id=com.bank.sabaafrican.wallet',
  linktree: ''
};
function openBanner(kind) {
  if (kind === 'pay') return openNode(findPath(['pay']));                     // Saba Pay: the pay flow inside the app
  const url = kind === 'store' ? BANNER_LINKS[device.dataset.os === 'ios' ? 'ios' : 'android'] : BANNER_LINKS.linktree;
  if (!url) return toast('يُضاف رابط Linktree عند استلامه من فريق التسويق.');
  window.open(url, '_blank', 'noopener');
}
/* App mode: real status bar drawn over the page, its icons light or dark to match our band */
if (document.documentElement.classList.contains('app') && window.Capacitor?.Plugins?.StatusBar) {
  const SB = Capacitor.Plugins.StatusBar, bar = $('.statusbar'); let last = '';
  SB.setOverlaysWebView({ overlay: true }).catch(() => {});
  setInterval(() => { const c = getComputedStyle(bar).color, light = c === 'rgb(255, 255, 255)'; if (c !== last) { last = c; SB.setStyle({ style: light ? 'DARK' : 'LIGHT' }).catch(() => {}); } }, 300);
}
