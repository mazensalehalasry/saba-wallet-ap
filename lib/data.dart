// Sample data only: the same menus, forms and figures as Prototype-v2. Real values come from the developer's API.

class Svc {
  const Svc(this.id, this.t, this.i, {this.kids, this.form, this.info, this.empty, this.route});
  final String id, t, i;
  final List<Svc>? kids;
  final String? form, info, empty, route; // empty: '' = default text
}

List<Svc> _remit() => const [
      Svc('send', 'إرسال حوالة', 'remittance-send', form: 'remit'),
      Svc('status', 'حالة الحوالة', 'remittance-search', form: 'code-remit'),
      Svc('cancel', 'إلغاء حوالة', 'remittance-cancel', form: 'code-remit'),
      Svc('reports', 'التقارير', 'reports', info: 'reports'),
    ];

// shortcut: partner logos (D-MONEY, IRMAAN, Saba Express) and country flags use icons until the official files arrive
final kSvc = <Svc>[
  Svc('transfer', 'تحويل', 'transfer', kids: [
    const Svc('wallet', 'محفظة أخرى', 'wallet', form: 'wallet'),
    const Svc('bank', 'حساب بنكي', 'bank', form: 'bank'),
    const Svc('merchant', 'التاجر', 'merchant', form: 'merchant'),
    const Svc('dmoney', 'D-MONEY', 'wallet-out', kids: [
      Svc('out', 'إلى D-MONEY', 'wallet-out', form: 'dmoney-out'),
      Svc('in', 'من D-MONEY', 'wallet-in', form: 'dmoney-in'),
    ]),
    Svc('express', 'سبأ إكسبرس', 'remittance-send', kids: _remit()),
    Svc('irmaan', 'IRMAAN', 'international', kids: _remit()),
    Svc('ye', 'اليمن', 'international', kids: _remit()),
    Svc('so', 'الصومال', 'international', kids: _remit()),
    Svc('et', 'إثيوبيا', 'international', kids: _remit()),
    Svc('ae', 'الإمارات', 'international', kids: _remit()),
    Svc('world', 'العالم', 'international', kids: _remit()),
    const Svc('mine', 'حساباتي', 'between-accounts', form: 'between'),
  ]),
  const Svc('pay', 'سبأ باي', 'qr-code', form: 'pay'),
  const Svc('bills', 'سداد الفواتير', 'bills', empty: 'قائمة الجهات والمفوترين تُضاف عند وصول شعاراتها الرسمية.'),
  const Svc('cash', 'سحب نقدي', 'cash-withdraw', kids: [
    Svc('bank', 'عبر البنك', 'bank', form: 'cash-bank'),
    Svc('agent', 'عبر وكيل', 'agent', form: 'cash-agent'),
    Svc('atm', 'الصراف الآلي', 'atm', kids: [
      Svc('issue', 'إصدار قسيمة', 'voucher-add', form: 'voucher-issue'),
      Svc('cancel', 'إلغاء قسيمة', 'voucher-cancel', form: 'code-voucher'),
      Svc('check', 'استعلام عن قسيمة', 'voucher-search', form: 'code-voucher'),
    ]),
  ]),
  const Svc('topup', 'تغذية المحفظة', 'wallet-topup', kids: [
    Svc('dmoney', 'من D-MONEY', 'wallet-in', form: 'dmoney-in'),
    Svc('bank', 'عن طريق البنك', 'branch', info: 'branches'),
    Svc('agent', 'عن طريق الوكيل', 'agent', info: 'agents'),
  ]),
  const Svc('store', 'المتجر الرقمي', 'store', kids: [
    Svc('apps', 'التطبيقات', 'apps', empty: ''), Svc('shop', 'التسوق', 'cart', empty: ''),
    Svc('tel', 'الاتصالات', 'airtime', empty: ''), Svc('pay', 'المحافظ والدفع', 'wallet', empty: ''),
    Svc('fun', 'الترفيه والخدمات', 'entertainment', empty: ''), Svc('fav', 'المفضلة', 'star', empty: ''),
  ]),
  const Svc('history', 'سجل العمليات', 'history', route: '/history'),
];

