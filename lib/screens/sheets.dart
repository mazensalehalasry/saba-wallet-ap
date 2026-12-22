import 'dart:async';
import 'dart:math';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../core/ui.dart';
import '../data.dart';

/// The user's photo (or a sample character) in every avatar.
class Avatar extends StatelessWidget {
  const Avatar({super.key, this.size = 44});
  final double size;
  @override
  Widget build(BuildContext context) {
    final a = context.app.avatar;
    return Container(width: size, height: size, clipBehavior: Clip.antiAlias, alignment: Alignment.center,
        decoration: const BoxDecoration(shape: BoxShape.circle, color: Brand.gold),
        child: a.isEmpty ? Text('أم', style: ts(size * .36, c: const Color(0xFF0B3A42)))
            : a.endsWith('.svg') ? SvgPicture.asset(a, fit: BoxFit.cover, width: size, height: size) : Image.asset(a, fit: BoxFit.cover, width: size, height: size));
  }
}

/// Face ID / fingerprint art with a gold scan line; turns into a check when done.
class BioArt extends StatefulWidget {
  const BioArt({super.key, this.done = false, this.size = 120, this.scanning = true});
  final bool done, scanning;
  final double size;
  @override
  State<BioArt> createState() => _BioArtState();
}

class _BioArtState extends State<BioArt> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1600))..repeat(reverse: true);
  @override
  void dispose() { c.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), s = widget.size;
    return SizedBox(width: s, height: s, child: AnimatedSwitcher(duration: const Duration(milliseconds: 300), child: widget.done
        ? SIcon('check-circle', key: const ValueKey(1), size: s * .8, color: Brand.pos, accent: Brand.pos)
        : Stack(key: const ValueKey(0), children: [
            SIcon(context.app.bio['icon']!, size: s, color: p.icon, accent: p.icon),
            if (widget.scanning) AnimatedBuilder(animation: c, builder: (_, __) => Positioned(left: s * .18, right: s * .18, top: s * (.2 + .6 * Curves.easeInOut.transform(c.value)),
                child: Container(height: 3, decoration: BoxDecoration(color: Brand.gold, borderRadius: BorderRadius.circular(3))))),
          ])));
  }
}

TextSpan legalSpan(BuildContext context, String ar) => TextSpan(
      text: context.t(ar), style: ts(13, w: FontWeight.w600, c: Palette.of(context).textBrand),
      recognizer: TapGestureRecognizer()..onTap = () => showSheet(context, (c) => SheetBody(icon: 'info', title: ar, text: 'يُضاف النص الرسمي من الإدارة القانونية للبنك.',
          children: [Btn('إغلاق', onTap: () => Navigator.pop(c))])),
    );

void langSheet(BuildContext context) => showSheet(context, (c) {
      final a = c.app;
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        T('اللغة', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(14),
        for (final l in [('ar', 'العربية'), ('fr', 'Français'), ('en', 'English')]) Choice(label: l.$2, on: a.lang == l.$1, onTap: () { a.setLang(l.$1); Navigator.pop(c); }),
      ]);
    });

/// A row in a choice list (language, theme, people…).
class Choice extends StatelessWidget {
  const Choice({super.key, required this.label, this.on = false, required this.onTap, this.icon, this.trailing, this.raw = false});
  final String label;
  final bool on, raw;
  final String? icon, trailing;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Padding(padding: const EdgeInsets.only(bottom: 8), child: Material(color: on ? p.brandSubtle : p.bgApp, borderRadius: BorderRadius.circular(16), child: InkWell(
      borderRadius: BorderRadius.circular(16), onTap: onTap,
      child: Container(height: 56, padding: const EdgeInsets.symmetric(horizontal: 16), child: Row(children: [
        if (icon != null) ...[SIcon(icon!, size: 22), const SizedBox(width: 12)],
        Expanded(child: raw ? Text(label, style: ts(16)) : T(label, style: ts(16))),
        if (trailing != null) Ltr(trailing!, style: ts(14, c: p.text2)),
        if (on) const SIcon('check', size: 20),
      ])),
    )));
  }
}

