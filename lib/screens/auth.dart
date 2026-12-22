import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../core/ui.dart';
import 'sheets.dart';

String masked(String d) => d.length < 8 ? d : '+253 ${d.substring(0, 2)} •• •• ${d.substring(6)}';

void goHome(BuildContext c) {
  c.app.notice = true;
  c.app.rememberWallet(AppState.demoWallet);
  Navigator.of(c).pushNamedAndRemoveUntil('/home', (_) => false);
}

/// Splash: teal, wallet logo, bank logo; then onboarding or the returning sign-in.
class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});
  @override
  State<SplashScreen> createState() => _SplashState();
}

class _SplashState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    Timer(const Duration(milliseconds: 2200), () {
      if (!mounted) return;
      Navigator.of(context).pushReplacementNamed(context.app.savedWallet != null ? '/unlock' : '/onboarding');
    });
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: Brand.teal,
        body: Stack(children: [
          Center(child: SvgPicture.asset('assets/logos/portrait-white-nobg.svg', width: 170)),
          Positioned(left: 0, right: 0, bottom: 48, child: Center(child: SvgPicture.asset('assets/logos/bank-landscape-white.svg', width: 150))),
        ]),
      );
}

class OnboardingScreen extends StatefulWidget {
  const OnboardingScreen({super.key});
  @override
  State<OnboardingScreen> createState() => _OnboardingState();
}

class _OnboardingState extends State<OnboardingScreen> {
  final pc = PageController();
  int i = 0;
  static const slides = [
    ('assets/onboarding/ob1.png', 'محفظة رقمية آمنة', 'أموالك محمية بمستوى أمان مصرفي.'),
    ('assets/onboarding/ob2.png', 'حوّل أموالك فوراً', 'حوّل الأموال داخل جيبوتي في ثوانٍ، في أي وقت ومن أي مكان.'),
    ('assets/onboarding/ob3.png', 'ادفع في كل مكان', 'استخدم محفظة سبأ في المحلات والأسواق والخدمات في جميع أنحاء جيبوتي.'),
  ];

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Scaffold(body: SafeArea(child: Column(children: [
      Align(alignment: AlignmentDirectional.centerEnd, child: TextButton(
          onPressed: () => Navigator.of(context).pushReplacementNamed('/signin'), child: T('تخطي', style: ts(16, c: p.textBrand)))),
      Expanded(child: PageView.builder(
        controller: pc, itemCount: 3, onPageChanged: (v) => setState(() => i = v),
        itemBuilder: (_, k) => Padding(padding: const EdgeInsets.symmetric(horizontal: 28), child: Column(children: [
          Expanded(child: Image.asset(slides[k].$1, fit: BoxFit.contain)),
          gap(24),
          T(slides[k].$2, align: TextAlign.center, style: ts(28, w: FontWeight.w700)),
          gap(10),
          T(slides[k].$3, align: TextAlign.center, style: ts(16, c: p.text2, h: 1.5)),
        ])),
      )),
      Padding(padding: const EdgeInsets.fromLTRB(24, 24, 24, 16), child: Column(children: [
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          for (var k = 0; k < 3; k++) AnimatedContainer(duration: const Duration(milliseconds: 300), curve: Motion.easeOut,
              margin: const EdgeInsets.symmetric(horizontal: 4), width: k == i ? 24 : 8, height: 8,
              decoration: BoxDecoration(color: k == i ? Brand.gold : p.border, borderRadius: BorderRadius.circular(99))),
        ]),
        gap(24),
        Btn(i == 2 ? 'ابدأ الآن' : 'التالي', onTap: () => i < 2
            ? pc.nextPage(duration: const Duration(milliseconds: 380), curve: Motion.easeOut)
            : Navigator.of(context).pushReplacementNamed('/signin')),
      ])),
    ])));
  }
}

/// Phone number: sign in and open a wallet share it (v3). Both continue to the OTP.
class SignInScreen extends StatefulWidget {
  const SignInScreen({super.key});
  @override
  State<SignInScreen> createState() => _SignInState();
}

