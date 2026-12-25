// dirX() = -1 when the app runs right-to-left (Arabic): horizontal slides and swipes mirror
const dirX = () => document.getElementById('device').dir === 'rtl' ? -1 : 1; // read live: the language can change while the app is open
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
  next.classList.add('active'); next.came = performance.now();
  current = next; tour.end();
  $('#jump').value = name;
  onEnter[name]?.();
  placeTabbar(name);
}

const onEnter = {
  splash() { flow.in = false; $$('.splash-mark, .splash-bank', screens.splash).forEach(e => e.replaceWith(e.cloneNode(true))); /* replay the intro each time */ clearTimeout(splashTimer);
    const seen = localStorage.getItem('sw-seen'); // the same speed on every open (user 24-12)
    splashTimer = setTimeout(() => { if (current !== screens.splash) return; if (!seen) return go('onboarding'); signinReturning(); if (quick.on('bio') && !bioStale()) setTimeout(() => $('#sheetWrap').hidden && !flow.in && faceId(), 450); }, 3700); },
  onboarding() { setSlide(0); },
  signin() { flow.in = reg.redo = false; localStorage.setItem('sw-seen', '1'); /* onboarding only on the first open */ flow.guest = false; loginPin.value = ''; if (loginPin.type === 'text') $('#loginEye').click(); pinErr(''); if (!phone.value && flow.mode === 'login') { phone.value = localStorage.getItem('sw-phone') || ''; phone.dispatchEvent(new Event('input')); } if (flow.mode === 'signup') setTimeout(() => phone.focus(), 350); tries.paint(); },
  otp() { otp.reset(); $('#otpChange').hidden = !['login', 'signup'].includes(flow.mode); },
  pin() { pin.reset(); $('#pinBack').hidden = !['change', 'reset'].includes(flow.mode); },
  unlock() { flow.in = false; unlock.reset(); $('.kp-bio', screens.unlock).style.visibility = quick.on('bio') ? '' : 'hidden'; },
  register() { reg.redo ? reg.show(3) : resumeReg(); },
  forgot() { $('#fId').value = $('#fDob').value = ''; $$('#forgotForm .f').forEach(f => f.classList.remove('err')); },
  bio() { $('#bioArt').classList.remove('done'); },
  home() { flow.guest = false; if (!flow.in) { stack.cover(true); loadList(); if (flow.mode === 'signup') flow.me = digits() || flow.me; localStorage.setItem('sw-me', flow.me); /* biometrics open the last wallet, so its state too */ showAvatar(); kyc.draw(); } /* every login starts with the balance hidden */ flow.in = true; localStorage.setItem('sw-user', DEMO_WALLET); /* remember this wallet on the device (sample number) */ stack.layout(false); if (flow.notice) { flow.notice = false; setTimeout(securityNotice, 450); } }
};

// review controls
$('#jump').innerHTML = $$('.screen').map(s => `<option value="${s.dataset.screen}">${s.dataset.name}</option>`).join('');
$('#jump').addEventListener('change', e => go(e.target.value));
$('#restart').addEventListener('click', () => { Object.keys(localStorage).filter(k => k.startsWith('sw-') && !['sw-lang', 'sw-theme', 'sw-os', 'sw-dev'].includes(k)).forEach(k => localStorage.removeItem(k)); location.reload(); }); // review bar: start again as a new customer
$('#reopen').addEventListener('click', () => { if (!$('#sheetWrap').hidden) closeSheet(); go('splash'); }); // review bar: close and open the app again, same customer
// appearance: light, dark, or the phone's own setting (followed live)
const osDark = matchMedia('(prefers-color-scheme: dark)'), themeMode = () => localStorage.getItem('sw-theme') || 'light';
function drawTheme() {
  const mode = themeMode(), dark = mode === 'auto' ? osDark.matches : mode === 'dark', t = $('#themeToggle');
  device.dataset.theme = dark ? 'dark' : 'light';
  t.textContent = dark ? '☀️ Light' : '🌙 Dark'; t.setAttribute('aria-pressed', dark);
  $('#themeVal').textContent = { light: 'نهاري', dark: 'ليلي', auto: 'حسب الجهاز' }[mode];
}
const setTheme = mode => { localStorage.setItem('sw-theme', mode); drawTheme(); };
$('#themeToggle').addEventListener('click', () => setTheme(device.dataset.theme === 'dark' ? 'light' : 'dark'));
osDark.addEventListener('change', drawTheme); drawTheme();
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g) return go(g.dataset.go === 'home' && flow.guest ? 'signin' : g.dataset.go); // branches opened from the login page lead back to it, never into the wallet
  const s = e.target.closest('[data-soon]'); if (s) toast(`${s.dataset.soon}: الشاشة قيد التصميم، بانتظار خريطة التطبيق من المطوّر.`);
});

let toastTimer;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2200); }

// onboarding
let slide = 0;
function setSlide(i) {
  slide = i;
  $('#obTrack').style.transform = `translateX(${dirX() * -100 * i}%)`;
  $$('#obDots span').forEach((d, k) => d.classList.toggle('on', k === i));
}
// one front door (5.5, user 24-12): language, open a wallet, sign in. The three pictures are there to look at, not to pass
$('#obOpen').addEventListener('click', () => { setMode('signup'); go('signin'); }); $('#obIn').addEventListener('click', () => { setMode('login'); go('signin'); });
// the pictures go by themselves (user 24-12): the long dot fills in 3 s and its end brings the next one. A finger held anywhere but the buttons stops it, and it goes on from there when lifted; no motion for those who turned motion off
$('#obDots').addEventListener('animationend', e => { if (e.animationName !== 'dotFill' || current !== screens.onboarding) return; if (slide < 2) return setSlide(slide + 1);
  setSlide(0); $('#obTrack').style.transform = `translateX(${dirX() * -300}%)`; clearTimeout(obLap); obLap = setTimeout(obHome, 480); }); // from the last on to a copy of the first (24-12: a fade left the screen empty for a moment)
let obLap = 0; const obCopy = $('.ob-slide').cloneNode(true); obCopy.setAttribute('aria-hidden', 'true'); $('#obTrack').append(obCopy);
const obHome = () => { if (!obLap) return; clearTimeout(obLap); obLap = 0; const t = $('#obTrack'); t.style.transition = 'none'; setSlide(slide); void t.offsetWidth; t.style.transition = ''; }; // then to the first itself, which looks the same
screens.onboarding.addEventListener('pointerdown', e => { if (!e.target.closest('button')) screens.onboarding.classList.add('hold'); }); screens.onboarding.addEventListener('contextmenu', e => e.preventDefault()); // no phone menu on a long press
 ['pointerup', 'pointercancel'].forEach(n => addEventListener(n, () => screens.onboarding.classList.remove('hold')));
const obLang = () => { const l = window.getLang?.() || 'ar', b = $$('#obLang button'); b.forEach((x, i) => { const on = x.dataset.obl === l; x.setAttribute('aria-selected', on); if (on) $('#obLang').style.setProperty('--i', i); }); };
$('#obLang').addEventListener('click', e => { const b = e.target.closest('[data-obl]'); if (b) { obHome(); setLang(b.dataset.obl); setSlide(slide); } });
new MutationObserver(obLang).observe($('#device'), { attributes: true, attributeFilter: ['lang'] }); obLang();
$('.lg-names').addEventListener('click', e => { const b = e.target.closest('[data-as]'); if (b) $('#' + b.dataset.as).click(); });
(() => { // swipe between slides
  let x0 = null;
  const t = $('#obTrack');
  const arts = $$('.ob-art img');
  const tilt = (dx, dy = 0) => arts.forEach(a => a.style.transform = `translate(${dx * .12}px, ${dy}px) rotate(${dx * .03}deg)`); // glass drifts a little against the finger
  t.addEventListener('pointerdown', e => { obHome(); x0 = e.clientX; arts.forEach(a => a.style.transition = 'none'); });
  t.addEventListener('pointermove', e => { if (x0 !== null) tilt(Math.max(-120, Math.min(120, e.clientX - x0))); });
  const settle = () => { arts.forEach(a => a.style.transition = ''); tilt(0); };
  t.addEventListener('pointercancel', () => { x0 = null; settle(); });
  // phone tilt: a few pixels of drift, like light moving through the glass (Android; iOS needs a permission prompt, so it stays still)
  addEventListener('deviceorientation', e => { if (x0 === null && e.gamma != null && $('[data-screen=onboarding]').classList.contains('active')) tilt(Math.max(-40, Math.min(40, e.gamma)), Math.max(-6, Math.min(6, (e.beta - 45) / 5))); });
  t.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; settle();
    if (dirX() * dx < -40 && slide < 2) setSlide(slide + 1); else if (dirX() * dx > 40 && slide > 0) setSlide(slide - 1); });
})();

// flow state: which journey the shared screens (phone, OTP, PIN) belong to
const DEMO_WALLET = '77123412'; let DEMO_PIN = localStorage.getItem('sw-pin') || '1234'; // sample data only: a real PIN is never kept on the phone
// One count of wrong PINs for sign-in, lock and payments (user 23-12): the 4th waits 30 s, the 5th a minute, the 6th locks. Only the right PIN or a new one clears it.
// shortcut: the count lives on this phone, deleting the app clears it. The real one belongs on the bank's server, which also refuses the PIN there
const tries = {
  MAX: 6, WAIT: { 4: 30, 5: 60 }, timer: null,
  get n() { return +localStorage.getItem('sw-tries') || 0; },
  get wait() { return Math.min(60, Math.max(0, Math.ceil(((+localStorage.getItem('sw-tries-until') || 0) - Date.now()) / 1000))); }, // never over a minute, even if the phone's clock is moved
  get stop() { if (this.n >= this.MAX) this.locked(); return this.n >= this.MAX || this.wait > 0; },
  clear() { localStorage.removeItem('sw-tries'); localStorage.removeItem('sw-tries-until'); localStorage.removeItem('sw-bio-pin'); if (demo.bio === 'new') { demo.bio = 'ok'; $('#demoBio').value = 'ok'; } this.paint(); },
  check(v) {
    if (v === DEMO_PIN) { this.clear(); return true; }
    const n = this.n + 1; localStorage.setItem('sw-tries', n); localStorage.setItem('sw-tries-until', Date.now() + (this.WAIT[n] || 0) * 1000);
    buzz(false); n >= this.MAX ? this.locked() : this.paint(); return false;
  },
  paint(tick) { // the same message on every PIN page, and a countdown while waiting
    clearTimeout(this.timer); const n = this.n, w = this.wait, last = n === this.MAX - 1, t = `${Math.floor(w / 60)}:${String(w % 60).padStart(2, '0')}`;
    if (tick && w) $$('.tries-t').forEach(e => { e.textContent = t; });
    else {
      const m = w ? `<span>${last ? 'بقيت محاولة واحدة.' : 'الرمز السري غير صحيح.'}</span> <span>حاول مجدداً بعد</span> <bdi class="tries-t" role="timer" dir="ltr">${t}</bdi>` : last ? 'بقيت محاولة واحدة.' : 'الرمز السري غير صحيح. حاول مرة أخرى.';
      ['unlock', 'confirm', 'lock'].forEach(k => { $(`#${k}Err span`).innerHTML = m; $(`#${k}Err`).hidden = !(w || last); });
      if (flow.mode === 'login') pinErr(w || last ? m : '');
    }
    $$('.tries-forgot').forEach(b => { b.hidden = n < 3; });
    if (w) this.timer = setTimeout(() => this.paint(true), 1000);
  },
  locked() {
    if (lock.on) lock.open(); const inside = flow.in; dropSession(); if (inside) signinReturning();
    sheet(`<div class="sheet-ic">${icon('lock')}</div><h2 id="sheetTitle">أوقفنا الدخول لحماية محفظتك</h2><p>أدخلت رمزاً سرياً غير صحيح 6 مرات. أعد تعيين رمزك، أو اتصل بالدعم.</p>
      <button class="btn primary" type="button" data-sheet="forgot">إعادة تعيين الرمز</button><a class="btn secondary" href="tel:6666">${icon('phone')}اتصل بالدعم</a>`);
  }
};
const flow = { mode: 'login', notice: false, guest: false, in: false, me: localStorage.getItem('sw-me') || '77123412' };     // mode: login | signup | reset
const icon = n => `<svg class="i"><use href="assets/icons.svg#${n}"/></svg>`;

// quick login is opt-in (user 23-12): 'bio' and 'pin' are only on after the customer agrees in the popup or in the profile
const quick = { on: k => localStorage.getItem('sw-q-' + k) === '1',
  set(k, v) { localStorage.setItem('sw-q-' + k, v ? '1' : '0'); this.draw(); }, // bio: to sign in. pay: to confirm operations. pin: the PIN page at sign-in
  bio(v) { this.set('bio', v); this.set('pay', v); },
  draw() { const l = this.on('bio'), p = this.on('pay'); $('#setBio').checked = l || p; $('#bioLogin').checked = l; $('#bioConfirm').checked = p; $$('.bio-sub').forEach(r => { r.hidden = !(l || p); }); $('#setPin').checked = this.on('pin'); },
  clear() { flow.quick = null; ['sw-q-bio', 'sw-q-pay', 'sw-bio-pin', 'sw-q-pin', 'sw-asked', 'sw-user', 'sw-phone'].forEach(k => localStorage.removeItem(k)); this.draw(); } };
quick.draw();
const demo = { pay: 'ok', bio: 'ok', srv: 'ok' }; // review bar: what the bank or the phone answers next
const bioStale = () => demo.bio === 'new' || localStorage.getItem('sw-bio-pin') === '1'; // a fingerprint was added to the phone, or the PIN was reset: the PIN once before biometrics work again
// the current PIN, asked before a setting changes. Leaves the page as it was if cancelled
const pinGate = (title, then, back = 'profile') => { flow.verify = { title, then, back }; go('confirm'); };
const easyPin = p => /^(\d)\1+$/.test(p) || /^(\d\d)\1$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);
// a switch turns on only after a successful check; cancelling or failing leaves it off (user 23-12)
const onlyAfter = (sel, check, off) => $(sel).addEventListener('change', e => { if (!e.target.checked) return off?.(); e.target.checked = false; check(); });
const bioTold = () => notify('sec', [BIO.icon, 'فُعّل الدخول السريع', 'لم تكن أنت؟ أوقف المحفظة.'], null, true);
const bioOff = () => { quick.draw(); pinGate(BIO.stop, () => { quick.bio(false); go('profile'); toast(BIO.stopped); }); };
onlyAfter('#setBio', () => { quick.draw(); demo.bio === 'none' ? bioAsk() : pinGate(BIO.on, () => { go('profile'); setTimeout(() => bioAsk(() => { quick.bio(true); toast(BIO.done); bioTold(); }), 380); }); }, bioOff);
onlyAfter('#setPin', () => pinGate('تفعيل الدخول بالرمز السري', () => { quick.set('pin', true); go('profile'); toast('تم تفعيل الدخول بالرمز السري.'); }), () => quick.set('pin', false));
for (const [sel, k, other] of [['#bioLogin', 'bio', 'pay'], ['#bioConfirm', 'pay', 'bio']]) $(sel).addEventListener('change', e => { if (!e.target.checked && !quick.on(other)) return bioOff(); if (!e.target.checked) return quick.set(k, false); e.target.checked = false; pinGate(BIO.on, () => { quick.set(k, true); go('profile'); toast(BIO.done); bioTold(); }); }); // the last use off = biometrics off
// asked once, right after the number and PIN are correct and before home (user 23-12); the choice is saved only when the wallet opens
function askQuick(then) {
  if (localStorage.getItem('sw-asked') || flow.quick) return then();
  flow.quick = {};
  sheet(`
  <div class="sheet-ic">${icon(BIO.icon)}</div>
  <h2 id="sheetTitle">تدخل بلمسة المرة القادمة؟</h2>
  <p>رمزك السري يبقى يعمل دائماً.</p>
  <button class="btn primary" type="button" data-sheet="quick">${BIO.on}</button>
  <button class="btn ghost" type="button" data-sheet="close">لاحقاً</button>
  <p class="fine">يمكنك تغيير ذلك لاحقاً من حسابي.</p>`);
  flow.after = then; // runs when the sheet closes, whatever the answer
}
function signinReturning() { setMode('login'); go(quick.on('pin') ? 'unlock' : 'signin'); } // the PIN pad only if the customer turned it on
function setMode(mode) {
  flow.mode = mode;
  const up = mode === 'signup';
  $('#signinTitle').textContent = up ? 'افتح حسابك' : 'مرحباً بك'; screens.signin.classList.toggle('su', up); phone.value = ''; pinErr('');
  $('#signinSub').textContent = up ? 'أدخل رقم هاتفك، وسنرسل إليك رمز تأكيد.' : 'سجّل الدخول إلى محفظتك';
  $('#switchTxt').textContent = up ? 'لديك حساب؟' : 'ليس لديك حساب؟';
  $('#switchMode').textContent = up ? 'تسجيل الدخول' : 'افتح حساباً';
  $('#phoneNext').textContent = up ? 'متابعة' : 'تسجيل الدخول';
  if (!up) phone.value = localStorage.getItem('sw-phone') || '';
  phone.dispatchEvent(new Event('input'));
}
$('#switchMode').addEventListener('click', () => { setMode(flow.mode === 'signup' ? 'login' : 'signup'); if (flow.mode === 'signup') phone.focus(); });
$('#signinBack').addEventListener('click', () => { setMode('login'); go('onboarding'); }); // the front door

const phone = $('#phone'), loginPin = $('#loginPin');
function pinErr(t) { $('#loginPinErr').innerHTML = t; $('#loginPinErr').hidden = !t; $('#loginPinBox').classList.toggle('invalid', !!t); }
function phoneErr(t) { $('#phoneHelp').textContent = t || '8 أرقام تبدأ بـ 77.'; $('#phoneHelp').classList.toggle('danger', !!t); $('#phoneBox').classList.toggle('invalid', !!t); }
const digits = () => phone.value.replace(/\D/g, '');
phone.addEventListener('input', () => {
  const d = digits().slice(0, 8);
  phone.value = d.replace(/(\d{2})(?=\d)/g, '$1 ');
  const ok = /^77\d{6}$/.test(d), bad = d.length === 8 && !ok;
  phoneErr(bad ? 'أرقام محفظة سبأ تبدأ بـ 77.' : '');
});
loginPin.addEventListener('input', () => { loginPin.value = tries.wait ? '' : loginPin.value.replace(/\D/g, ''); pinErr(''); if (tries.wait) tries.paint(); });
$('#loginEye').addEventListener('click', e => { const show = loginPin.type === 'password', b = e.currentTarget; loginPin.type = show ? 'text' : 'password'; b.setAttribute('aria-pressed', show); b.setAttribute('aria-label', show ? 'إخفاء الرمز' : 'إظهار الرمز'); $('use', b).setAttribute('href', `assets/icons.svg#${show ? 'eye' : 'eye-off'}`); });
$('#loginForgot').addEventListener('click', () => go('forgot'));
$('#forgotBack').addEventListener('click', signinReturning);
$('#loginPlaces').addEventListener('click', () => { flow.guest = true; go('places'); });
$('#loginBio').addEventListener('click', () => quick.on('bio') ? faceId() : sheet(`<div class="sheet-ic">${icon(BIO.icon)}</div><h2 id="sheetTitle">${BIO.off}</h2><p>سجّل الدخول برقمك ورمزك السري أولاً، ثم فعّل الدخول السريع.</p><button class="btn primary" type="button" data-sheet="close">فهمت</button>`));
const masked = d => `+253 ${d.slice(0, 2)} •• •• ${d.slice(6)}`; // numbers are masked on screen
function busy(btn, ms, then) { btn.classList.add('loading'); setTimeout(() => { btn.classList.remove('loading'); then(); }, ms); }
$('#loginForm').addEventListener('submit', e => { e.preventDefault();
  const btn = $('#phoneNext'), login = flow.mode === 'login'; if (btn.classList.contains('loading')) return;
  const okPhone = /^77\d{6}$/.test(digits()), okPin = !login || loginPin.value.length === 4;
  if (!okPhone) phoneErr(digits() ? 'أدخل 8 أرقام تبدأ بـ 77.' : 'أدخل رقم هاتفك.');
  if (!okPin) pinErr('أدخل رمزك السري المكوّن من 4 أرقام.');
  if (!okPhone || !okPin) return (okPhone ? loginPin : phone).focus();
  if (net.off) return noInternet(false);
  loader.run(() => {
  const d = digits(), known = d === DEMO_WALLET;
  $('#otpPhone').textContent = masked(d);
  if (flow.mode === 'login' && !known) return sheet(`
    <div class="sheet-ic">${icon('user-plus')}</div>
    <h2 id="sheetTitle">لا توجد محفظة بهذا الرقم</h2>
    <p>الرقم <b dir="ltr">${masked(d)}</b> غير مسجّل بعد. يمكنك فتح محفظة سبأ الآن في دقائق.</p>
    <button class="btn primary" type="button" data-sheet="signup">افتح حساباً</button>
    <button class="btn ghost" type="button" data-sheet="close">تغيير الرقم</button>`);
  if (flow.mode === 'signup' && known) return sheet(`
    <div class="sheet-ic">${icon('wallet')}</div>
    <h2 id="sheetTitle">لديك محفظة بالفعل</h2>
    <p>الرقم <b dir="ltr">${masked(d)}</b> مرتبط بمحفظة سبأ. سجّل الدخول بدلاً من ذلك.</p>
    <button class="btn primary" type="button" data-sheet="login">تسجيل الدخول</button>
    <button class="btn ghost" type="button" data-sheet="close">تغيير الرقم</button>`);
  if (login) {
    if (tries.stop) return; // waiting or locked
    if (!tries.check(loginPin.value)) { loginPin.value = ''; if (tries.n < 4) pinErr('الرمز السري غير صحيح. حاول مرة أخرى.'); return tries.n < tries.MAX && loginPin.focus(); }
    if ($('#loginRem').checked) localStorage.setItem('sw-phone', phone.value); else localStorage.removeItem('sw-phone');
    return askQuick(localStorage.getItem('sw-user') === d ? enterWallet : () => go('otp')); // known device: no code
  }
  go('otp');
  }); });
function enterWallet() {
  if (flow.mode === 'login') flow.me = digits() || flow.me; // whose wallet: the number that was typed
  const q = flow.quick; flow.quick = null; const first = !localStorage.getItem('sw-tour'); flow.notice = !q && !first; // the security notice waits for the next login when the popup was just shown
  localStorage.setItem('sw-asked', '1');
  if (q && (q.bio || q.pin)) { quick.bio(q.bio); quick.set('pin', q.pin); toast('تم تفعيل الدخول السريع.'); }
  go('home'); if (first) setTimeout(() => tour.start(), 700); // let the page settle first
}
/* tour of the home page, once per device, after the first login or sign-up (user 23-12) */
var tour = {
  i: 0,
  steps: [
    ['#stack', 'حسابك ورصيدك', 'اضغط على العين لإظهار رصيدك أو إخفائه، واسحب البطاقة للأعلى للتبديل بين الفرنك والدولار.'],
    ['.tabbar .scan', 'سبأ باي', 'ادفع للتجار بمسح رمز QR أو بكتابة رمز الكاشير.'],
    ['.tabbar [data-go="services"]', 'كل الخدمات', 'التحويل والسحب النقدي وتغذية المحفظة، وكل خدمات سبأ في مكان واحد.']],
  start() {
    if (current !== screens.home || !$('#sheetWrap').hidden) return;
    localStorage.setItem('sw-tour', '1'); this.i = 0; $('#homeScroll').scrollTop = 0;
    screens.home.inert = $('.tabbar').inert = true; $('#tour').hidden = false; this.draw();
  },
  end() { if ($('#tour').hidden) return; $('#tour').hidden = true; screens.home.inert = $('.tabbar').inert = false; },
  next() { ++this.i < this.steps.length ? this.draw() : this.end(); },
  draw() {
    const [sel, t, txt] = this.steps[this.i], el = $(sel), box = $('#tour').getBoundingClientRect(), z = box.width / $('#tour').offsetWidth, r = el.getBoundingClientRect(), pad = 6;
    const top = (r.top - box.top) / z - pad, h = r.height / z + pad * 2, H = $('#tour').offsetHeight, up = top + h / 2 > H / 2;
    Object.assign($('#tourHole').style, { left: (r.left - box.left) / z - pad + 'px', top: top + 'px', width: r.width / z + pad * 2 + 'px', height: h + 'px',
      borderRadius: Math.min(parseFloat(getComputedStyle($('.card, .icon-btn, button', el) || el).borderTopLeftRadius), h / 2 - pad) + pad + 'px' }); // same curve as the item inside, one step out
    Object.assign($('#tourTip').style, { top: up ? 'auto' : top + h + 14 + 'px', bottom: up ? H - top + 14 + 'px' : 'auto' });
    $('#tourN').textContent = `${this.i + 1} / ${this.steps.length}`; $('#tourTitle').textContent = t; $('#tourText').textContent = txt;
    const last = this.i === this.steps.length - 1; $('#tourNext').textContent = last ? 'ابدأ الآن' : 'التالي'; $('#tourSkip').style.visibility = last ? 'hidden' : '';
    const over = $('#tourTip').offsetTop + $('#tourTip').offsetHeight + 12 - H; if (!up && over > 0) $('#tourTip').style.top = top + h + 14 - over + 'px'; // never below the screen
    if (!this.i) $('#tourTip').focus({ preventScroll: true }); // later steps keep the focus on the button
  }
};
$('#tourNext').addEventListener('click', () => tour.next());
$('#tourSkip').addEventListener('click', () => tour.end());
$('#tour').addEventListener('keydown', e => { if (e.key === 'Escape') tour.end(); });
addEventListener('resize', () => { if (!$('#tour').hidden) tour.draw(); });

