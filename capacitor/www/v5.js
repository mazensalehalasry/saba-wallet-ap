// Version 5 additions (approved by the user 23-12). Loaded after app.js, which calls these at the right moments.
// Demo only: results, permissions and codes are simulated. The bank's server decides them in the real app; its fees, limits and conditions are never written here.
const store5 = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set(k, v) { localStorage.setItem(k, JSON.stringify(v)); } };
const mainAcc = '<bdi dir="ltr">77 •• •• 12</bdi>', deny = t => `<p class="fine">${t}</p>`;
const nowTime = () => { const d = new Date(); return `اليوم، ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const sheetHead = (ic, t, p = '', cls = '') => `<div class="sheet-ic ${cls}">${icon(ic)}</div><h2 id="sheetTitle">${t}</h2>${p ? `<p>${p}</p>` : ''}`;
const act = (id, t, cls = 'primary', ic = '') => `<button class="btn ${cls}" type="button" id="${id}">${ic ? icon(ic) : ''}${t}</button>`;
const shut = (t = 'إلغاء') => `<button class="btn ghost" type="button" data-sheet="close">${t}</button>`;
const onSheet = (id, f) => $('#' + id)?.addEventListener('click', f);
const callUs = `<a class="btn secondary" href="tel:6666">${icon('phone')}اتصل بالدعم</a>`;

/* ---------- sound and touch: one soft tap for success, a double one for failure ---------- */
function buzz(good) {
  if (localStorage.getItem('sw-fx') === '0') return; const H = window.Capacitor?.Plugins?.Haptics;
  if (H?.notification) H.notification({ type: good ? 'SUCCESS' : 'ERROR' }).catch(() => {}); else navigator.vibrate?.(good ? 30 : [50, 60, 50]);
}
$('#setFx').checked = localStorage.getItem('sw-fx') !== '0';
$('#setFx').addEventListener('change', e => { localStorage.setItem('sw-fx', e.target.checked ? '1' : '0'); if (e.target.checked) buzz(true); });

/* ---------- the loader (user 23-12): the logo's bills, up and waving, over a dark layer, while the server lets the customer in. Payments wait in their sheet, lists in grey rows, small buttons in the button ---------- */
var SLOW = { enter: [8000, 20000], pay: [10000, 30000], list: 10000, answer: 12000 }; // ms, proposed by the designer (user 23-12): tell the customer, then stop. The bank confirms them. answer: when the demo's slow server answers
var loader = { ms: 1800, on: false, el: document.createElement('div'), // shortcut: a fixed time; the real app ends it when the server answers (NATIVE.md)
  still(v) { [...device.children].forEach(e => { if (e !== this.el && e.id !== 'lockWrap') e.inert = v; }); },
  run(then) { if (this.on) return; this.on = true; document.activeElement?.blur(); clearTimeout(this.gone);
    this.el.innerHTML = `${RC_BILLS}<span class="load-t" role="status">جارٍ التحميل</span>`; this.el.hidden = false; this.el.offsetWidth; this.el.classList.add('on'); this.still(true);
    const none = demo.srv === 'none', late = setTimeout(() => { const t = $('.load-t', this.el); t.textContent = 'يستغرق وقتاً أطول من المعتاد.'; t.classList.add('late'); }, SLOW.enter[0]);
    setTimeout(() => { clearTimeout(late); this.on = false; if (!lock.on) this.still(false); this.el.classList.remove('on'); this.gone = setTimeout(() => { this.el.hidden = true; }, 150); none ? this.fail(then) : then(); },
      none ? SLOW.enter[1] : demo.srv === 'slow' ? SLOW.answer : this.ms); },
  fail(then) { if (current === screens.otp) otp.reset(); if (current === screens.unlock) unlock.reset(); // closing leaves an empty code, not a stuck one
    sheet(`${sheetHead('wifi-off', 'تعذر الاتصال', 'لم نتمكن من الاتصال بمحفظة سبأ الآن. حاول مرة أخرى بعد قليل.', 'err')}${act('ldAgain', 'حاول مرة أخرى')}${shut('إغلاق')}`);
    onSheet('ldAgain', () => { closeSheet(); this.run(then); }); } };
loader.el.className = 'load'; loader.el.hidden = true; device.append(loader.el);
addEventListener('keydown', e => { if (loader.on) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

/* ---------- the result of an operation: done, failed, waiting, or never sent ---------- */
$('#demoSrv').addEventListener('change', e => { demo.srv = e.target.value; });
$('#demoPay').addEventListener('change', e => { demo.pay = e.target.value; }); $('#demoBio').addEventListener('change', e => { demo.bio = e.target.value; });
const outcome = s => { const n = (s.to || '').replace(/\D/g, ''); return n === '77000001' ? 'failed' : n === '77000002' ? 'pending' : demo.pay; }; // two sample numbers, for the app on a phone
const newRef = () => String(Math.floor(1e7 + Math.random() * 9e7));
function submit() { // one number per operation, from the confirmation on: a retry sends the same one, so the money can never leave twice
  const s = form.sum; if (!s) { flow.sending = false; return; } if (s.busy) return; if (form.ask) s.ask = form.ask; s.busy = true; s.ref ||= newRef();
  if (net.off) { s.busy = flow.sending = false; return result('unsent'); }
  flow.sending = true; const how = outcome(s);
  sheet(`<div class="wait" role="status"><div class="wait-art">${RC_BILLS}</div><h2 id="sheetTitle">نرسل العملية…</h2><p>لا تغلق التطبيق.</p></div>`);
  const none = demo.srv === 'none', late = setTimeout(() => { const w = $('#sheet .wait'); if (!w) return; $('h2', w).textContent = 'ما زلنا ننتظر التأكيد'; $('p', w).textContent = 'لا تُعد الدفع، ولا تغلق التطبيق.'; }, SLOW.pay[0]);
  setTimeout(() => { s.busy = false; clearTimeout(late);
    const r = none || (net.off && how === 'ok') ? 'pending' : how; // the connection went while sending: nobody knows yet, so it is never shown as done
    if (form.sum !== s) { // signed out meanwhile: the operation keeps its own record, and no page opens
      record(s, r === 'ok' || r === 'pending' ? r : 'failed'); if (r === 'pending') settle(s); else notify('ops', r === 'ok' ? [s.row[4], 'تأكدت عمليتك', `تم تنفيذ العملية بمبلغ ${s.amount}.`] : ['error', 'لم تتم العملية', 'لم يُخصم أي مبلغ من حسابك.'], HIST.indexOf(s.row)); return; }
    flow.sending = false;
    if (r === 'ok') { receipt(); record(s, 'ok'); buzz(true); } else result(r);
  }, none ? SLOW.pay[1] : demo.srv === 'slow' ? SLOW.answer : how === 'pending' ? 2600 : 1600);
}
const RESULT = {
  failed: ['error', 'لم تتم العملية', 'لم يُخصم أي مبلغ من حسابك. حاول مرة أخرى، أو اتصل بالدعم إذا تكرر ذلك.', 'err'],
  service: ['warning', 'الخدمة متوقفة مؤقتاً', 'لم تُنفّذ العملية ولم يُخصم أي مبلغ. بياناتك محفوظة، حاول بعد قليل.', 'warn'],
  limit: ['warning', 'تجاوزت حد التحويل', 'لم تُنفّذ العملية ولم يُخصم أي مبلغ. اختر مبلغاً أقل، أو راجع حدودك من حسابي.', 'warn'],
  pending: ['clock', 'العملية قيد التأكيد', 'لم يصلنا التأكيد بعد. لا تُعد الدفع، وسنبلغك بالنتيجة.', 'warn'],
  unsent: ['wifi-off', 'لم تُرسل العملية', 'لا يوجد اتصال بالإنترنت. لم يُخصم أي مبلغ، وبياناتك محفوظة.', 'warn'] };
function result(kind) {
  const s = form.sum, [ic, t, p, cls] = RESULT[kind], back = s.form === 'store' ? 'brand' : 'svcform';
  if (kind !== 'unsent') record(s, kind === 'pending' ? 'pending' : 'failed'); if (kind !== 'pending') buzz(false);
  const again = kind === 'failed' || kind === 'service' ? act('resAgain', 'حاول مرة أخرى') : kind === 'unsent' ? act('resAgain', 'أرسل الآن') : kind === 'limit' ? act('resBack', 'تعديل المبلغ') : act('resHist', 'متابعة الحالة من السجل');
  sheet(`<div class="res ${cls} ${kind}"><div class="res-art">${RC_BILLS}<span>${icon(ic)}</span></div><h2 id="sheetTitle">${t}</h2><p>${p}</p>
    <dl class="sum">${s.amount ? `<div><dt>المبلغ</dt><dd dir="ltr">${s.amount}</dd></div>` : ''}<div><dt>رقم العملية</dt><dd dir="ltr">${s.ref}</dd></div></dl></div>
    ${again}${kind === 'pending' ? shut('إغلاق') : shut('رجوع إلى البيانات')}`);
  if (kind === 'pending') { flow.done = true; settle(s); } else flow.after = () => go(back); // never back onto the typed PIN
  onSheet('resAgain', () => { if (kind === 'unsent' && net.off) return toast('ما زال الاتصال غير متوفر.'); flow.after = null; submit(); });
  onSheet('resBack', closeSheet); onSheet('resHist', () => { flow.done = false; closeSheet(); showOp(HIST.indexOf(s.row)); });
}
function settle(s) { setTimeout(() => { if (s.row?.status !== 'pending') return; if (form.sum === s && !$('#sheetWrap').hidden && $('#sheet .res.pending')) { receipt(); buzz(true); } record(s, 'ok'); // shortcut: the real answer comes from the server, this one after 12 seconds
  notify('ops', [s.row[4], 'تأكدت عمليتك', `تم تنفيذ العملية بمبلغ ${s.amount}.`], HIST.indexOf(s.row)); if (s.card) { NOTIF[0][6] = s.card; NOTIF[0][7] = !s.info.length; } }, 12000); }

/* ---------- history: every operation has a number and a state ---------- */
const ROW_IC = { pay: 'sabapay', merchant: 'sabapay', bill: 'bills', dju: 'bills', zakat: 'bills', airtime: 'airtime', store: 'store', 'cash-bank': 'cash-withdraw', 'cash-agent': 'cash-withdraw', 'voucher-issue': 'atm', 'dmoney-in': 'wallet-in', between: 'between-accounts' };
function record(s, status) {
  if (!s.amt) return; const into = s.form === 'dmoney-in';
  if (!s.row) {
    const local = s.form === 'wallet' && s.to.replace(/\D/g, '');
    s.row = [local ? `تحويل إلى ${s.name}` : SHOP_FORMS.includes(s.form) ? `سبأ باي · ${s.name}` : s.brand || s.title || s.service, nowTime(), `${into ? '+' : '−'}${s.amount}`, into ? 'pos' : 'neg', ROW_IC[s.form] || 'transfer', ...(local ? [local] : [])]; s.row.ref = s.ref; s.row.code = SHOP_FORMS.includes(s.form) && s.to; s.row.product = s.product; s.row.hold = into ? null : [s.cur, s.amt];
    HIST.unshift(s.row); NOTIF.forEach(n => { if (n[5] != null) n[5]++; });
  }
  if (status === 'ok' && s.row.status !== 'ok') { addBal(s.cur, into ? s.amt : -s.amt); if (s.get) { const [v, c] = s.get.split(' '); addBal(c, parseAmt(v)); } }
  if (status === 'ok') { s.row.codes = codesOf(s); s.row.card = s.card; s.row.sent = !!(s.card && s.info.length); }
  if (status !== 'failed' && s.ask && NOTIF.includes(s.ask)) { NOTIF.splice(NOTIF.indexOf(s.ask), 1); drawNotif(); } // a request is paid once
  s.row.status = status; drawHist();
}
function addBal(cur, v) { BAL[cur] = Math.round((BAL[cur] + v) * 100) / 100; const b = $(`#stack [data-cur="${cur}"] [data-amt]`); b.dataset.amt = cur === 'USD' ? BAL.USD.toFixed(2) : fmt(BAL.DJF); stack.cover($('#stack .eye').classList.contains('off')); }

/* ---------- on the receipt: keep the person or the contract, report a problem ---------- */
const plain = v => String(v).replace(/\D/g, ''), saved = num => FAVS.some(p => plain(p[1]) === plain(num));
const saveFavs = () => store5.set('sw-favs', FAVS);
{ const f = store5.get('sw-favs', null); if (f) FAVS.splice(0, 99, ...f); }
function receiptExtras(s) {
  const person = s.form === 'wallet', first = PERSON_FORMS.includes(s.form) && s.form !== 'dmoney-in' && !localStorage.getItem('sw-first'); if (first) localStorage.setItem('sw-first', '1');
  const bill = s.form === 'bill' && s.fields.find(f => f[0] === 'f_bill')?.[1], node = form.trail?.at(-1).id;
  return `${first ? `<p class="rc-first">${icon('star')}<span>مبروك، هذا أول تحويل لك من محفظة سبأ.</span></p>` : ''}
    <div class="rc-links">${person && !saved(s.to) ? `<button type="button" class="link" data-savefav="${esc(s.to)}">${icon('heart')}<span>احفظ المستفيد</span></button>` : ''}
    ${bill && !bills(node).some(b => b.no === bill) ? `<button type="button" class="link" data-savebill="${esc(bill)}" data-node="${node}">${icon('bills')}<span>احفظ رقم العقد</span></button>` : ''}
    ${s.amt ? reportLink(s.ref) : ''}</div>`;
}
const reportLink = ref => { const h = HIST.find(x => x.ref === ref); return h?.report ? `<span class="rc-rep">${icon('info')}<span>بلاغ قيد المراجعة</span> <bdi dir="ltr">${h.report}</bdi></span>` : `<button type="button" class="link" data-report="${ref}">${icon('warning')}<span>أبلغ عن مشكلة</span></button>`; };
$('#sheetWrap').addEventListener('click', e => {
  const f = e.target.closest('[data-savefav]'), b = e.target.closest('[data-savebill]'), r = e.target.closest('[data-report]');
  if (f) { const num = f.dataset.savefav; FAVS.unshift([nameOf(num), plain(num).replace(/(\d{2})(?=\d)/g, '$1 ')]); saveFavs(); f.remove(); toast('حُفظ المستفيد في المفضلة.'); }
  if (b) saveBill(b.dataset.node, b.dataset.savebill, b);
  if (r) report(r.dataset.report);
});
const REASONS = ['رقم غلط', 'مبلغ غلط', 'لم يصل المبلغ', 'لا أعرف هذه العملية'];
function report(ref) {
  let why = -1; const draft = store5.get('sw-report', null);
  sheet(`<h2 id="sheetTitle">الإبلاغ عن مشكلة</h2><p class="muted center">رقم العملية <bdi dir="ltr">${ref}</bdi></p>
    <div class="choices" id="rpWhy" role="radiogroup" aria-label="ما المشكلة؟">${REASONS.map((t, i) => `<button type="button" role="radio" aria-checked="false" data-i="${i}">${t}</button>`).join('')}</div>
    <div class="f rp-note"><label for="rpNote">ملاحظة (اختياري)</label><div class="f-box">${icon('edit')}<input id="rpNote" maxlength="120" dir="auto" placeholder=" " autocomplete="off"></div></div>
    ${act('rpSend', 'إرسال البلاغ')}${shut()}`);
  $('#rpSend').disabled = true;
  const pick = i => { why = i; $$('#rpWhy button').forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-checked', k === i); }); $('#rpSend').disabled = false; };
  if (draft?.ref === ref) { pick(draft.why); $('#rpNote').value = draft.note; }
  $('#rpWhy').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) pick(+b.dataset.i); });
  onSheet('rpSend', () => {
    if (net.off) { store5.set('sw-report', { ref, why, note: $('#rpNote').value }); sheet(`${sheetHead('wifi-off', 'لم يُرسل البلاغ', 'لا يوجد اتصال بالإنترنت. حفظنا بلاغك في هاتفك.', 'warn')}${act('rpAgain', 'إعادة الإرسال')}${callUs}${shut('إغلاق')}`); return onSheet('rpAgain', () => net.off ? toast('ما زال الاتصال غير متوفر.') : report(ref)); }
    localStorage.removeItem('sw-report'); const no = 'R-' + String(Math.floor(1e5 + Math.random() * 9e5)), h = HIST.find(x => x.ref === ref); if (h) h.report = no; drawHist();
    sheet(`${sheetHead('check-circle', 'وصل بلاغك', 'سيراجعه فريق البنك ويتواصل معك. شروط المعالجة ومدتها يحددها البنك.')}
      <dl class="sum"><div><dt>رقم البلاغ (تجريبي)</dt><dd dir="ltr">${no}</dd></div><div><dt>السبب</dt><dd>${REASONS[why]}</dd></div></dl>
      ${why === 3 && !frozen() ? `<p class="note">${icon('warning')}<span>إذا لم تكن أنت من نفّذ العملية، فأوقف محفظتك الآن.</span></p>${act('rpStop', 'إيقاف المحفظة', 'primary', 'lock')}${shut('إغلاق')}` : `<button class="btn primary" type="button" data-sheet="close">حسناً</button>`}`);
    onSheet('rpStop', () => freeze());
  });
}