/// ['transfer','wallet'] → the nodes along that path, or null.
List<Svc>? findPath(List<String> ids) {
  var list = kSvc;
  final trail = <Svc>[];
  for (final id in ids) {
    final n = list.where((x) => x.id == id).firstOrNull;
    if (n == null) return null;
    trail.add(n);
    list = n.kids ?? const [];
  }
  return trail;
}

// history rows: title, when, amount, currency, in/out, icon
const kHist = [
  ['سبأ باي · سوبرماركت', 'اليوم، 19:09', '230', 'DJF', 'neg', 'qr-code'],
  ['من البنك إلى المحفظة', 'أمس، 02:20', '500', 'DJF', 'pos', 'wallet-in'],
  ['تحويل إلى أ. م.', '14 ديسمبر، 21:43', '1,000', 'DJF', 'neg', 'transfer'],
  ['إصدار قسيمة سحب', '12 ديسمبر، 10:05', '2,000', 'DJF', 'neg', 'atm'],
];

const kNotif = [
  ['transfer', 'تم استلام تحويل', 'وصلك تحويل بقيمة 1,500 DJF إلى محفظتك.', 'منذ 5 دقائق'],
  ['shield-check', 'تسجيل دخول جديد', 'تم تسجيل الدخول إلى حسابك من هذا الجهاز.', 'اليوم، 08:12'],
  ['gift', 'محفظة سبأ', 'اكتشف خدمات المتجر الرقمي الجديدة.', 'أمس'],
];

const kPeople = [['سارة م.', '77 10 20 30'], ['عمر ك.', '77 45 61 08'], ['ليلى ع.', '77 92 33 15'], ['يوسف ح.', '77 58 70 44']];
final kFavs = [kPeople[1], kPeople[3]];
const _sampleNames = ['محمد ع.', 'فاطمة ح.', 'علي س.', 'هدى م.'];
String nameOf(String num) {
  final d = num.replaceAll(RegExp(r'\D'), '');
  for (final p in kPeople) {
    if (p[1].replaceAll(' ', '') == d) return p[0];
  }
  return _sampleNames[(d.isEmpty ? 0 : int.parse(d[d.length - 1])) % _sampleNames.length];
}

const kReplies = {
  'حالة حوالة': 'أرسل لي رقم الحوالة وسأتحقق من حالتها.',
  'مشكلة في عملية': 'نأسف لذلك. أرسل رقم المرجع الموجود في الإيصال.',
  'نسيت الرمز السري': 'يمكنك استعادته من شاشة الدخول عبر «نسيت الرمز السري؟».',
  'التحدث مع موظف': 'سيتواصل معك أحد موظفينا خلال دقائق.',
};

/// Form fields per service type.
/// kind: amount | from | to | text | select | note. For text: key, label, icon, hint, error, side buttons, phone-number field.
class Fld {
  const Fld(this.kind, {this.key = '', this.label = '', this.icon = '', this.hint = '', this.err = 'هذا الحقل مطلوب.', this.side = const [], this.phone = false, this.ltr = false, this.opts = const []});
  final String kind, key, label, icon, hint, err;
  final List<String> side; // contacts | fav | scan
  final bool phone, ltr;
  final List<String> opts;
}