// bottom sheet
function sheet(html) { $('.sheet-out')?.remove(); $('#sheet').style.cssText = ''; $('#sheet').innerHTML = html; $('#sheet').scrollTop = 0; $('#sheetWrap').hidden = false; setTimeout(() => $('#sheet .btn')?.focus({ preventScroll: true }), 50); }
// the closed sheet is a picture of itself sliding down: the real one is shut at once, so nothing on it can be pressed any more (user 23-12)
function slideOut(w) {
  if (w.hidden) return; $('.sheet-out')?.remove();
  const g = w.cloneNode(true), from = $$('*', w), to = $$('*', g);
  g.classList.add('sheet-out'); g.inert = true; g.setAttribute('aria-hidden', 'true'); w.after(g);
  from.forEach((e, i) => { if (e.scrollTop) to[i].scrollTop = e.scrollTop; if (e.matches('input:not([type=file]), select, textarea')) { to[i].value = e.value; to[i].checked = e.checked; } });
  [g, ...$$('[id]', g)].forEach(e => e.removeAttribute('id')); setTimeout(() => { g.remove(); device.dispatchEvent(new Event('sheetgone')); }, 300);
}
// out of the wallet by any door (log out, forgot PIN, too many tries): nothing left open may lead back in
function dropSession() { clearTimeout(bioTimer); flow.in = flow.done = flow.sending = false; flow.after = flow.verify = confirmPad.verify = form.sum = null; slideOut($('#sheetWrap')); $('#sheetWrap').hidden = true; $('#sheet').innerHTML = ''; }
function closeSheet() { if (flow.sending) return; /* the money is on its way: nothing closes this */ slideOut($('#sheetWrap')); $('#sheetWrap').hidden = true; if (flow.done) { flow.done = false; go('home'); setTimeout(askNotif, 700); } // the receipt always closes onto home, never onto the filled form
  clearTimeout(bioTimer); const f = flow.after; flow.after = null; if (f) setTimeout(f, 200); }
$('#sheetWrap').addEventListener('click', e => {
  if (e.target.id === 'sheetWrap') return closeSheet();
  const a = e.target.closest('[data-sheet]')?.dataset.sheet; if (!a) return;
  if (a === 'quick') { // the PIN was typed a moment ago; biometrics must be proved first. Cancelled: only the PIN turns on
    flow.quick = { bio: false, pin: false }; return bioAsk(() => { flow.quick.bio = true; });
  }
  closeSheet();
  if (a === 'forgot') go('forgot');
  if (a === 'signup') { const n = phone.value; setMode('signup'); phone.value = n; go('otp'); } // the number stays: it says whose draft is whose
  if (a === 'login') { const n = phone.value; setMode('login'); phone.value = n; loginPin.focus(); }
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
    (['unlock', 'lock'].includes(k.dataset.target) ? `<button type="button" class="kp-bio" data-k="bio" aria-label="${BIO ? BIO.login : 'الدخول بالبصمة'}">${icon(BIO ? BIO.icon : 'face-id')}</button>` : '<span></span>') +
    '<button type="button" data-k="0">0</button>' + `<button type="button" data-k="del" aria-label="حذف">${backIcon}</button>`;
  k.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) pads[k.dataset.target].key(b.dataset.k); });
});
document.addEventListener('keydown', e => {
  const f = pads[current?.dataset.screen]; if (!f || !$('#sheetWrap').hidden || e.target.matches('input')) return;
  if (/^\d$/.test(e.key)) f.key(e.key); else if (e.key === 'Backspace') f.key('del');
});

const otp = {
  v: '', timer: null,
  reset() { this.v = ''; this.draw(); $('#otpBoxes').classList.remove('ok'); this.err(''); this.count(45); },
  err(t) { $('#otpErr span').textContent = t; $('#otpErr').hidden = !t; },
  key(k) { if (this.v.length === 6 && k !== 'del') return; this.set(k === 'del' ? this.v.slice(0, -1) : this.v + k); },
  set(v) { // typed, pasted or filled in by the phone
    if (this.busy) return this.draw(); this.v = v.replace(/\D/g, '').slice(0, 6); if (this.v) this.err(''); this.draw();
    const bad = { '000000': 'الرمز غير صحيح. راجع الرسالة وحاول مرة أخرى.', 111111: 'انتهت صلاحية الرمز. اطلب رمزاً جديداً.' }[this.v]; // two sample codes; the real ones come from the server
    if (bad) { this.busy = true; buzz(false); this.err(bad); $('#otpBoxes').classList.add('shake'); return setTimeout(() => { this.busy = false; $('#otpBoxes').classList.remove('shake'); this.v = ''; this.draw(); }, 450); }
    if (this.v.length === 6 && net.off) { this.v = ''; this.draw(); return noInternet(false); }
    if (this.v.length === 6) { document.activeElement?.blur(); $('#otpBoxes').classList.add('ok'); clearTimeout(this.next); this.next = setTimeout(() => current !== screens.otp ? 0 : flow.mode === 'login' ? loader.run(newDevice) : flow.mode === 'unfreeze' ? unfrozen() : go({ signup: 'register', reset: 'pin', change: 'pin' }[flow.mode]), 550); } },
  draw() { $('#otpIn').value = this.v; $$('#otpBoxes span').forEach((s, i) => { s.textContent = this.v[i] || ''; s.classList.toggle('filled', i < this.v.length); s.classList.toggle('cur', i === this.v.length); }); },
  count(n) { clearInterval(this.timer); const el = $('#otpTimer');
    const tick = () => { el.innerHTML = n > 0 ? `إعادة الإرسال بعد 0:${String(n).padStart(2, '0')}` : '<button class="link" type="button" id="resend">إعادة إرسال الرمز</button>'; n--; if (n < -1) clearInterval(this.timer); };
    tick(); this.timer = setInterval(tick, 1000); }
};
document.addEventListener('click', e => { if (e.target.id === 'resend') { if (net.off) return noInternet(false); otp.count(45); toast('أرسلنا رمزاً جديداً.'); } });