/* ---------- stop the wallet: easy to stop, harder to start again ---------- */
const frozen = () => localStorage.getItem('sw-frozen') === '1';
function drawFrozen() { $('#frozenBar').hidden = !frozen(); $('#freezeRow span').textContent = frozen() ? 'إعادة تشغيل المحفظة' : 'إيقاف المحفظة مؤقتاً'; }
const frozenTell = () => sheet(`${sheetHead('lock', 'محفظتك موقوفة', 'الدفع والتحويل والسحب متوقفة. رصيدك وسجل عملياتك ظاهران كالمعتاد.')}${act('fzOn', 'إعادة التشغيل')}${callUs}${shut('إغلاق')}`);
function freeze(guest) {
  if (frozen() && !guest) return frozenTell();
  sheet(`${sheetHead('lock', 'إيقاف المحفظة مؤقتاً', 'استخدمه إذا ضاع هاتفك أو شككت في عملية.')}
    <ul><li>${icon('close')}<span>يتوقف الدفع والتحويل والسحب فوراً.</span></li><li>${icon('check')}<span>يبقى رصيدك وسجل عملياتك كما هما.</span></li><li>${icon('info')}<span>إعادة التشغيل تحتاج رمزك السري ورمز تأكيد.</span></li></ul>
    ${guest ? `<div class="fields"><div class="f" data-f="ph"><label for="fzPhone">رقم الهاتف</label><div class="f-box">${icon('phone')}<input id="fzPhone" inputmode="numeric" dir="ltr" maxlength="11" placeholder=" " autocomplete="tel-national"></div><p class="f-err">${icon('error')}<span>أدخل 8 أرقام تبدأ بـ 77.</span></p></div>
      <div class="f" data-f="id"><label for="fzId">رقم الهوية</label><div class="f-box">${icon('id-card')}<input id="fzId" dir="ltr" placeholder=" " autocomplete="off"></div><p class="f-err">${icon('error')}<span>أدخل رقم هويتك.</span></p></div></div>` : ''}
    ${act('fzGo', 'إيقاف المحفظة')}${shut()}`);
  onSheet('fzGo', () => {
    if (guest && !check($('#sheet'), { ph: () => /^77\d{6}$/.test(plain($('#fzPhone').value)), id: () => $('#fzId').value.trim().length >= 4 })) return;
    if (net.off) return sheet(`${sheetHead('wifi-off', 'لم تتوقف المحفظة', 'لا يوجد اتصال بالإنترنت. اتصل بالدعم الآن لإيقافها.', 'err')}${callUs.replace('secondary', 'primary')}${shut('إغلاق')}`);
    if (guest && (plain($('#fzPhone').value) !== DEMO_WALLET || $('#fzId').value.trim() === '0000')) return noMatch();
    localStorage.setItem('sw-frozen', '1'); drawFrozen(); notify('sec', ['lock', 'توقفت محفظتك', 'الدفع والتحويل والسحب متوقفة حتى تعيد تشغيلها.']);
    sheet(`${sheetHead('shield-check', 'توقفت محفظتك', 'لا يمكن لأحد الدفع أو التحويل أو السحب منها الآن.')}<button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
  });
}
const noMatch = () => sheet(`${sheetHead('error', 'البيانات غير مطابقة', 'راجع ما كتبته وحاول مرة أخرى، أو اتصل بالدعم.', 'err')}<button class="btn primary" type="button" data-sheet="close">مراجعة البيانات</button>${callUs}`); // never says which field is wrong
const offTell = t => sheet(`${sheetHead('wifi-off', t, 'لا يوجد اتصال بالإنترنت. لم يتغير شيء في حسابك.', 'warn')}<button class="btn primary" type="button" data-sheet="close">حسناً</button>`);
const unfreeze = () => { if (net.off) return offTell('لم تعمل المحفظة بعد'); closeSheet(); flow.from = current === screens.profile ? 'profile' : 'home'; pinGate('إعادة تشغيل المحفظة', () => { flow.mode = 'unfreeze'; $('#otpPhone').textContent = masked(DEMO_WALLET); go('otp'); }, flow.from); };
function unfrozen() { if (net.off) { otp.reset(); return offTell('لم تعمل المحفظة بعد'); } setMode('login'); localStorage.removeItem('sw-frozen'); drawFrozen(); go('home'); toast('عادت محفظتك للعمل.'); notify('sec', ['shield-check', 'عادت محفظتك للعمل', 'لم تكن أنت؟ أوقف المحفظة.'], null, true); }
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('#fzOn')) unfreeze(); if (e.target.closest('#ntStop')) freeze(); });
$('#freezeRow').addEventListener('click', () => freeze()); $('#frozenBar').addEventListener('click', frozenTell); $('#loginStop').addEventListener('click', () => freeze(true)); drawFrozen();

/* ---------- delete the account: « keep my account » is the clearest button at every step ---------- */
const keep = '<button class="btn primary" type="button" data-sheet="close">أبقِ حسابي</button>';
$('#deleteRow').addEventListener('click', () => {
  sheet(`${sheetHead('trash', 'حذف الحساب', 'اقرأ ما يحدث قبل أن تبدأ.', 'err')}
    <ul><li>${icon('close')}<span>يُحذف دخولك وبصمتك والمستفيدون المحفوظون.</span></li><li>${icon('info')}<span>تبقى السجلات التي يلزم القانون البنك بحفظها. يُضاف النص الرسمي من الإدارة القانونية.</span></li></ul>${keep}${act('delNext', 'متابعة الحذف', 'ghost danger-txt')}`);
  onSheet('delNext', () => {
    const wait = HIST.some(h => h.status === 'pending'), money5 = BAL.DJF > 0 || BAL.USD > 0;
    if (wait || money5) {
      sheet(`${sheetHead('wallet', 'بقيت خطوة قبل الحذف', wait ? 'عندك عملية قيد التأكيد. انتظر نتيجتها أولاً.' : 'في محفظتك رصيد. حوّله أو اسحبه أولاً، ثم عد إلى هنا.')}${keep}${wait ? '' : act('delMove', 'تحويل الرصيد إلى حساب بنكي', 'ghost')}`);
      return onSheet('delMove', () => { closeSheet(); openForm(findPath(['transfer', 'bank'])); });
    }
    closeSheet(); pinGate('حذف الحساب', () => { go('profile'); setTimeout(() => {
      sheet(`${sheetHead('trash', 'تأكيد حذف الحساب', 'بعد إرسال الطلب تخرج من التطبيق، ولا يمكنك الدخول بهذا الحساب.', 'err')}${keep}${act('delYes', 'أرسل طلب الحذف', 'ghost danger-txt')}`);
      onSheet('delYes', () => { if (net.off) return offTell('لم يُرسل الطلب'); ['sw-favs', 'sw-bills', 'sw-report', 'sw-reg', avatarKey()].forEach(k => localStorage.removeItem(k)); showAvatar(); FAVS.length = 0; flow.after = () => { quick.clear(); setMode('login'); go('signin'); }; sheet(`${sheetHead('check-circle', 'وصل طلبك', 'سيبلغك البنك بالنتيجة. المدة يحددها البنك.')}<button class="btn primary" type="button" data-sheet="close">حسناً</button>`); });
    }, 380); });
  });
});

/* ---------- notifications: asked after the first success, kinds chosen by the customer ---------- */
const NTF = { ops: true, sec: true, offers: false }, ntf = () => ({ perm: 'ask', ...NTF, ...store5.get('sw-ntf', {}) }), setNtf = o => { store5.set('sw-ntf', { ...ntf(), ...o }); drawNtf(); };
const drawNtf = () => { $('#ntfVal').textContent = { on: 'مفعّلة', off: 'متوقفة', ask: 'غير مفعّلة' }[ntf().perm]; };
function notify(kind, [ic, t, p], op = null, stop = false) { // always kept in the list; shown on the phone only if allowed. Never a balance on the lock screen
  const n = [ic, t, p, 'الآن', true, op ?? undefined]; n.stop = stop; NOTIF.unshift(n); drawNotif(); if (ntf().perm === 'on' && ntf()[kind]) toast(t);
}
function askNotif() {
  if (localStorage.getItem('sw-ntf-asked') || current !== screens.home || !$('#sheetWrap').hidden || lock.on) return; localStorage.setItem('sw-ntf-asked', '1');
  sheet(`${sheetHead('bell', 'هل نخبرك عند كل عملية؟', 'يصلك إشعار عند كل خصم أو استلام، وعند أي تغيير في أمان حسابك.')}${act('ntYes', 'نعم، أخبرني')}${shut('ليس الآن')}`);
  onSheet('ntYes', () => osAsk('إرسال الإشعارات إليك', () => { setNtf({ perm: 'on' }); ntfSheet(); }, () => { setNtf({ perm: 'off' }); ntfSheet(); }));
}
const phoneSet = act('phoneSet', 'افتح إعدادات الجوال');
function ntfSheet() {
  const n = ntf(), row = (k, ic, t, p) => `<label class="row">${icon(ic)}<span>${t}<small>${p}</small></span><input type="checkbox" class="switch" data-ntf="${k}"${n[k] ? ' checked' : ''}></label>`;
  if (n.perm === 'ask') { sheet(`${sheetHead('bell', 'الإشعارات', 'فعّلها ليصلك خبر كل عملية فوراً.')}${act('ntYes', 'تفعيل الإشعارات')}${shut('ليس الآن')}`); return onSheet('ntYes', () => osAsk('إرسال الإشعارات إليك', () => { setNtf({ perm: 'on' }); ntfSheet(); }, () => { setNtf({ perm: 'off' }); ntfSheet(); })); }
  if (n.perm === 'off') return sheet(`${sheetHead('bell', 'الإشعارات متوقفة', 'لن يصلك خبر عند خصم أو استلام. اسمح بها من إعدادات الجوال.', 'warn')}${phoneSet}${shut('إغلاق')}`);
  sheet(`<h2 id="sheetTitle">أنواع الإشعارات</h2><div class="rows q-rows">${row('ops', 'transfer', 'العمليات', 'كل خصم واستلام')}${row('sec', 'shield-check', 'الأمان', 'الدخول وتغيير الرمز')}${row('offers', 'gift', 'العروض', 'أخبار محفظة سبأ')}</div><button class="btn primary" type="button" data-sheet="close">تم</button>`);
}
$('#sheetWrap').addEventListener('change', e => { const k = e.target.dataset?.ntf; if (k) setNtf({ [k]: e.target.checked }); });
$('#sheetWrap').addEventListener('click', e => { if (e.target.closest('#phoneSet')) { closeSheet(); toast('في الجوال الحقيقي تفتح إعدادات التطبيق.'); } });
$('#ntfRow').addEventListener('click', ntfSheet); drawNtf();

/* ---------- permissions: our reason first, then the phone's own question ---------- */
function osAsk(what, yes, no) { // stands in for the phone's window, and says so
  sheet(`<div class="os-ask"><h2 id="sheetTitle"><span>السماح لمحفظة سبأ بـ</span> <span>${what}</span></h2><p class="fine">محاكاة نافذة الجوال في النسخة التجريبية</p></div><div class="two">${act('osNo', 'عدم السماح', 'secondary')}${act('osYes', 'السماح')}</div>`);
  flow.after = null; let said = false; onSheet('osYes', () => { said = true; flow.after = null; closeSheet(); setTimeout(yes, 60); }); onSheet('osNo', () => { said = true; flow.after = null; closeSheet(); setTimeout(no, 60); });
  flow.after = () => { if (!said) no(); };
}
function need(kind, ic, title, why, what, yes, no, cancel) { // granted or refused once, remembered
  const st = localStorage.getItem('sw-perm-' + kind); if (st) return st === '1' ? yes() : no();
  const say = ok => { localStorage.setItem('sw-perm-' + kind, ok ? '1' : '0'); ok ? yes() : no(); };
  sheet(`${sheetHead(ic, title, why)}${act('pmGo', 'متابعة')}${shut('ليس الآن')}`); flow.after = cancel || null;
  onSheet('pmGo', () => { flow.after = null; osAsk(what, () => say(true), () => say(false)); });
}
const contactsOk = (yes, back) => need('contacts', 'contacts', 'اختر من جهات اتصالك', 'نستخدمها لتختار رقم المستفيد فقط، ولا نحفظها.', 'الوصول إلى جهات الاتصال', yes,
  () => sheet(`${sheetHead('contacts', 'جهات الاتصال غير مسموحة', 'اكتب الرقم بنفسك وأكمل العملية، أو اسمح بها من الإعدادات.', 'warn')}<button class="btn primary" type="button" data-sheet="close">كتابة الرقم</button>${phoneSet.replace('primary', 'ghost')}`) || (flow.after = back || null), back);
const cameraOk = yes => need('camera', 'camera', 'الكاميرا لمسح الرمز', 'نستخدمها لقراءة رمز التاجر فقط، ولا نحفظ أي صورة.', 'استخدام الكاميرا', yes,
  () => { screens.scan.classList.add('no-cam'); sheet(`${sheetHead('camera', 'الكاميرا غير مسموحة', 'اكتب رمز التاجر وأكمل الدفع، أو اسمح بها من الإعدادات.', 'warn')}${act('camType', 'كتابة الرمز')}${phoneSet.replace('primary', 'ghost')}`);
    onSheet('camType', () => { closeSheet(); const f = scan.target && form.trail; scan.target = false; f ? go('svcform') : openForm(findPath(['pay'])); setTimeout(() => $('#f_to')?.focus(), 380); }); },
  () => $('.back', screens.scan).click());

/* ---------- a form opens: last people, saved contracts, and the amount checked while typing ---------- */
const bills = node => store5.get('sw-bills', {})[node] || [];
const chipRow = (t, l) => l.length ? `<div class="last"><small>${t}</small><div class="chips">${l.join('')}</div></div>` : '';
function formOpened(n) {
  $('#formNext').disabled = false; const to = $('#f_to')?.closest('.f'), bill = $('#f_bill')?.closest('.f');
  if (n.form === 'wallet' || n.form === 'request') {
    const seen = new Set(), l = HIST.filter(h => h[5] && h.status !== 'failed' && !seen.has(h[5]) && seen.add(h[5])).slice(0, 4);
    to.insertAdjacentHTML('beforebegin', chipRow('آخر المستلمين', l.map(h => `<button type="button" data-last="${h[5]}">${nameOf(h[5])}</button>`)));
  }
  if (bill) bill.insertAdjacentHTML('beforebegin', chipRow('العقود المحفوظة', bills(n.id).map(b => `<button type="button" data-bill="${esc(b.no)}"><bdi dir="ltr">${esc(b.no)}</bdi></button>`)));
}
$('#svcFields').addEventListener('click', e => {
  const l = e.target.closest('[data-last]'), b = e.target.closest('[data-bill]'); if (!l && !b) return;
  const f = l ? $('#f_to') : $('#f_bill'); f.value = l ? l.dataset.last.replace(/(\d{2})(?=\d)/g, '$1 ') : b.dataset.bill; f.dispatchEvent(new Event('input', { bubbles: true })); $('.suggest')?.remove();
});
function liveAmount() {
  const a = $('#fAmt'), n = form.trail?.at(-1); if (!a || !$('#fFrom') || INTO.includes(n.form)) return;
  const over = parseAmt(a.value) > free($('#fFrom').value), f = a.closest('.f'), msg = $('.f-err span', f);
  msg.textContent = over ? 'رصيد الحساب لا يكفي لهذا المبلغ.' : 'أدخل مبلغاً صحيحاً.'; if (over) f.classList.add('err'); else if ($('#formNext').disabled) f.classList.remove('err'); $('#formNext').disabled = over;
}
for (const ev of ['input', 'change', 'click']) $('#svcFields').addEventListener(ev, liveAmount);
function saveBill(node, no, btn) {
  sheet(`${sheetHead('bills', 'احفظ رقم العقد', 'تجده جاهزاً في المرة القادمة.')}<dl class="sum"><div><dt>رقم الفاتورة أو العقد</dt><dd dir="ltr" data-raw>${esc(no)}</dd></div></dl>
    <div class="f"><label for="sbDay">ذكّرني كل شهر في يوم</label><div class="f-box">${icon('calendar')}<select id="sbDay"><option value="">بدون تذكير</option>${Array.from({ length: 28 }, (_, i) => `<option>${i + 1}</option>`).join('')}</select>${icon('chevron-down')}</div></div>
    ${act('sbOk', 'حفظ')}${shut('ليس الآن')}`);
  onSheet('sbOk', () => { const all = store5.get('sw-bills', {}); (all[node] ||= []).unshift({ no, day: $('#sbDay').value }); store5.set('sw-bills', all); closeSheet(); toast('حُفظ رقم العقد.'); });
}

/* ---------- favourites: rename and remove ---------- */
$('#sheetWrap').addEventListener('click', e => {
  const b = e.target.closest('[data-favedit]'); if (!b) return; e.stopPropagation(); const i = +b.dataset.favedit, p = FAVS[i];
  sheet(`<h2 id="sheetTitle">تعديل المستفيد</h2><p class="muted center"><bdi dir="ltr">${p[1]}</bdi></p><div class="f"><label for="fvName">الاسم</label><div class="f-box">${icon('user')}<input id="fvName" maxlength="40" dir="auto" placeholder=" " autocomplete="off"></div></div>
    ${act('fvOk', 'حفظ')}${act('fvDel', 'حذف من المفضلة', 'ghost danger-txt')}${shut()}`);
  $('#fvName').value = tr(p[0]);
  onSheet('fvOk', () => { const v = $('#fvName').value.trim(); if (!v) return $('#fvName').focus(); if (v !== tr(p[0])) p[0] = v; saveFavs(); pickPerson('fav'); });
  onSheet('fvDel', () => { FAVS.splice(i, 1); saveFavs(); pickPerson('fav'); toast('حُذف من المفضلة.'); });
}, true);

/* ---------- request money: nothing leaves this wallet ---------- */
function requestSheet() {
  const s = form.sum;
  sheet(`<h2 id="sheetTitle">طلب مال</h2><div class="who"><small>من</small><b>${s.name}</b><bdi dir="ltr">${esc(s.to)}</bdi></div><div class="big-amt"><b dir="ltr">${fmt(s.amt)}</b><span>${s.cur === 'USD' ? 'دولار أمريكي' : 'فرنك جيبوتي'}</span></div>
    <p class="note">${icon('info')}<span>يصله طلبك، ويختار الدفع أو الرفض. لا يُخصم منك شيء.</span></p>${act('rqSend', 'إرسال الطلب')}${shut()}`);
  onSheet('rqSend', () => { if (net.off) return noInternet(); buzz(true); flow.after = () => go('home');
    notify('ops', ['receive-money', 'طلبك بانتظار الرد', `${s.name} · ${s.amount}`]);
    sheet(`${sheetHead('check-circle', 'أُرسل طلبك', 'سنخبرك عندما يدفع أو يرفض.')}<button class="btn primary" type="button" data-sheet="close">حسناً</button>`); });
}
function incoming(n) { // someone asks this customer for money
  sheet(`<h2 id="sheetTitle">طلب مال منك</h2><div class="who"><small>يطلب منك</small><b>${nameOf(n.ask.num)}</b><bdi dir="ltr">${n.ask.num}</bdi></div><div class="big-amt"><b dir="ltr">${fmt(n.ask.amt)}</b><span>فرنك جيبوتي</span></div>
    <p class="note">${icon('warning')}<span>ادفع فقط لمن تعرفه.</span></p>${act('rqPay', 'دفع')}${act('rqNo', 'رفض الطلب', 'ghost')}`);
  onSheet('rqPay', () => { closeSheet(); if (openForm(findPath(['transfer', 'wallet'])) === false) return; form.ask = n; $('#f_to').value = n.ask.num; $('#fAmt').value = String(n.ask.amt); $('#fAmt').dispatchEvent(new Event('input', { bubbles: true })); });
  onSheet('rqNo', () => { NOTIF.splice(NOTIF.indexOf(n), 1); drawNotif(); closeSheet(); toast('رُفض الطلب.'); });
}
{ const n = ['receive-money', 'طلب مال منك', 'سارة م. تطلب 1,000 DJF', 'منذ ساعة', true]; n.ask = { num: '77 10 20 30', amt: 1000 }; NOTIF.splice(1, 0, n); drawNotif(); } // sample

/* ---------- devices, limits, text size, tour, code of a new device ---------- */
let OTHER = !localStorage.getItem('sw-dev-out');
$('#devicesRow').addEventListener('click', function devs() {
  sheet(`<h2 id="sheetTitle">الأجهزة المسجلة</h2><div class="rows q-rows"><div class="row">${icon('device')}<span>هذا الجهاز<small>متصل الآن</small></span></div>${OTHER ? `<div class="row">${icon('device')}<span>جهاز آخر (مثال)<small>آخر دخول: 24 نوفمبر، 19:48</small></span><button class="link sm" type="button" id="dvOut">تسجيل الخروج</button></div>` : ''}</div>
    <p class="note">${icon('info')}<span>لا تعرف جهازاً في القائمة؟ أخرجه، ثم غيّر رمزك السري.</span></p><button class="btn primary" type="button" data-sheet="close">إغلاق</button>`);
  onSheet('dvOut', () => { OTHER = false; localStorage.setItem('sw-dev-out', '1'); devs(); toast('خرج الجهاز من حسابك.'); });
});
$('#limitsRow').addEventListener('click', () => sheet(`${sheetHead('statement', 'حدودي', 'تظهر هنا حدود محفظتك وما بقي منها.')}<dl class="sum">${['للعملية الواحدة', 'في اليوم', 'في الشهر'].map(t => `<div><dt>${t}</dt><dd>تُحدد من البنك</dd></div>`).join('')}</dl><button class="btn primary" type="button" data-sheet="close">إغلاق</button>`));
$('#tourRow').addEventListener('click', () => { go('home'); setTimeout(() => tour.start(), 600); });
const SIZES = [[1, 'عادي'], [1.15, 'كبير'], [1.3, 'أكبر']], size5 = () => Math.min(1.3, +localStorage.getItem('sw-fs') || 1); // three sizes only (user 23-12)
const drawSize = () => { const v = size5(); device.style.setProperty('--fs', v); device.classList.toggle('fs-big', v >= 1.3); $('#sizeVal').textContent = SIZES.find(s => s[0] === v)?.[1] || 'عادي'; fitLabels(); dispatchEvent(new Event('resize')); };
$('#sizeRow').addEventListener('click', () => { sheet(`<h2 id="sheetTitle">حجم الخط</h2><div class="choices">${SIZES.map(([v, t]) => `<button type="button" data-size="${v}" class="${v === size5() ? 'on' : ''}"><span style="font-size:${16 * v}px">${t}</span>${v === size5() ? icon('check') : ''}</button>`).join('')}</div>`); });
$('#sheetWrap').addEventListener('click', e => { const b = e.target.closest('[data-size]'); if (b) { localStorage.setItem('sw-fs', b.dataset.size); closeSheet(); drawSize(); } }); drawSize();
function newDevice() { // phone, PIN and the message code, asked once per phone; no ID number (user 23-12). The other phone is told
  notify('sec', ['device', 'دخول من جهاز جديد', 'لم تكن أنت؟ أوقف المحفظة.'], null, 'لم أكن أنا، أوقف المحفظة'); enterWallet();
}

/* ---------- is the account verified? next to the name on home, with the next step in the account page (user 24-12) ----------
   review: the ID was sent, the bank is looking at it. redo: the bank asks for new photos. ok: verified. The bank's server decides; what a wallet may do before "ok" is the bank's rule too */
const KYC = {
  review: ['غير موثّق بعد', 'clock', 'نراجع بياناتك', 'وصلتنا صور هويتك. سنبلغك عند انتهاء المراجعة.', 'done done now'],
  redo: ['أكمل التوثيق', 'warning', 'نحتاج صوراً أوضح لهويتك', 'أعد تصويرها لنكمل توثيق حسابك.', 'done bad todo'],
  ok: ['حساب موثّق', 'check-circle'] };
var kyc = {
  at() { const raw = localStorage.getItem('sw-kyc'), s = raw === null && flow.me === DEMO_WALLET ? 'ok' /* what the server says of the sample wallet */ : store5.get('sw-kyc', {})[flow.me]; return KYC[s] ? s : 'review'; }, // unknown is never verified
  set(s, n = flow.me) { const k = store5.get('sw-kyc', { [DEMO_WALLET]: 'ok' }); store5.set('sw-kyc', { ...k, [n]: s }); this.draw(); }, // one state for each number
  draw() {
    const s = this.at(), [t, ic, h, p, bar] = KYC[s], ok = s === 'ok';
    $('#homeMe').dataset.kyc = s; $('#homeOk use').setAttribute('href', `assets/icons.svg#${ic}`); $('#homeMe').setAttribute('aria-label', ok ? 'حسابي، موثّق' : s === 'redo' ? 'حسابي، أكمل التوثيق' : 'حسابي، غير موثّق بعد');
    $('#kycChip').className = 'kyc-chip ' + s; $('#kycChip').innerHTML = `${icon(ic)}<span>${t}</span>`; $('#demoKyc').value = s;
    $('#kycCard').hidden = ok; $('#kycCard').innerHTML = ok ? '' : `<h3>${h}</h3><p>${p}</p><ol>${['بياناتك', 'صور الهوية', 'مراجعة البنك'].map((x, i) => `<li class="${bar.split(' ')[i]}"><span>${x}</span></li>`).join('')}</ol>${s === 'redo' ? act('kycRedo', 'إعادة تصوير الهوية', 'primary', 'camera') : ''}`;
    onSheet('kycRedo', () => this.redo()); },
  redo() { reg.redo = true; idPics.clear(); $('#rType').selectedIndex = store5.get('sw-kyc-doc', {})[flow.me] || 1; go('register'); },
  sent(n) { this.set('review', n); notify('sec', ['clock', 'نراجع بياناتك', 'سنبلغك عند انتهاء المراجعة.']); }
};
// a long name: the first one and the first letter of the next (user 24-12). «عبد الله» and «نور الدين» are one first name
const shortName = n => { const w = n.trim().split(/\s+/), k = w[2] && (/^(عبد|أبو|ابو|أم|ام|بن|al|el|abdul|abdel|abdoul|abou|abu|ben|bin)$/i.test(w[0]) || /^(الدين|الله|الرحمن)$/.test(w[1])) ? 2 : 1; return w[k] ? `${w.slice(0, k).join(' ')} ${[...w[k]][0].toUpperCase()}.` : n; };
var fitName = (n = tr(SENDER)) => {
  const b = $('#homeName'), pill = $('#homeMe'), r = document.createRange(), long = () => { b.style.textOverflow = 'clip'; r.selectNodeContents(b); const cut = r.getBoundingClientRect().width > b.getBoundingClientRect().width + .05; b.style.textOverflow = ''; return cut; }; // the three dots would hide the real width
  b.style.fontSize = ''; pill.classList.remove('tight'); b.textContent = n;
  if (long()) b.textContent = shortName(n);
  if (long()) pill.classList.add('tight'); // the arrow gives its room
  for (let f = 15.5; f > 13 && long(); f -= .5) b.style.fontSize = f + 'px';
};
new ResizeObserver(() => fitName()).observe($('.home-head')); addEventListener('resize', () => fitName()); new MutationObserver(() => fitName()).observe(device, { attributes: true, attributeFilter: ['lang'] }); // also when home opens
$('#demoKyc').addEventListener('change', e => { const v = e.target.value; kyc.set(v); if (![screens.home, screens.profile].includes(current)) go('home'); /* where it shows */ notify('sec', v === 'ok' ? ['check-circle', 'تم توثيق حسابك', 'شكراً لك. راجعنا هويتك واكتمل التوثيق.'] : v === 'redo' ? ['warning', 'نحتاج صوراً أوضح لهويتك', 'افتح حسابي وأعد تصويرها.'] : ['clock', 'نراجع بياناتك', 'سنبلغك عند انتهاء المراجعة.']); });
kyc.draw();

/* ---------- opening an account: what was typed is kept, then read once more before sending ---------- */
const REG = ['rName', 'rDob', 'rNat', 'rType', 'rIssue', 'rExp', 'rAddr', 'rRef']; // not the ID number: it is never left on the phone
const DRAFT_DAYS = 7; // a sample: the bank says how long an unfinished form may stay on the phone
function wipeReg() { localStorage.removeItem('sw-reg'); [...REG, 'rId'].forEach(i => { $('#' + i).value = ''; }); $$('.reg .seg [role=radio]').forEach(b => b.setAttribute('aria-checked', 'false')); $('#rTerms').checked = false; idPics.clear(); }
const keepReg = () => current !== screens.register || reg.redo || store5.set('sw-reg', { n: digits(), at: Date.now(), step: reg.step, sex: $('.reg .seg [aria-checked="true"]')?.dataset.v || '', v: REG.map(i => $('#' + i).value) });
screens.register.addEventListener('input', keepReg); screens.register.addEventListener('click', () => setTimeout(keepReg));
function resumeReg() {
  const r = store5.get('sw-reg', null); if (!r || r.n !== digits() || !(Date.now() - r.at < DRAFT_DAYS * 864e5)) { wipeReg(); return reg.show(1); } // no draft, an old one, or another number, another person: nothing of the first one shows
  if (!r.v.some(Boolean)) return reg.show(1);
  REG.forEach((id, i) => { $('#' + id).value = r.v[i]; }); $$('.reg .seg [role=radio]').forEach(b => b.setAttribute('aria-checked', b.dataset.v === r.sex));
  reg.show(Math.min(r.step, !$('#rId').value ? 2 : idPics.ready() ? 4 : 3)); toast('أكملنا من حيث توقفت.');
}
function drawReview() {
  const v = id => { const e = $('#' + id); return e.type === 'date' ? `<bdi dir="ltr">${e.value.split('-').reverse().join('/')}</bdi>` : e.tagName === 'SELECT' ? e.options[e.selectedIndex].textContent : raw(e.value); };
  $('#regReview').innerHTML = [[1, 'من أنت؟', [['الاسم الكامل', v('rName')], ['الجنس', $('.reg .seg [aria-checked="true"]').textContent], ['تاريخ الميلاد', v('rDob')], ['الجنسية', v('rNat')]]],
    [2, 'وثيقة هويتك', [['نوع الهوية', v('rType')], ['رقم الهوية', v('rId')], ['تاريخ الانتهاء', v('rExp')]]], [3, 'صور الهوية', null], [4, 'أين تسكن؟', [['العنوان', v('rAddr')]]]].map(([n, t, l]) =>
    `<div class="rv"><div class="rv-h"><h2>${t}</h2><button class="link sm" type="button" data-regstep="${n}">تعديل</button></div>${l ? `<dl class="sum">${l.map(r => `<div><dt>${r[0]}</dt><dd>${r[1]}</dd></div>`).join('')}</dl>` : idPics.strip()}</div>`).join('');
}
$('#regReview').addEventListener('click', e => { const b = e.target.closest('[data-regstep]'); if (b) reg.show(+b.dataset.regstep); });

/* ---------- photos of the ID and a selfie with it (user 24-12) ----------
   They live in memory only: never in localStorage, gone once sent or when the app closes. The bank's server receives them and says yes or no (NATIVE.md).
   A passport has one page to show, so no back. The selfie is taken now, never picked from old photos. */
const ID_ART = { // what the photo must look like, in the app's two colours
  front: '<rect x="6" y="12" width="84" height="52" rx="7"/><circle class="g" cx="27" cy="33" r="7"/><path class="g" d="M15 53c1.5-7 6-10 12-10s10.5 3 12 10"/><path d="M50 28h30M50 38h30M50 48h18"/>',
  page: '<rect x="14" y="5" width="68" height="66" rx="7"/><circle class="g" cx="33" cy="25" r="6"/><path class="g" d="M23 42c1.2-6 5-8.5 10-8.5s8.800 2.5 10 8.5"/><path d="M52 21h20M52 30h20M52 39h12M22 54h52M22 62h52"/>',
  back: '<rect x="6" y="12" width="84" height="52" rx="7"/><path d="M6 26h84"/><path class="g" d="M16 44h64M16 54h64"/><path d="M16 35h26"/>',
  self: '<circle cx="34" cy="24" r="13"/><path d="M8 70c2-17 11-25 26-25 8 0 14 2 18 7"/><rect class="g" x="54" y="38" width="36" height="25" rx="4"/><circle class="g" cx="64" cy="48" r="3.5"/><path class="g" d="M72 46h11M72 52h8M60 57h23"/>' };
var idPics = {
  got: {}, at: null,
  list() { const pass = $('#rType').selectedIndex === 2;
    return [pass ? ['front', 'صفحة البيانات في الجواز', 'الصفحة التي فيها صورتك', 'page'] : ['front', 'الهوية من الأمام', 'الوجه الذي فيه صورتك', 'front'], ...(pass ? [] : [['back', 'الهوية من الخلف', 'الوجه الثاني كاملاً', 'back']]), ['self', 'سيلفي مع الهوية', 'وجهك وهويتك معاً', 'self']]; },
  art: k => `<svg class="idp-art" viewBox="0 0 96 76" aria-hidden="true">${ID_ART[k]}</svg>`,
  ready() { return this.list().every(([k]) => this.got[k]); },
  clear() { this.got = {}; ['#idPics', '#regReview'].forEach(s => $(s).replaceChildren()); if ($('#sheetWrap').hidden) $('#sheet').replaceChildren(); }, // no copy stays in a hidden page
  draw() { const next = this.list().find(([k]) => !this.got[k])?.[0];
    $('#idPics').innerHTML = this.list().map(([k, t, h, a]) => `<li><button type="button" data-idp="${k}" class="${this.got[k] ? 'done' : k === next ? 'next' : ''}">
      <span class="idp-pic">${this.got[k] ? `<img src="${this.got[k]}" alt="">` : this.art(a)}</span><span class="idp-t"><b>${t}</b><small>${this.got[k] ? 'تمت. اضغط لتغييرها.' : h}</small></span>${icon(this.got[k] ? 'check-circle' : 'camera')}</button></li>`).join(''); },
  strip() { return `<div class="idp-strip">${this.list().map(([k, t]) => `<figure><img src="${this.got[k] || ''}" alt=""><figcaption>${t}</figcaption></figure>`).join('')}</div>`; },
  ask(k) { // how it should look, then the camera
    this.at = k; const [, t, , a] = this.list().find(l => l[0] === k), self = k === 'self';
    sheet(`<div class="idp-big">${this.art(a)}</div><h2 id="sheetTitle">${t}</h2>
      <ul class="idp-tips">${(self ? ['وجهك ظاهر، بدون نظارة شمسية أو غطاء على الوجه', 'امسك الهوية بجانب وجهك، والكتابة عليها واضحة', 'الإضاءة أمامك وليست خلفك'] : ['الزوايا الأربع كلها داخل الصورة', 'بدون لمعان أو ظل على الكتابة', 'على سطح مستوٍ وبلون مختلف']).map(x => `<li>${icon('check')}<span>${x}</span></li>`).join('')}</ul>
      ${act('idpCam', 'التقاط صورة', 'primary', 'camera')}${self ? '' : act('idpLib', 'اختيار من المعرض', 'secondary', 'image')}${shut()}`);
    onSheet('idpCam', () => { closeSheet(); need('camera', 'camera', 'الكاميرا لتصوير هويتك', 'نستخدمها لتأكيد هويتك عند فتح المحفظة.', 'استخدام الكاميرا', () => $(self ? '#idSelf' : '#idCam').click(),
      () => { sheet(`${sheetHead('camera', 'الكاميرا غير مسموحة', self ? 'السيلفي يحتاج الكاميرا. اسمح بها من الإعدادات.' : 'اختر صورة الهوية من المعرض، أو اسمح بالكاميرا من الإعدادات.', 'warn')}${self ? '' : act('idpLib2', 'اختيار من المعرض')}${self ? phoneSet : phoneSet.replace('primary', 'ghost')}${shut()}`); onSheet('idpLib2', () => { closeSheet(); $('#idLib').click(); }); }); });
    onSheet('idpLib', () => { closeSheet(); $('#idLib').click(); }); },
  // shortcut: catches a small, dark or washed-out photo only; reading the ID and matching the face is the bank's server or its supplier
  fault(c) { if (Math.max(c.width, c.height) < 600) return 'الصورة صغيرة، وقد لا تُقرأ الكتابة.';
    const s = document.createElement('canvas'); s.width = s.height = 24; const g = s.getContext('2d'); g.drawImage(c, 0, 0, 24, 24); const d = g.getImageData(0, 0, 24, 24).data; let l = 0; for (let i = 0; i < d.length; i += 4) l += d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11; l /= 576;
    return l < 45 ? 'الصورة مظلمة. صوّرها في مكان مضيء.' : l > 244 ? 'الإضاءة قوية على الصورة. ابتعد عن الضوء المباشر.' : ''; },
  take(file) { const k = this.at; if (!file || !k) return; const again = () => this.ask(k);
    const bad = () => { sheet(`${sheetHead('image', 'لم نتمكن من فتح الصورة', 'اختر صورة بصيغة JPG أو PNG، أو التقط صورة جديدة.', 'warn')}${act('idpAgain', 'حاول مرة أخرى')}${shut()}`); onSheet('idpAgain', again); };
    const i = new Image(), u = URL.createObjectURL(file); i.onerror = () => { URL.revokeObjectURL(u); bad(); };
    i.onload = () => { const m = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = Math.round(i.width * m); c.height = Math.round(i.height * m); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); window.SabaNav?.forgetPhotos?.(); // Android's camera leaves a file
      const src = c.toDataURL('image/jpeg', .85), no = this.fault(c), t = this.list().find(l => l[0] === k)?.[1]; if (!t) return;
      sheet(`<h2 id="sheetTitle">${no ? 'هل نعيد التصوير؟' : 'هل الصورة واضحة؟'}</h2><div class="idp-shot"><img src="${src}" alt="${t}"></div>
        <p class="note${no ? ' warn' : ''}">${icon(no ? 'warning' : 'info')}<span>${no || (k === 'self' ? 'تأكد أن وجهك والهوية ظاهران وواضحان.' : 'تأكد أن كل الكتابة مقروءة والزوايا ظاهرة.')}</span></p>
        ${no ? act('idpRe', 'إعادة التصوير') + act('idpUse', 'استخدام هذه الصورة', 'ghost') : act('idpUse', 'استخدام الصورة') + act('idpRe', 'إعادة التصوير', 'ghost')}`);
      if (Object.entries(this.got).some(([x, v]) => x !== k && v === src)) { sheet(`${sheetHead('image', 'أضفت هذه الصورة من قبل', 'كل خانة تحتاج صورة مختلفة.', 'warn')}${act('idpAgain', 'حاول مرة أخرى')}${shut()}`); return onSheet('idpAgain', again); }
      onSheet('idpUse', () => { this.got[k] = src; closeSheet(); this.draw(); if (this.ready()) $('[data-f="pics"]').classList.remove('err'); }); onSheet('idpRe', again); };
    i.src = u; }
};
$('#idPics').addEventListener('click', e => { const b = e.target.closest('[data-idp]'); if (b) idPics.ask(b.dataset.idp); });
['#idCam', '#idSelf', '#idLib'].forEach(id => $(id).addEventListener('change', e => { idPics.take(e.target.files[0]); e.target.value = ''; }));
$('#rType').addEventListener('change', () => idPics.clear()); // another document: its photos are not these

/* ---------- no connection: a thin strip on every page that leaves by itself ---------- */
function drawNet() { $('#netBar').hidden = !net.off; const t = $('#netToggle'); t.textContent = net.off ? '📵 Offline' : '📶 Online'; t.setAttribute('aria-pressed', net.off); }
const setNet = off => { if (net.off === off) return; net.off = off; drawNet(); if (current === screens.svcform) shopLine(); if (!off) toast('عاد الاتصال.'); };
addEventListener('offline', () => setNet(true)); addEventListener('online', () => setNet(false)); if (!navigator.onLine) setNet(true);

/* ---------- grey shapes while a list loads ---------- */
const bones = n => `<li class="bone" aria-hidden="true"><i></i><div><b></b><small></small></div><span></span></li>`.repeat(n);
const listMs = ms => demo.srv === 'none' ? SLOW.list : demo.srv === 'slow' ? 4000 : ms;
function loadList(then) { const l = $$('ul.hist-rows'); l.forEach(u => { u.setAttribute('aria-busy', 'true'); u.innerHTML = bones(5); }); setTimeout(() => { l.forEach(u => u.removeAttribute('aria-busy')); drawHist(); then?.(); }, listMs(800)); } // shortcut: a fixed time; the real app ends when the data arrives

/* ---------- numbers typed in Arabic digits work in every number field ---------- */
const latin = s => s.replace(/[٠-٩۰-۹]/g, d => '٠١٢٣٤٥٦٧٨٩'.includes(d) ? '٠١٢٣٤٥٦٧٨٩'.indexOf(d) : '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
document.addEventListener('input', e => { const i = e.target; if (/numeric|decimal/.test(i.inputMode || '') && latin(i.value) !== i.value) i.value = latin(i.value); }, true);
$('#otpIn').addEventListener('input', e => { otp.set(latin(e.target.value)); });
$('#otpChange').addEventListener('click', () => $('#otpBack').click());

/* ---------- a sheet can be pulled down; a short pull puts it back ---------- */
(() => {
  const w = $('#sheetWrap'), s = $('#sheet'); let d = null;
  const start = (y, t, e) => { if (flow.sending || !e.closest('#sheet') || s.scrollTop > 0 || e.closest('input, select, textarea') || [...function* () { for (let x = e; x && x !== s; x = x.parentElement) yield x; }()].some(x => x.scrollTop > 0)) return; d = { y, t, v: 0, on: false, kb: device.classList.contains('kb') }; };
  const move = (y, t, ev) => { if (!d) return; const m = y - d.y; if (d.kb) { if (m > 24) { d = null; document.activeElement?.blur(); } return; } // the first pull lowers the keyboard, what was typed stays
    if (!d.on) { if (m < -6) { d = null; return; } if (m < 8) return; d.on = true; s.style.transition = 'none'; }
    if (ev.cancelable) ev.preventDefault(); d.v = (m - (d.m || 0)) / Math.max(1, t - d.t); d.t = t; d.m = Math.max(0, m); s.style.transform = `translateY(${d.m}px)`; };
  const end = () => { if (!d) return; const q = d; d = null; if (!q.on) return;
    const eat = ev => { ev.stopPropagation(); ev.preventDefault(); }; addEventListener('click', eat, true); setTimeout(() => removeEventListener('click', eat, true)); // the drag never presses the button it began on
    if (q.m > 110 || q.v > .6) { s.style.setProperty('--y', q.m + 'px'); setTimeout(() => { $('#rcBack') && $('.rc-swap.sharing') ? $('.rc-swap').classList.remove('sharing', 'pdf') : 0; closeSheet(); s.style.cssText = ''; }); }
    else { s.style.transition = 'transform .22s cubic-bezier(.2,.7,.2,1)'; s.style.transform = ''; setTimeout(() => { s.style.transition = ''; }, 240); } };
  w.addEventListener('touchstart', e => start(e.touches[0].clientY, e.timeStamp, e.target), { passive: true }); w.addEventListener('touchmove', e => move(e.touches[0].clientY, e.timeStamp, e), { passive: false });
  w.addEventListener('touchend', end); w.addEventListener('touchcancel', end);
  w.addEventListener('mousedown', e => start(e.clientY, e.timeStamp, e.target)); addEventListener('mousemove', e => move(e.clientY, e.timeStamp, e)); addEventListener('mouseup', end);
})();
/* the keyboard goes away when the page is dragged down (a sheet scrolls instead) */
{ let y = null; device.addEventListener('touchstart', e => { y = device.classList.contains('kb') && !e.target.closest('#sheet, input, textarea, select') ? e.touches[0].clientY : null; }, { passive: true });
  device.addEventListener('touchmove', e => { if (y != null && e.touches[0].clientY - y > 40) { y = null; document.activeElement?.blur(); } }, { passive: true }); }
console.assert(easyPin('1234') && easyPin('0000') && easyPin('9876') && easyPin('1212') && !easyPin('2580') && latin('٧٧۱2') === '7712', 'v5 self-check');