class _SignInState extends State<SignInScreen> {
  final phone = TextEditingController();

  @override
  void initState() {
    super.initState();
    final a = App.read(context);
    if (a.mode != 'signup') a.mode = 'login';
  }

  String get digits => phone.text.replaceAll(RegExp(r'\D'), '');
  bool get up => context.app.mode == 'signup';
  bool get ok => RegExp(r'^77\d{6}$').hasMatch(digits);

  void submit() {
    final d = digits, known = d == AppState.demoWallet;
    if (!up && !known) {
      showSheet(context, (c) => SheetBody(icon: 'user-plus', title: 'لا توجد محفظة بهذا الرقم',
          text: '${c.t('الرقم')} ${masked(d)} ${c.t('غير مسجّل بعد. يمكنك فتح محفظة سبأ الآن في دقائق.')}', children: [
        Btn('افتح محفظة', onTap: () { Navigator.pop(c); context.app.setMode('signup'); Navigator.pushNamed(context, '/otp', arguments: d); }),
        Btn('تغيير الرقم', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
      ]));
      return;
    }
    if (up && known) {
      showSheet(context, (c) => SheetBody(icon: 'wallet', title: 'لديك محفظة بالفعل',
          text: '${c.t('الرقم')} ${masked(d)} ${c.t('مرتبط بمحفظة سبأ. سجّل الدخول بدلاً من ذلك.')}', children: [
        Btn('تسجيل الدخول', onTap: () { Navigator.pop(c); context.app.setMode('login'); }),
        Btn('تغيير الرقم', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
      ]));
      return;
    }
    Navigator.pushNamed(context, '/otp', arguments: d);
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    final bad = digits.length >= 2 && !digits.startsWith('77');
    final rtl = Directionality.of(context) == TextDirection.rtl;
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 20), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        BackBtn(onTap: () => Navigator.of(context).pushReplacementNamed('/onboarding')),
        const Spacer(),
        ActionChip(avatar: const SIcon('language', size: 18), label: Text({'ar': 'العربية', 'fr': 'Français', 'en': 'English'}[a.lang]!, style: ts(14)),
            onPressed: () => langSheet(context), shape: const StadiumBorder(), side: BorderSide(color: p.border)),
      ]),
      Expanded(child: SingleChildScrollView(padding: const EdgeInsets.only(top: 26), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        T(up ? 'افتح محفظتك' : 'تسجيل الدخول', style: ts(30, w: FontWeight.w700)),
        gap(8),
        T(up ? 'أدخل رقم هاتفك، وسنرسل إليك رمز تأكيد.' : 'أدخل رقم هاتفك المسجّل في محفظة سبأ.', style: ts(16, c: p.text2, h: 1.45)),
        gap(24),
        // v3: in Arabic the field follows the page (flag and +253 at the start); the digits stay left-to-right
        FieldBox(label: 'رقم الهاتف', error: bad ? 'أرقام محفظة سبأ تبدأ بـ 77.' : null,
          child: Row(children: [
            Image.asset('assets/djibouti-flag.png', width: 24), const SizedBox(width: 8), Ltr('+253', style: ts(17)),
            Container(width: 1, height: 26, color: p.border, margin: const EdgeInsets.symmetric(horizontal: 12)),
            Expanded(child: TextField(controller: phone, autofocus: true, keyboardType: TextInputType.number, textDirection: TextDirection.ltr,
                textAlign: rtl ? TextAlign.right : TextAlign.left, style: ts(20, w: FontWeight.w600, ls: .6), decoration: bareInput(context, '77 00 00 00'),
                inputFormatters: [FilteringTextInputFormatter.digitsOnly, LengthLimitingTextInputFormatter(8), _PairFormatter()],
                onChanged: (_) => setState(() {}), onSubmitted: (_) => ok ? submit() : null)),
          ])),
        if (!bad) T('8 أرقام تبدأ بـ 77.', style: ts(13, c: p.text2)),
      ]))),
      Btn('متابعة', busyMs: 400, onTap: ok ? submit : null),
      gap(10),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        T(up ? 'لديك محفظة؟' : 'ليس لديك محفظة؟', style: ts(15, c: p.text2)),
        TextButton(onPressed: () => a.setMode(up ? 'login' : 'signup'), child: T(up ? 'تسجيل الدخول' : 'افتح محفظة', style: ts(15, w: FontWeight.w700, c: p.textBrand))),
      ]),
    ]))));
  }
}