const pin = {
  v: '', first: null, miss: 0,
  reset() { this.v = ''; this.first = null; this.miss = 0; $('#pinErr').hidden = true; this.title(); this.draw(); },
  title() { const r = flow.mode === 'reset'; $('#pinTitle').textContent = this.first ? (r ? 'أكّد رمزك السري الجديد' : 'أكّد رمزك السري') : (r ? 'أنشئ رمزاً سرياً جديداً' : 'أنشئ رمزك السري');
    $('#pinSub').textContent = this.first ? 'أدخل الأرقام الأربعة نفسها مرة أخرى.' : '4 أرقام تستخدمها لفتح التطبيق وتأكيد عملياتك.'; },
  key(k) { if (this.v.length === 4 && k !== 'del') return; $('#pinErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      const no = !this.first && (easyPin(this.v) ? 'اختر رمزاً أصعب. الأرقام المتكررة أو المتتالية سهلة التخمين.' : ['reset', 'change'].includes(flow.mode) && this.v === DEMO_PIN ? 'هذا رمزك الحالي. اختر رمزاً مختلفاً.' : '');
      if (no) this.shake(no);
      else if (!this.first) { this.first = this.v; this.v = ''; this.title(); this.draw(); }
      else if (this.first === this.v && net.off) { this.v = ''; this.draw(); noInternet(false); }
      else if (this.first === this.v) { DEMO_PIN = this.v; localStorage.setItem('sw-pin', this.v); tries.clear(); if (flow.mode === 'reset') { localStorage.setItem('sw-bio-pin', '1'); /* the new PIN once, then biometrics again */ const known = localStorage.getItem('sw-user') === DEMO_WALLET; localStorage.setItem('sw-user', DEMO_WALLET); flow.me = DEMO_WALLET; /* the code and the new PIN prove this phone: no second code at login */ signinReturning(); toast('تم تغيير رمزك السري. أدخل الرمز الجديد.'); notify('sec', ['lock', 'تغيّر رمزك السري', 'لم تكن أنت؟ أوقف المحفظة.'], null, true); if (!known) notify('sec', ['device', 'دخول من جهاز جديد', 'لم تكن أنت؟ أوقف المحفظة.'], null, 'لم أكن أنا، أوقف المحفظة'); } else if (flow.mode === 'change') { setMode('login'); go('profile'); toast('تم تغيير رمزك السري.'); notify('sec', ['lock', 'تغيّر رمزك السري', 'لم تكن أنت؟ أوقف المحفظة.'], null, true); } else askQuick(enterWallet); }
      else { if (++this.miss >= 2) { this.first = null; this.miss = 0; } this.shake(this.first ? 'الرمزان غير متطابقين. أعد التأكيد.' : 'الرمزان غير متطابقين. ابدأ من جديد.'); } // the confirmation again, from the start after two misses
    }, 180); },
  shake(t) { buzz(false); $('#pinErr').textContent = t; $('#pinErr').hidden = false; $('#pinDots').classList.add('shake'); setTimeout(() => { $('#pinDots').classList.remove('shake'); this.v = ''; this.title(); this.draw(); }, 450); },
  draw() { $$('#pinDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};

$('#bioYes').addEventListener('click', () => bioAsk(() => { quick.bio(true); flow.notice = true; $('#bioArt').classList.add('done'); toast(BIO.done); setTimeout(() => loader.run(() => go('home')), 900); }));

// unlock (returning user): PIN or Face ID
const unlock = {
  v: '',
  reset() { this.v = ''; this.draw(); $('#unlockErr').hidden = true; tries.paint(); },
  key(k) {
    if (k === 'bio') return faceId();
    if (tries.stop) return;
    if (this.v.length === 4 && k !== 'del') return; $('#unlockErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (current !== screens.unlock || this.v.length < 4) return;
      if (tries.check(this.v)) { flow.notice = true; loader.run(() => go('home')); return; }
      $('#unlockDots').classList.add('shake'); $('#unlockErr').hidden = false;
      setTimeout(() => { $('#unlockDots').classList.remove('shake'); this.v = ''; this.draw(); }, 450);
    }, 180);
  },
  draw() { $$('#unlockDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};
function faceId() {
  if (tries.n >= tries.MAX) return tries.locked(); // biometrics do not open a locked wallet
  const usePin = t => { sheet(`${sheetHead(BIO.icon, t, 'أدخل رمزك السري هذه المرة.')}<button class="btn primary" type="button" data-sheet="close">إدخال الرمز</button>`); if (current === screens.signin) flow.after = () => loginPin.focus(); };
  if (bioStale()) return usePin(BIO.changed);
  sheet(`<div class="bio-art" id="sheetBio" aria-hidden="true">${$('#bioArt').innerHTML}</div><h2 id="sheetTitle">${BIO.name}</h2><p>${BIO.signin}</p>${shut('استخدم الرمز السري')}`);
  clearTimeout(bioTimer); bioTimer = setTimeout(() => { // closing the sheet stops it: a cancelled prompt never opens the wallet
    if (bioStale()) return usePin(BIO.changed); if (demo.bio === 'fail') { buzz(false); return usePin(BIO.failed); }
    $('#sheetBio').classList.add('done'); bioTimer = setTimeout(() => { closeSheet(); flow.notice = true; loader.run(() => go('home')); }, 500); }, 1100);
}
$('#notYou').addEventListener('click', () => { const trusted = localStorage.getItem('sw-user'); quick.clear(); if (trusted) localStorage.setItem('sw-user', trusted); /* the phone stays trusted for that wallet; another wallet gets a code */ setMode('login'); go('signin'); });
$('#pinBack').addEventListener('click', () => { const back = flow.mode === 'change' ? 'profile' : 'signin'; setMode('login'); go(back); });
$('#toForgot').addEventListener('click', () => go('forgot'));
$('#otpBack').addEventListener('click', () => { if (flow.mode === 'unfreeze') { setMode('login'); return go(flow.from || 'home'); } if (flow.mode === 'change') { setMode('login'); return go('profile'); } go(flow.mode === 'reset' ? 'forgot' : 'signin'); });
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
  if (first) { const m = first.offsetHeight > 300 && $('.f-err', first); /* a tall list: its message is what must be seen */ (m || first).scrollIntoView({ block: m ? 'end' : 'center', behavior: 'smooth' }); $('input, button, select', first)?.focus({ preventScroll: true }); }
  return !first;
}
$$('.f input, .f select').forEach(el => el.addEventListener('input', () => el.closest('.f').classList.remove('err')));
$$('.f input[type=checkbox]').forEach(el => el.addEventListener('change', () => el.closest('.f').classList.remove('err')));

// forgot PIN
$('#forgotNext').addEventListener('click', e => {
  const s = $('#forgotForm');
  if (!check(s, { idnum: () => $('#fId').value.trim().length >= 4, dob: () => $('#fDob').value && $('#fDob').value < today })) return;
  if (net.off) return noInternet(false);
  busy(e.currentTarget, 600, () => { if (current !== screens.forgot) return; if ($('#fId').value.trim() === '0000') return noMatch(); flow.mode = 'reset'; $('#otpPhone').textContent = masked(DEMO_WALLET); go('otp'); });
});

// open a wallet: 4 steps, then one look at everything
const reg = {
  step: 1,
  show(n) {
    this.step = n;
    $$('.reg-step').forEach(s => s.hidden = +s.dataset.step !== n);
    $$('.steps span').forEach((s, i) => s.classList.toggle('on', i < n));
    $('#stepOf').textContent = `${Math.min(n, 4)}/4`; screens.register.classList.toggle('redo', !!this.redo); if (n === 3) idPics.draw(); if (n === 5) drawReview();
    $('#regNext').textContent = this.redo ? 'إرسال الصور' : n === 5 ? 'إنشاء محفظتي' : n === 4 ? 'مراجعة البيانات' : 'متابعة';
    $('#regBody').scrollTop = 0;
  },
  rules: {
    1: s => ({ name: () => $('#rName').value.trim().split(/\s+/).length >= 2, gender: () => !!$('.seg [aria-checked="true"]', s), dob: () => $('#rDob').value && $('#rDob').value < today, nat: () => !!$('#rNat').value }),
    2: () => ({ idtype: () => !!$('#rType').value, idnum: () => $('#rId').value.trim().length >= 4, issue: () => $('#rIssue').value && $('#rIssue').value <= today, expiry: () => $('#rExp').value && $('#rExp').value > today }),
    3: () => ({ pics: () => idPics.ready() }),
    4: () => ({ addr: () => $('#rAddr').value.trim().length >= 3, terms: () => $('#rTerms').checked })
  }
};
$('#regNext').addEventListener('click', e => {
  const s = $(`.reg-step[data-step="${reg.step}"]`);
  if (reg.redo) return check(s, reg.rules[3]()) && (net.off ? noInternet(false) : busy(e.currentTarget, 800, () => { if (current !== screens.register || !reg.redo) return; if (net.off) return noInternet(false); reg.redo = false; idPics.clear(); kyc.sent(); go('profile'); toast('وصلتنا الصور. سنبلغك عند انتهاء المراجعة.'); }));
  if (reg.step < 5) return check(s, reg.rules[reg.step](s)) && reg.show(reg.step + 1);
  if (net.off) return noInternet(false);
  busy(e.currentTarget, 800, () => { if (current !== screens.register || reg.step !== 5) return; if (net.off) return noInternet(false); store5.set('sw-kyc-doc', { ...store5.get('sw-kyc-doc', {}), [digits()]: $('#rType').selectedIndex }); /* card or passport: new photos ask for the same */ wipeReg(); kyc.sent(digits()); go('pin'); });
});
$('#regBack').addEventListener('click', () => reg.redo ? (reg.redo = false, idPics.clear(), go('profile')) : reg.step > 1 ? reg.show(reg.step - 1) : go('signin'));
$$('.seg').forEach(g => g.addEventListener('click', e => {
  const b = e.target.closest('[role=radio]'); if (!b) return;
  $$('[role=radio]', g).forEach(x => x.setAttribute('aria-checked', x === b));
  g.closest('.f')?.classList.remove('err');
}));

// money: decimals smaller, like a bank statement ('185.40' → 185<small>.40</small>)
const DOTS = '<i class="dots" role="img" aria-label="مخفي"></i>'; // a hidden amount
const amtHTML = s => String(s).replace(/(\.\d+)$/, '<small>$1</small>');
// card stack — spec: Handoff/motion-card-stack.md
const stack = (() => {
  const el = $('#stack');
  let cards = $$('.card', el);            // cards[0] = front
  const S = 0.92, LIFT_Y = -56, LIFT_MS = 190, DROP_MS = 340;
  let H, backY;                            // the card is lower on short phones: --card-h in styles.css (user 23-12)
  const measure = () => { H = parseFloat(getComputedStyle(cards[0]).height); backY = H + 26 - H * S; }; // back card bottom-aligned under the front card
  measure(); addEventListener('resize', () => { measure(); if (!busy) layout(false); }); // a foldable opens or closes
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
  el.addEventListener('pointerdown', e => { if (busy || e.target.closest('.eye, .card-qr')) return; drag = { y0: e.clientY, t0: performance.now(), dy: 0 }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag) return; let dy = e.clientY - drag.y0; if (dy > 6) drag.down = true; if (dy > 0) dy = 0; /* down belongs to the page: pull to refresh */ drag.dy = dy; follow(Math.min(1, Math.max(0, -dy / H)), dy); });
  el.addEventListener('pointerup', e => {
    if (!drag) return; const { dy, t0, down } = drag; drag = null; if (down) return layout(true); // a pull is not a tap
    const v = dy / Math.max(1, performance.now() - t0); // px per ms
    if (Math.abs(dy) < 6) return next();                // tap
    if (-dy > H * 0.3 || v < -0.7) next(dy); else layout(true);
  });
  el.addEventListener('pointercancel', () => { drag = null; layout(true); });
  el.addEventListener('keydown', e => { if (e.target === el && (e.key === 'ArrowUp' || e.key === 'Enter')) { e.preventDefault(); next(); } });
  // hide / show balance
  el.addEventListener('click', e => { const b = e.target.closest('.eye'); if (!b) return; e.stopPropagation();
    cover(!b.classList.contains('off')); });
  function cover(off) {
    $$('.eye', el).forEach(x => { x.classList.toggle('off', off); x.setAttribute('aria-label', off ? 'إظهار الرصيد' : 'إخفاء الرصيد'); });
    $$('.card-bal b', el).forEach(x => x.innerHTML = off ? DOTS : amtHTML(x.dataset.amt));
  }
  cover(true); // the balance starts hidden (user 23-12)
  return { layout, next, cover, order: () => cards.map(c => c.dataset.cur) };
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
    s.style.transform = `translateX(${dirX() * o * 104}%)`;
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
    if (Math.abs(dx) > 40) { show(cur + (dirX() * dx < 0 ? 1 : -1)); arm(); } };
  track.addEventListener('pointerup', end); track.addEventListener('pointercancel', () => { x0 = null; held = false; });
  track.addEventListener('click', e => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true); // a swipe is not a tap
  place(); arm();
  window.__ads = { show, current: () => cur };
})();
$('#bioNo').addEventListener('click', () => { flow.notice = true; loader.run(() => go('home')); });

/* ===== Services: same menus as the developer build (Screenshots/, 21-12-2026). Sample data only. ===== */
// the menus follow the current wallet app (recording of 23-12). usd = paid from the dollar account; dial = the beneficiary's country code
const remit = ({ reports, extra = [], ...send } = {}) => [
  { id: 'send', t: 'إرسال حوالة', i: 'remittance-send', form: 'remit', ...send }, ...extra,
  { id: 'status', t: 'حالة الحوالة', i: 'remittance-search', form: 'code-remit' },
  { id: 'cancel', t: 'إلغاء حوالة', i: 'remittance-cancel', form: 'code-remit' },
  ...(reports ? [{ id: 'reports', t: 'التقارير', i: 'reports', info: 'reports' }] : [])];
// shortcut: partner logos (D-MONEY, IRMAAN, Saba Express) and country flags use icons until the official files arrive
const SVC = [
  { id: 'transfer', t: 'تحويل', i: 'transfer', kids: [
    { id: 'wallet', t: 'محفظة أخرى', i: 'wallet', form: 'wallet' },
    { id: 'bank', t: 'حساب بنكي', i: 'bank', form: 'bank' },
    { id: 'merchant', t: 'التاجر', i: 'sabapay', form: 'merchant' },
    { id: 'dmoney', t: 'D-MONEY', i: 'wallet-out', kids: [
      { id: 'out', t: 'إلى D-MONEY', i: 'wallet-out', form: 'dmoney-out' },
      { id: 'in', t: 'من D-MONEY', i: 'wallet-in', form: 'dmoney-in' }] },
    { id: 'express', t: 'سبأ إكسبرس', i: 'remittance-send', kids: remit() },
    { id: 'irmaan', t: 'IRMAAN', i: 'international', kids: remit() },
    { id: 'ye', t: 'اليمن', i: 'international', kids: [
      { id: 'muhit', t: 'شبكة المحيط', i: 'remittance-send', kids: remit({ usd: true, dial: '00967', reports: true, extra: [{ id: 'agents', t: 'الوكلاء', i: 'map-pin', form: 'agents-ye' }] }) },
      { id: 'karimi', t: 'بنك الكريمي', i: 'bank', kids: remit({ usd: true, dial: '00967', reports: true, extra: [{ id: 'account', t: 'إلى حساب كريمي', i: 'id-card', form: 'karimi', usd: true }] }).filter(k => k.id !== 'cancel') }] },
    { id: 'so', t: 'الصومال', i: 'international', kids: remit({ usd: true, dial: '00252' }) },
    { id: 'et', t: 'إثيوبيا', i: 'international', form: 'ethiopia', usd: true },
    { id: 'ae', t: 'الإمارات', i: 'international', kids: remit({ reports: true }) },
    { id: 'world', t: 'العالم', i: 'international', kids: remit({ t: 'حوالة SHIFT', usd: true, dial: '', reports: true }) },
    { id: 'mine', t: 'حساباتي', i: 'between-accounts', form: 'between' },
    { id: 'request', t: 'طلب مال', i: 'receive-money', form: 'request' }] },
  { id: 'pay', t: 'سبأ باي', i: 'sabapay', form: 'pay' },
  // due: sample amount; the real app asks the biller for it once the number is typed
  { id: 'bills', t: 'سداد الفواتير', i: 'bills', kids: [
    { id: 'power', t: 'فاتورة الكهرباء', i: 'electricity', form: 'bill', due: 2450 },
    { id: 'water', t: 'فاتورة الماء', i: 'water', form: 'bill', due: 1200 },
    { id: 'evatis', t: 'رصيد إيفاتيس', i: 'airtime', form: 'airtime' },
    { id: 'dju', t: 'جامعة جيبوتي', i: 'graduation', form: 'dju', due: 5000 },
    { id: 'zakat', t: 'إخراج الزكاة', i: 'zakat', form: 'zakat' }] },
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
  { id: 'store', t: 'المتجر الرقمي', i: 'store', go: 'store' },
  { id: 'history', t: 'سجل العمليات', i: 'history', go: 'history' }];

const svc = { path: [] };
const findPath = ids => { let list = SVC, node = null, trail = []; for (const id of ids) { node = list.find(n => n.id === id); if (!node) return null; trail.push(node); list = node.kids || []; } return trail; };
function drawSvc() {
  const trail = findPath(svc.path) || [], here = trail.at(-1), list = here ? here.kids : SVC;
  $('#svc').innerHTML = (here ? `<div class="svc-head"><button class="back" type="button" id="svcUp" aria-label="رجوع">${icon('chevron-left')}</button><h2>${here.t}</h2></div>` : '<div class="svc-head svc-root"><h2>الخدمات</h2></div>') +
    `<div class="svc-list">${list.map(n => `<button type="button" class="tile" data-id="${n.id}">${icon(n.i)}<span>${n.t}</span>${n.kids ? icon('chevron-left').replace('class="i"', 'class="i more"') : ''}</button>`).join('')}</div>`;
  fitLabels();
}
function openNode(trail) {
  const n = trail.at(-1), ids = trail.map(x => x.id);
  if (n.kids) { svc.path = ids; drawSvc(); $('#svc').scrollIntoView({ block: 'start', behavior: 'smooth' }); return; }
  if (n.go) return go(n.go);
  if (n.soon) return toast(`${n.t}: الشاشة قيد التصميم.`);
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
// tab bar: smaller while the user reads down any page that has it, full size as soon as they scroll up. Never hidden (user 23-12)
const tbY = new WeakMap();
device.addEventListener('scroll', e => {
  const s = e.target; if (!current.contains(s)) return;
  const y = Math.max(0, Math.min(s.scrollTop, s.scrollHeight - s.clientHeight)), was = tbY.get(s) ?? 0; if (Math.abs(y - was) < 8 && y > 0) return; // clamped: the iPhone's bounce at the end is not a scroll up
  tbY.set(s, y); if (y !== was) $('.tabbar').classList.toggle('tb-min', y > was && y > 24);
}, { capture: true, passive: true });
// once the teal block has scrolled away the header takes the page's colour: light glass on iPhone, a solid tone on Android as in Material 3 (user 23-12)
const headTone = () => device.classList.toggle('hd-light', $('.home-hero').getBoundingClientRect().bottom - device.getBoundingClientRect().top < 112 * (device.getBoundingClientRect().height / device.offsetHeight));
$('#homeScroll').addEventListener('scroll', headTone, { passive: true }); addEventListener('resize', headTone);
$('#tabHome').addEventListener('click', () => { svc.path = []; drawSvc(); $('#homeScroll').scrollTo({ top: 0, behavior: 'smooth' }); });
drawSvc();

/* all services in one place: every group with its services, plus a search */
function drawAll(q = '') {
  q = q.trim().toLowerCase(); const hit = n => !q || tr(n.t).toLowerCase().includes(q); // the name as shown, in the app's language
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

/* ===== Digital store: search, categories, favourites, then one page per brand (catalogue in store.js) ===== */
const ST_CATS = [['all', 'الكل'], ['fav', 'المفضلة'], ['tel', 'الاتصالات'], ['shop', 'التسوق'], ['apps', 'التطبيقات والبرامج'], ['pay', 'المحافظ والدفع'], ['fun', 'الترفيه والخدمات']];
const ST_LAND = { ae: 'الإمارات', sa: 'السعودية', eg: 'مصر', om: 'عُمان', kw: 'الكويت', jo: 'الأردن', tr: 'تركيا', us: 'أمريكا', uk: 'بريطانيا', ca: 'كندا', jp: 'اليابان', cn: 'الصين', iq: 'العراق' };
const shop = { cat: 'all', id: '', land: '', pick: -1, cur: 'DJF' };
const favGet = () => { try { const f = JSON.parse(localStorage.getItem('sw-store-fav')); if (Array.isArray(f)) return f.filter(id => STORE.some(b => b.id === id)); } catch {} return []; };
const catName = c => ST_CATS.find(x => x[0] === c)[1];
const brandTile = b => `<button type="button" class="st-b" data-b="${b.id}"><img src="assets/store/${b.id}.webp" alt="" width="68" height="68" loading="lazy"><span data-raw dir="ltr">${b.n}</span></button>`;
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u0640\u064b-\u065f]/g, '').replace(/ة/g, 'ه').replace(/ى/g, 'ي'); // accents and hamza do not matter in a search
const showChip = row => requestAnimationFrame(() => $(`${row} [aria-pressed="true"]`)?.scrollIntoView({ inline: 'center', block: 'nearest' })); // after the words are translated: French ones are longer
function drawStore() {
  const q = fold($('#stSearch').value.trim()), fav = favGet().map(id => STORE.find(b => b.id === id)), grid = l => `<div class="st-grid">${l.map(brandTile).join('')}</div>`;
  $('#stCats').innerHTML = ST_CATS.map(([id, t]) => `<button type="button" data-c="${id}" aria-pressed="${!q && shop.cat === id}">${t}</button>`).join('');
  const none = (ic, t) => `<div class="none">${icon(ic)}<p>${t}</p></div>`, out = $('#stList');
  if (q) { const hit = STORE.filter(b => fold([b.n, b.a, tr(catName(b.cat)), ...Object.keys(b.items).map(k => k && tr(ST_LAND[k]))].join(' ')).includes(q)); return out.innerHTML = hit.length ? grid(hit) : none('search', 'لا توجد علامة بهذا الاسم.'); }
  if (shop.cat === 'fav') return out.innerHTML = fav.length ? grid(fav) : none('heart', 'اضغط على القلب داخل أي علامة لتجدها هنا.');
  if (shop.cat !== 'all') return out.innerHTML = grid(STORE.filter(b => b.cat === shop.cat));
  out.innerHTML = [['fav', 'المفضلة', fav], ...ST_CATS.slice(2).map(([id, t]) => [id, t, STORE.filter(b => b.cat === id)])].filter(s => s[2].length).map(([id, t, l]) =>
    `<section class="st-sec"><div class="st-head"><h3>${t}</h3>${l.length > 4 ? `<button type="button" data-c="${id}">عرض الكل</button>` : ''}</div><div class="st-row">${l.map(brandTile).join('')}</div></section>`).join('');
}
onEnter.store = drawStore;
$('#stSearch').addEventListener('input', drawStore);
screens.store.addEventListener('click', e => {
  const c = e.target.closest('[data-c]'), b = e.target.closest('[data-b]'); if (b) return openBrand(b.dataset.b);
  if (c) { shop.cat = c.dataset.c; $('#stSearch').value = ''; drawStore(); screens.store.scrollTop = 0; showChip('#stCats'); }
});
function openBrand(id, land, pick = -1) {
  const b = STORE.find(x => x.id === id), lands = Object.keys(b.items); Object.assign(shop, { id, land: land ?? lands[0], pick }); // the first country listed
  drawBrand(); go('brand'); $('#brBody').scrollTop = 0;
}
function drawBrand() {
  const b = STORE.find(x => x.id === shop.id), lands = Object.keys(b.items), items = b.items[shop.land], long = items.some(p => p[0].length > 12), on = favGet().includes(b.id), p = items[shop.pick];
  $('#brTitle').textContent = b.n; $('#brFav').setAttribute('aria-pressed', on); $('#brFav').setAttribute('aria-label', on ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة');
  $('#brBody').innerHTML = `<div class="br-hero"><img src="assets/store/${b.id}.webp" alt="" width="76" height="76"><div><b data-raw dir="ltr">${b.n}</b><small><span>${catName(b.cat)}</span>${lands.length === 1 && lands[0] ? ` · <span>${ST_LAND[lands[0]]}</span>` : ''}</small></div></div>
    ${lands.length > 1 ? `<div class="chips st-chips" role="group" aria-label="الدولة">${lands.map(l => `<button type="button" data-l="${l}" aria-pressed="${l === shop.land}">${ST_LAND[l]}</button>`).join('')}</div>` : ''}
    ${items.length ? `<h3 class="br-h">اختر البطاقة</h3><div class="br-items${long ? ' long' : ''}">${items.map((x, i) => `<button type="button" data-i="${i}" aria-pressed="${i === shop.pick}"><b data-raw dir="ltr">${x[0]}</b><span class="br-price" dir="ltr"><span>${fmt(x[2])} <small>DJF</small></span><small>${x[1].toFixed(2)} USD</small></span></button>`).join('')}</div>`
      : `<div class="none">${icon('store')}<p>لا توجد بطاقات متاحة الآن.</p></div>`}`;
  const buy = $('#brBuy'); buy.hidden = !items.length;
  $$('[data-cur]', buy).forEach(x => x.setAttribute('aria-checked', x.dataset.cur === shop.cur));
  $('#brTotal').innerHTML = p ? `<bdi dir="ltr">${shop.cur === 'USD' ? p[1].toFixed(2) : fmt(p[2])} <small>${shop.cur}</small></bdi>` : '—'; $('#brNext').disabled = !p;
}
$('#brBack').addEventListener('click', () => go('store'));
$('#brFav').addEventListener('click', () => { const f = favGet(), on = f.includes(shop.id); localStorage.setItem('sw-store-fav', JSON.stringify(on ? f.filter(x => x !== shop.id) : [...f, shop.id])); drawBrand(); toast(on ? 'أُزيلت من المفضلة.' : 'أُضيفت إلى المفضلة.'); });
screens.brand.addEventListener('click', e => {
  const l = e.target.closest('[data-l]'), i = e.target.closest('[data-i]'), c = e.target.closest('[data-cur]'); if (!l && !i && !c) return;
  if (l) { shop.land = l.dataset.l; shop.pick = -1; } if (i) shop.pick = +i.dataset.i; if (c) shop.cur = c.dataset.cur;
  drawBrand(); showChip('#brBody .st-chips'); const again = l ? `[data-l="${shop.land}"]` : i ? `[data-i="${shop.pick}"]` : `[data-cur="${shop.cur}"]`; $(again, screens.brand).focus({ preventScroll: true }); // redrawn: the keyboard stays where it was
});
$('#brNext').addEventListener('click', () => {
  const b = STORE.find(x => x.id === shop.id), p = b.items[shop.land][shop.pick], cur = shop.cur, amt = cur === 'USD' ? p[1] : p[2], acc = cur === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي', name = shop.land ? `${b.n} · ${tr(ST_LAND[shop.land])}` : b.n;
  if (frozen()) return frozenTell(); if (net.off) return noInternet();
  if (amt > free(cur)) return failSheet('الرصيد غير كافٍ', 'لم يُخصم أي مبلغ. اختر بطاقة أقل، أو غذّ محفظتك أولاً.', [['الحساب', `${acc} · <bdi dir="ltr">77 •• •• 12</bdi>`], ['الرصيد المتاح', `<bdi dir="ltr">${fmt(free(cur))} ${cur}</bdi>`], ['مبلغ العملية', `<bdi dir="ltr">${fmt(amt)} ${cur}</bdi>`]]);
  form.sum = { form: 'store', fields: [], pick: [shop.id, shop.land, shop.pick], amt, cur, amount: `${fmt(amt)} ${cur}`, brand: name, product: p[0], name: '', fromAcct: `${acc} · 77 •• •• 12` };
  sheet(`<img class="br-logo" src="assets/store/${b.id}.webp" alt="" width="64" height="64"><h2 id="sheetTitle">تأكيد الشراء</h2>
    <div class="big-amt"><b dir="ltr">${fmt(amt)}</b><span>${cur === 'USD' ? 'دولار أمريكي' : 'فرنك جيبوتي'}</span></div>
    <dl class="sum"><div><dt>العلامة</dt><dd>${raw(name)}</dd></div><div><dt>المنتج</dt><dd dir="ltr" data-raw>${p[0]}</dd></div><div><dt>من حساب</dt><dd>${acc} · <bdi dir="ltr">77 •• •• 12</bdi></dd></div></dl>
    <p class="note">${icon('info')}<span>لا يمكن استرجاع المبلغ بعد الشراء. تأكد من البطاقة والدولة.</span></p>
    <button class="btn primary" type="button" data-sheet="confirm">شراء</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`);
});

/* one form for every service: fields per type */
const F = {
  amount: () => `<div class="f" data-f="amount"><label for="fAmt">المبلغ</label><div class="f-box">${icon('cash')}<input id="fAmt" inputmode="decimal" placeholder=" " dir="ltr"><span class="unit" id="fUnit">DJF</span></div><p class="helper amt-words" id="fWords" aria-live="polite"></p><p class="f-err">${icon('error')}<span>أدخل مبلغاً صحيحاً.</span></p></div>`,
  from: (l = 'من حساب', ic = 'wallet', tag = '', usd = false) => `<div class="f" data-f="from"><label for="fFrom">${l}</label><div class="f-box">${icon(ic)}<div class="acc"><select id="fFrom">${usd === true ? '' : '<option value="DJF">الحساب الرئيسي · DJF</option>'}${usd === 'DJF' ? '' : '<option value="USD">حساب الدولار · USD</option>'}</select><div class="acc-sub">${tag}<p class="bal" id="fBalTxt" aria-live="polite">الرصيد: ${DOTS}</p></div></div>${icon('chevron-down')}<button class="sq" type="button" id="fBal" aria-label="إظهار الرصيد" aria-pressed="false">${icon('eye-off')}</button></div></div>`,
// between my accounts: two linked amounts, one swap button, the bank's rates
  fx: () => { const side = (l, sel, opts, bal, id, al, unit) => `<div class="f fx-side" data-f="${id === 'fAmt' ? 'amount' : 'get'}"><div class="fx-row"><span class="fx-l">${l}</span>${bal}</div>
      <div class="fx-row"><span class="fx-acc"><select id="${sel}" aria-label="${l}">${opts}</select>${icon('chevron-down')}</span><span class="fx-amt"><input id="${id}" inputmode="decimal" placeholder="0" dir="ltr" autocomplete="off" aria-label="${al}"><span class="unit" id="${unit}"></span></span></div>
      ${id === 'fAmt' ? `<p class="f-err">${icon('error')}<span>أدخل مبلغاً صحيحاً.</span></p>` : ''}</div>`;
    return `<div class="fx">${side('من حساب', 'fFrom', '<option value="DJF">الحساب الرئيسي · DJF</option><option value="USD">حساب الدولار · USD</option>', `<span class="fx-bal"><span id="fBalTxt" aria-live="polite">الرصيد: ${DOTS}</span><button class="sq sm" type="button" id="fBal" aria-label="إظهار الرصيد" aria-pressed="false">${icon('eye-off')}</button></span>`, 'fAmt', 'المبلغ المخصوم', 'fUnit')}
      <button class="fx-swap" type="button" id="fxSwap" aria-label="تبديل الحسابين">${icon('transfer')}</button>
      ${side('إلى حساب', 'fTo', '<option>حساب الدولار · USD</option><option>الحساب الرئيسي · DJF</option>', '', 'fGet', 'المبلغ المستلم', 'fxUnit')}</div>
      <p class="fx-note" id="fxNote" aria-live="polite" hidden></p>
      <div class="fx-rates"><div><span>العملة</span><span>سعر البيع</span><span>سعر الشراء</span></div><div><b>دولار أمريكي</b><b dir="ltr">${FX.sell}</b><b dir="ltr">${FX.buy}</b></div><small>السعر للعرض فقط، والسعر النهائي يحدده البنك عند التنفيذ.</small></div>`; },
  text: (k, l, ic, err = 'هذا الحقل مطلوب.', extra = '', mode = '') => `<div class="f" data-f="${k}" data-req><label for="f_${k}">${l}</label><div class="f-box">${icon(ic)}<input id="f_${k}" ${mode} placeholder=" " autocomplete="off">${extra}</div><p class="f-err">${icon('error')}<span>${err}</span></p></div>`,
  select: (k, l, ic, opts) => `<div class="f" data-f="${k}" data-req><label for="f_${k}">${l}</label><div class="f-box">${icon(ic)}<select id="f_${k}" required><option value="" disabled hidden selected></option>${opts.map(o => `<option value="${o}">${o}</option>`).join('')}</select>${icon('chevron-down')}</div><p class="f-err">${icon('error')}<span>اختر من القائمة.</span></p></div>`,
  memo: () => `<div class="f" data-f="memo"><label for="f_memo">ملاحظات (اختياري)</label><div class="f-box">${icon('edit')}<input id="f_memo" placeholder=" " maxlength="80" dir="auto" autocomplete="off"></div></div>`,
  note: txt => `<p class="note">${icon('info')}<span>${txt}</span></p>`
};
// sample list: the bank confirms the official purposes and which transfers must state one
const PURPOSES = ['دعم الأسرة', 'إيجار', 'راتب', 'رسوم دراسية', 'علاج', 'مشتريات وخدمات', 'هدية', 'سداد دين', 'أخرى'];
const purpose = () => F.select('purpose', 'الغرض من التحويل', 'statement', PURPOSES);
// free text typed by the customer: shown as plain text, never as code, and never translated
const raw = t => `<span data-raw dir="auto">${esc(t)}</span>`;
const PICK = { contacts: 'contacts', heart: 'fav', scan: 'scan' };
const sq = (ic, label) => `<button class="sq" type="button" aria-label="${label}" data-pick="${PICK[ic]}">${icon(ic)}</button>`;
const phoneMode = 'inputmode="numeric" dir="ltr"';
// shortcut: buy = 178 given by the user (23-12); sell uses the same figure until the bank gives its own. The real app reads both from the bank
const FX = { sell: 178, buy: 178 };
const fromDjf = () => F.from(undefined, undefined, '', 'DJF'); // bills are in francs only
const optional = f => f.replace(' data-req', '');
// sample lists: Evatis confirms the card values, the university its academic years
const CARDS = ['500 DJF', '1,000 DJF', '2,000 DJF', '5,000 DJF'], YEARS = ['2025 - 2026', '2026 - 2027'];
const FORMS = {
  bill: () => fromDjf() + F.text('bill', 'رقم الفاتورة أو العقد', 'bills', 'أدخل رقم الفاتورة أو العقد.', '', 'inputmode="numeric" dir="ltr"'),
  airtime: () => fromDjf() + F.select('card', 'فئة الكرت', 'airtime', CARDS) + optional(F.text('other', 'إرسال الكرت إلى رقم آخر (اختياري)', 'phone', 'رقم غير صحيح: 8 أرقام تبدأ بـ 77.', sq('contacts', 'جهات الاتصال'), phoneMode)),
  dju: () => fromDjf() + F.select('year', 'السنة الدراسية', 'calendar', YEARS) + F.text('student', 'رقم الطالب', 'id-card', 'أدخل رقم الطالب.', '', 'dir="ltr"') + F.text('mobile', 'رقم الموبايل', 'phone', 'رقم غير صحيح: 8 أرقام تبدأ بـ 77.', '', phoneMode),
  zakat: () => fromDjf() + F.amount() + optional(F.text('note', 'البيان (اختياري)', 'edit', '', '', 'maxlength="80" dir="auto"')) + F.note('يُسدَّد المبلغ إلى حساب ديوان الزكاة. احتفظ بالإيصال.'),
  wallet: () => F.from() + F.amount() + F.text('to', 'رقم المحفظة', 'phone', 'أدخل رقم المحفظة.', sq('contacts', 'جهات الاتصال') + sq('heart', 'المفضلة'), phoneMode) + purpose() + F.memo(),
  bank: () => F.from() + F.amount() + F.select('bankName', 'البنك', 'bank', ['بنك سبأ الأفريقي', 'بنك آخر']) + F.text('to', 'رقم حساب المستفيد', 'id-card', 'أدخل رقم الحساب.', '', 'dir="ltr"') + purpose() + F.memo(),
  merchant: () => F.from() + F.amount() + F.text('to', 'رمز التاجر', 'merchant', 'أدخل رمز التاجر.', sq('scan', 'مسح رمز QR'), 'dir="ltr" maxlength="32"'),
  pay: () => F.from() + F.amount() + F.text('to', 'رمز الكاشير', 'qr-code', 'أدخل رمز الكاشير أو امسح الرمز.', sq('scan', 'مسح رمز QR'), 'dir="ltr" maxlength="32"'),
  between: () => F.fx() + F.memo(),
  karimi: () => F.from(undefined, undefined, '', true) + F.amount() + F.text('to', 'رقم حساب المستفيد', 'id-card', 'أدخل رقم الحساب.', '', 'inputmode="decimal" dir="ltr"') + purpose() + F.memo(),
  ethiopia: () => F.from(undefined, undefined, '', true) + F.amount() + F.select('bankName', 'البنك / المحفظة', 'bank', ['حساب بنكي', 'محفظة إلكترونية']) + F.text('to', 'رقم الحساب / المحفظة', 'id-card', 'أدخل رقم الحساب أو المحفظة.', '', 'dir="ltr"') + purpose() + F.memo(),
  'agents-ye': () => F.select('city', 'المدينة', 'map-pin', ['صنعاء', 'عدن', 'تعز', 'الحديدة', 'إب', 'المكلا', 'ذمار', 'مأرب']) + F.text('street', 'الوكيل أو الشارع (اختياري)', 'agent').replace(' data-req', ''),
  'dmoney-out': () => F.from() + F.amount() + F.text('to', 'رقم D-MONEY', 'phone', 'أدخل رقم D-MONEY.', '', phoneMode) + purpose() + F.memo(),
  'dmoney-in': () => F.from('إلى حساب', 'wallet-in', '<span>إلى حساب</span>') + F.amount() + F.text('to', 'رقم D-MONEY', 'phone', 'أدخل رقم D-MONEY.', '', phoneMode),
  request: () => F.from('إلى حساب', 'wallet-in', '<span>إلى حساب</span>') + F.amount() + F.text('to', 'رقم محفظة الدافع', 'phone', 'أدخل رقم المحفظة.', sq('contacts', 'جهات الاتصال') + sq('heart', 'المفضلة'), phoneMode),
  remit: n => F.from(undefined, undefined, '', n.usd) + F.amount() + F.text('name', 'اسم المستفيد', 'user', 'أدخل اسم المستفيد.') + F.text('to', 'هاتف المستفيد', 'phone', 'أدخل رقم هاتف المستفيد.', (n.dial ? `<span class="unit dial" dir="ltr">${n.dial}</span>` : '') + sq('contacts', 'جهات الاتصال'), phoneMode) + purpose() + F.memo(),
  'code-remit': () => F.text('to', 'رقم الحوالة', 'remittance-search', 'أدخل رقم الحوالة.', '', 'dir="ltr"'),
  'cash-bank': () => F.from() + F.amount() + F.text('to', 'رقم الصندوق', 'branch', 'أدخل رقم الصندوق.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  'cash-agent': () => F.from() + F.amount() + F.text('to', 'رمز الوكيل', 'agent', 'أدخل رمز الوكيل.', sq('scan', 'مسح رمز QR'), 'dir="ltr"'),
  'voucher-issue': () => F.from() + F.amount() + F.note('تحصل على رمز القسيمة بعد التأكيد، واستخدمه في الصراف الآلي بدون بطاقة.'),
  'code-voucher': () => F.text('to', 'رقم القسيمة', 'voucher-search', 'أدخل رقم القسيمة.', '', 'dir="ltr"')
};
const form = { trail: null };
const INTO = ['dmoney-in', 'request'], LOOK = ['agents-ye', 'code-remit', 'code-voucher', 'request']; // money coming in; forms that still work when the wallet is stopped
function openForm(trail) {
  form.ask = null; if (frozen() && !LOOK.includes(trail.at(-1).form)) { frozenTell(); return false; }
  form.trail = trail; const n = trail.at(-1), parent = trail.at(-2);
  $('#formTitle').textContent = parent && parent.id !== 'transfer' && !['cash', 'topup', 'bills'].includes(parent.id) ? `${n.t} · ${parent.t}` : n.t;
  $('#formIcon').innerHTML = icon(n.i);
  $('#svcFields').innerHTML = FORMS[n.form](n);
  if ($('#fUnit')) $('#fUnit').textContent = $('#fFrom').value; fxCalc();
  $('#formNext').textContent = n.form === 'agents-ye' ? 'بحث' : 'متابعة'; formOpened(n);
  go('svcform');
}
/* between my accounts: write either amount and the other follows. All amounts keep 2 decimals at most, francs none */
function fxCalc(src = 'fAmt') {
  if (!$('#fGet')) return; const from = $('#fFrom').value, usd = from === 'USD', a = $('#fAmt'), g = $('#fGet'), rate = usd ? FX.buy : FX.sell;
  $('#fxUnit').textContent = usd ? 'DJF' : 'USD';
  const v = parseAmt($('#' + src).value), ok = v > 0, r2 = x => String(Math.round(x * 100) / 100);
  if (src === 'fAmt') g.value = ok ? (usd ? String(Math.floor(v * rate)) : r2(v / rate)) : '';
  else a.value = ok ? (usd ? r2(v / rate) : String(Math.ceil(v * rate))) : '';
  const n = $('#fxNote'), x = parseAmt(a.value), y = parseAmt(g.value); n.hidden = !(x > 0 && y > 0);
  if (!n.hidden) n.innerHTML = `<span>يُخصم من حسابك</span> <bdi dir="ltr">${fmt(x)} ${from}</bdi> <span>وتستلم</span> <bdi dir="ltr">${fmt(y)} ${usd ? 'DJF' : 'USD'}</bdi>`;
}
$('#svcFields').addEventListener('input', e => { if (['fAmt', 'fGet'].includes(e.target.id)) fxCalc(e.target.id); if (e.target.id === 'fGet') $('[data-f="amount"]').classList.remove('err'); });
$('#svcFields').addEventListener('click', e => { if (!e.target.closest('#fxSwap')) return; const f = $('#fFrom'); f.selectedIndex = 1 - f.selectedIndex; f.dispatchEvent(new Event('change', { bubbles: true })); });
$('#formBack').addEventListener('click', () => go('home'));
$('#svcFields').addEventListener('input', e => e.target.closest('.f')?.classList.remove('err'));
$('#svcFields').addEventListener('change', e => { e.target.closest('.f')?.classList.remove('err'); if (!['fFrom', 'fTo'].includes(e.target.id)) return; const from = $('#fFrom'), to = $('#fTo'); if (to) (e.target === to ? from : to).selectedIndex = e.target.selectedIndex; /* the two lists run in opposite order: the same index is always the other account */ if ($('#fUnit')) $('#fUnit').textContent = from.value; amtWords(); showBal(); fxCalc(); });
$('#svcFields').addEventListener('click', e => {
  const b = e.target.closest('#fBal'); if (!b) return;
  const on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on);
  b.querySelector('use').setAttribute('href', `assets/icons.svg#${on ? 'eye' : 'eye-off'}`);
  showBal();
});
$('#formNext').addEventListener('click', () => {
  const s = $('#svcFields'), rules = {};
  if ($('#fAmt', s)) rules.amount = () => parseAmt($('#fAmt').value) > 0;
  $$('.f[data-req]', s).forEach(f => rules[f.dataset.f] = () => $('input, select', f).value.trim() !== '');
  for (const k of ['other', 'mobile']) if ($('#f_' + k)) rules[k] = () => { const v = $('#f_' + k).value.replace(/\s/g, ''); return /^77\d{6}$/.test(v) || (k === 'other' && !v); };
  if (!check(s, rules)) return;
  const n = form.trail.at(-1), amt = n.due ?? parseAmt($('#fAmt')?.value || $('#f_card')?.value.split(' ')[0] || '0'), cur = $('#fFrom')?.value || 'DJF', abroad = n.dial !== undefined; let to = $('#f_to')?.value || $('#fTo')?.value || '';
  if (n.form === 'agents-ye') return sheet(`<div class="sheet-ic">${icon('map-pin')}</div><h2 id="sheetTitle">وكلاء شبكة المحيط</h2><p>${$('#f_city').value}</p><p>لا توجد نتائج الآن. القائمة تصل من شبكة المحيط بعد الربط.</p><button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
  // wallet-type numbers: 8 digits starting with 77
  const toF = $('#f_to')?.closest('.f');
  if (toF && $('#f_to').getAttribute('inputmode') === 'numeric') {
    const d = to.replace(/\D/g, '');
    if (abroad ? d.length < 7 || d.length > 15 : d.length !== 8 || !d.startsWith('77')) { $('.f-err span', toF).textContent = abroad ? 'أدخل رقم هاتف صحيحاً.' : 'رقم غير صحيح: 8 أرقام تبدأ بـ 77.'; toF.classList.add('err'); return; }
    $('.f-err span', toF).textContent = 'هذا الحقل مطلوب.'; if (n.dial) to = `${n.dial} ${to.trim()}`;
  }
  if (net.off) return noInternet();
  if (amt && $('#fFrom') && !INTO.includes(n.form) && amt > free(cur)) return failSheet('الرصيد غير كافٍ', 'لم يُخصم أي مبلغ. اختر مبلغاً أقل، أو غذّ محفظتك أولاً.', [['الحساب', `${cur === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · <bdi dir="ltr">77 •• •• 12</bdi>`], ['الرصيد المتاح', `<bdi dir="ltr">${fmt(free(cur))} ${cur}</bdi>`], ['مبلغ العملية', `<bdi dir="ltr">${fmt(amt)} ${cur}</bdi>`]]);
  if (n.form === 'wallet' && to.replace(/\D/g, '') === '77000000') return failSheet('لا توجد محفظة بهذا الرقم', 'لم يُخصم أي مبلغ. تأكد من الرقم وحاول مرة أخرى.', [['رقم المحفظة', `<bdi dir="ltr">${esc(to)}</bdi>`]]);
  if (SHOP_FORMS.includes(n.form)) to = codeOf(to);
  if (SHOP_FORMS.includes(n.form) && !shopOf(to)) return failSheet('لا يوجد متجر بهذا الرمز', 'لم يُخصم أي مبلغ. تأكد من الرمز وحاول مرة أخرى.', [[n.form === 'pay' ? 'رمز الكاشير' : 'رمز التاجر', `<bdi dir="ltr">${esc(to)}</bdi>`]]);
  const name = PERSON_FORMS.includes(n.form) ? (n.form === 'remit' ? raw($('#f_name').value.trim()) : nameOf(to)) : (SHOP_FORMS.includes(n.form) ? esc(shopOf(to)) : '');
  const info = (INFO[n.form] || []).map(([l, k]) => [l, $('#f_' + k).value.trim()]).filter(r => r[1]).map(([l, v]) => [l, raw(v)]);
  form.sum = { title: n.t, info, card: n.form === 'airtime' ? newCard() : '', fields: $$('input, select', s).map(e => [e.id, e.value]), amt, phone: $('#f_to') ? to : '', get: $('#fGet') ? `${fmt(parseAmt($('#fGet').value))} ${cur === 'USD' ? 'DJF' : 'USD'}` : '', bank: $('#f_bankName')?.value || '', purpose: $('#f_purpose')?.value || '', memo: $('#f_memo')?.value.trim() || '', partner: form.trail.at(-2)?.t || '', service: $('#formTitle').textContent, form: n.form, amount: amt ? `${fmt(amt)} ${cur}` : '', cur, to, name, fromAcct: $('#fFrom') ? `${cur === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · 77 •• •• 12` : '' };
  if (n.form === 'request') return requestSheet();
  const shop = n.form === 'pay' || n.form === 'merchant', fees = amt && form.sum.fromAcct && !INTO.includes(n.form), stranger = PERSON_FORMS.includes(n.form) && !INTO.includes(n.form) && !saved(to) && !HIST.some(h => h[5] && h.status !== 'failed' && h[5] === plain(to));
  sheet(`<h2 id="sheetTitle">بيانات العملية</h2>
    ${name ? `<div class="who"><small>${shop ? 'التاجر' : n.form === 'dmoney-in' ? 'من' : 'اسم المستفيد'}</small><b>${name}</b><bdi dir="ltr">${esc(to)}</bdi></div>` : ''}
    ${amt ? `<div class="big-amt"><b dir="ltr">${fmt(amt)}</b><span>${cur === 'USD' ? 'دولار أمريكي' : 'فرنك جيبوتي'}</span></div>` : ''}
    <dl class="sum">
    <div><dt>الخدمة</dt><dd>${form.sum.service}</dd></div>
    ${form.sum.fromAcct ? `<div><dt>من حساب</dt><dd>${form.sum.fromAcct.replace('77 •• •• 12', '<bdi dir="ltr">77 •• •• 12</bdi>')}</dd></div>` : ''}
    ${to && !name ? `<div><dt>${n.form.startsWith('code') ? 'الرقم' : 'إلى'}</dt><dd dir="ltr">${esc(to)}</dd></div>` : ''}
    ${form.sum.get ? `<div><dt>المبلغ المستلم</dt><dd dir="ltr">${form.sum.get}</dd></div><div><dt>سعر الصرف</dt><dd dir="ltr">1 USD = ${cur === 'USD' ? FX.buy : FX.sell} DJF</dd></div>` : ''}
    ${info.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}
    ${form.sum.purpose ? `<div><dt>الغرض من التحويل</dt><dd>${form.sum.purpose}</dd></div>` : ''}
    ${form.sum.memo ? `<div><dt>ملاحظات</dt><dd>${raw(form.sum.memo)}</dd></div>` : ''}
    ${fees ? `<div><dt>الرسوم</dt><dd class="muted">تُحدد من البنك</dd></div><div class="tot"><dt>المجموع</dt><dd><bdi dir="ltr">${fmt(amt)} ${cur}</bdi> <span>+ الرسوم</span></dd></div>` : ''}</dl>
    ${stranger ? `<p class="note warn">${icon('warning')}<span>أول تحويل إلى هذا الرقم. هل طلب منك أحد هذا التحويل بالهاتف؟ تأكد منه أولاً.</span></p>` : ''}
    <p class="note">${icon('info')}<span>${INFO[n.form] ? 'تأكد من البيانات قبل الدفع؛ لا يمكن إلغاء العملية بعد تنفيذها.' : 'تأكد من البيانات قبل التنفيذ؛ لا يمكن إلغاء التحويل بعد تنفيذه.'}</span></p>
    <button class="btn primary" type="button" data-sheet="confirm">تنفيذ</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`);
});
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('[data-sheet="confirm"]')) quick.on('pay') && !bioStale() ? bioConfirm() : go('confirm'); });

/* confirm the transaction with biometrics; the PIN is the fallback */
var bioTimer = null;
/* turning biometrics on: the phone's own prompt first, `then` runs only if it succeeds. closeSheet() stops the scan, so every way out counts as a cancel */
function bioAsk(then) {
  if (demo.bio === 'none') return sheet(`${sheetHead(BIO.icon, BIO.none, BIO.noneWhy)}${phoneSet}${shut()}`);
  sheet(`<div class="bioc"><h2 id="sheetTitle">${BIO.on}</h2>
    <button class="bio-art bioc-art" id="sheetBio" type="button" aria-label="${BIO.on}">${$('#bioArt').innerHTML}</button>
    <p class="bioc-hint" id="bioHint" role="status">${BIO.scanning}</p>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button></div>`);
  setTimeout(() => document.activeElement?.blur(), 60);
  const scan = ms => { clearTimeout(bioTimer); bioTimer = setTimeout(() => { // shortcut: the real app waits for the OS prompt's result, not a timer
    if (demo.bio === 'fail') { buzz(false); $('#bioHint').textContent = 'لم تنجح. اضغط على الأيقونة للمحاولة مرة أخرى.'; return; }
    $('#sheetBio').classList.add('done'); $('#bioHint').textContent = 'تم التحقق'; bioTimer = setTimeout(() => { then(); closeSheet(); }, 650); }, ms); };
  if (BIO === BIO_SET.ios) scan(1600); // Face ID needs only the person in front of it
  $('#sheetBio').addEventListener('click', e => { if (!e.currentTarget.classList.contains('done')) scan(350); }); // Android: the tap stands in for the finger on the sensor
}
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
    if (bioStale()) { clearTimeout(bioTimer); closeSheet(); go('confirm'); return toast(BIO.changed); }
    clearTimeout(bioTimer); const a = $('#sheetBio'); if (!a || $('#sheetWrap').hidden || a.classList.contains('done')) return;
    if (demo.bio === 'fail') { buzz(false); $('#bioHint').textContent = 'لم تنجح. حاول مرة أخرى أو استخدم الرمز السري.'; if (BIO === BIO_SET.ios) a.classList.add('idle'); return; }
    a.classList.add('done'); $('#bioHint').textContent = 'تم التحقق'; flow.sending = true;
    setTimeout(submit, 650);
  };
  setTimeout(() => document.activeElement?.blur(), 60);  // no focus ring on open; keyboard users still tab in
  $('#sheetBio').addEventListener('click', e => {
    const a = e.currentTarget; clearTimeout(bioTimer); // one scan at a time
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
const FACE_ART = `<svg viewBox="-140 -140 2212 2212" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="currentColor"><path stroke-width="99" d="M530 49.5H315A265.5 265.5 0 0 0 49.5 315V530M1402 49.5H1617A265.5 265.5 0 0 1 1882.5 315V530M49.5 1402V1617A265.5 265.5 0 0 0 315 1882.5H530M1882.5 1402V1617A265.5 265.5 0 0 1 1617 1882.5H1402"/><path stroke-width="97" d="M573.5 728V869M1370 728V869"/><path stroke-width="101.5" d="M1016.5 729V1085A84 84 0 0 1 932.5 1169H898M661 1389.5C746 1468 848 1508 966 1508S1186 1468 1271 1389.5"/></g></svg><span class="scanline"></span>`; // Face ID icon supplied by the user (23-12)
const FINGER_ART = `<svg viewBox="0 0 24 24" fill="none" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round"><g stroke="currentColor"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></g><g style="stroke:var(--icon-accent, currentColor)"><path d="M2 16h.01"/></g></svg>`;  // Lucide fingerprint, no scan line (user 23-12)
const BIO_SET = {
  ios: { icon: 'face-id', art: FACE_ART, name: 'بصمة الوجه', login: 'الدخول ببصمة الوجه', auto: 'إظهار بصمة الوجه تلقائياً', confirm: 'تأكيد العمليات ببصمة الوجه',
    use: 'استخدم بصمة الوجه', on: 'تفعيل بصمة الوجه', why: 'استخدم بصمة الوجه بدلاً من الرمز السري.', off: 'بصمة الوجه غير مفعّلة بعد', done: 'تم تفعيل بصمة الوجه.', stop: 'إيقاف بصمة الوجه', stopped: 'توقفت بصمة الوجه.', none: 'لا توجد بصمة وجه في هاتفك', noneWhy: 'أضف وجهك من إعدادات الجوال، ثم فعّلها هنا.', changed: 'تغيّرت بصمة الوجه في هاتفك', failed: 'لم نتعرّف على وجهك', confirmBtn: 'تأكيد ببصمة الوجه',
    tap: 'اضغط على الأيقونة ثم انظر إلى هاتفك', scanning: 'انظر إلى هاتفك…', signin: 'انظر إلى هاتفك لتسجيل الدخول.' },
  android: { icon: 'fingerprint', art: FINGER_ART, name: 'البصمة', login: 'الدخول بالبصمة', auto: 'إظهار البصمة تلقائياً', confirm: 'تأكيد العمليات بالبصمة',
    use: 'استخدم البصمة', on: 'تفعيل البصمة', why: 'استخدم بصمة الإصبع بدلاً من الرمز السري.', off: 'البصمة غير مفعّلة بعد', done: 'تم تفعيل البصمة.', stop: 'إيقاف البصمة', stopped: 'توقفت البصمة.', none: 'لا توجد بصمة في هاتفك', noneWhy: 'أضف بصمتك من إعدادات الجوال، ثم فعّلها هنا.', changed: 'تغيّرت البصمات في هاتفك', failed: 'لم نتعرّف على بصمتك', confirmBtn: 'تأكيد بالبصمة',
    tap: 'ضع إصبعك على المستشعر', scanning: 'ضع إصبعك على المستشعر', signin: 'ضع إصبعك على المستشعر لتسجيل الدخول.' } };
const IS_IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function applyBio() {
  const os = localStorage.getItem('sw-os') || (IS_IOS ? 'ios' : 'android'); BIO = BIO_SET[os];
  $('#device').dataset.os = os; // per-platform shapes (ad banner corners)
  const setIcon = (el, n) => el?.querySelector('use')?.setAttribute('href', `assets/icons.svg#${n}`);
  $('#bioArt').innerHTML = BIO.art;
  $$('.kp-bio, #loginBio').forEach(b => { setIcon(b, BIO.icon); b.setAttribute('aria-label', BIO.login); });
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
  reset() { this.v = ''; this.draw(); $('#confirmErr').hidden = true; tries.paint(); },
  key(k) {
    if (k === 'bio' || tries.stop) return;
    if (this.v.length === 4 && k !== 'del') return; $('#confirmErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (current !== screens.confirm || this.v.length < 4) return; // gone back meanwhile: nothing is sent
      if (tries.check(this.v)) return this.verify ? this.verify.then() : submit();
      $('#confirmDots').classList.add('shake'); $('#confirmErr').hidden = false;
      setTimeout(() => { $('#confirmDots').classList.remove('shake'); this.v = ''; this.draw(); }, 450);
    }, 180);
  },
  draw() { $$('#confirmDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};
pads.confirm = confirmPad;
// Receipt: only the details each operation needs (info model from a reference app, design ours). Fees come from the bank: shown as a label only.
const SENDER = 'مازن صالح'; // sample customer: the real app takes the name from the profile
const RC = {
  wallet:        { title: 'تم التحويل إلى محفظة', rows: ['dest:محفظة سبأ', 'sender', 'name:اسم المستلم', 'to:رقم المحفظة', 'purpose', 'memo', 'time', 'net', 'fees'] },
  bank:          { title: 'تم التحويل إلى حساب بنكي', rows: ['bank', 'sender', 'name:اسم المستفيد', 'to:رقم الحساب', 'purpose', 'memo', 'time', 'net', 'fees'] },
  between:       { title: 'تم التحويل بين حساباتي', rows: ['from', 'toAcct', 'get', 'rate', 'memo', 'time'] },
  karimi:        { title: 'تم التحويل إلى حساب كريمي', rows: ['sender', 'to:رقم حساب المستفيد', 'purpose', 'memo', 'time', 'net', 'fees'] },
  ethiopia:      { title: 'تم التحويل إلى إثيوبيا', rows: ['sender', 'bank:البنك / المحفظة', 'to:رقم الحساب / المحفظة', 'purpose', 'memo', 'time', 'net', 'fees'] },
  bill:          { title: 'تم سداد الفاتورة', rows: ['service', 'info', 'time'] },
  airtime:       { title: 'تم شراء كرت إيفاتيس', rows: ['card', 'info', 'time'] },
  dju:           { title: 'تم سداد رسوم الجامعة', rows: ['info', 'time'] },
  zakat:         { title: 'تم إخراج الزكاة', rows: ['dest:ديوان الزكاة', 'info', 'time'] },
  store:         { title: 'تم الشراء من المتجر', rows: ['brand', 'product', 'code', 'time'] },
  merchant:      { title: 'تم الدفع للتاجر', rows: ['name:التاجر', 'to:رمز التاجر', 'time'] },
  pay:           { title: 'تم الدفع عبر سبأ باي', rows: ['name:التاجر', 'to:رمز الكاشير', 'time'] },
  'dmoney-out':  { title: 'تم التحويل إلى D-MONEY', rows: ['sender', 'name:اسم المستلم', 'to:رقم D-MONEY', 'purpose', 'memo', 'time', 'net', 'fees'] },
  'dmoney-in':   { title: 'تمت التغذية من D-MONEY', rows: ['to:رقم D-MONEY', 'into', 'time'] },
  remit:         { title: 'تم إرسال الحوالة', rows: ['partner', 'sender', 'name:اسم المستفيد', 'phone:هاتف المستفيد', 'remitNo', 'purpose', 'memo', 'time', 'net', 'fees'] },
  'code-remit':  { title: 'نتيجة طلب الحوالة', rows: ['to:رقم الحوالة', 'partner', 'time'], noAmount: true },
  'cash-bank':   { title: 'تم طلب السحب من البنك', rows: ['to:رقم الصندوق', 'time', 'net', 'fees'] },
  'cash-agent':  { title: 'تم السحب عبر الوكيل', rows: ['to:رمز الوكيل', 'time', 'net', 'fees'] },
  'voucher-issue': { title: 'تم إصدار قسيمة السحب', rows: ['voucher', 'time'] },
  'code-voucher':  { title: 'نتيجة طلب القسيمة', rows: ['to:رقم القسيمة', 'time'], noAmount: true }
};
const money = (v, cur) => `<bdi dir="ltr" class="m">${amtHTML(v)} <small>${cur}</small></bdi>`;
// success mark on every receipt (user 22-12): the logo's bills in the success colour, a gust through them on a loop
const RC_BILLS = `<svg class="bills" viewBox="0 0 11.18 6.38" aria-hidden="true" focusable="false"><polygon class="b-back1" points="2.57 1.01 1.03 .72 0 6.38 .42 6.38 2.57 1.01"/><polygon class="b-back2" points="5.03 .81 3.34 .12 .84 6.38 1.38 6.38 5.03 .81"/><path class="b-front" d="M5.87,1.97c.12.08.26.11.4.11.27,0,.51-.14.66-.33l2.3,1.51c-.06.11-.11.25-.11.4,0,.27.14.5.34.66l-1.36,2.06h1.14l1.94-2.97L6.01,0,1.83,6.38h1.14L5.87,1.97Z"/><path class="b-coin" d="M5.75,5.16c-.68,0-1.22.54-1.23,1.22h2.44C6.96,5.7,6.42,5.16,5.75,5.16"/></svg>`;
function ticket({ title, amount, cur, rows, pay = false, status = 'ok' }) {
  return `<article class="rc">
    <header class="rc-head"><img class="lt" src="assets/logos/emblem-color.svg" alt="محفظة سبأ"><img class="dk" src="assets/logos/emblem-white.svg" alt=""></header>
    <div class="rc-done st-${status}">${RC_BILLS}<span class="rc-ok">${STATE[status][1]}</span></div>
    <div class="rc-hero">${amount ? `<p class="rc-amt" dir="ltr"><b>${amtHTML(amount)}</b><span>${cur}</span></p>` : ''}<h2 id="sheetTitle" class="rc-title">${pay ? `<span>${status === 'ok' ? 'مدفوع عبر سبأ باي' : 'سبأ باي'}</span>${icon('sabapay')}` : title}</h2></div>
    <dl class="rc-rows">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>
    <p class="rc-foot">محفظة سبأ · بنك سبأ الأفريقي</p>
  </article>`;
}
const rcX = `<button class="rc-x" type="button" id="rcBack" aria-label="إغلاق">${icon('close')}</button>`; // closes the share options first, then the receipt
const copyBtn = v => `<button class="copy" type="button" data-copy="${v}" aria-label="نسخ">${icon('copy')}</button>`;
/* Evatis card (user 23-12): 16 digits, loaded by calling *166#number#. The button only opens the phone app with the code typed: the customer presses call.
   shortcut: iPhone may refuse to dial a code with * and #, so the code is copied too; check on a real iPhone */
const newCard = () => Array.from({ length: 16 }, () => Math.floor(Math.random() * 10)).join('');
const cardRow = v => ['رقم الكرت', `<b class="rc-code card16" dir="ltr">${v.replace(/(\d{4})(?=\d)/g, '$1 ')}</b>`];
const cardBtns = (v, dial = true) => `<div class="card-btns"><button class="btn secondary" type="button" data-copy="${v}">${icon('copy')}نسخ الرقم</button>${dial ? `<a class="btn primary" href="tel:*166%23${v}%23" data-dial="*166#${v}#">${icon('phone')}تعبئة الرصيد</a>` : ''}</div>`;
document.addEventListener('click', e => { const a = e.target.closest('[data-dial]'); if (!a) return; navigator.clipboard?.writeText(a.dataset.dial).catch(() => {}); toast('اضغط اتصال لتعبئة الرصيد. الرمز منسوخ أيضاً.'); });
// codes the customer must be able to find again: made once per operation, shown on the receipt and in the history
const CODES = {
  code: s => { const v = s.code ||= Array.from({ length: 3 }, () => Math.floor(1000 + Math.random() * 9000)).join('-'); return ['رمز البطاقة', `<b class="rc-code" dir="ltr">${v}</b>${copyBtn(v)}`]; },
  remitNo: s => { const v = s.remitNo ||= String(Math.floor(1e9 + Math.random() * 9e9)); return ['رقم الحوالة للمستلم', `<bdi dir="ltr">${v}</bdi>${copyBtn(v)}`]; },
  voucher: s => { const v = s.voucher ||= String(Math.floor(100000 + Math.random() * 900000)); return ['رمز القسيمة', `<b class="rc-code" dir="ltr">${v}</b>${copyBtn(v)}`]; } };
const codesOf = s => (RC[s.form]?.rows || []).filter(r => CODES[r]).map(r => CODES[r](s));
function receipt() {
  const d = new Date(), pad = x => String(x).padStart(2, '0'), s = form.sum, spec = RC[s.form] || RC.wallet;
  const ref = s.ref ||= newRef();
  const acct = n => `${n === 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · <bdi dir="ltr">77 •• •• 12</bdi>`;
  const cell = {
    dest: l => [ 'الجهة', l ], bank: (l = 'البنك') => [l, s.bank], get: () => ['المبلغ المستلم', s.get && money(...s.get.split(' '))], rate: () => ['سعر الصرف', `<bdi dir="ltr">1 USD = ${s.cur === 'USD' ? FX.buy : FX.sell} DJF</bdi>`],
    service: () => ['الخدمة', s.service], card: () => cardRow(s.card), brand: () => ['العلامة', raw(s.brand)], product: () => ['المنتج', `<bdi dir="ltr" data-raw>${esc(s.product)}</bdi>`], code: () => CODES.code(s), purpose: () => ['الغرض من التحويل', s.purpose], memo: () => ['ملاحظات', s.memo && raw(s.memo)], partner: () => [s.form === 'remit' || s.form === 'code-remit' ? 'الجهة / الدولة' : 'الجهة', s.partner],
    sender: () => ['اسم المرسل', `<span class="rc-name">${SENDER}</span>`], name: l => [l, s.name], to: l => [l, `<bdi dir="ltr">${esc(s.to)}</bdi>`], phone: l => [l, `<bdi dir="ltr">${esc(s.phone)}</bdi>`],
    from: () => ['من حساب', acct(s.cur)], toAcct: () => ['إلى حساب', acct(s.cur === 'USD' ? 'DJF' : 'USD')], into: () => ['إلى حساب', acct(s.cur)],
    remitNo: () => CODES.remitNo(s), voucher: () => CODES.voucher(s),
    time: () => ['الوقت', `<bdi dir="ltr">${d.getFullYear()}/${pad(d.getMonth() + 1)}/${pad(d.getDate())} - ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}</bdi>`],
    net: () => ['الصافي', money(fmt(s.amt), s.cur)], fees: () => ['الرسوم', '<span class="muted">حسب تعرفة البنك</span>']
  };
  const rows = [['رقم العملية', `<bdi dir="ltr">${ref}</bdi>${copyBtn(ref)}`]].concat(spec.rows.flatMap(r => { const [k, l] = r.split(':'); return k === 'info' ? s.info : [cell[k](l)]; }).filter(r => r[1] && !r[1].includes('undefined')));
  const sent = s.card && s.info.length; // the card went to another number: that phone loads it, not this one
  if (s.card) { NOTIF.unshift(['airtime', 'كرت إيفاتيس جاهز', `كرت بقيمة ${s.amount}. انسخ الرقم أو عبّئ الرصيد مباشرة.`, 'الآن', true, undefined, s.card, !sent]); drawNotif(); }
  const after = s.amt && s.fromAcct && s.form !== 'dmoney-in' ? money(fmt(BAL[s.cur] - s.amt), s.cur) : '';
  form.last = { trail: form.trail, fields: s.fields, store: s.form === 'store' && s.pick };
  const tone = s.form === 'dmoney-in' ? 'pos' : s.form === 'between' ? '' : 'neg'; // money in / out of this wallet
  sheet(`${rcX}${ticket({ title: spec.title, amount: s.amount && !spec.noAmount ? ({ pos: '+', neg: '−' }[tone] ?? '') + fmt(s.amt) : '', cur: s.cur, rows, pay: ['pay', 'merchant'].includes(s.form) })}
    ${s.card ? cardBtns(s.card, !sent) : ''}
    ${after ? `<div class="rc-after"><span>الرصيد بعد العملية:</span><b data-v='${after}'>${DOTS}</b><button class="sq sm" type="button" id="rcBal" aria-pressed="false" aria-label="إظهار الرصيد">${icon('eye-off')}</button></div>` : ''}
    ${receiptExtras(s)}
    <div class="rc-swap"><div class="rc-actions">
      <button class="rc-act" type="button" id="rcShare">${icon('share')}<span>مشاركة</span></button>
      <button class="rc-act" type="button" ${spec.rows.includes('sender') ? 'id="rcPdf"' : 'data-done="تم تنزيل الإيصال بصيغة PDF."'}>${icon('pdf')}<span>PDF</span></button>
      ${spec.noAmount ? '' : `<button class="rc-act" type="button" id="rcRepeat">${icon('repeat')}<span>تكرار</span></button>`}
    </div>
    <div class="share-opts" id="shareOpts">
      ${spec.rows.includes('sender') ? `<label class="row"><span>إظهار اسم المرسل</span><input type="checkbox" class="switch" id="rcName" checked></label>` : ''}
      <div class="two"><button class="btn secondary" type="button" data-done="تم فتح قائمة المشاركة.">${icon('image')} صورة</button><button class="btn secondary" type="button" data-done="تم فتح قائمة المشاركة.">${icon('pdf')} PDF</button><button class="btn secondary save" type="button" data-done="تم تنزيل الإيصال بصيغة PDF.">${icon('pdf')} <span>حفظ PDF</span></button></div>
    </div></div>`);
  flow.done = true; const s2 = $('#sheet'); s2.style.animation = 'none'; s2.offsetWidth; s2.style.animation = ''; // it slides up even when it replaces the fingerprint sheet
  successChime();
}
/* a short, soft rising chime when the receipt appears (user 22-12); synthesised, so no sound file */
function successChime() {
  if (localStorage.getItem('sw-fx') === '0') return;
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
  if (e.target.closest('#rcShare')) return $('.rc-swap').classList.add('sharing'); if (e.target.closest('#rcPdf')) return $('.rc-swap').classList.add('sharing', 'pdf'); // the options take the buttons' place, so the receipt never grows
  if (e.target.closest('#rcBack')) return $('.rc-swap.sharing') ? $('.rc-swap').classList.remove('sharing', 'pdf') : closeSheet();
  const b = e.target.closest('#rcBal');
  if (b) { const on = b.getAttribute('aria-pressed') !== 'true', v = $('.rc-after b'); b.setAttribute('aria-pressed', on); v.innerHTML = on ? v.dataset.v : DOTS; $('use', b).setAttribute('href', `assets/icons.svg#${on ? 'eye' : 'eye-off'}`); return; }
  if (e.target.closest('#rcRepeat')) { const l = form.last; flow.done = false; closeSheet(); if (l.store) return openBrand(...l.store); openForm(l.trail); for (const [id, v] of l.fields) if ($('#' + id)) $('#' + id).value = v; shopLine(); $('#fFrom')?.dispatchEvent(new Event('change', { bubbles: true })); toast('تم تعبئة بيانات العملية السابقة.'); }
});
onEnter.confirm = () => { // the PIN page confirms a payment, or proves who is there before a setting changes (flow.verify)
  const v = confirmPad.verify = flow.verify; flow.verify = null;
  const old = !v && quick.on('pay') && bioStale(); $('h1', screens.confirm).textContent = v ? v.title : 'تأكيد العملية'; $('#confirmSub').textContent = v ? 'أدخل رمزك السري الحالي أولاً.' : old ? 'تغيّرت بصمات هاتفك، فأدخل رمزك السري هذه المرة.' : 'أدخل رمزك السري لإتمام العملية.';
  $('.back', screens.confirm).dataset.go = v ? v.back : form.sum?.form === 'store' ? 'brand' : 'svcform'; confirmPad.reset();
  $('#confirmUseBio').hidden = !!v || old || !quick.on('pay'); };

/* history (sample rows only) */
const HIST = [['استلام تحويل من س. ع.', 'اليوم، 19:14', '+1,500 DJF', 'pos', 'receive-money'], ['سبأ باي · سوبرماركت', 'اليوم، 19:09', '−230 DJF', 'neg', 'sabapay'], ['من البنك إلى المحفظة', 'أمس، 02:20', '+500 DJF', 'pos', 'wallet-in'],
  ['تحويل إلى أ. م.', '14 ديسمبر، 21:43', '−1,000 DJF', 'neg', 'transfer', '77241536'], ['إصدار قسيمة سحب', '12 ديسمبر، 10:05', '−2,000 DJF', 'neg', 'atm'],
  ['سداد الفواتير', '30 نوفمبر، 20:15', '−2,450 DJF', 'neg', 'bills'],
  ['شحن الرصيد', '28 نوفمبر، 09:40', '−1,000 DJF', 'neg', 'airtime'],
  ['استلام تحويل من س. ع.', '27 نوفمبر، 16:05', '+5,000 DJF', 'pos', 'receive-money'],
  ['سبأ باي · صيدلية', '26 نوفمبر، 13:22', '−1,250 DJF', 'neg', 'sabapay'],
  ['من البنك إلى المحفظة', '25 نوفمبر، 08:10', '+10,000 DJF', 'pos', 'wallet-in'],
  ['سحب نقدي', '24 نوفمبر، 19:48', '−2,000 DJF', 'neg', 'cash-withdraw'],
  ['تحويل إلى ف. ح.', '22 نوفمبر، 11:30', '−1,500 DJF', 'neg', 'transfer', '77830247'],
  ['سبأ باي · مطعم', '21 نوفمبر، 21:02', '−800 DJF', 'neg', 'sabapay'],
  ['المتجر الرقمي', '19 نوفمبر، 17:44', '−1,000 DJF', 'neg', 'store'],
  ['سداد الفواتير', '17 نوفمبر، 10:20', '−1,200 DJF', 'neg', 'bills'],
  ['استلام تحويل من س. ع.', '18 نوفمبر، 12:25', '+60 USD', 'pos', 'receive-money'],
  ['استلام تحويل من م. ي.', '15 نوفمبر، 14:55', '+1,400 DJF', 'pos', 'receive-money'],
  ['شحن الرصيد', '13 نوفمبر، 07:35', '−500 DJF', 'neg', 'airtime'],
  ['تحويل إلى ف. ح.', '12 نوفمبر، 15:10', '−25 USD', 'neg', 'transfer', '77830247'],
  ['سبأ باي · سوبرماركت', '11 نوفمبر، 18:12', '−650 DJF', 'neg', 'sabapay'],
  ['سحب نقدي', '8 نوفمبر، 12:00', '−600 DJF', 'neg', 'cash-withdraw'],
  ['تحويل إلى أ. م.', '5 نوفمبر، 20:30', '−500 DJF', 'neg', 'transfer', '77241536'],
  ['سبأ باي · محطة وقود', '2 نوفمبر، 09:05', '−450 DJF', 'neg', 'sabapay']]; // sample rows (user 22-12), last item = the other wallet's number; the November DJF ones add up to November in the statistics
const STATE = { ok: ['ناجحة', 'عملية ناجحة'], pending: ['قيد التأكيد', 'عملية قيد التأكيد'], failed: ['فاشلة', 'عملية فاشلة'] };
HIST.forEach((h, i) => { h.ref = String(84317562 + i * 7919); h.status = 'ok'; if (h[4] === 'airtime') h.card = h.ref + h.ref; }); const HIST0 = HIST[0], opRef = i => HIST[i].ref; // sample reference of a row
const histRow = i => { const h = HIST[i]; return `<li data-h="${i}" tabindex="0">${icon(h[4])}<div><b>${h[0]}</b><small><span>${h[1]}</span> <i class="op-st ${h.status}">${STATE[h.status][0]}</i></small></div><span class="${h[3]}">${money(...h[2].split(/ (?=[A-Z]+$)/))}</span></li>`; };
/* filters of the reports (user 23-12): one search for the history, the statement and the custom search */
const OPS = { 'تحويل': ['transfer'], 'استلام تحويل': ['receive-money'], 'تغذية المحفظة': ['wallet-in'], 'سبأ باي': ['sabapay'], 'سداد الفواتير': ['bills'], 'شحن الرصيد': ['airtime'], 'سحب نقدي': ['cash-withdraw', 'atm'], 'المتجر الرقمي': ['store'] };
const CURS = { DJF: 'الفرنك · DJF', USD: 'الدولار · USD' };
const opOpts = `<option value="all">كل العمليات</option>${Object.keys(OPS).map(o => `<option value="${o}">${o}</option>`).join('')}`, curOpts = `<option value="all">كل العملات</option>${Object.entries(CURS).map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}`;
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function histDay(i) { // the sample rows carry a written day; the real app gets a date from the server
  const s = HIST[i][1].split('،')[0], d = new Date(); if (s === 'اليوم') return isoDay(d); if (s === 'أمس') { d.setDate(d.getDate() - 1); return isoDay(d); }
  const [n, m] = s.split(' '), x = new Date(d.getFullYear(), MONTHS.indexOf(m), +n); if (x > d) x.setFullYear(x.getFullYear() - 1); return isoDay(x);
}
const findOps = ({ op = 'all', cur = 'all', num = '', from = '', to = '' }) => HIST.map((_, i) => i).filter(i => { const h = HIST[i], day = histDay(i);
  return (op === 'all' || OPS[op].includes(h[4])) && (cur === 'all' || h[2].endsWith(cur)) && (!num || h[5] === num) && (!from || day >= from) && (!to || day <= to); });
const NONE = `<div class="none">${icon('search')}<b>لا توجد عمليات مطابقة</b><p>غيّر الفلتر وحاول مرة أخرى.</p></div>`;
$('#hfOp').innerHTML = opOpts.replace('كل العمليات', 'كل العمليات\u200f'); $('#hfCur').innerHTML = curOpts.replace('كل العملات', 'كل العملات\u200f'); // the invisible mark gives these two narrow filters their own short French and English
const drawHist = () => { if (sfOn()) drawSearch(); $$('ul.hist-rows:not(.sf-list)').forEach(ul => { const l = ul.id === 'histList' ? findOps({ op: $('#hfOp').value, cur: $('#hfCur').value }) : HIST.map((_, i) => i).slice(0, +ul.dataset.max || 99); ul.innerHTML = l.map(histRow).join('') || `<li class="none-li">${NONE}</li>`; }); };
let sfOn = () => false; // set once the search page exists
drawHist();
$('.hf').addEventListener('change', () => { $$('.hf select').forEach(s => s.parentElement.classList.toggle('on', s.value !== 'all')); drawHist(); });
onEnter.history = () => { screens.history.scrollTop = 0; $$('.hf select').forEach(s => { s.value = 'all'; s.parentElement.classList.remove('on'); }); drawHist(); };
$('#histRefresh').addEventListener('click', () => net.off ? toast('لا يوجد اتصال. السجل من آخر تحديث.') : loadList(() => toast(demo.srv === 'none' ? 'تعذر التحديث. السجل من آخر تحديث.' : 'تم تحديث السجل.')));

/* profile & settings */
// one QR code per account: whoever scans it pays into that account. shortcut: a sample code, the real one comes from the bank's system
const qrSheet = (cur = 'DJF') => sheet(`<h2 id="sheetTitle">رمز QR لاستلام المال</h2>
  <div class="seg qr-seg" role="radiogroup" aria-label="الحساب">${[['DJF', 'حساب الفرنك'], ['USD', 'حساب الدولار']].map(([c, t]) => `<button type="button" role="radio" aria-checked="${c === cur}" data-qr="${c}">${t}</button>`).join('')}</div>
  <div class="qr-box"><img src="assets/qr-${cur.toLowerCase()}.svg" alt="رمز QR" width="196" height="196"></div>
  <p class="qr-num"><bdi dir="ltr">77 •• •• 12 · ${cur}</bdi></p><p>${cur === 'USD' ? 'يمسحه المرسل فيصل المبلغ إلى حسابك بالدولار.' : 'يمسحه المرسل فيصل المبلغ إلى حسابك بالفرنك.'}</p>
  <button class="btn primary" type="button" data-done="تم فتح قائمة المشاركة.">${icon('share')}مشاركة الرمز</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`);
$('#myQr').addEventListener('click', () => qrSheet());
$('#stack').addEventListener('click', e => { const b = e.target.closest('.card-qr'); if (!b) return; const cur = b.closest('.card').dataset.cur; b.matches('.card-st') ? filterSheet('pdf', { ...sfNew(), cur }) : qrSheet(cur); });
$('#sheet').addEventListener('click', e => { const b = e.target.closest('[data-qr]'); if (b && b.getAttribute('aria-checked') !== 'true') { qrSheet(b.dataset.qr); setTimeout(() => $(`[data-qr="${b.dataset.qr}"]`)?.focus({ preventScroll: true }), 60); } }); // after sheet() has put it on the button
$('#sheet').addEventListener('keydown', e => { if (e.target.matches('[data-qr]') && /^Arrow/.test(e.key)) { e.preventDefault(); $('[data-qr][aria-checked="false"]').click(); } });
const changePin = () => { if (net.off) return offTell('لم يتغير رمزك السري'); flow.mode = 'change'; $('#otpPhone').textContent = masked(DEMO_WALLET); go('otp'); };
$('#changePin').addEventListener('click', () => pinGate('تغيير الرمز السري', changePin)); // the current PIN, then the code, then the new one twice
$('#trustedDevice').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('device')}</div><h2 id="sheetTitle">تغيير الجهاز المعتمد</h2><p>استخدم هذه الخدمة لاعتماد هذا الجهاز للدخول إلى حسابك. بعد التأكيد يصبح هذا الجهاز هو الجهاز المعتمد الوحيد.</p>
  <ul><li>${icon('warning')}<span><b>تنبيه أمني:</b> لا تؤكد الطلب إلا إذا كنت أنت من طلب تغيير الجهاز.</span></li></ul><button class="btn primary" type="button" id="tdGo">تأكيد الطلب</button><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`));
$('#sheet').addEventListener('click', e => { if (e.target.closest('#tdGo')) { closeSheet(); pinGate('تغيير الجهاز المعتمد', () => { go('profile'); toast('تم إرسال رمز التحقق إلى رقمك المسجّل.'); }); } });
const langSheet = () => sheet(`<h2 id="sheetTitle">اللغة</h2><div class="choices">${[['ar', 'العربية'], ['fr', 'Français'], ['en', 'English']].map(([l, n]) => `<button type="button" data-lang="${l}"${getLang() === l ? ' class="on"' : ''}>${n}${getLang() === l ? ' ' + icon('check') : ''}</button>`).join('')}</div>`);
$('#langRow').addEventListener('click', langSheet);
$('#signinLang').addEventListener('click', langSheet); // language chip on the phone screen
const langPill = () => { $('#signinLang span').textContent = { ar: 'العربية', fr: 'Français', en: 'English' }[getLang()]; };
$('#sheetWrap').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (!b) return; closeSheet(); setLang(b.dataset.lang); langPill(); applyBio(); });
new MutationObserver(langPill).observe($('#device'), { attributes: true, attributeFilter: ['lang'] }); langPill();
$('#themeRow').addEventListener('click', () => {
  const opt = (m, ic, t) => `<button type="button" data-theme-pick="${m}" class="${themeMode() === m ? 'on' : ''}">${icon(ic)} ${t}${themeMode() === m ? ' ' + icon('check') : ''}</button>`;
  sheet(`<h2 id="sheetTitle">اختر المظهر</h2><div class="choices">${opt('light', 'sun', 'نهاري')}${opt('dark', 'moon', 'ليلي')}${opt('auto', 'device', 'حسب الجهاز')}</div>`);
});
$('#sheetWrap').addEventListener('click', e => {
  const b = e.target.closest('[data-theme-pick]'); if (!b) return;
  setTheme(b.dataset.themePick);
  closeSheet();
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
const PEOPLE = [['سارة م.', '77 10 20 30'], ['عمر ك.', '77 45 61 08'], ['ليلى ع.', '77 92 33 15'], ['يوسف ح.', '77 58 70 44'], ['أمينة ر.', '77 31 24 09'], ['حمزة د.', '77 66 05 18'], ['أمين م.', '77 24 15 36'], ['فهد ح.', '77 83 02 47']];
const FAVS = PEOPLE.slice(0, 4); // two women, two men
const peopleList = (list, kind) => `<div class="choices">${list.map(p => `<div class="ppl"><button type="button" data-fill="${p[1]}">${icon(kind === 'fav' ? 'heart' : 'user')}<span>${esc(p[0])}</span><em dir="ltr">${p[1]}</em></button>${kind === 'fav' ? `<button type="button" class="ppl-ed" data-favedit="${FAVS.indexOf(p)}" aria-label="تعديل المستفيد">${icon('edit')}</button>` : ''}</div>`).join('')}</div>`;
$('#svcFields').addEventListener('click', e => {
  const b = e.target.closest('[data-pick]'); if (!b) return;
  const k = b.dataset.pick;
  if (k === 'scan') { scan.target = true; return go('scan'); }
  k === 'contacts' ? contactsOk(() => pickPerson(k)) : pickPerson(k);
});
function pickPerson(k) {
  const list = k === 'fav' ? FAVS : PEOPLE;
  sheet(`<h2 id="sheetTitle">${k === 'fav' ? 'المفضلة' : 'جهات الاتصال'} <span class="count">${list.length}</span></h2><div class="f-box search">${icon('search')}<input id="pplSearch" placeholder="بحث بالاسم أو الرقم" aria-label="بحث"></div><div id="pplList">${list.length ? peopleList(list, k) : '<p class="muted center">لا يوجد مستفيدون محفوظون. احفظهم من الإيصال بعد التحويل.</p>'}</div><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`);
  $('#pplSearch').addEventListener('input', e => { const q = e.target.value.replace(/\s/g, '').toLowerCase(); $('#pplList').innerHTML = peopleList(list.filter(p => tr(p[0]).replace(/\s/g, '').toLowerCase().includes(q) || p[1].replace(/\s/g, '').includes(q)), k) || ''; if (!$('#pplList [data-fill]')) $('#pplList').innerHTML = '<p class="muted center">لا توجد نتائج.</p>'; });
}
$('#sheetWrap').addEventListener('click', e => {
  const b = e.target.closest('[data-fill]'); if (!b) return;
  if (current === screens.search) { return filterSheet('search', { ...sfDraft, num: b.dataset.fill.replace(/\D/g, '') }); }
  const f = $('#f_to') || $('#f_other') || $('#f_mobile'); f.value = b.dataset.fill; f.dispatchEvent(new Event('input', { bubbles: true })); $('.suggest')?.remove(); f.closest('.f').classList.remove('err'); closeSheet();
});

/* scan QR: simulated camera, finds a code after 2 s or on tap */
const scan = { target: false, timer: null };
const CODE = 'CSH-20418';
/* the shop's name under its code, before paying (user 24-12). shortcut: one sample shop, a code ending in 0000 is unknown; the real name comes from the bank's system */
const SHOP_FORMS = ['pay', 'merchant'], codeOf = v => v.normalize('NFKC').replace(/[^\p{L}\p{N}-]/gu, ''), shopOf = code => code.replace(/-/g, '').length < 4 || /0000$/.test(code) ? '' : 'سوبرماركت النخيل'; // codeOf: no spaces, dots or invisible characters
let shopT = null;
function shopLine() {
  if (!SHOP_FORMS.includes(form.trail?.at(-1).form)) return; clearTimeout(shopT);
  const inp = $('#f_to'), f = inp.closest('.f'), code = codeOf(inp.value); let p = $('.shop', f);
  if (net.off || code.replace(/-/g, '').length < 4) return p?.remove();
  if (!p) { f.insertAdjacentHTML('beforeend', '<div class="shop" role="status"></div>'); p = $('.shop', f); }
  p.className = 'shop wait'; p.innerHTML = '<i></i><span>جارٍ البحث عن المتجر</span>';
  const seen = () => p.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); seen(); // above the button when the keyboard is open
  shopT = setTimeout(() => { const name = esc(shopOf(code)); p.className = `shop ${name ? 'ok' : 'no'}`;
    p.innerHTML = name ? `${icon('merchant')}<span><small>التاجر</small><b>${name}</b></span>${icon('check-circle')}` : `${icon('warning')}<span>لا يوجد متجر بهذا الرمز</span>`;
    seen(); }, 700);
}
function scanFound() {
  if (current !== screens.scan) return; clearTimeout(scan.timer);
  $('#viewfinder').classList.add('found'); $('#scanHint').textContent = 'تم التعرّف على الرمز.';
  setTimeout(() => {
    if (current !== screens.scan) return; if (scan.target) { scan.target = false; go('svcform'); $('#f_to').value = CODE; $('#f_to').closest('.f').classList.remove('err'); shopLine(); return; }
    openForm(findPath(['pay'])); $('#f_to').value = CODE; shopLine();
  }, 500);
}
onEnter.scan = () => {
  $('#viewfinder').classList.remove('found'); $('#scanHint').textContent = 'وجّه الكاميرا نحو رمز الكاشير أو التاجر أو الوكيل.';
  clearTimeout(scan.timer); screens.scan.classList.add('no-cam'); $('.back', screens.scan).dataset.go = scan.target ? 'svcform' : 'home'; cameraOk(startCam);
};
const startCam = () => { screens.scan.classList.remove('no-cam'); clearTimeout(scan.timer); if (current === screens.scan) scan.timer = setTimeout(scanFound, 2000); };
$('#viewfinder').addEventListener('click', () => localStorage.getItem('sw-perm-camera') === '1' ? scanFound() : cameraOk(startCam));
$('#scanGallery').addEventListener('click', scanFound);
$('#scanFlash').addEventListener('click', e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true'; b.setAttribute('aria-pressed', on); $('#viewfinder').classList.toggle('lit', on); });
$('#scanMine').addEventListener('click', () => { clearTimeout(scan.timer); $('#myQr').click(); });

/* notifications */
// last item = the row of HIST the notification is about (the real app gets the operation number from the server)
const NOTIF = [['transfer', 'تم استلام تحويل', 'وصلك تحويل بقيمة 1,500 DJF إلى محفظتك.', 'منذ 5 دقائق', true, 0],
  ['shield-check', 'تسجيل دخول جديد', 'تم تسجيل الدخول إلى حسابك من هذا الجهاز.', 'اليوم، 08:12', true],
  ['gift', 'محفظة سبأ', 'اكتشف خدمات المتجر الرقمي الجديدة.', 'أمس', false],
  ['cash-withdraw', 'تم السحب النقدي', 'تم سحب 2,000 DJF من محفظتك.', '24 نوفمبر، 19:48', false, 10]];
const drawNotif = () => {
  $('#notifList').innerHTML = NOTIF.map((n, i) => `<li data-n="${i}" class="${n[4] ? 'unread' : ''}" tabindex="0">${icon(n[0])}<div><b>${n[1]}</b><span>${n[2]}</span><small>${n[3]}</small></div></li>`).join('');
  $('.home-head .badge').hidden = !NOTIF.some(n => n[4]);
};
drawNotif();
$('#notifList').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const n = NOTIF[li.dataset.n]; n[4] = false; drawNotif(); openNotif(n); });
/* notification content (user 22-12): sample data only; the first notification carries a full demo with its transfer details */
function openNotif(n) {
  if (n.ask) return incoming(n);
  const h = HIST[n[5]], from = h === HIST0, redo = n[1] === KYC.redo[2] && kyc.at() === 'redo'; // only the received transfer has a sender
  sheet(`<div class="nt-head">${icon(n[0])}<small>${n[3]}</small></div>
    <h2 id="sheetTitle" class="nt-title">${n[1]}</h2><p class="nt-body">${n[2]}</p>
    ${h ? `<dl class="rc-rows nt-rows">${from ? `<div><dt>من</dt><dd>س. ع. · <bdi dir="ltr">77 •• •• 48</bdi></dd></div>` : ''}<div><dt>المبلغ</dt><dd>${money(...h[2].split(' '))}</dd></div><div><dt>${from ? 'إلى حساب' : 'من حساب'}</dt><dd>${h[2].endsWith('USD') ? 'حساب الدولار' : 'الحساب الرئيسي'}</dd></div><div><dt>رقم العملية</dt><dd><bdi dir="ltr">${opRef(n[5])}</bdi></dd></div></dl>
    <button class="btn primary" type="button" id="ntHist" data-op="${n[5]}">عرض في سجل العمليات</button>` : ''}
    ${n[6] ? `<dl class="rc-rows nt-rows"><div><dt>${cardRow(n[6])[0]}</dt><dd>${cardRow(n[6])[1]}</dd></div></dl>${cardBtns(n[6], n[7])}` : ''}
    ${n.stop && !frozen() ? act('ntStop', n.stop === true ? 'إيقاف المحفظة' : n.stop, 'primary', 'lock') : ''}
    ${redo ? act('ntRedo', 'إعادة تصوير الهوية', 'primary', 'camera') : ''}
    <button class="btn ${h || n[6] || n.stop || redo ? 'ghost' : 'primary'}" type="button" data-sheet="close">إغلاق</button>`);
  onSheet('ntRedo', () => { closeSheet(); kyc.redo(); });
}
$('#sheetWrap').addEventListener('click', e => { const b = e.target.closest('#ntHist'); if (b) { closeSheet(); showOp(b.dataset.op); } });
function showOp(i) { // open the history on one operation and light it up for a moment (user 23-12)
  go('history'); requestAnimationFrame(() => { // after the list is translated: row heights change with the language
    const s = screens.history, li = $(`#histList [data-h="${i}"]`); if (!li) return;
    const a = s.getBoundingClientRect(), r = li.getBoundingClientRect(), k = a.height / s.offsetHeight; // k: the review frame may be scaled
    s.scrollTop += ((r.top - a.top) - (a.height - r.height) / 2) / k;
    li.classList.add('op-hit'); li.focus({ preventScroll: true }); li.addEventListener('animationend', () => li.classList.remove('op-hit'), { once: true });
  });
}
$('#notifRead').addEventListener('click', () => { NOTIF.forEach(n => n[4] = false); drawNotif(); toast('تم تحديد كل الإشعارات كمقروءة.'); });

/* support chat (local demo: replies are canned) */
const REPLIES = { 'حالة حوالة': 'أرسل لي رقم الحوالة وسأتحقق من حالتها.', 'مشكلة في عملية': 'نأسف لذلك. افتح العملية من السجل واضغط «أبلغ عن مشكلة»، ويصلنا رقمها تلقائياً.', 'نسيت الرمز السري': 'يمكنك استعادته من شاشة الدخول عبر «نسيت الرمز السري؟».', 'التحدث مع موظف': 'سيتواصل معك أحد موظفينا في أوقات عمل البنك.' };
const bubble = (txt, me) => { const d = document.createElement('div'); d.className = 'bubble' + (me ? ' me' : ''); d.textContent = txt; $('#msgs').append(d); $('#msgs').scrollTop = 1e6; return d; };
function say(txt) {
  bubble(txt, true); const w = bubble('…'); w.classList.add('typing');
  setTimeout(() => { w.classList.remove('typing'); w.textContent = REPLIES[txt] || 'شكراً لتواصلك. سيرد عليك أحد موظفي خدمة العملاء قريباً.'; $('#msgs').scrollTop = 1e6; }, 900);
}
onEnter.chat = () => { if (!$('#msgs').children.length) bubble('مرحباً بك في خدمة عملاء محفظة سبأ. كيف يمكننا مساعدتك؟'); };
$('#chips').innerHTML = Object.keys(REPLIES).map(k => `<button type="button">${k}</button>`).join('');
$('#chips').addEventListener('click', e => { const b = e.target.closest('button'); if (b) say(b.textContent); });
$('#composer').addEventListener('submit', e => { e.preventDefault(); const v = $('#chatIn').value.trim(); if (!v) return; $('#chatIn').value = ''; say(v); });

/* custom search and statement (user 23-12): the same filter sheet, over every service */
const pickF = (id, label, ic, opts) => `<div class="f"><label for="${id}">${label}</label><div class="f-box">${icon(ic)}<select id="${id}" required>${opts}</select>${icon('chevron-down')}</div></div>`;
const dayF = (id, label, v) => `<div class="f"><label for="${id}">${label}</label><div class="f-box">${icon('calendar')}<input type="date" id="${id}" value="${v}" max="${isoDay(new Date())}" required></div><p class="f-err">${icon('error')}<span>تاريخ النهاية قبل تاريخ البداية.</span></p></div>`;
const sfNew = () => ({ op: 'all', cur: 'all', num: '', from: '', to: '' });
let sf = sfNew(), sfDraft, sfDone = false; sfOn = () => sfDone;
const hasNum = op => ['all', 'تحويل', 'استلام تحويل'].includes(op); // the other services have no second wallet
function filterSheet(mode, q = mode === 'pdf' ? sfNew() : sf) {
  const pdf = mode === 'pdf', acct = pdf && q.cur !== 'all'; // from a card on home: that account's statement
  sheet(`<h2 id="sheetTitle">${acct ? (q.cur === 'USD' ? 'كشف حساب الدولار' : 'كشف حساب الفرنك') : pdf ? 'كشف العمليات (PDF)' : 'اختر الفلتر'}</h2><div class="fields" id="sfForm" data-mode="${mode}">${pickF('sfOp', 'نوع العملية', 'apps', opOpts)}${pickF('sfCur', 'العملة', 'currency', curOpts)}
    <div class="f" id="sfNumF"><label for="sfNum">رقم المحفظة (اختياري)</label><div class="f-box">${icon('phone')}<input id="sfNum" inputmode="numeric" dir="ltr" placeholder=" " maxlength="11" autocomplete="off" value="${q.num.replace(/(\d\d)(?=\d)/g, '$1 ')}">${pdf ? '' : `<button class="sq" type="button" id="sfPick" aria-label="جهات الاتصال">${icon('contacts')}</button>`}</div><p class="f-err">${icon('error')}<span>رقم غير صحيح: 8 أرقام تبدأ بـ 77.</span></p></div>
    <div class="two">${dayF('sfFrom', 'من تاريخ', q.from)}${dayF('sfTo', 'إلى تاريخ', q.to)}</div></div>
    <p class="msg center" id="sfNone" role="status" hidden>لا توجد عمليات مطابقة</p>
    <button class="btn primary" type="button" id="sfGo">${pdf ? 'تجهيز الكشف' : 'عرض النتائج'}</button>${!pdf && sfDone ? '<button class="btn ghost" type="button" id="sfClear">مسح الفلتر</button>' : '<button class="btn ghost" type="button" data-sheet="close">إلغاء</button>'}`);
  $('#sfOp').value = q.op; $('#sfCur').value = q.cur; $('#sfCur').closest('.f').hidden = acct; $('#sfNumF').hidden = pdf || !hasNum(q.op);
}
const sfRead = () => { const op = $('#sfOp').value; return { op, cur: $('#sfCur').value, num: $('#sfNumF').hidden ? '' : $('#sfNum').value.replace(/\D/g, ''), from: $('#sfFrom').value, to: $('#sfTo').value }; };
$('#sheetWrap').addEventListener('change', e => { if (e.target.id === 'sfOp' && $('#sfForm').dataset.mode === 'search') $('#sfNumF').hidden = !hasNum(e.target.value); });
$('#sheetWrap').addEventListener('input', e => { if (!e.target.closest('#sfForm')) return; e.target.closest('.f').classList.remove('err'); $('#sfTo').closest('.f').classList.remove('err'); $('#sfNone').hidden = true;
  if (e.target.id === 'sfNum') { const d = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = d.replace(/(\d\d)(?=\d)/g, '$1 '); } });
$('#sheetWrap').addEventListener('click', e => {
  if (e.target.closest('#sfPick')) { sfDraft = sfRead(); return contactsOk(() => pickPerson('contacts'), () => filterSheet('search', sfDraft)); }
  if (e.target.closest('#sfClear')) { sf = sfNew(); sfDone = false; closeSheet(); return drawSearch(); }
  if (!e.target.closest('#sfGo')) return;
  const q = sfRead(), badNum = q.num && !/^77\d{6}$/.test(q.num), badDay = q.from && q.to && q.to < q.from;
  $('#sfNumF').classList.toggle('err', !!badNum); $('#sfTo').closest('.f').classList.toggle('err', !!badDay); if (badNum || badDay) return;
  if ($('#sfForm').dataset.mode === 'pdf') { if (!findOps(q).length) return void ($('#sfNone').hidden = false); closeSheet(); return toast('تم تجهيز كشف العمليات بصيغة PDF.'); }
  sf = q; sfDone = true; closeSheet(); drawSearch();
});
function drawSearch() {
  if (!sfDone) return void ($('#sfBody').innerHTML = `<div class="none">${icon('filter')}<b>ابحث في كل عملياتك</b><p>اختر الخدمة أو العملة أو الرقم أو التاريخ.</p><button class="btn primary" type="button" data-sf>اختيار الفلتر</button></div>`);
  const l = findOps(sf), day = d => `<bdi dir="ltr">${d.split('-').reverse().join('/')}</bdi>`;
  const tags = [sf.op === 'all' ? 'كل العمليات' : sf.op, sf.cur === 'all' ? 'كل العملات' : CURS[sf.cur], sf.num && `<bdi dir="ltr">${sf.num.replace(/(\d\d)(?=\d)/g, '$1 ')}</bdi>`, sf.from && `<span>من</span> ${day(sf.from)}`, sf.to && `<span>إلى</span> ${day(sf.to)}`].filter(Boolean);
  $('#sfBody').innerHTML = `<div class="sf-tags">${tags.map(x => `<button type="button" data-sf>${x}</button>`).join('')}</div>${l.length ? `<p class="sf-n"><span>عدد العمليات</span>: <b>${l.length}</b></p><ul class="hist hist-rows sf-list">${l.map(histRow).join('')}</ul>` : NONE}`;
}
screens.search.addEventListener('click', e => { if (e.target.closest('#sfOpen, [data-sf]')) filterSheet('search');
  if (e.target.closest('#sfExport')) sfDone && findOps(sf).length ? sheet(`<h2 id="sheetTitle">تصدير النتائج</h2><div class="choices"><button type="button" data-done="تم تجهيز كشف العمليات بصيغة PDF.">${icon('pdf')}<span>PDF</span></button><button type="button" data-done="تم فتح قائمة المشاركة.">${icon('share')}<span>مشاركة</span></button></div><button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) : toast('لا توجد نتائج لتصديرها.'); });
onEnter.search = () => { sf = sfNew(); sfDone = false; drawSearch(); setTimeout(() => current === screens.search && filterSheet('search'), 380); };

/* remittance reports */
function reportsSheet(n, parent) {
  sheet(`<h2 id="sheetTitle">تقارير الحوالات · ${parent.t}</h2><div class="fields">${pickF('rpOp', 'نوع العملية', 'transfer', `<option value="all">كل العمليات</option>${parent.kids.filter(k => ['send', 'cancel'].includes(k.id)).map(k => `<option>${k.t}</option>`).join('')}`)}${pickF('rpCur', 'العملة', 'currency', curOpts)}<div class="f"><label for="rpFrom">من تاريخ</label><div class="f-box">${icon('calendar')}<input type="date" id="rpFrom" required></div></div><div class="f"><label for="rpTo">إلى تاريخ</label><div class="f-box">${icon('calendar')}<input type="date" id="rpTo" required></div></div></div><p class="msg center" id="rpOut" hidden></p><button class="btn primary" type="button" id="rpShow">عرض التقرير</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`);
}
$('#sheetWrap').addEventListener('click', e => { if (!e.target.closest('#rpShow')) return; const o = $('#rpOut'); o.hidden = false; o.textContent = 'لا توجد حوالات في هذه الفترة.'; });

/* history: tap a row for its details; print */
document.addEventListener('click', e => {
  const li = e.target.closest('.hist-rows li[data-h]'); if (!li) return; const h = HIST[li.dataset.h];
  const [v, cur] = h[2].split(/ (?=[A-Z]+$)/), ref = opRef(li.dataset.h), card = h.status === 'ok' && h.card; // so a lost card can be found again
  sheet(`${rcX}${ticket({ title: h[0], status: h.status, amount: v, cur, pay: h[4] === 'sabapay', rows: [['رقم العملية', `<bdi dir="ltr">${ref}</bdi>${copyBtn(ref)}`], ...(h[4] === 'sabapay' && h[0].includes(' · ') ? [['التاجر', h[0].split(' · ')[1]]] : []), ...(h.code ? [['رمز التاجر', `<bdi dir="ltr">${esc(h.code)}</bdi>`]] : []), ['الوقت', h[1]], ['المبلغ', money(v, cur)], ...(h.product ? [['المنتج', `<bdi dir="ltr" data-raw>${esc(h.product)}</bdi>`]] : []), ...(h.codes || []), ...(card ? [cardRow(card)] : [])] })}${h.status === 'pending' ? `<p class="note warn">${icon('clock')}<span>لم يصلنا التأكيد بعد. لا تُعد الدفع، وسنبلغك بالنتيجة.</span></p>` : h.status === 'failed' ? `<p class="note">${icon('info')}<span>لم يُخصم أي مبلغ من حسابك.</span></p>` : ''}${card ? cardBtns(card, !h.sent) : ''}
    <div class="rc-links">${reportLink(ref)}</div>
    <div class="rc-actions"><button class="rc-act" type="button" data-done="تم فتح قائمة المشاركة.">${icon('share')}<span>مشاركة</span></button><button class="rc-act" type="button" data-done="تم تنزيل الإيصال بصيغة PDF.">${icon('pdf')}<span>PDF</span></button></div>`);
});
$('#histPrint').addEventListener('click', () => toast($('#histList [data-h]') ? 'تم تجهيز كشف العمليات بصيغة PDF.' : 'لا توجد نتائج لتصديرها.'));

/* profile rows */
$('#updateRow').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('update')}</div><h2 id="sheetTitle">تحديث التطبيق</h2><p>أنت تستخدم أحدث إصدار من محفظة سبأ.</p><button class="btn primary" type="button" data-sheet="close">حسناً</button>`));
$('#socialRow').addEventListener('click', () => sheet(`<h2 id="sheetTitle">تابعنا</h2><div class="choices">${['Facebook', 'Instagram', 'TikTok', 'LinkedIn'].map(s => `<button type="button" data-done="يفتح حساب محفظة سبأ على ${s}.">${icon('soc-' + s.toLowerCase())}<span dir="ltr">${s}</span></button>`).join('')}</div><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`));
$('#shareRow').addEventListener('click', () => sheet(`<div class="sheet-ic">${icon('share')}</div><h2 id="sheetTitle">مشاركة التطبيق</h2><p>شارك رابط تحميل محفظة سبأ مع أصدقائك.</p><button class="btn primary" type="button" data-done="تم فتح قائمة المشاركة.">مشاركة الرابط</button><button class="btn ghost" type="button" data-done="تم نسخ الرابط.">نسخ الرابط</button>`));

// one-line labels in equal columns: a long label shrinks a little (min 11 px) instead of being cut
function fitLabels() { $$('.svc .tile span').forEach(s => { s.style.fontSize = ''; let f = parseFloat(getComputedStyle(s).fontSize); while (s.scrollWidth > s.clientWidth + 1 && f > 11) s.style.fontSize = (f -= .5) + 'px'; }); }

/* ===== Errors and checks from the developer's screenshots (21-12-2026). Sample data only. ===== */
const BAL = { DJF: 24750, USD: 185.40 }; const free = cur => BAL[cur] - HIST.reduce((n, h) => n + (h.status === 'pending' && h.hold?.[0] === cur ? h.hold[1] : 0), 0); // what is still waiting cannot be spent again
const fmt = v => (Math.round(v * 100) / 100).toLocaleString('en-US', { maximumFractionDigits: 2 });
// what the customer typed, shown again before paying and on the receipt
const INFO = { bill: [['رقم الفاتورة أو العقد', 'bill']], airtime: [['أُرسل الكرت إلى', 'other']], dju: [['السنة الدراسية', 'year'], ['رقم الطالب', 'student'], ['رقم الموبايل', 'mobile']], zakat: [['البيان', 'note']] };
const PERSON_FORMS = ['wallet', 'bank', 'dmoney-out', 'dmoney-in', 'remit', 'request'];
const SAMPLE_NAMES = ['محمد ع.', 'فاطمة ح.', 'علي س.', 'هدى م.'];
const nameOf = num => { const d = num.replace(/\D/g, ''); const p = [...FAVS, ...PEOPLE].find(x => x[1].replace(/\D/g, '') === d); return p ? esc(p[0]) : SAMPLE_NAMES[+d.slice(-1) % SAMPLE_NAMES.length]; };
function failSheet(title, text, rows = []) {
  sheet(`<div class="sheet-ic err">${icon('error')}</div><h2 id="sheetTitle">${title}</h2><p>${text}</p>
    ${rows.length ? `<dl class="sum">${rows.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>` : ''}
    <button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
}
// no connection: the review bar can switch the network off to show this state
const net = { off: false };
function noInternet(money = true) { sheet(`<div class="sheet-ic err">${icon('wifi-off')}</div><h2 id="sheetTitle">لا يوجد اتصال بالإنترنت</h2><p>${money ? 'لم يُخصم أي مبلغ. ' : ''}تأكد من الاتصال، ثم حاول مرة أخرى.</p><button class="btn primary" type="button" id="netRetry">إعادة المحاولة</button><button class="btn ghost" type="button" data-sheet="close">إغلاق</button>`); }
$('#sheetWrap').addEventListener('click', e => { if (!e.target.closest('#netRetry')) return; if (net.off) toast('ما زال الاتصال غير متوفر.'); else { closeSheet(); toast('تم الاتصال.'); } });
$('#netToggle').addEventListener('click', () => setNet(!net.off));
// hide or show the sender's name on the receipt before sharing or saving
$('#sheetWrap').addEventListener('change', e => {
  if (e.target.id !== 'rcName') return;
  $$('.rc-name').forEach(n => { const full = n.dataset.shown ??= n.textContent;   // the name as shown, already in the app's language
    n.textContent = e.target.checked ? full : full.split(' ').map(w => w[0] + '***').join(' '); });
});
// clear button on text fields, and saved beneficiaries while typing a wallet number
$('#svcFields').addEventListener('input', e => {
  const inp = e.target; if (inp.tagName !== 'INPUT') return;
  const box = inp.closest('.f-box'); if (!box) return; let x = $('.clear', box); // the exchange amounts have no box
  if (!x) { box.insertAdjacentHTML('beforeend', `<button class="clear" type="button" aria-label="مسح">${icon('close')}</button>`); x = $('.clear', box); }
  x.hidden = !inp.value; if (inp.id === 'f_to') shopLine();
  if (inp.id === 'f_to' && inp.getAttribute('inputmode') === 'numeric' && form.trail.at(-1).dial === undefined) suggest(inp); // saved wallets are local numbers
});
$('#svcFields').addEventListener('click', e => {
  const x = e.target.closest('.clear'); if (x) { const inp = $('input', x.closest('.f-box')); inp.value = ''; x.hidden = true; $('.suggest')?.remove(); amtWords(); if (inp.id === 'f_to') shopLine(); inp.focus(); return; }
  const s = e.target.closest('[data-sug]'); if (s) { $('#f_to').value = s.dataset.sug; $('.suggest')?.remove(); $('#f_to').closest('.f').classList.remove('err'); }
});
// the list closes when the customer moves on, so it never covers the next field
for (const ev of ['focusin', 'pointerdown']) document.addEventListener(ev, e => { const s = $('.suggest'); if (s && !s.closest('.f').contains(e.target)) s.remove(); });
function suggest(inp) {
  $('.suggest')?.remove(); const q = inp.value.replace(/\D/g, ''); if (!q) return;
  const hits = FAVS.filter(p => p[1].replace(/\D/g, '').startsWith(q)); if (!hits.length) return;
  inp.closest('.f').insertAdjacentHTML('beforeend', `<div class="suggest">${hits.map(p => `<button type="button" data-sug="${p[1]}"><b>${esc(p[0])}</b><span dir="ltr">${p[1]}</span></button>`).join('')}</div>`);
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
const FR1 = ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'],
  FR10 = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'],
  EN1 = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
  EN10 = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
// end: the number ends here, so "vingts" and "cents" take their s (not before "mille")
const fr100 = (n, end) => {
  if (n < 20) return FR1[n];
  const t = Math.floor(n / 10), u = t === 7 || t === 9 ? n % 20 : n % 10;
  return !u ? FR10[t] + (n === 80 && end ? 's' : '') : FR10[t] + (n < 80 && u % 10 === 1 ? ' et ' : '-') + FR1[u];
};
const fr1000 = (n, end) => { const h = Math.floor(n / 100), r = n % 100; return [h && (h > 1 ? FR1[h] + ' ' : '') + 'cent' + (h > 1 && !r && end ? 's' : ''), fr100(r, end)].filter(Boolean).join(' '); };
const en1000 = n => { const h = Math.floor(n / 100), r = n % 100; return [h && EN1[h] + ' hundred', r < 20 ? EN1[r] : EN10[Math.floor(r / 10)] + (r % 10 ? '-' + EN1[r % 10] : '')].filter(Boolean).join(' '); };
function wordsIn(l, n) {
  if (l === 'ar') return words(n);
  n = Math.floor(n); if (!n) return l === 'fr' ? 'zéro' : 'zero';
  const m = Math.floor(n / 1e6), k = Math.floor(n / 1000) % 1000, r = n % 1000;
  return (l === 'fr' ? [m && fr1000(m, true) + (m > 1 ? ' millions' : ' million'), k && (k > 1 ? fr1000(k) + ' ' : '') + 'mille', r && fr1000(r, true)]
    : [m && en1000(m) + ' million', k && en1000(k) + ' thousand', r && en1000(r)]).filter(Boolean).join(' ');
}
console.assert(wordsIn('fr', 80200) === 'quatre-vingt mille deux cents' && wordsIn('fr', 1971) === 'mille neuf cent soixante et onze' && wordsIn('fr', 91) === 'quatre-vingt-onze' && wordsIn('en', 24750) === 'twenty-four thousand seven hundred fifty', 'wordsIn()');
function amtWords() {
  const out = $('#fWords'); if (!out) return; const l = getLang(), v = parseAmt($('#fAmt').value);
  if (!(v > 0) || v >= 1e9) return out.textContent = '';
  const usd = ($('#fFrom')?.value || 'DJF') === 'USD', n = Math.floor(v), c = Math.round(v * 100) % 100, w = wordsIn(l, n);
  if (l === 'ar') return out.textContent = 'فقط ' + w + (usd ? ' دولار أمريكي' + (c ? ' و' + words(c) + ' سنتاً' : '') : ' فرنك جيبوتي') + ' لا غير';
  const one = l === 'fr' ? n < 2 : n === 1, s = one ? '' : 's', t = l === 'fr'
    ? w + (n && n % 1e6 === 0 ? ' de' : '') + (usd ? ` dollar${s} américain${s}` + (c ? ` et ${wordsIn(l, c)} cent${c > 1 ? 's' : ''}` : '') : ` franc${s} Djibouti`)
    : w + (usd ? ` US dollar${s}` + (c ? ` and ${wordsIn(l, c)} cent${c > 1 ? 's' : ''}` : '') : ` Djibouti franc${s}`);
  out.textContent = t[0].toUpperCase() + t.slice(1);
}
['input', 'change'].forEach(ev => document.addEventListener(ev, e => { if (e.target.matches('#fAmt, #fFrom')) amtWords(); }));

/* profile photo: kept on the device, shown in every avatar of the user */
const avatarKey = () => 'sw-avatar-' + flow.me; // each wallet its own
function showAvatar() {
  const v = localStorage.getItem(avatarKey()), src = v === 'none' ? '' : v || 'assets/avatars/avatar-1.png'; // sample character until the user picks a photo
  $$('.avatar.user').forEach(a => { a.classList.toggle('has-photo', !!src); a.style.backgroundImage = src ? `url(${src})` : ''; });
}
function pickAvatar(file) {
  if (!file || !file.type.startsWith('image/')) return toast('اختر صورة بصيغة JPG أو PNG.');
  const img = new Image();
  img.onload = () => {                                   // square crop, 256 px, so the stored copy stays small
    const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = 256;
    c.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 256, 256);
    try { localStorage.setItem(avatarKey(), c.toDataURL('image/jpeg', .85)); } catch { return toast('تعذّر حفظ الصورة. جرّب صورة أخرى.'); }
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
    ${localStorage.getItem(avatarKey()) !== 'none' ? `<li><button type="button" data-av="del" class="danger">${icon('trash')}<span>إزالة الصورة</span></button></li>` : ''}
  </ul>
  <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60));
$('#sheet').addEventListener('click', e => {
  const c = e.target.closest('[data-avc]')?.dataset.avc;
  if (c) { closeSheet(); localStorage.setItem(avatarKey(), c); showAvatar(); return toast('تم تحديث صورتك.'); }
  const a = e.target.closest('[data-av]')?.dataset.av; if (!a) return;
  if (a !== 'char') closeSheet();
  if (a === 'cam') $('#avatarCam').click();
  if (a === 'lib') $('#avatarLib').click();
  if (a === 'char') return sheet(`<h2 id="sheetTitle">اختر شخصية</h2>
    <div class="char-grid">${['1.png', '2.svg', '3.svg', '4.svg', '5.svg', '6.svg', '7.svg'].map((f, i) =>
      `<button type="button" data-avc="assets/avatars/avatar-${f}" aria-label="شخصية ${i + 1}" class="${(localStorage.getItem(avatarKey()) || 'assets/avatars/avatar-1.png').endsWith(f) ? 'on' : ''}"><img src="assets/avatars/avatar-${f}" alt=""></button>`).join('')}</div>
    <button class="btn ghost" type="button" data-sheet="close">إلغاء</button>`) || setTimeout(() => document.activeElement?.blur(), 60);
  if (a === 'del') { localStorage.setItem(avatarKey(), 'none'); showAvatar(); toast('تمت إزالة الصورة.'); }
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
  months: [['يوليو', 18000, 15400], ['أغسطس', 12500, 14200], ['سبتمبر', 20000, 16750], ['أكتوبر', 9800, 11300], ['نوفمبر', 16400, 13900], ['ديسمبر', 2000, 3230]],
  cats: { m: [['سحب نقدي', 'cash-withdraw', 2000], ['تحويل', 'transfer', 1000], ['سبأ باي', 'sabapay', 230]],
          6: [['تحويل', 'transfer', 28400], ['سحب نقدي', 'cash-withdraw', 16000], ['سداد الفواتير', 'bills', 14650], ['سبأ باي', 'sabapay', 9230], ['شحن الرصيد', 'airtime', 4500], ['المتجر الرقمي', 'store', 2000]] },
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
        <button type="button" data-go="search">${icon('search')}<span>بحث مخصص</span>${icon('chevron-left')}</button>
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
  if (r.dataset.rep === 'pdf') filterSheet('pdf');
  else if (r.dataset.rep === 'hist') go('history');
  else {                                                  // remittance reports live per partner: pick one, then the existing date-range report
    const find = (l, at) => l.flatMap(k => !k.kids ? [] : k.kids.some(x => x.id === 'reports') ? [{ ...k, at: [...at, k.id] }] : find(k.kids, [...at, k.id])), parts = find(findPath(['transfer'])[0].kids, []); // partners can sit one level down (Yemen)
    sheet(`<h2 id="sheetTitle">تقارير الحوالات</h2><p class="muted">اختر جهة الحوالة</p><div class="st-rows st-pick">${parts.map(k => `<button type="button" data-rp="${k.at.join('/')}">${icon(k.i)}<span>${k.t}</span>${icon('chevron-left')}</button>`).join('')}</div>`);
  }
});
document.addEventListener('click', e => { const b = e.target.closest('[data-rp]'); if (!b) return;
  const t = findPath(['transfer', ...b.dataset.rp.split('/'), 'reports']); closeSheet(); setTimeout(() => reportsSheet(t.at(-1), t.at(-2)), 320); });

/* Tab bar on every tab page (user 22-12): the one bar moves into the active tab screen; a light pill slides to the current tab. */
var TABS = { home: '#tabHome', stats: '[data-go="stats"]', places: '[data-go="places"]', services: '[data-go="services"]' };
var tabbar = $('.tabbar'), tbInd = document.createElement('span');
tbInd.className = 'tb-ind'; tbInd.setAttribute('aria-hidden', 'true'); tabbar.prepend(tbInd);
$('#device').append(tabbar); // one bar on the device, outside the screens: it stays still while pages slide (user 22-12)
function placeTabbar(name) {
  if (!TABS) return; // var: go() runs before this block on load
  const off = !TABS[name] || flow.guest; tabbar.classList.toggle("tb-off", off); if (name === 'places') screens.places.classList.toggle('no-tabs', off); if (off) return; // no tabs before login
  tabbar.classList.remove('tb-min');
  const b = $(TABS[name], tabbar);
  $$('button', tabbar).forEach(x => x.toggleAttribute('aria-current', x === b));
  requestAnimationFrame(() => { tbInd.style.width = b.offsetWidth + 'px'; tbInd.style.transform = `translateX(${b.offsetLeft}px)`; tbInd.classList.add('on'); });
}
if (current) placeTabbar(Object.keys(screens).find(k => screens[k] === current));
// the tab order flips with the language (RTL/LTR): move the indicator back under the current tab
new MutationObserver(() => { const k = Object.keys(TABS).find(n => screens[n] === current); if (k) placeTabbar(k); }).observe($('#device'), { attributes: true, attributeFilter: ['dir'] });

/* Apple's own tab bar on iPhone, iOS 26 and later (user 23-12): the app draws it over the page, with Apple's lens (capacitor/ios-glass.sh, SabaTabs).
   The page's bar stays underneath as the plan: it gives the place, the icons and the names, takes the taps, and shows whenever a sheet, the tour or the lock is on top. */
(() => {
  const native = window.webkit?.messageHandlers?.sabaTabs; if (!native) return;
  device.classList.add('nt');
  const wraps = ['#sheetWrap', '#tour', '#lockWrap'].map(s => $(s)), box = (e, x = 0, y = 0) => [e.offsetLeft + x, e.offsetTop + y, e.offsetWidth, e.offsetHeight];
  let sent = '', icons = null, tone = '', wait = 0; const hide = () => document.hidden || device.matches('.locked, .veil');
  const draw = async () => { // the brand's two-colour icons from icons.svg, as pictures in the colours the page uses now
    const doc = new DOMParser().parseFromString(await (await fetch('assets/icons.svg')).text(), 'image/svg+xml');
    return Promise.all(Object.values(TABS).map(async s => {
      const svg = $('svg', $(s, tabbar)); svg.style.transition = 'none'; /* the final colour, not one on the way there */ const css = getComputedStyle(svg), color = css.color, accent = css.getPropertyValue('--icon-accent').trim() || color; svg.style.transition = '';
      const g = doc.getElementById($('use', svg).getAttribute('href').split('#')[1]);
      const src = `<svg xmlns="http://www.w3.org/2000/svg" width="78" height="78" ${[...g.attributes].filter(a => a.name !== 'id' && a.name !== 'xmlns').map(a => `${a.name}="${a.value}"`).join(' ')}>${g.innerHTML}</svg>`
        .replace(/var\(--icon-accent, ?currentColor\)/g, accent).replace(/currentColor/g, color);
      const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(src); await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: 78, height: 78 }); c.getContext('2d').drawImage(img, 0, 0, 78, 78); return c.toDataURL().split(',')[1];
    }));
  };
  const sync = async () => {
    if (tone !== device.dataset.theme) { const now = tone = device.dataset.theme; const l = await draw(); if (now !== tone) return; icons = l; }
    if (!icons) return;
    const under = wraps.some(w => !w.hidden) || !!$('.sheet-out') || device.matches('.locked, .veil, .swiping'), off = tabbar.matches('.tb-off, .kb-off'), scan = $('.scan', tabbar);
    const msg = { show: under ? 'under' : off ? 'off' : 'on', at: Object.values(TABS).findIndex(s => $(s, tabbar).hasAttribute('aria-current')), dark: tone === 'dark', rtl: getComputedStyle(device).direction === 'rtl', small: tabbar.classList.contains('tb-min') && getComputedStyle(tabbar).transform !== 'none',
      bar: box(tabbar), pay: box(scan, tabbar.offsetLeft, tabbar.offsetTop), names: [...Object.values(TABS), '.scan'].map(s => $(s, tabbar).getAttribute('aria-label')), icons };
    const key = JSON.stringify(msg); if (key === sent) return; const was = sent && JSON.parse(sent).show; sent = key; clearTimeout(wait);
    if (under && was !== 'under') { tabbar.classList.remove('tb-plan'); if (!hide()) { wait = setTimeout(() => native.postMessage(msg), 60); return; } } // ours is whole before Apple's goes, except when a lock must cover everything at once
    native.postMessage(msg);
    if (!under) { if (was === 'under') wait = setTimeout(() => tabbar.classList.add('tb-plan'), 120); else tabbar.classList.add('tb-plan'); }
  };
  window.nativeTab = i => !$('#lockWrap').hidden || (i < 0 ? $('.scan', tabbar) : $(Object.values(TABS)[i], tabbar)).click();
  const seen = new MutationObserver(sync); seen.observe(device, { attributes: true, attributeFilter: ['class', 'dir', 'data-theme'] });
  seen.observe(tabbar, { attributes: true, subtree: true, attributeFilter: ['class', 'aria-current', 'aria-label'] }); wraps.forEach(w => seen.observe(w, { attributes: true, attributeFilter: ['hidden'] }));
  addEventListener('resize', sync); device.addEventListener('sheetgone', sync); sync();
})();

/* Every other glass control on iPhone, iOS 26 and later (user 23-12): Apple's own glass buttons and switch over the page (capacitor/ios-glass.sh, SabaGlass).
   The page's control stays underneath as the plan, in WebKit's own drawing of the same glass. It shows while it moves or something covers it.
   Apple's comes with the page itself, not after it: the pictures are drawn ahead (warm), and a page that leaves does not show ours again (user 24-12: the glass came late and went away on the way back).
   Neither fades: glass that is partly see-through goes flat. One is whole before the other goes.
   Controls inside a scrolling page (quick actions, my QR, custom search) are sent with their place in the page, and the app moves them with the scroll view itself.
   shortcut: the branch cards and the map-type pair keep the CSS glass, they hold several buttons each */
(() => {
  const native = window.webkit?.messageHandlers?.sabaGlass; if (!native) return;
  const drawn = new WeakMap(); // the pictures of a control, by its look: coming back to a page needs no new drawing
  const SEL = '.glass-actions button, button.back, .icon-btn, .pl-btn, .profile-pill, .lg .a-chip, .lg .lg-bio, .lg .lg-help > *, .scan-tools button, .pl-seg, .lang-seg, .ob-go .btn, .lg-act .btn:not(.loading), .a .a-foot .btn.primary:not(.loading)';
  const live = new Map(), ids = new WeakMap(), els = [], files = new Map(); let sent = '', shown = [], late = 0, queued = 0, art = null, lost = 0, lostAt = 0;
  const ng = (e, on) => { if (e.classList.contains('ng') !== on) e.classList.toggle('ng', on); }; // only on a real change: writing the same class again woke the observer below, which ran sync on every frame for ever (24-12)
  const load = src => { if (!files.has(src)) { if (files.size > 60) files.clear(); const i = new Image(); i.src = src; files.set(src, i.decode().then(() => i)); } return files.get(src); };
  const scroller = e => { for (let a = e, stuck = false; a && a !== device; a = a.parentElement) { const s = getComputedStyle(a); if (stuck ||= /sticky|fixed/.test(s.position)) return null; if (a !== e && /auto|scroll/.test(s.overflowY) && a.scrollHeight > a.clientHeight + 2) return a; } return null; };
  // what the control holds, without its glass: icons, photo, badge and text, as one picture at 3x
  const paint = async (nodes, box) => {
    const away = !nodes[0]?.closest('.screen.active, .tabbar'); /* drawn ahead: the whole page is hidden, not this part of it */ const c = Object.assign(document.createElement('canvas'), { width: Math.round(box.width * 3), height: Math.round(box.height * 3) }), g = c.getContext('2d'); g.scale(3, 3); g.translate(-box.x, -box.y);
    const at = nodes.map(n => { const c = getComputedStyle(n), s = { getPropertyValue: k => s[k] }, q = document.createRange(); for (const k of ['visibility', 'transform', 'color', 'opacity', 'backgroundImage', 'backgroundColor', 'borderTopLeftRadius', 'backgroundSize', 'backgroundPosition', 'fontWeight', 'fontSize', 'fontFamily', 'direction']) s[k] = c[k]; for (const k of ['--icon-accent', '--sabapay']) s[k] = c.getPropertyValue(k); /* a copy: the style itself follows the page, and the chosen side came out in the other side's colour */ return [n, s, n.getBoundingClientRect(), [...n.childNodes].map(t => t.nodeType === 3 && t.data.trim() ? (q.selectNodeContents(t), q.getBoundingClientRect()) : null)]; }); // all places at one moment: the page may move while pictures load
    for (const [n, s, r, texts] of at) {
      if (!r.width || !away && s.visibility === 'hidden') continue;
      if (n.localName === 'svg') {
        const u = $('use', n); if (!u) continue;
        const d = art.getElementById(u.getAttribute('href').split('#')[1]), accent = s.getPropertyValue('--icon-accent').trim() || s.color;
        const i = await load('data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${r.width * 3}" height="${r.height * 3}" ${[...d.attributes].filter(a => a.name !== 'id' && a.name !== 'xmlns').map(a => `${a.name}="${a.value}"`).join(' ')}>${d.innerHTML}</svg>`.replace(/var\(--sabapay[^)]*\)/g, s.getPropertyValue('--sabapay').trim() || s.color).replace(/var\(--icon-accent, ?currentColor\)/g, accent).replace(/currentColor/g, s.color)));
        g.save(); if (new DOMMatrix(s.transform).a < 0) { g.translate(2 * r.x + r.width, 0); g.scale(-1, 1); } g.drawImage(i, r.x, r.y, r.width, r.height); g.restore(); continue;
      }
      g.globalAlpha = +s.opacity;
      const url = /url\("?(.+?)"?\)/.exec(s.backgroundImage)?.[1];
      if (!n.matches(SEL) && (url || !/, 0\)$|^transparent$/.test(s.backgroundColor))) { // the control's own ground is Apple's glass
        g.save(); g.beginPath(); g.roundRect(r.x, r.y, r.width, r.height, Math.min(parseFloat(s.borderTopLeftRadius) || 0, r.height / 2)); g.fillStyle = s.backgroundColor; g.fill(); g.clip();
        if (url) { const i = await load(url), k = s.backgroundSize.endsWith('%') ? parseFloat(s.backgroundSize) / 100 * r.width / i.width : Math.max(r.width / i.width, r.height / i.height), [x, y] = s.backgroundPosition.split(' ').map(v => parseFloat(v) / 100); g.drawImage(i, r.x + (r.width - i.width * k) * x, r.y + (r.height - i.height * k) * y, i.width * k, i.height * k); }
        g.restore();
      }
      if (!/, 0\)$|^transparent$/.test(s.color)) for (const [i, t] of [...n.childNodes].entries()) if (texts[i]) {
        const b = texts[i];
        g.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; g.fillStyle = s.color; g.direction = s.direction; g.textAlign = 'left';
        const m = g.measureText(t.data.trim()); g.fillText(t.data.trim(), b.x, b.y + (b.height - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent);
      }
    }
    return c.toDataURL().split(',')[1];
  };
  const look = e => e.matches('.pl-seg, .lang-seg') ? [device.dataset.theme, getComputedStyle(e).color, e.textContent, e.offsetWidth].join() /* both looks of every side are drawn */ : [e, ...e.querySelectorAll('*')].map(n => { const s = getComputedStyle(n); return s.color + s.backgroundImage.slice(-60); }).join() + e.innerHTML + e.offsetWidth;
  const draw = async e => { // one picture, or one for each side of a switch
    art ||= new DOMParser().parseFromString(await (await fetch('assets/icons.svg')).text(), 'image/svg+xml');
    const parts = e.matches('.pl-seg, .lang-seg') ? $$('button', e) : null;
    const seg = parts?.map(b => b.getAttribute('aria-selected')), still = parts && [e, ...e.querySelectorAll('*')]; if (still) still.forEach(n => { n.style.transition = 'none'; });
    const as = on => { parts.forEach(b => b.setAttribute('aria-selected', on)); return parts.map(b => { const k = [...b.children], a = k.map(x => x.getBoundingClientRect()), x = Math.min(...a.map(r => r.left)) - 1, w = Math.max(...a.map(r => r.right)) + 1 - x, r = b.getBoundingClientRect(); return paint(k, new DOMRect(x, r.y, w, r.height)); }); }; // paint() reads all its colours at once, before it waits
    const both = parts && [...as(false), ...as(true)]; if (parts) { parts.forEach((b, i) => b.setAttribute('aria-selected', seg[i])); void e.offsetWidth; still.forEach(n => { n.style.transition = ''; }); }
    return await (parts ? Promise.all(both)
      : paint([e, ...e.querySelectorAll('*')].filter(n => n !== e || [...e.childNodes].some(t => t.nodeType === 3 && t.data.trim())), e.getBoundingClientRect()).then(i => [i]));
  };
  const picture = (e, key, use) => { const old = drawn.get(e) || drawn.set(e, new Map()).get(e); if (old.has(key)) use(old.get(key)); else draw(e).then(img => { if (old.size > 12) old.clear(); old.set(key, img); use(img); }, () => {}); };
  let round = 0; const warm = async () => { const me = ++round; await document.fonts.ready; // every page's pictures before it is opened, a few at a time so that nothing on the screen waits
    const all = $$(SEL).filter(e => e.offsetWidth), first = e => /^(onboarding|signin|unlock|home)$/.test(e.closest('.screen')?.dataset.screen) ? 0 : 1;
    for (const e of all.sort((a, b) => first(a) - first(b))) { if (me !== round) return; picture(e, look(e), () => {}); await new Promise(r => setTimeout(r, 24)); } };
  const sync = () => {
    queued = 0; const now = performance.now(), pulled = $('#homeScroll.pulling'), items = [], coming = now - (current?.came || 0) < 420, slide = coming ? new DOMMatrix(getComputedStyle(current).transform).m41 : 0; // a page slides in: its controls are sent to where they will stand
    const want = new Set(window.loader?.on || document.hidden || device.matches('.locked, .veil, .swiping') || $('.sheet-out') || ['#sheetWrap', '#tour', '#lockWrap'].some(w => !$(w).hidden) ? [] : $$(SEL, current).filter(e => !(pulled?.contains(e) && !e.closest('.home-top')))); // pulled down to refresh: the page moves its own
    for (const e of live.keys()) if (!want.has(e)) live.delete(e);
    for (const e of $$('.ng')) if (!live.has(e) && (current.contains(e) || device.matches('.swiping'))) ng(e, false); // on a page that is leaving, ours stay hidden
    for (const e of want) {
      const r = e.getBoundingClientRect(), css = getComputedStyle(e), sc = scroller(e), box = [r.x - slide, r.y + (sc?.scrollTop || 0), r.width, r.height].map(v => Math.round(v * 3) / 3), s = live.get(e) || { box: null, since: -1e4, on: 0, key: '', img: null }; live.set(e, s);
      const free = r.width && css.visibility !== 'hidden' && !e.disabled && (sc ? (r.y > 150 || sc.scrollTop <= 0) /* the header covers ours, not Apple's */ && (!lost || lost < 9 && now - lostAt > 120) : e.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)));
      if (!s.box || box.some((v, i) => Math.abs(v - s.box[i]) >= 1)) { if (s.box && !coming) s.since = now; s.box = box; }
      if (!free || now - s.since < 200) { s.on = 0; ng(e, false); continue; } // resting, and nothing over it
      const key = look(e), dark = css.colorScheme === 'dark';
      if (key !== s.key) { s.key = key; const use = img => { if (s.key === key) { s.img = img; s.dark = dark; } }; // the glass turns dark or light together with its picture
        let now = true; picture(e, key, img => { use(img); if (!now) sync(); }); now = false; }
      if (!s.img) continue; if (!s.on) s.soft = coming;
      if (!ids.has(e)) ids.set(e, els.push(e) - 1);
      items.push({ id: ids.get(e), box: s.box, page: sc ? [sc.clientWidth, sc.clientHeight, sc.scrollHeight] : [], hold: e.matches('#quick [data-path]'), r: Math.min(parseFloat(css.borderTopLeftRadius) || 0, r.height / 2), dark: s.dark, soft: s.soft /* it came with its page, so it appears with it */, rtl: css.direction === 'rtl', gold: e.matches('.scan-tools [aria-pressed="true"]'), img: s.img, teal: e.matches('.btn.primary'), pair: !!e.closest('.ob-go'), kyc: e.dataset.kyc || '', at: e.matches('.pl-seg, .lang-seg') ? $$('button', e).findIndex(b => b.getAttribute('aria-selected') === 'true') : -1 });
      if (!s.on) s.on = now; if (coming || now - s.on > 120) ng(e, true); // Apple's is whole before ours goes
    }
    const msg = JSON.stringify(items); if (msg === sent) return; sent = msg; clearTimeout(late);
    const post = () => { shown = items.map(i => i.id); native.postMessage(items); }, back = shown.some(id => current.contains(els[id]) && !items.some(i => i.id === id)); // ours come back on this page: they are whole before Apple's go
    if (back && !document.hidden && !device.matches('.locked, .veil')) late = setTimeout(post, 60); else post();
  };
  window.nativeGlassLost = () => { lost++; lostAt = performance.now(); sent = ''; sync(); }; // the app did not find the scrolling view, a new page may not have it yet: asked again, then those controls stay ours
  window.nativeGlass = (id, part) => !$('#lockWrap').hidden ? 0 /* locked: nothing moves behind it */ : part === -2 ? manageQuick(+els[id].dataset.slot) : (part < 0 ? els[id] : $$('button', els[id])[part])?.click();
  new MutationObserver(() => { queued ||= requestAnimationFrame(sync); }).observe(device, { subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'dir', 'data-theme', 'aria-selected', 'aria-pressed'] });
  device.addEventListener('scroll', () => { queued ||= requestAnimationFrame(sync); }, { capture: true, passive: true });
  let look0 = 0; new MutationObserver(() => { clearTimeout(look0); look0 = setTimeout(warm, 500); }).observe(device, { attributes: true, attributeFilter: ['data-theme', 'lang'] });
  setInterval(sync, 100); warm();
})();