/// Sign in with Face ID / fingerprint (simulated: the real app waits for local_auth's result).
void bioSignIn(BuildContext context) {
  final nav = Navigator.of(context);
  showSheet(context, (c) => _BioSignIn(onDone: () {
        nav.pop();
        context.app.notice = true;
        nav.pushNamedAndRemoveUntil('/home', (_) => false);
      }));
}

class _BioSignIn extends StatefulWidget {
  const _BioSignIn({required this.onDone});
  final VoidCallback onDone;
  @override
  State<_BioSignIn> createState() => _BioSignInState();
}

class _BioSignInState extends State<_BioSignIn> {
  bool done = false;
  final timers = <Timer>[];
  @override
  void initState() {
    super.initState();
    timers.add(Timer(const Duration(milliseconds: 1100), () => setState(() => done = true)));
    timers.add(Timer(const Duration(milliseconds: 1600), widget.onDone));
  }
  @override
  void dispose() { for (final t in timers) { t.cancel(); } super.dispose(); }
  @override
  Widget build(BuildContext context) => Column(children: [
        BioArt(done: done, size: 110), gap(18),
        T(context.app.bio['name']!, style: ts(20, w: FontWeight.w700)), gap(6),
        T(context.app.bio['signin']!, style: ts(15, c: Palette.of(context).text2)), gap(12),
      ]);
}

void securityNotice(BuildContext context) => showSheet(context, (c) {
      final p = Palette.of(c);
      Widget li(String b, String rest) => Padding(padding: const EdgeInsets.only(bottom: 12), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const SIcon('warning', size: 22, color: Brand.gold), const SizedBox(width: 10),
            Expanded(child: Text.rich(TextSpan(style: ts(15, h: 1.45, c: p.text), children: [TextSpan(text: c.t(b), style: ts(15, w: FontWeight.w700)), TextSpan(text: ' ${c.t(rest)}')]))),
          ]));
      return SheetBody(icon: 'shield-check', title: 'حافظ على أمان حسابك', text: 'حماية حسابك تبدأ منك.', children: [
        li('لا تشارك رمزك السري أو رمز التحقق', 'مع أي شخص، حتى لو ادّعى أنه من موظفي بنك سبأ الأفريقي.'),
        li('لا ننظّم أي مسابقات', 'تطلب رقم حسابك أو رمزك السري أو رمز التحقق.'),
        gap(6), Btn('فهمت', onTap: () => Navigator.pop(c)),
      ]);
    });

/// Rows of label / value (summary, error details, receipt).
Widget sumRows(BuildContext c, List<(String, Widget)> rows) {
  final p = Palette.of(c);
  return Container(
    decoration: BoxDecoration(color: p.bgApp, borderRadius: BorderRadius.circular(16)),
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 4),
    child: Column(children: [
      for (var i = 0; i < rows.length; i++) Container(
        padding: const EdgeInsets.symmetric(vertical: 12),
        decoration: BoxDecoration(border: i == 0 ? null : Border(top: BorderSide(color: p.border))),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 120, child: T(rows[i].$1, style: ts(14, c: p.text2))),
          Expanded(child: Align(alignment: AlignmentDirectional.centerEnd, child: DefaultTextStyle.merge(style: ts(15, w: FontWeight.w600), textAlign: TextAlign.end, child: rows[i].$2))),
        ]),
      ),
    ]),
  );
}

void failSheet(BuildContext context, String title, String text, [List<(String, Widget)> rows = const []]) => showSheet(context, (c) => SheetBody(
      icon: 'error', error: true, title: title, text: text, children: [
        if (rows.isNotEmpty) ...[sumRows(c, rows), gap(16)],
        Btn('حسناً', onTap: () => Navigator.pop(c)),
      ]));