class _PairFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(TextEditingValue o, TextEditingValue n) {
    final d = n.text.replaceAll(RegExp(r'\D'), '');
    final s = d.replaceAllMapped(RegExp(r'(\d{2})(?=\d)'), (m) => '${m[1]} ');
    return TextEditingValue(text: s, selection: TextSelection.collapsed(offset: s.length));
  }
}

/// OTP: 6 boxes, own keypad, 45 s resend timer.
class OtpScreen extends StatefulWidget {
  const OtpScreen({super.key});
  @override
  State<OtpScreen> createState() => _OtpState();
}

class _OtpState extends State<OtpScreen> {
  String v = '';
  int left = 45;
  Timer? timer;
  @override
  void initState() { super.initState(); count(); }
  void count() { timer?.cancel(); left = 45; timer = Timer.periodic(const Duration(seconds: 1), (_) => setState(() => left = left > 0 ? left - 1 : 0)); }
  @override
  void dispose() { timer?.cancel(); super.dispose(); }

  void key(String k) {
    if (k == 'del') { if (v.isNotEmpty) setState(() => v = v.substring(0, v.length - 1)); return; }
    if (v.length == 6) return;
    setState(() => v += k);
    if (v.length == 6) {
      Future.delayed(const Duration(milliseconds: 550), () {
        if (!mounted) return;
        final m = context.app.mode;
        Navigator.of(context).pushReplacementNamed(m == 'login' ? '/unlock' : m == 'signup' ? '/register' : '/pin');
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final num = ModalRoute.of(context)?.settings.arguments as String? ?? AppState.demoWallet;
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Align(alignment: AlignmentDirectional.centerStart, child: BackBtn()),
      gap(20),
      T('رمز التأكيد', style: ts(30, w: FontWeight.w700)),
      gap(8),
      Text.rich(TextSpan(style: ts(16, c: p.text2), children: [
        TextSpan(text: '${context.t('أدخل الرمز المرسل إلى')} '),
        TextSpan(text: '\u2066${masked(num)}\u2069', style: ts(16, w: FontWeight.w700, c: p.text)),
      ])),
      gap(28),
      Directionality(textDirection: TextDirection.ltr, child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        for (var i = 0; i < 6; i++) AnimatedContainer(duration: const Duration(milliseconds: 150), width: 48, height: 58, alignment: Alignment.center,
            decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(14),
                border: Border.all(width: 1.5, color: v.length == 6 ? Brand.pos : i < v.length ? Brand.teal : i == v.length ? Brand.gold : p.border)),
            child: Text(i < v.length ? v[i] : '', style: ts(26))),
      ])),
      gap(16),
      Center(child: left > 0
          ? Text('${context.t('إعادة الإرسال بعد')} 0:${left.toString().padLeft(2, '0')}', style: ts(14, c: p.text2))
          : TextButton(onPressed: () { setState(count); toast(context, 'أرسلنا رمزاً جديداً.'); }, child: T('إعادة إرسال الرمز', style: ts(15, c: p.textBrand)))),
      const Spacer(),
      Keypad(onKey: key),
    ]))));
  }
}

/// Create (or confirm) a 4-digit PIN. Also used for reset and change.
class PinScreen extends StatefulWidget {
  const PinScreen({super.key});
  @override
  State<PinScreen> createState() => _PinState();
}