/* Glass touch on iPhone (user 23-12), like Apple's interactive glass: it swells under the finger, leans and stretches towards it,
   lights up where it is touched, and wobbles back when let go. A real spring, so a quick tap also bounces. Android keeps its own press. */
(() => {
  const GLASS = '.tabbar, .pl-btn, .profile-pill, .glass-actions button, .icon-btn, .scan-tools button, .back, .lg .a-chip, .lg .lg-bio, .lg .lg-help > *';
  const live = new Map(), calm = matchMedia('(prefers-reduced-motion: reduce)'), soft = (v, max) => max * Math.tanh(v / (max * 4)); let raf = 0, last = 0, held = null;
  const step = now => {
    const dt = Math.min(.032, (now - last) / 1000 || .016); last = now;
    for (const [el, s] of live) {
      let rest = true;
      for (const n of 2 * dt > .02 ? [dt / 2, dt / 2] : [dt]) for (const k of ['g', 'x', 'y']) { const p = s[k]; p.v += (420 * (p.to - p.at) - 12 * p.v) * n; p.at += p.v * n; }
      for (const k of ['g', 'x', 'y']) { const p = s[k]; if (Math.abs(p.to - p.at) > .002 || Math.abs(p.v) > .02) rest = false; }
      if (rest && !s.down) { el.style.scale = el.style.translate = ''; live.delete(el); continue; }
      const px = Math.abs(s.x.at) / el.offsetWidth, py = Math.abs(s.y.at) / el.offsetHeight; // pulled one way: longer that way, thinner the other
      el.style.scale = `${(1 + s.g.at + px - py * .5).toFixed(4)} ${(1 + s.g.at + py - px * .5).toFixed(4)}`; el.style.translate = `${s.x.at.toFixed(2)}px ${s.y.at.toFixed(2)}px`;
    }
    raf = live.size ? requestAnimationFrame(step) : 0;
  };
  const glow = (el, e) => { const r = el.getBoundingClientRect(), i = el.querySelector(':scope > .gl-glow'); if (!i) return; i.style.setProperty('--gx', (e.clientX - r.left) / r.width * 100 + '%'); i.style.setProperty('--gy', (e.clientY - r.top) / r.height * 100 + '%'); };
  // the tab capsule goes with the finger; letting go on another tab opens it
  const under = e => { const all = $$('button', tabbar); return all.reduce((a, b) => { const d = x => { const r = x.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - e.clientX); }; return d(b) < d(a) ? b : a; }); };
  const lens = e => { const b = under(e), r = tabbar.getBoundingClientRect(), k = r.width / tabbar.offsetWidth, w = b.offsetWidth, x = (e.clientX - r.left) / k - w / 2;
    $$('button', tabbar).forEach(q => q.classList.toggle('near', q === b)); tbInd.style.width = w + 'px'; tbInd.style.transform = `translateX(${Math.max(6, Math.min(tabbar.offsetWidth - w - 6, x))}px) scale(1.1, 1.16)`; return b; };
  const home = () => { const k = Object.keys(TABS).find(n => screens[n] === current), b = k && $(TABS[k], tabbar); if (b) { tbInd.style.width = b.offsetWidth + 'px'; tbInd.style.transform = `translateX(${b.offsetLeft}px)`; } };
  document.addEventListener('pointerdown', e => {
    const el = e.target.closest?.(GLASS); if (!el || held || device.dataset.os !== 'ios' || calm.matches) return;
    const s = live.get(el) || { g: { at: 0, v: 0 }, x: { at: 0, v: 0 }, y: { at: 0, v: 0 } }; s.down = true; s.g.to = Math.min(.18, 12 / el.offsetWidth); s.x.to = s.y.to = 0; live.set(el, s);
    held = { el, s, id: e.pointerId, x: e.clientX, y: e.clientY, tab: el === tabbar ? e.target.closest('button') : null };
    el.querySelector(':scope > .gl-glow')?.remove(); const i = document.createElement('i'); i.className = 'gl-glow'; i.setAttribute('aria-hidden', 'true'); el.append(i); glow(el, e); void i.offsetWidth; i.classList.add('on');
    if (el === tabbar) { tabbar.classList.add('held'); lens(e); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
  }, { capture: true, passive: true });
  document.addEventListener('pointermove', e => {
    if (!held || e.pointerId !== held.id) return; const { el, s } = held; s.x.to = soft(e.clientX - held.x, el === tabbar ? 5 : 8); s.y.to = soft(e.clientY - held.y, el === tabbar ? 5 : 8); glow(el, e); if (el === tabbar) lens(e);
  }, { capture: true, passive: true });
  const drop = e => {
    if (!held || e.pointerId !== held.id) return; const { el, s, tab } = held; held = null; s.down = false; s.g.to = s.x.to = s.y.to = 0; // a tap shorter than the swell still shows it
    if (s.g.at < .05) s.g.v += 1.6;
    const i = el.querySelector(':scope > .gl-glow'); if (i) { i.classList.remove('on'); setTimeout(() => i.remove(), 400); }
    if (el !== tabbar) return;
    const r = tabbar.getBoundingClientRect(), b = under(e), ok = e.type === 'pointerup' && e.clientY > r.top - 24 && e.clientY < r.bottom + 24;
    tabbar.classList.remove('held'); $$('.near', tabbar).forEach(q => q.classList.remove('near')); home();
    if (ok && b !== tab) b.click(); // same tab: the browser's own click does it
  };
  for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, drop, { capture: true, passive: true });
})();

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
  if (!net.off) loadList(); pTimer = setTimeout(() => { pDone(); toast(net.off ? 'لا يوجد اتصال. الرصيد من آخر تحديث.' : demo.srv === 'none' ? 'تعذر التحديث. الرصيد من آخر تحديث.' : 'آخر تحديث: الآن'); }, listMs(2400)); /* one full wave; the real app ends when the server answers */ };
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