void noInternet(BuildContext context) => showSheet(context, (c) => SheetBody(icon: 'wifi-off', error: true, title: 'لا يوجد اتصال بالإنترنت',
        text: 'تأكد من اتصالك بشبكة Wi-Fi أو بيانات الجوال، ثم حاول مرة أخرى.', children: [
      Btn('إعادة المحاولة', onTap: () { if (c.app.offline) { toast(context, 'ما زال الاتصال غير متوفر.'); } else { Navigator.pop(c); toast(context, 'تم الاتصال.'); } }),
      Btn('إغلاق', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
    ]));

/// Branded ticket (receipt and history details).
class Ticket extends StatelessWidget {
  const Ticket({super.key, required this.title, this.amount, this.cur = 'DJF', this.tone = '', required this.rows, this.hideName = false});
  final String title, cur, tone;
  final String? amount;
  final List<(String, Widget)> rows;
  final bool hideName;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), dark = context.app.dark;
    final col = tone == 'pos' ? Brand.pos : tone == 'neg' ? p.text : p.text;
    return Container(
      decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(24), border: Border.all(color: p.border)),
      padding: const EdgeInsets.all(18),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Row(children: [
          SvgPicture.asset(dark ? 'assets/logos/emblem-white.svg' : 'assets/logos/emblem-color.svg', height: 34),
          const Spacer(),
          Container(padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6), decoration: BoxDecoration(color: Brand.pos.withValues(alpha: .12), borderRadius: BorderRadius.circular(99)),
              child: Row(children: [const SIcon('check-circle', size: 16, color: Brand.pos, accent: Brand.pos), const SizedBox(width: 6), T('ناجحة', style: ts(13, w: FontWeight.w700, c: Brand.pos))])),
        ]),
        gap(16),
        T(title, align: TextAlign.center, style: ts(18, w: FontWeight.w700)),
        if (amount != null && amount!.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Center(child: money(amount!, cur, size: 34, color: col, w: FontWeight.w700))),
        gap(14),
        CustomPaint(painter: _Dash(p.border), size: const Size(double.infinity, 1)),
        gap(6),
        for (final r in rows) Padding(padding: const EdgeInsets.symmetric(vertical: 8), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(width: 128, child: T(r.$1, style: ts(14, c: p.text2))),
          Expanded(child: Align(alignment: AlignmentDirectional.centerEnd, child: DefaultTextStyle.merge(style: ts(14, w: FontWeight.w600), textAlign: TextAlign.end, child: r.$2))),
        ])),
        gap(8),
        T('محفظة سبأ · بنك سبأ الأفريقي', align: TextAlign.center, style: ts(12, c: p.text2)),
      ]),
    );
  }
}

class _Dash extends CustomPainter {
  _Dash(this.c);
  final Color c;
  @override
  void paint(Canvas canvas, Size s) {
    final pt = Paint()..color = c..strokeWidth = 1.2;
    for (double x = 0; x < s.width; x += 9) { canvas.drawLine(Offset(x, 0), Offset(min(x + 5, s.width), 0), pt); }
  }
  @override
  bool shouldRepaint(_) => false;
}

Widget copyable(BuildContext context, String v, {bool big = false}) => Row(mainAxisSize: MainAxisSize.min, children: [
      Ltr(v, style: big ? ts(20, w: FontWeight.w700, ls: 2) : null),
      IconButton(visualDensity: VisualDensity.compact, tooltip: context.t('نسخ'), icon: const SIcon('copy', size: 18),
          onPressed: () { Clipboard.setData(ClipboardData(text: v)); toast(context, 'تم النسخ.'); }),
    ]);

/// Remittance reports by date range.
void reportsSheet(BuildContext context, String partner) => showSheet(context, (c) => _Reports(partner));

class _Reports extends StatefulWidget {
  const _Reports(this.partner);
  final String partner;
  @override
  State<_Reports> createState() => _ReportsState();
}

class _ReportsState extends State<_Reports> {
  DateTime? from, to;
  bool shown = false;
  @override
  Widget build(BuildContext context) {
    Widget date(String l, DateTime? v, ValueChanged<DateTime> on) => GestureDetector(
        onTap: () async { final d = await showDatePicker(context: context, initialDate: DateTime.now(), firstDate: DateTime(2020), lastDate: DateTime.now()); if (d != null) on(d); },
        child: AbsorbPointer(child: FieldBox(label: l, icon: 'calendar', child: Text(v == null ? 'yyyy-mm-dd' : v.toString().substring(0, 10), textDirection: TextDirection.ltr, style: ts(16)))));
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text('${context.t('تقارير الحوالات ·')} ${context.t(widget.partner)}', textAlign: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(16),
      date('من تاريخ', from, (d) => setState(() => from = d)),
      date('إلى تاريخ', to, (d) => setState(() => to = d)),
      if (shown) Padding(padding: const EdgeInsets.only(bottom: 12), child: T('لا توجد حوالات في هذه الفترة.', align: TextAlign.center, style: ts(15, w: FontWeight.w600))),
      Btn('عرض التقرير', onTap: () => setState(() => shown = true)),
      Btn('إغلاق', kind: BtnKind.ghost, onTap: () => Navigator.pop(context)),
    ]);
  }
}