class _PinState extends State<PinScreen> {
  String v = '';
  String? first;
  bool err = false, shake = false;
  void key(String k) {
    if (k == 'del') { if (v.isNotEmpty) setState(() => v = v.substring(0, v.length - 1)); return; }
    if (v.length == 4) return;
    setState(() { v += k; err = false; });
    if (v.length < 4) return;
    Future.delayed(const Duration(milliseconds: 180), () {
      if (!mounted) return;
      final a = context.app;
      if (first == null) return setState(() { first = v; v = ''; });
      if (first == v) {
        if (a.mode == 'reset') { Navigator.of(context).pushNamedAndRemoveUntil('/signin', (_) => false); toast(context, 'تم تغيير رمزك السري. أدخل الرمز الجديد.'); }
        else if (a.mode == 'change') { a.mode = 'login'; Navigator.pop(context); toast(context, 'تم تغيير رمزك السري.'); }
        else { Navigator.of(context).pushReplacementNamed('/bio'); }
        return;
      }
      HapticFeedback.heavyImpact();
      setState(() { err = true; shake = !shake; first = null; v = ''; });
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), r = context.app.mode == 'reset';
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(children: [
      if (context.app.mode == 'change') const Align(alignment: AlignmentDirectional.centerStart, child: BackBtn()),
      gap(32),
      SvgPicture.asset(context.app.dark ? 'assets/logos/emblem-white.svg' : 'assets/logos/emblem-color.svg', height: 56),
      gap(24),
      T(first != null ? (r ? 'أكّد رمزك السري الجديد' : 'أكّد رمزك السري') : (r ? 'أنشئ رمزاً سرياً جديداً' : 'أنشئ رمزك السري'), align: TextAlign.center, style: ts(26, w: FontWeight.w700)),
      gap(8),
      T(first != null ? 'أدخل الأرقام الأربعة نفسها مرة أخرى.' : '4 أرقام تستخدمها لفتح التطبيق وتأكيد عملياتك.', align: TextAlign.center, style: ts(16, c: p.text2)),
      gap(32),
      PinDots(count: v.length, shake: shake),
      if (err) Padding(padding: const EdgeInsets.only(top: 16), child: T('الرمزان غير متطابقين. حاول مرة أخرى.', style: ts(14, w: FontWeight.w700, c: Brand.neg))),
      const Spacer(),
      Keypad(onKey: key),
    ]))));
  }
}

/// Returning user: PIN or biometrics.
class UnlockScreen extends StatefulWidget {
  const UnlockScreen({super.key});
  @override
  State<UnlockScreen> createState() => _UnlockState();
}

class _UnlockState extends State<UnlockScreen> {
  String v = '';
  bool err = false, shake = false;
  void key(String k) {
    if (k == 'bio') return bioSignIn(context);
    if (k == 'del') { if (v.isNotEmpty) setState(() => v = v.substring(0, v.length - 1)); return; }
    if (v.length == 4) return;
    setState(() { v += k; err = false; });
    if (v.length < 4) return;
    Future.delayed(const Duration(milliseconds: 180), () {
      if (!mounted) return;
      if (v == AppState.demoPin) return goHome(context);
      HapticFeedback.heavyImpact();
      setState(() { err = true; shake = !shake; v = ''; });
    });
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(children: [
      Align(alignment: AlignmentDirectional.centerEnd, child: ActionChip(label: T('لست أنت؟', style: ts(14)), shape: const StadiumBorder(), side: BorderSide(color: p.border),
          onPressed: () { a.rememberWallet(null); a.setMode('login'); Navigator.of(context).pushNamedAndRemoveUntil('/signin', (_) => false); })),
      gap(20),
      Avatar(size: 72),
      gap(14),
      T('أهلاً أحمد', align: TextAlign.center, style: ts(28, w: FontWeight.w700)),
      gap(4),
      Ltr('+253 77 •• •• 12', style: ts(16, c: p.text2)),
      gap(28),
      PinDots(count: v.length, shake: shake),
      if (err) Padding(padding: const EdgeInsets.only(top: 16), child: T('الرمز السري غير صحيح. حاول مرة أخرى.', style: ts(14, w: FontWeight.w700, c: Brand.neg))),
      const Spacer(),
      Keypad(onKey: key, bioIcon: a.bio['icon']),
      TextButton(onPressed: () => Navigator.pushNamed(context, '/forgot'), child: T('نسيت رمزك السري؟', style: ts(15, c: p.textBrand))),
    ]))));
  }
}