/* Android's three buttons: the phone sends their height; it gets back whether the strip behind them is light */
window.navInset = px => document.documentElement.style.setProperty('--nav-h', px + 'px');
if (window.SabaNav) { let was; setInterval(() => { const light = +getComputedStyle(document.body).backgroundColor.match(/\d+/)[0] > 128; if (light !== was) SabaNav.lightStrip(was = light); }, 300); }

/* Idle lock (user 23-12): 2 minutes without a touch, or 1 minute in another app. A pop-up over the same page; biometrics start by themselves, the PIN is the fallback.
   shortcut: times are a proposal, the bank's security team sets the final ones. The real app must also lock its session on the server. */
const LOCK = { idle: 120000, warn: 20000, away: 60000 };
const lock = {
  v: '', last: Date.now(), left: 0, warned: false, timer: null,
  get on() { return !$('#lockWrap').hidden; },
  show(here, bio = quick.on('bio') && !bioStale()) { // here: the customer is in front of the phone. bio: only for those who turned it on (user 23-12, version 5)
    if (this.on || !flow.in) return;
    stack.cover(true); this.calm(); $('#toast').classList.remove('show'); document.activeElement?.blur();
    $('#lockBio').innerHTML = BIO.art; $('#lockBio').setAttribute('aria-label', BIO.login);
    $('#lockWrap .kp-bio').style.visibility = bio ? '' : 'hidden';
    $('#lockWrap').hidden = false; device.classList.add('locked');
    [...device.children].forEach(e => { e.inert = e.id !== 'lockWrap'; });
    this.mode(bio ? 'bio' : 'pin'); if (here) this.scan();
  },
  mode(m) { clearTimeout(this.timer); this.timer = null; $('#lockWrap').dataset.mode = m; this.v = ''; this.draw(); $('#lockErr').hidden = true; tries.paint();
    $('#lockBio').classList.remove('done'); $('#lockHint').textContent = BIO.scanning; },
  scan(touch) { // iPhone: Face ID needs only the person in front of it; Android: the tap on the icon stands in for the finger
    if (!this.on || $('#lockWrap').dataset.mode !== 'bio' || this.timer || (BIO !== BIO_SET.ios && !touch)) return;
    const stale = () => { if (!bioStale()) return false; $('#lockWrap .kp-bio').style.visibility = 'hidden'; this.mode('pin'); toast(BIO.changed); return true; }; if (stale()) return; // a finger or face added while the lock was showing
    this.timer = setTimeout(() => { if (stale()) return; if (demo.bio === 'fail') { buzz(false); this.mode('pin'); $('#lockErr').hidden = true; return toast(BIO.failed); } $('#lockBio').classList.add('done'); $('#lockHint').textContent = 'تم التحقق'; this.timer = setTimeout(() => this.open(), 550); }, touch ? 350 : 3000); // shortcut: the real app waits for the OS prompt's result, not a timer
  },
  open() { clearTimeout(this.timer); this.timer = null; slideOut($('#lockWrap')); $('#lockWrap').hidden = true; device.classList.remove('locked', 'veil'); [...device.children].forEach(e => { e.inert = false; }); this.calm(); },
  calm() { this.last = Date.now(); if (this.warned) { this.warned = false; $('#toast').classList.remove('show'); } },
  key(k) {
    if (k === 'bio') { this.mode('bio'); return this.scan(true); }
    if (tries.stop) return;
    if (this.v.length === 4 && k !== 'del') return; $('#lockErr').hidden = true;
    this.v = k === 'del' ? this.v.slice(0, -1) : this.v + k; this.draw();
    if (this.v.length < 4) return;
    setTimeout(() => {
      if (tries.check(this.v)) return this.open();
      $('#lockDots').classList.add('shake'); $('#lockErr').hidden = false;
      setTimeout(() => { $('#lockDots').classList.remove('shake'); this.v = ''; this.draw(); }, 450);
    }, 180);
  },
  draw() { $$('#lockDots span').forEach((s, i) => s.classList.toggle('filled', i < this.v.length)); }
};
pads.lock = lock;
setInterval(() => {
  if (!flow.in || lock.on || document.hidden) return;
  const idle = Date.now() - lock.last;
  if (idle >= LOCK.idle + LOCK.warn || idle < -5000) lock.show(); // below zero: the phone's clock was moved back
  else if (idle >= LOCK.idle && !lock.warned) { toast('ستُقفل محفظتك بعد 20 ثانية. المس الشاشة للاستمرار.'); clearTimeout(toastTimer); lock.warned = true; }
}, 1000);
['pointerdown', 'pointermove', 'wheel'].forEach(t => addEventListener(t, () => lock.on ? lock.scan() : lock.calm(), { capture: true, passive: true }));
addEventListener('keydown', e => {
  if (!lock.on) return lock.calm();
  if (e.key === 'Escape') return e.stopImmediatePropagation(); // the lock cannot be dismissed, nor the pop-up under it
  if ($('#lockWrap').dataset.mode === 'pin' && (/^\d$/.test(e.key) || e.key === 'Backspace')) { e.stopImmediatePropagation(); lock.key(e.key === 'Backspace' ? 'del' : e.key); }
}, true);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { lock.left = Date.now(); device.classList.add('veil'); if (loginPin.type === 'text') $('#loginEye').click(); return; } // balances, and an ID number or a PIN being typed, are covered at once
  device.classList.remove('veil');
  if (flow.in && !lock.on && (Date.now() - lock.left >= LOCK.away || Date.now() < lock.left)) lock.show(true); else if (lock.on) lock.scan(); else lock.calm();
});
$('#lockBio').addEventListener('click', () => lock.scan(true));
$$('.tries-forgot').forEach(b => b.addEventListener('click', () => { if (lock.on) lock.open(); dropSession(); go('forgot'); }));
$('#lockUsePin').addEventListener('click', () => lock.mode('pin'));
$('#lockOut').addEventListener('click', () => { lock.open(); dropSession(); signinReturning(); });
$('#testLock').addEventListener('click', () => { // review bar: the time-out in 4 seconds instead of 2 min 20 s; signs the sample customer in first if needed
  if (lock.on) return;
  if (!flow.in) { flow.after = null; closeSheet(); setMode('login'); go('home'); }
  toast('ستُقفل محفظتك بعد 20 ثانية. المس الشاشة للاستمرار.'); clearTimeout(toastTimer); clearTimeout(lock.test); lock.test = setTimeout(() => lock.show(true, true), 4000);
});