/// History row details: the same ticket as the receipt.
void histSheet(BuildContext context, int i) {
  final h = kHist[i], ref = '${84317562 + i * 7919}';
  showSheet(context, (c) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        Ticket(title: h[0], amount: '${h[4] == 'pos' ? '+' : '−'}${h[2]}', cur: h[3], tone: h[4], rows: [
          ('رقم العملية', copyable(c, ref)), ('الوقت', T(h[1])), ('المبلغ', money(h[2], h[3])),
        ]),
        gap(12),
        Row(children: [
          Expanded(child: _RcAct('share', 'مشاركة', () { Navigator.pop(c); toast(context, 'تم فتح قائمة المشاركة.'); })),
          Expanded(child: _RcAct('pdf', 'PDF', () { Navigator.pop(c); toast(context, 'تم تنزيل الإيصال بصيغة PDF.'); })),
        ]),
        gap(8), Btn('رجوع', onTap: () => Navigator.pop(c)),
      ]));
}

class _RcAct extends StatelessWidget {
  const _RcAct(this.icon, this.label, this.onTap);
  final String icon, label;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => InkWell(borderRadius: BorderRadius.circular(16), onTap: onTap, child: Padding(
      padding: const EdgeInsets.symmetric(vertical: 10),
      child: Column(children: [SIcon(icon, size: 24), gap(6), T(label, style: ts(13))])));
}

/// Receipt after a confirmed operation.
void receiptSheet(BuildContext context, Map<String, dynamic> s, {required VoidCallback onRepeat}) {
  final spec = kReceipt[s['form']] ?? kReceipt['wallet']!;
  final rnd = Random(), d = DateTime.now();
  String two(int x) => x.toString().padLeft(2, '0');
  final ref = '${10000000 + rnd.nextInt(90000000)}', remitNo = '${1000000000 + rnd.nextInt(899999999)}', voucher = '${100000 + rnd.nextInt(900000)}';
  final cur = s['cur'] as String, amt = (s['amt'] as num?) ?? 0, form = s['form'] as String;
  String acct(String c) => '${c == 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي'} · ';
  final tone = form == 'dmoney-in' ? 'pos' : form == 'between' ? '' : 'neg';
  final after = amt > 0 && s['from'] == true && form != 'dmoney-in' ? fmt(AppState.bal[cur]! - amt) : null;
  showSheet(context, (c) => _Receipt(
        title: spec.$1, tone: tone, cur: cur,
        amount: amt > 0 && !spec.$3 ? '${{'pos': '+', 'neg': '−'}[tone] ?? ''}${fmt(amt)}' : null,
        name: s['name'] as String? ?? '', after: after, noAmount: spec.$3, onRepeat: onRepeat,
        rows: (hide) => [
          ('رقم العملية', copyable(c, ref)),
          for (final r in spec.$2)
            ...(() {
              final k = r.split(':')[0], l = r.contains(':') ? r.split(':')[1] : '';
              final name = s['name'] as String? ?? '';
              final masked = name.split(' ').where((w) => w.isNotEmpty).map((w) => '${w.characters.first}***').join(' ');
              return switch (k) {
                'dest' => [('الجهة', T(l))],
                'bank' => (s['bank'] as String? ?? '').isEmpty ? <(String, Widget)>[] : [('البنك', T(s['bank']))],
                'partner' => [(form.contains('remit') ? 'الجهة / الدولة' : 'الجهة', T(s['partner'] ?? ''))],
                'name' => name.isEmpty ? <(String, Widget)>[] : [(l, Text(hide ? masked : c.t(name)))],
                'to' => [(l, Ltr(s['to'] ?? ''))],
                'phone' => [(l, Ltr(s['to'] ?? ''))],
                'from' || 'into' => [(k == 'from' ? 'من حساب' : 'إلى حساب', Text('${c.t(acct(cur))}\u206677 •• •• 12\u2069'))],
                'toAcct' => [('إلى حساب', Text('${c.t(acct(cur == 'USD' ? 'DJF' : 'USD'))}\u206677 •• •• 12\u2069'))],
                'remitNo' => [('رقم الحوالة للمستلم', copyable(c, remitNo))],
                'voucher' => [('رمز القسيمة', copyable(c, voucher, big: true))],
                'time' => [('الوقت', Ltr('${d.year}/${two(d.month)}/${two(d.day)} - ${two(d.hour)}:${two(d.minute)}:${two(d.second)}'))],
                'net' => [('الصافي', money(fmt(amt), cur))],
                'fees' => [('الرسوم', T('حسب تعرفة البنك', style: ts(14, c: Palette.of(c).text2)))],
                _ => <(String, Widget)>[],
              };
            })(),
        ],
      ));
}