class ForgotScreen extends StatefulWidget {
  const ForgotScreen({super.key});
  @override
  State<ForgotScreen> createState() => _ForgotState();
}

class _ForgotState extends State<ForgotScreen> {
  final id = TextEditingController();
  DateTime? dob;
  bool tried = false;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final idErr = tried && id.text.trim().length < 4, dobErr = tried && dob == null;
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Align(alignment: AlignmentDirectional.centerStart, child: BackBtn()),
      gap(20),
      T('نسيت رمزك السري؟', style: ts(30, w: FontWeight.w700)),
      gap(8),
      Text.rich(TextSpan(style: ts(16, c: p.text2, h: 1.45), children: [
        TextSpan(text: '${context.t('أكّد هويتك، وسنرسل رمز التأكيد إلى')} '), const TextSpan(text: '\u2066+253 77 •• •• 12\u2069.'),
      ])),
      gap(24),
      FieldBox(label: 'رقم الهوية', icon: 'id-card', error: idErr ? 'أدخل رقم هويتك.' : null,
          child: TextField(controller: id, keyboardType: TextInputType.number, style: ts(16), decoration: bareInput(context, 'كما هو في بطاقة هويتك'), onChanged: (_) => setState(() {}))),
      DateField(label: 'تاريخ الميلاد', value: dob, error: dobErr ? 'أدخل تاريخ ميلادك.' : null, last: DateTime.now(), onPick: (d) => setState(() => dob = d)),
      const Spacer(),
      Btn('إرسال الرمز', busyMs: 600, onTap: () {
        setState(() => tried = true);
        if (id.text.trim().length < 4 || dob == null) return;
        context.app.mode = 'reset';
        Navigator.pushNamed(context, '/otp', arguments: AppState.demoWallet);
      }),
    ]))));
  }
}

/// Date field with the platform date picker.
class DateField extends StatelessWidget {
  const DateField({super.key, required this.label, required this.value, required this.onPick, this.error, this.first, this.last, this.icon = 'calendar'});
  final String label;
  final DateTime? value, first, last;
  final String? error;
  final String? icon;
  final ValueChanged<DateTime> onPick;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return GestureDetector(
      onTap: () async {
        final d = await showDatePicker(context: context, initialDate: value ?? (last ?? DateTime.now()).subtract(const Duration(days: 1)),
            firstDate: first ?? DateTime(1920), lastDate: last ?? DateTime(2100));
        if (d != null) onPick(d);
      },
      child: AbsorbPointer(child: FieldBox(label: label, icon: icon, error: error, child: Text(
        value == null ? 'yyyy-mm-dd' : '${value!.year}-${value!.month.toString().padLeft(2, '0')}-${value!.day.toString().padLeft(2, '0')}',
        textDirection: TextDirection.ltr, style: ts(16, c: value == null ? p.text2.withValues(alpha: .7) : p.text)))),
    );
  }
}

/// Open a wallet: 3 steps with per-field errors.
class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key});
  @override
  State<RegisterScreen> createState() => _RegisterState();
}

class _RegisterState extends State<RegisterScreen> {
  int step = 1;
  final tried = <int>{};
  final name = TextEditingController(), idNo = TextEditingController(), addr = TextEditingController(), ref = TextEditingController();
  String? gender;
  DateTime? dob, issue, expiry;
  String nat = 'جيبوتي', idType = 'بطاقة هوية وطنية';
  bool terms = false;