const _amt = Fld('amount');
const _from = Fld('from', label: 'من حساب');
const kForms = <String, List<Fld>>{
  'wallet': [_amt, _from, Fld('text', key: 'to', label: 'رقم المحفظة', icon: 'phone', hint: '77 00 00 00', err: 'أدخل رقم المحفظة.', side: ['contacts', 'fav'], phone: true)],
  'bank': [_amt, _from, Fld('select', key: 'bankName', label: 'البنك', icon: 'bank', opts: ['بنك سبأ الأفريقي', 'بنك آخر']), Fld('text', key: 'to', label: 'رقم حساب المستفيد', icon: 'id-card', err: 'أدخل رقم الحساب.', ltr: true)],
  'merchant': [_amt, _from, Fld('text', key: 'to', label: 'رمز التاجر', icon: 'merchant', err: 'أدخل رمز التاجر.', side: ['scan'], ltr: true)],
  'pay': [_amt, _from, Fld('text', key: 'to', label: 'رمز الكاشير', icon: 'qr-code', err: 'أدخل رمز الكاشير أو امسح الرمز.', side: ['scan'], ltr: true)],
  'between': [_amt, _from, Fld('to')],
  'dmoney-out': [_amt, _from, Fld('text', key: 'to', label: 'رقم D-MONEY', icon: 'phone', hint: '77 00 00 00', err: 'أدخل رقم D-MONEY.', phone: true)],
  'dmoney-in': [_amt, Fld('from', label: 'إلى حساب'), Fld('text', key: 'to', label: 'رقم D-MONEY', icon: 'phone', hint: '77 00 00 00', err: 'أدخل رقم D-MONEY.', phone: true)],
  'remit': [_amt, _from, Fld('text', key: 'name', label: 'اسم المستفيد', icon: 'user', hint: 'الاسم كما في الهوية', err: 'أدخل اسم المستفيد.'),
    Fld('text', key: 'to', label: 'هاتف المستفيد', icon: 'phone', err: 'أدخل رقم هاتف المستفيد.', side: ['contacts'], phone: true)],
  'code-remit': [Fld('text', key: 'to', label: 'رقم الحوالة', icon: 'remittance-search', err: 'أدخل رقم الحوالة.', ltr: true)],
  'cash-bank': [_amt, _from, Fld('text', key: 'to', label: 'رقم الصندوق', icon: 'branch', err: 'أدخل رقم الصندوق.', side: ['scan'], ltr: true)],
  'cash-agent': [_amt, _from, Fld('text', key: 'to', label: 'رمز الوكيل', icon: 'agent', err: 'أدخل رمز الوكيل.', side: ['scan'], ltr: true)],
  'voucher-issue': [_from, _amt, Fld('note', label: 'تحصل على رمز القسيمة بعد التأكيد، واستخدمه في الصراف الآلي بدون بطاقة.')],
  'code-voucher': [Fld('text', key: 'to', label: 'رقم القسيمة', icon: 'voucher-search', err: 'أدخل رقم القسيمة.', ltr: true)],
};
const kPersonForms = ['wallet', 'bank', 'dmoney-out', 'dmoney-in', 'remit'];

/// Receipt rows per service (prototype RC).
const kReceipt = <String, (String, List<String>, bool)>{
  'wallet': ('تم التحويل إلى محفظة', ['dest:محفظة سبأ', 'name:اسم المستلم', 'to:رقم المحفظة', 'time', 'net', 'fees'], false),
  'bank': ('تم التحويل إلى حساب بنكي', ['bank', 'name:اسم المستفيد', 'to:رقم الحساب', 'time', 'net', 'fees'], false),
  'between': ('تم التحويل بين حساباتي', ['from', 'toAcct', 'time'], false),
  'merchant': ('تم الدفع للتاجر', ['name:التاجر', 'to:رمز التاجر', 'time'], false),
  'pay': ('تم الدفع عبر سبأ باي', ['name:التاجر', 'to:رمز الكاشير', 'time'], false),
  'dmoney-out': ('تم التحويل إلى D-MONEY', ['name:اسم المستلم', 'to:رقم D-MONEY', 'time', 'net', 'fees'], false),
  'dmoney-in': ('تمت التغذية من D-MONEY', ['to:رقم D-MONEY', 'into', 'time'], false),
  'remit': ('تم إرسال الحوالة', ['partner', 'name:اسم المستفيد', 'phone:هاتف المستفيد', 'remitNo', 'time', 'net', 'fees'], false),
  'code-remit': ('نتيجة طلب الحوالة', ['to:رقم الحوالة', 'partner', 'time'], true),
  'cash-bank': ('تم طلب السحب من البنك', ['to:رقم الصندوق', 'time', 'net', 'fees'], false),
  'cash-agent': ('تم السحب عبر الوكيل', ['to:رمز الوكيل', 'time', 'net', 'fees'], false),
  'voucher-issue': ('تم إصدار قسيمة السحب', ['voucher', 'time'], false),
  'code-voucher': ('نتيجة طلب القسيمة', ['to:رقم القسيمة', 'time'], true),
};