class _Receipt extends StatefulWidget {
  const _Receipt({required this.title, required this.tone, required this.cur, this.amount, required this.name, this.after, required this.noAmount, required this.onRepeat, required this.rows});
  final String title, tone, cur, name;
  final String? amount, after;
  final bool noAmount;
  final VoidCallback onRepeat;
  final List<(String, Widget)> Function(bool hideName) rows;
  @override
  State<_Receipt> createState() => _ReceiptState();
}

class _ReceiptState extends State<_Receipt> {
  bool showBal = false, share = false, showName = true;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Ticket(title: widget.title, amount: widget.amount, cur: widget.cur, tone: widget.tone, rows: widget.rows(!showName)),
      if (widget.after != null) Padding(padding: const EdgeInsets.only(top: 10), child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        T('الرصيد بعد العملية:', style: ts(14, c: p.text2)), const SizedBox(width: 8),
        showBal ? money(widget.after!, widget.cur) : Text('••••', style: ts(15, w: FontWeight.w700)),
        IconButton(tooltip: context.t(showBal ? 'إخفاء الرصيد' : 'إظهار الرصيد'), onPressed: () => setState(() => showBal = !showBal), icon: SIcon(showBal ? 'eye-off' : 'eye', size: 20)),
      ])),
      Row(children: [
        Expanded(child: _RcAct('share', 'مشاركة', () => setState(() => share = !share))),
        Expanded(child: _RcAct('pdf', 'PDF', () { Navigator.pop(context); toast(context, 'تم تنزيل الإيصال بصيغة PDF.'); })),
        if (!widget.noAmount) Expanded(child: _RcAct('repeat', 'تكرار', () { Navigator.pop(context); widget.onRepeat(); })),
      ]),
      AnimatedSize(duration: const Duration(milliseconds: 250), curve: Motion.easeOut, child: !share ? const SizedBox(width: double.infinity) : Column(children: [
        if (widget.name.isNotEmpty) SwitchListTile(value: showName, activeThumbColor: Brand.teal, onChanged: (v) => setState(() => showName = v), title: T('إظهار الاسم عند المشاركة', style: ts(15))),
        Row(children: [
          Expanded(child: Btn('صورة', icon: 'image', kind: BtnKind.secondary, onTap: () { Navigator.pop(context); toast(context, 'تم فتح قائمة المشاركة.'); })),
          const SizedBox(width: 10),
          Expanded(child: Btn('PDF', icon: 'pdf', kind: BtnKind.secondary, onTap: () { Navigator.pop(context); toast(context, 'تم فتح قائمة المشاركة.'); })),
        ]),
        gap(),
      ])),
      gap(6),
      Btn('رجوع', onTap: () => Navigator.pop(context)),
    ]);
  }
}