  Map<String, bool> rules(int s) {
    final now = DateTime.now();
    return switch (s) {
      1 => {'name': name.text.trim().split(RegExp(r'\s+')).length >= 2, 'gender': gender != null, 'dob': dob != null && dob!.isBefore(now)},
      2 => {'idnum': idNo.text.trim().length >= 4, 'issue': issue != null && !issue!.isAfter(now), 'expiry': expiry != null && expiry!.isAfter(now)},
      _ => {'addr': addr.text.trim().length >= 3, 'terms': terms},
    };
  }

  String? e(String k, String msg) => tried.contains(step) && rules(step)[k] == false ? msg : null;

  Widget select(String label, String icon, String value, List<String> opts, ValueChanged<String> on) => FieldBox(label: label, icon: icon,
      child: DropdownButtonHideUnderline(child: DropdownButton<String>(value: value, isExpanded: true, style: ts(16, c: Palette.of(context).text),
          icon: const SIcon('chevron-down', size: 20), dropdownColor: Palette.of(context).bgSurface,
          items: opts.map((o) => DropdownMenuItem(value: o, child: T(o))).toList(), onChanged: (v) => setState(() => on(v!)))));

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final body = switch (step) {
      1 => [
          T('من أنت؟', style: ts(30, w: FontWeight.w700)), gap(8), T('كما هو مكتوب في وثيقة هويتك.', style: ts(16, c: p.text2)), gap(20),
          FieldBox(label: 'الاسم الكامل', icon: 'user', error: e('name', 'أدخل اسمك الكامل كما في هويتك.'),
              child: TextField(controller: name, style: ts(16), decoration: bareInput(context, 'الاسم الأول واسم العائلة'), onChanged: (_) => setState(() {}))),
          T('الجنس', style: ts(14, w: FontWeight.w600)), gap(8),
          Row(children: [for (final g in [('m', 'ذكر'), ('f', 'أنثى')]) Expanded(child: Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: ChoiceChip(
            label: SizedBox(width: double.infinity, child: T(g.$2, align: TextAlign.center)), selected: gender == g.$1, showCheckmark: false,
            selectedColor: Brand.teal, labelStyle: ts(16, c: gender == g.$1 ? Colors.white : p.text), padding: const EdgeInsets.symmetric(vertical: 12),
            onSelected: (_) => setState(() => gender = g.$1))))]),
          if (e('gender', 'اختر الجنس.') != null) Padding(padding: const EdgeInsets.only(top: 6), child: T('اختر الجنس.', style: ts(13, w: FontWeight.w700, c: Brand.neg))),
          gap(16),
          DateField(label: 'تاريخ الميلاد', value: dob, last: DateTime.now(), error: e('dob', 'أدخل تاريخ ميلادك.'), onPick: (d) => setState(() => dob = d)),
          select('الجنسية', 'language', nat, ['جيبوتي', 'إثيوبيا', 'الصومال', 'اليمن', 'فرنسا', 'أخرى'], (v) => nat = v),
        ],
      2 => [
          T('وثيقة هويتك', style: ts(30, w: FontWeight.w700)), gap(8), T('هوية سارية، قد تُطلب في الفرع أو لدى الوكيل.', style: ts(16, c: p.text2)), gap(20),
          select('نوع الهوية', 'id-card', idType, ['بطاقة هوية وطنية', 'جواز سفر', 'بطاقة إقامة'], (v) => idType = v),
          FieldBox(label: 'رقم الهوية', icon: 'key', error: e('idnum', 'أدخل رقم هويتك.'),
              child: TextField(controller: idNo, style: ts(16), decoration: bareInput(context, 'كما هو في بطاقة هويتك'), onChanged: (_) => setState(() {}))),
          Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Expanded(child: DateField(label: 'تاريخ الإصدار', icon: null, value: issue, last: DateTime.now(), error: e('issue', 'أدخل تاريخاً سابقاً.'), onPick: (d) => setState(() => issue = d))),
            const SizedBox(width: 12),
            Expanded(child: DateField(label: 'تاريخ الانتهاء', icon: null, value: expiry, first: DateTime(2000), error: e('expiry', 'هذه الهوية منتهية الصلاحية.'), onPick: (d) => setState(() => expiry = d))),
          ]),
        ],
      _ => [
          T('أين تسكن؟', style: ts(30, w: FontWeight.w700)), gap(8), T('الخطوة الأخيرة.', style: ts(16, c: p.text2)), gap(20),
          FieldBox(label: 'العنوان', icon: 'map-pin', error: e('addr', 'أدخل عنوانك.'),
              child: TextField(controller: addr, style: ts(16), decoration: bareInput(context, 'الحي، الشارع، المدينة'), onChanged: (_) => setState(() {}))),
          FieldBox(label: 'رمز الإحالة', optional: true, icon: 'gift', child: TextField(controller: ref, style: ts(16), decoration: bareInput(context, 'إذا دعاك أحد أصدقائك'))),
          InkWell(onTap: () => setState(() => terms = !terms), child: Row(children: [
            Checkbox(value: terms, activeColor: Brand.teal, onChanged: (v) => setState(() => terms = v!)),
            Expanded(child: Text.rich(TextSpan(style: ts(14), children: [
              TextSpan(text: '${context.t('أوافق على')} '), legalSpan(context, 'شروط الاستخدام'), TextSpan(text: ' ${context.t('و')}'), legalSpan(context, 'سياسة الخصوصية'), const TextSpan(text: '.'),
            ]))),
          ])),
          if (e('terms', 'x') != null) T('يجب الموافقة على الشروط للمتابعة.', style: ts(13, w: FontWeight.w700, c: Brand.neg)),
        ],
    };
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        BackBtn(onTap: () => step > 1 ? setState(() => step--) : Navigator.pop(context)),
        const SizedBox(width: 16),
        Expanded(child: Row(children: [for (var i = 1; i <= 3; i++) Expanded(child: AnimatedContainer(duration: const Duration(milliseconds: 300),
            height: 5, margin: const EdgeInsets.symmetric(horizontal: 3), decoration: BoxDecoration(color: i <= step ? Brand.gold : p.border, borderRadius: BorderRadius.circular(3))))])),
        const SizedBox(width: 12),
        Ltr('$step/3', style: ts(14, c: p.text2)),
      ]),
      gap(22),
      Expanded(child: SingleChildScrollView(key: ValueKey(step), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: body))),
      Btn(step == 3 ? 'إنشاء محفظتي' : 'متابعة', busyMs: step == 3 ? 800 : 0, onTap: () {
        setState(() => tried.add(step));
        if (rules(step).values.contains(false)) return;
        if (step < 3) return setState(() => step++);
        Navigator.of(context).pushReplacementNamed('/pin');
      }),
    ]))));
  }
}

/// Offer biometrics after the PIN.
class BioScreen extends StatefulWidget {
  const BioScreen({super.key});
  @override
  State<BioScreen> createState() => _BioState();
}

class _BioState extends State<BioScreen> {
  bool done = false;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    return Scaffold(body: SafeArea(child: Padding(padding: const EdgeInsets.fromLTRB(24, 12, 24, 16), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      const Spacer(),
      Center(child: BioArt(done: done, size: 132)),
      gap(28),
      T('ادخل بلمسة واحدة', align: TextAlign.center, style: ts(30, w: FontWeight.w700)),
      gap(8),
      T(a.bio['why']!, align: TextAlign.center, style: ts(16, c: p.text2)),
      const Spacer(),
      Btn(a.bio['on']!, onTap: () { setState(() => done = true); toast(context, 'تم تفعيل البصمة.'); Future.delayed(const Duration(milliseconds: 900), () { if (mounted) goHome(context); }); }),
      Btn('لاحقاً', kind: BtnKind.ghost, onTap: () => goHome(context)),
    ]))));
  }
}