/* Safe input (23-12): typed text never runs as code, an amount has one meaning, Arabic digits work, Android's back button follows the page */
function esc(t) { return t.replace(/[&<>"']/g, c => `&#${c.charCodeAt()};`); }
// 1500, 1,500, 1,5, 1 500,50 and 1.234,50 are read; letters and amounts with two readings (1.500) give NaN, so the field shows its error
function parseAmt(s) {
  const t = s.replace(/\s/g, '');
  if (/^\d+([.,]\d{0,2})?$/.test(t)) return +t.replace(',', '.');
  if (/^\d{1,3}(,\d{3})+(\.\d{0,2})?$/.test(t)) return +t.replace(/,/g, '');
  if (/^\d{1,3}(\.\d{3})+,\d{1,2}$/.test(t)) return +t.replace(/\./g, '').replace(',', '.');
  return NaN;
}
console.assert(parseAmt('1,5') === 1.5 && parseAmt('1,500') === 1500 && parseAmt('1.234,50') === 1234.5 && parseAmt('1 500') === 1500 && ['', '1.500', '12abc', '1e3', '-5', '1,2,3'].every(x => !(parseAmt(x) > 0)), 'parseAmt()');
// Arabic and Persian digits become 0-9 before any field reads them
document.addEventListener('input', e => {
  const el = e.target; if (!el.matches('input[inputmode], #f_to') || !/[٠-٩۰-۹٫٬]/.test(el.value)) return;
  const at = el.selectionStart;
  el.value = el.value.replace(/[٠-٩۰-۹]/g, d => d.charCodeAt() & 15).replace(/٫/g, '.').replace(/٬/g, ','); el.setSelectionRange(at, at);
}, true);
// balance under the account field, for the account now chosen
function showBal() {
  const on = $('#fBal').getAttribute('aria-pressed') === 'true';
  $('#fBalTxt').innerHTML = 'الرصيد: <bdi dir="ltr">' + (on ? ($('#fFrom').value === 'USD' ? BAL.USD.toFixed(2) + ' USD' : fmt(BAL.DJF) + ' DJF') : DOTS) + '</bdi>';
}
// Android back button: needs @capacitor/app in the native project; does nothing in the browser
function androidBack() {
  if (lock.on) return Capacitor.Plugins.App.minimizeApp();
  if (loader.on) return; // waiting for the server: back does nothing
  if (!$('#tour').hidden) return tour.end();
  if (!$('#sheetWrap').hidden) return $('#rcBack') ? $('#rcBack').click() : closeSheet();
  const b = backBtn(); b ? b.click() : Capacitor.Plugins.App.minimizeApp();
}
const backBtn = () => $$('button.back', current).find(x => x.getClientRects().length && getComputedStyle(x).visibility !== 'hidden');
window.Capacitor?.Plugins?.App?.addListener('backButton', androidBack);

/* iPhone: swipe from the screen's edge to go back (user 23-12). The right edge in Arabic, the left one in French and English. The page follows the finger over the
   page it returns to; let go early and it returns to its place. It ends in a press on the page's own back button, so both always do the same. Android's swipe is the system's (androidBack) */
(() => {
  const EDGE = 26; let s = null;
  // the page the back button leads to; none when it only steps back inside the same page
  const target = b => screens[b.dataset.go ? (b.dataset.go === 'home' && flow.guest ? 'signin' : b.dataset.go)
    : { formBack: 'home', brBack: 'store', forgotBack: quick.on('pin') ? 'unlock' : 'signin', otpBack: flow.mode === 'unfreeze' ? 'home' : flow.mode === 'change' ? 'profile' : flow.mode === 'reset' ? 'forgot' : 'signin', regBack: reg.redo ? 'profile' : reg.step > 1 ? '' : 'signin' }[b.id]];
  const start = (x, y, t) => {
    if (s || BIO !== BIO_SET.ios || lock.on || loader.on || !$('#tour').hidden) return;
    const r = device.getBoundingClientRect(), from = dirX() < 0 ? r.right - x : x - r.left; if (from < 0 || from > EDGE * r.width / device.offsetWidth) return;
    if (flow.sending) return; const sheetUp = !$('#sheetWrap').hidden, b = sheetUp ? null : backBtn(); if (!sheetUp && !b) return;
    s = { x, y, t, b, k: r.width / device.offsetWidth, page: current, under: b && target(b), on: false, d: 0, v: 0 };
  };
  const put = (d, w = s.page.offsetWidth) => { const g = dirX(); if (!s.under) return; s.page.style.transform = `translateX(${g * d}px)`; s.under.style.transform = `translateX(${g * -.25 * (w - d)}px)`; };
  const move = (x, y, t, e) => {
    if (!s) return; const d = (x - s.x) * dirX() / s.k, up = Math.abs(y - s.y) / s.k;
    if (!s.on) {
      if (up > 10 && up > d) { s = null; return; } if (d < 8) return;
      s.on = true; document.activeElement?.blur(); if (s.under) { device.classList.add('swiping'); s.page.classList.add('sw-top'); s.under.classList.add('sw-under'); }
    }
    e.preventDefault(); e.stopPropagation(); s.v = (d - s.d) / Math.max(1, t - s.t); s.t = t; s.d = Math.max(0, d); put(s.d);
  };
  const end = cancel => {
    if (!s) return; const q = s, w = q.page.offsetWidth, go = q.on && !cancel && (q.v > .5 || (q.d > w / 2 && q.v > -.2));
    const act = () => !go ? 0 : q.b ? q.b.click() : $('#rcBack') ? $('#rcBack').click() : closeSheet();
    if (!q.on || !q.under) { s = null; return act(); }
    device.classList.add('sw-rest'); put(go ? w : 0);
    setTimeout(() => { // the pages are in place: the real change happens without a second motion
      device.classList.add('sw-still'); act();
      for (const p of [q.page, q.under]) { p.style.transform = ''; p.classList.remove('sw-top', 'sw-under', 'leaving'); }
      device.classList.remove('swiping', 'sw-rest'); s = null; device.offsetWidth; device.classList.remove('sw-still');
    }, 240);
  };
  const free = f => (...a) => { if (!device.classList.contains('sw-rest')) f(...a); };
  const T = { capture: true, passive: false }, one = f => free(e => f(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp, e));
  device.addEventListener('touchstart', free(e => e.touches.length > 1 ? end(true) : start(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp)), { capture: true, passive: true });
  device.addEventListener('touchmove', one(move), T); device.addEventListener('touchend', free(() => end())); device.addEventListener('touchcancel', free(() => end(true)));
  let mouse = false; // the same with a mouse, for the browser preview
  device.addEventListener('mousedown', free(e => { mouse = true; start(e.clientX, e.clientY, e.timeStamp); }), true);
  addEventListener('mousemove', free(e => { if (mouse) move(e.clientX, e.clientY, e.timeStamp, e); }), T); addEventListener('mouseup', free(() => { if (mouse) { mouse = false; end(); } }));
})();

/* The gold line around the control in use is for a real keyboard or a switch device: it comes with Tab or the arrows and goes with the first touch */
addEventListener('keydown', e => { if (/^(Tab|Arrow)/.test(e.key)) document.documentElement.classList.add('keys'); }, true);
addEventListener('pointerdown', () => document.documentElement.classList.remove('keys'), true);

/* The keyboard (user 23-12): the app ends where the keyboard starts, so the button sits right above it; the page itself never moves, only what is inside it.
   The phone may send the height as it starts to move (kbInset); otherwise it is read from the visible area */
(() => {
  if (!document.documentElement.classList.contains('app')) return;
  const vv = visualViewport, fields = 'input:not([type=checkbox], [type=file], [type=date]), textarea'; let sent = null, full = innerHeight, wide = innerWidth, on = false;
  // the field in use is whole, with its error, between the title and the button
  const reveal = () => {
    const e = document.activeElement; if (!on || !e?.matches(fields)) return;
    let sc = e.parentElement; while (sc && sc !== device && !(/auto|scroll/.test(getComputedStyle(sc).overflowY) && sc.scrollHeight > sc.clientHeight + 1)) sc = sc.parentElement; if (!sc || sc === device) return;
    const f = (e.closest('.f, .fx-side, .a-phone, .f-box') || e).getBoundingClientRect(), r = sc.getBoundingClientRect(), bar = $(':scope > .bar', sc), btn = $$('.btn.primary, .lg-act', sc).find(x => getComputedStyle(x).position === 'sticky');
    const top = Math.max(r.top, bar ? bar.getBoundingClientRect().bottom - 20 : 0) + 8, end = Math.min(r.bottom, btn ? btn.getBoundingClientRect().top : 1e5) - 12;
    if (f.bottom > end) sc.scrollTop += Math.min(f.bottom - end, f.top - top); else if (f.top < top) sc.scrollTop -= top - f.top;
  };
  const sync = () => {
    if (innerWidth !== wide) { wide = innerWidth; full = innerHeight; } full = Math.max(full, innerHeight);
    const over = Math.round(sent ?? innerHeight - vv.height * vv.scale), kb = over > 120 ? over : 0, was = on; on = kb > 0 || (full - innerHeight > 120 && !!document.activeElement?.matches(fields)); // the second case: the phone made the page itself shorter
    document.documentElement.style.setProperty('--kb', kb + 'px'); device.classList.toggle('kb', on); tabbar.classList.toggle('kb-off', on);
    if (on) { setTimeout(reveal, was ? 0 : 270); if (!was && current === screens.chat) setTimeout(() => { $('#msgs').scrollTop = 1e6; }, 270); }
  };
  window.kbInset = px => { sent = px; sync(); };
  const still = () => { if (scrollX || scrollY || vv.offsetTop) scrollTo(0, 0); }; // the phone tries to push the whole page up: it goes straight back
  vv.addEventListener('resize', () => { sync(); still(); }); vv.addEventListener('scroll', still); addEventListener('scroll', still); addEventListener('resize', sync);
  document.addEventListener('focusin', () => setTimeout(() => { still(); reveal(); }, 30)); document.addEventListener('input', () => requestAnimationFrame(reveal));
  document.addEventListener('click', e => { if (on && !e.target.closest('input, textarea, select, label, button, a')) document.activeElement?.blur(); }); // a tap beside the field closes it
})();

/* Review page only: devices by use, StatCounter Djibouti (Samsung, Xiaomi, Apple) and Counterpoint 2026. [name, os, width, height, three buttons], sizes in dp / pt.
   Newest models checked 23-12-2026. Android sizes = the panel at its usual density (1.5K panels: pixels / 3); a customer's "screen zoom" setting changes them */
const DEVICES = {
  'Samsung': [['Galaxy S24 / S25 / S26 Ultra', 'android', 384, 832], ['Galaxy S24 / S25 / S26 / S26 FE', 'android', 360, 780], ['Galaxy A57 / A37 / A17 / A16', 'android', 384, 832], ['Galaxy A27 / A07 / A06', 'android', 384, 853]],
  'Xiaomi': [['Xiaomi 18 Pro Max', 'android', 403, 875], ['Xiaomi 17T Pro', 'android', 427, 924], ['Redmi Note 17 / 15 / 14', 'android', 393, 873], ['Redmi A / C', 'android', 360, 800]],
  'Honor': [['Honor Magic9 Pro Max', 'android', 440, 956], ['Honor 600 Pro', 'android', 421, 909], ['Honor X9d', 'android', 400, 880], ['Honor 400', 'android', 361, 782]],
  'Oppo · OnePlus · Realme · Vivo': [['Oppo Find X10 Pro Max, OnePlus 16, Realme 16 Pro', 'android', 424, 924], ['Vivo X500 Pro', 'android', 405, 887], ['Oppo Reno 15', 'android', 359, 789], ['Oppo A6 Pro / Reno 15F', 'android', 360, 791]],
  'Google · Huawei · Tecno · Infinix · others': [['Pixel 11 Pro', 'android', 410, 914], ['Pixel 11 Pro XL', 'android', 448, 997], ['Huawei Mate 90 Pro', 'android', 427, 944], ['Tecno Camon 50 Pro, Infinix Note 60 Pro', 'android', 403, 881], ['Infinix Hot 70', 'android', 360, 788], ['Motorola Moto G87', 'android', 424, 924], ['Small, old Android', 'android', 360, 640]],
  'iPhone': [['iPhone 18 Pro / 17 / 17 Pro / 16 Pro', 'ios', 402, 874], ['iPhone 18 Pro Max / 17 Pro Max / 16 Pro Max', 'ios', 440, 956], ['iPhone Air', 'ios', 420, 912], ['iPhone 17e / 16e / 14 / 13 / 12', 'ios', 390, 844], ['iPhone 16 / 15 / 14 Pro', 'ios', 393, 852], ['iPhone 16 Plus / 15 Plus', 'ios', 430, 932], ['iPhone 11 / XR', 'ios', 414, 896], ['iPhone 13 mini / X / XS', 'ios', 375, 812], ['iPhone SE', 'ios', 375, 667]],
  'Foldable, passport shape': [['Galaxy Z Fold8, closed', 'android', 416, 657], ['Galaxy Z Fold8, open', 'android', 932, 704], ['iPhone Duo, closed', 'ios', 466, 678], ['iPhone Duo, open', 'ios', 890, 626]],
  'Foldable, book shape': [['Galaxy Z Fold8 Ultra / Fold7, closed', 'android', 411, 960], ['Galaxy Z Fold8 Ultra / Fold7, open', 'android', 750, 832], ['Honor Magic V6 / V5, open', 'android', 724, 784], ['Oppo Find N6, closed', 'android', 380, 872], ['Oppo Find N6, open', 'android', 749, 827], ['Xiaomi Mix Fold 4, closed', 'android', 393, 916], ['Xiaomi Mix Fold 4, open', 'android', 741, 829]],
  'Foldable, flip': [['Galaxy Z Flip8 / Flip7', 'android', 411, 960], ['Motorola Razr 70 Ultra', 'android', 412, 1008]],
  'Tablet (same layout as an open foldable)': [['iPad 11" (A16) / 10th gen', 'ios', 820, 1180], ['iPad mini', 'ios', 744, 1133], ['iPad Air / Pro 13"', 'ios', 1024, 1366], ['iPad 11", landscape', 'ios', 1180, 820], ['Galaxy Tab A9+ / A11+', 'android', 800, 1280]]
};
if (!document.documentElement.classList.contains('app')) {
  const pick = $('#devPick'), box = $('#dev'), fr = $('iframe', box), nav = $('.dev-nav', box), all = Object.values(DEVICES).flat(), navBtn = $('#navToggle'); let on = null;
  const keys = () => on[1] === 'android' && localStorage.getItem('sw-navkeys') === '1'; // Android: three buttons, or the gesture bar
  const bar = () => { navBtn.hidden = !on || on[1] !== 'android'; if (!on) return; nav.hidden = on[0] === 'iPhone SE'; nav.classList.toggle('pill', !keys()); navBtn.textContent = keys() ? '◀ ● ■ Buttons' : '▬ Gestures'; };
  pick.innerHTML = '<option value="">Design frame · 390 × 844</option>' + Object.entries(DEVICES).map(([g, l]) => `<optgroup label="${g.replace(/"/g, '&quot;')}">${l.map(d => `<option value="${all.indexOf(d)}">${d[0]} · ${d[2]} × ${d[3]}</option>`).join('')}</optgroup>`).join('');
  const fit = () => { if (!on) return; const top = $('.review-bar').offsetHeight + 42, k = Math.min(1, (innerWidth - 40) / on[2], Math.max(320, innerHeight - top - 24) / on[3]);
    box.style.cssText = `width:${on[2]}px;height:${on[3]}px;transform:scale(${k});margin:0 ${(k - 1) * on[2] / 2}px ${(k - 1) * on[3]}px`; };
  const set = i => { on = all[i] || null; localStorage.setItem('sw-dev', on ? i : ''); pick.value = on ? i : ''; box.hidden = !on; device.hidden = !!on; bar(); if (!on) { fr.removeAttribute('src'); return; }
    localStorage.setItem('sw-os', on[1]); applyBio(); box.classList.toggle('sq', on[2] >= 600 || on[3] <= 700); fit(); fr.src = 'index.html?app=1&d=' + i; };
  const sync = () => { const d = fr.contentDocument; ['themeToggle', 'netToggle', 'osToggle'].forEach(id => { $('#' + id).textContent = d.getElementById(id).textContent; }); $('#jump').value = d.getElementById('jump').value; };
  fr.addEventListener('load', () => { if (!on) return; fr.contentDocument.documentElement.classList.add('dev-on'); fr.contentWindow.navInset(keys() ? 48 : 0); sync(); });
  navBtn.addEventListener('click', () => { localStorage.setItem('sw-navkeys', keys() ? '0' : '1'); bar(); fr.contentWindow.navInset(keys() ? 48 : 0); });
  setInterval(() => { if (on && fr.contentDocument?.readyState === 'complete' && fr.contentDocument.getElementById('jump')) sync(); }, 500);
  // the buttons of the bar work on the framed app: same button, inside the frame
  const send = (e, type) => { const id = e.target.closest('button, select')?.id; if (!on || !id || id === 'devPick' || id === 'navToggle') return; e.stopPropagation(); const t = fr.contentDocument.getElementById(id); if (type === 'change') t.value = e.target.value; t.dispatchEvent(new Event(type, { bubbles: true })); };
  $('.review-bar').addEventListener('click', e => send(e, 'click'), true); $('.review-bar').addEventListener('change', e => send(e, 'change'), true);
  pick.addEventListener('change', () => set(pick.value)); addEventListener('resize', fit); if (localStorage.getItem('sw-dev')) set(localStorage.getItem('sw-dev'));
}