// Branches (developer's app code) and ATMs (developer list 24-09-2026). Riyadh office: approximate (Riyadh market) until the developer sends it.
const kPlaces = <String, List<(String, double, double, int)>>{
  'branch': [
    ('الفرع الرئيسي', 11.5922001, 43.1438326, 1), ('مكتب الرياض', 11.5772354, 43.1363041, 1), ('مكتب حمودي', 11.591861, 43.145861, 1),
    ('فرع 13', 11.581972, 43.130389, 1), ('الفرايزون', 11.557389, 43.081028, 1), ('بيكادوز', 11.588694, 43.146028, 1), ('الرحمة', 11.559139, 43.096556, 1),
  ],
  'atm': [
    ('Napoleon Bonaparte', 11.5878824, 43.1521234, 1), ('Saba African Bank - PK12 Office', 11.5574768, 43.0810428, 1), ('Peltier General Hospital', 11.6078972, 43.1536029, 1),
    ('Saba African Bank - Main Branch', 11.5922001, 43.1438326, 3), ('NOC Gas Station', 11.5970167, 43.1482448, 1), ('Building SABA', 11.6073915, 43.1507973, 1),
    ('Sudani Hospital', 11.5707251, 43.1325479, 1), ('Center Commercial LIBAN', 11.5671298, 43.1034569, 1), ('Bawadi Mall', 11.5906539, 43.132479, 1),
    ('Al Moulk Center', 11.5685164, 43.1524661, 1), ('Kempinski Hotel', 11.6190299, 43.1458821, 1), ('Balbala Gas Station - DJEMBER', 11.5493929, 43.1176991, 1),
    ('Saba African Bank - Avn13 Office', 11.588505, 43.146019, 1), ('Saba African Bank - Alrahma Office', 11.5590952, 43.0965875, 1),
    ('Saba African Bank - Hamodi Office', 11.5921464, 43.1456672, 1), ('Djibouti Airport', 11.5521447, 43.1496251, 1),
  ],
};

// Statistics: December = the history rows above (in 500, out 3,230); earlier months are sample values.
const kMonths = [('يوليو', 18000, 15400), ('أغسطس', 12500, 14200), ('سبتمبر', 20000, 16750), ('أكتوبر', 9800, 11300), ('نوفمبر', 16400, 13900), ('ديسمبر', 500, 3230)];
const kCats = {
  'm': [('سحب نقدي', 'cash-withdraw', 2000), ('تحويل', 'transfer', 1000), ('سبأ باي', 'qr-code', 230)],
  '6': [('تحويل', 'transfer', 28400), ('سحب نقدي', 'cash-withdraw', 16000), ('سداد الفواتير', 'bills', 14650), ('سبأ باي', 'qr-code', 9230), ('شحن الرصيد', 'airtime', 4500), ('المتجر الرقمي', 'store', 2000)],
};

/// Amount in Arabic words under the amount field (developer build).
const _ar1 = ['', 'واحد', 'اثنان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة', 'أحد عشر', 'اثنا عشر', 'ثلاثة عشر', 'أربعة عشر', 'خمسة عشر', 'ستة عشر', 'سبعة عشر', 'ثمانية عشر', 'تسعة عشر'];
const _ar10 = ['', '', 'عشرون', 'ثلاثون', 'أربعون', 'خمسون', 'ستون', 'سبعون', 'ثمانون', 'تسعون'];
const _ar100 = ['', 'مائة', 'مائتان', 'ثلاثمائة', 'أربعمائة', 'خمسمائة', 'ستمائة', 'سبعمائة', 'ثمانمائة', 'تسعمائة'];
String _w100(int n) => n < 20 ? _ar1[n] : (n % 10 > 0 ? '${_ar1[n % 10]} و' : '') + _ar10[n ~/ 10];
String _w1000(int n) => [_ar100[n ~/ 100], _w100(n % 100)].where((s) => s.isNotEmpty).join(' و');
String _scale(int n, String one, String two, String few, String many) =>
    n == 1 ? one : n == 2 ? two : n <= 10 ? '${_w1000(n)} $few' : '${_w1000(n)} $many';
String arWords(num v) {
  final n = v.floor();
  if (n == 0) return 'صفر';
  final m = n ~/ 1000000, k = (n ~/ 1000) % 1000, r = n % 1000;
  return [if (m > 0) _scale(m, 'مليون', 'مليونان', 'ملايين', 'مليون'), if (k > 0) _scale(k, 'ألف', 'ألفان', 'آلاف', 'ألف'), if (r > 0) _w1000(r)].join(' و');
}