/// Confirm with biometrics (PIN is the fallback). iPhone: tap starts Face ID; Android: sensor is listening at once.
void bioConfirmSheet(BuildContext context, {required String summary, required VoidCallback onOk, required VoidCallback onPin}) =>
    showSheet(context, (c) => _BioConfirm(summary: summary, onOk: onOk, onPin: onPin));

class _BioConfirm extends StatefulWidget {
  const _BioConfirm({required this.summary, required this.onOk, required this.onPin});
  final String summary;
  final VoidCallback onOk, onPin;
  @override
  State<_BioConfirm> createState() => _BioConfirmState();
}

class _BioConfirmState extends State<_BioConfirm> {
  late bool idle = context.app.ios;
  bool done = false;
  Timer? t;
  @override
  void dispose() { t?.cancel(); super.dispose(); }
  void finish() {
    if (done) return;
    setState(() => done = true);
    t = Timer(const Duration(milliseconds: 650), () { Navigator.pop(context); widget.onOk(); });
  }
  @override
  Widget build(BuildContext context) {
    final a = context.app, p = Palette.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      T('تأكيد العملية', align: TextAlign.center, style: ts(20, w: FontWeight.w700)),
      if (widget.summary.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 6), child: Text(widget.summary, textAlign: TextAlign.center, style: ts(15, c: p.text2))),
      gap(18),
      Center(child: Semantics(button: true, label: context.t(a.bio['confirmBtn']!), child: GestureDetector(
        // shortcut: the real app calls local_auth and waits for the OS result, not a timer
        onTap: () { if (idle) { setState(() => idle = false); t = Timer(const Duration(milliseconds: 1200), finish); } else { t = Timer(const Duration(milliseconds: 350), finish); } },
        child: BioArt(done: done, size: 110, scanning: !idle),
      ))),
      gap(12),
      T(done ? 'تم التحقق' : idle ? a.bio['tap']! : a.bio['scanning']!, align: TextAlign.center, style: ts(15, w: FontWeight.w600)),
      gap(18),
      Btn('استخدم الرمز السري', icon: 'lock', kind: BtnKind.secondary, onTap: () { t?.cancel(); Navigator.pop(context); widget.onPin(); }),
      Btn('إلغاء', kind: BtnKind.ghost, onTap: () { t?.cancel(); Navigator.pop(context); }),
    ]);
  }
}

/// Contacts / favourites picker for the beneficiary field.
Future<String?> peopleSheet(BuildContext context, bool fav) => showSheet<String>(context, (c) => _People(fav));

class _People extends StatefulWidget {
  const _People(this.fav);
  final bool fav;
  @override
  State<_People> createState() => _PeopleState();
}

class _PeopleState extends State<_People> {
  String q = '';
  @override
  Widget build(BuildContext context) {
    final list = (widget.fav ? kFavs : kPeople).where((p) => p[0].contains(q) || p[1].replaceAll(' ', '').contains(q.replaceAll(' ', ''))).toList();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Text('${context.t(widget.fav ? 'المفضلة' : 'جهات الاتصال')}  ${(widget.fav ? kFavs : kPeople).length}', textAlign: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(14),
      FieldBox(icon: 'search', child: TextField(style: ts(16), decoration: bareInput(context, 'بحث بالاسم أو الرقم'), onChanged: (v) => setState(() => q = v.trim()))),
      if (list.isEmpty) Padding(padding: const EdgeInsets.all(16), child: T('لا توجد نتائج.', align: TextAlign.center)),
      for (final p in list) Choice(label: p[0], icon: widget.fav ? 'heart' : 'user', trailing: p[1], onTap: () => Navigator.pop(context, p[1])),
      Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(context)),
    ]);
  }
}

void myQrSheet(BuildContext context) => showSheet(context, (c) => SheetBody(icon: 'qr-code', title: 'رمز QR الخاص بك',
        text: 'شارك الرمز ليحوّل إليك الآخرون مباشرة. يظهر الرمز الحقيقي في التطبيق.', children: [
      Center(child: Ltr('77 •• •• 12 · DJF', style: ts(16, w: FontWeight.w700))), gap(16),
      Btn('مشاركة', onTap: () { Navigator.pop(c); toast(context, 'تم فتح قائمة المشاركة.'); }),
      Btn('إغلاق', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
    ]));
