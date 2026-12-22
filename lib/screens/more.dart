import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart' hide Path; // flutter_map has its own Path<LatLng>
import 'package:flutter_svg/flutter_svg.dart';
import 'package:latlong2/latlong.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../core/ui.dart';
import '../data.dart';
import 'home.dart';
import 'sheets.dart';

class HistoryScreen extends StatelessWidget {
  const HistoryScreen({super.key});
  @override
  Widget build(BuildContext context) => Scaffold(body: SafeArea(child: Column(children: [
        TopBar('سجل العمليات', actions: [GlassBtn(icon: 'refresh', label: 'تحديث', size: 44, onTap: () => toast(context, 'تم تحديث السجل.'))]),
        Expanded(child: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 24), children: [for (var i = 0; i < kHist.length; i++) HistRow(i)])),
      ])));
}

class NotifScreen extends StatelessWidget {
  const NotifScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    return Scaffold(body: SafeArea(child: Column(children: [
      TopBar('الإشعارات', actions: [if (a.unread.isNotEmpty) TextButton(onPressed: () => a.readNotif(null), child: T('قراءة الكل', style: ts(14, c: p.textBrand)))]),
      Expanded(child: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 24), children: [
        for (var i = 0; i < kNotif.length; i++) Padding(padding: const EdgeInsets.only(bottom: 10), child: Material(
          color: a.unread.contains(i) ? p.brandSubtle : p.bgSurface, borderRadius: BorderRadius.circular(18),
          child: InkWell(borderRadius: BorderRadius.circular(18), onTap: () => a.readNotif(i), child: Padding(padding: const EdgeInsets.all(16), child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SIcon(kNotif[i][0], size: 26, color: p.textBrand), const SizedBox(width: 12),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              T(kNotif[i][1], style: ts(16, w: FontWeight.w600)), gap(4), T(kNotif[i][2], style: ts(14, c: p.text2, h: 1.4)), gap(6), T(kNotif[i][3], style: ts(12, c: p.text2)),
            ])),
            if (a.unread.contains(i)) const CircleAvatar(radius: 4, backgroundColor: Brand.gold),
          ]))),
        )),
      ])),
    ])));
  }
}

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({super.key});
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    Widget group(String title, List<Widget> rows) => Padding(padding: const EdgeInsets.only(bottom: 18), child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          Padding(padding: const EdgeInsets.only(bottom: 8), child: T(title, style: ts(14, w: FontWeight.w700, c: p.text2))),
          Container(decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(18)), clipBehavior: Clip.antiAlias, child: Column(children: [
            for (var i = 0; i < rows.length; i++) ...[if (i > 0) Divider(height: 1, color: p.border, indent: 16, endIndent: 16), rows[i]],
          ])),
        ]));
    Widget row(String icon, String label, VoidCallback onTap, {String? value, bool danger = false}) => ListTile(
        onTap: onTap, minTileHeight: 56, leading: SIcon(icon, size: 22, color: danger ? Brand.neg : null, accent: danger ? Brand.neg : null),
        title: T(label, style: ts(16, c: danger ? Brand.neg : p.text)),
        trailing: Row(mainAxisSize: MainAxisSize.min, children: [if (value != null) Text(value, style: ts(14, c: p.text2)), const SizedBox(width: 4), if (!danger) SIcon('chevron-right', size: 18, color: p.text2, flipRtl: true)]));
    Widget sw(String label, bool v, ValueChanged<bool> on) => SwitchListTile(value: v, onChanged: on, activeThumbColor: Colors.white, activeTrackColor: Brand.teal,
        secondary: SIcon(a.bio['icon']!, size: 22), title: T(label, style: ts(16)));
    return Scaffold(body: SafeArea(child: Column(children: [
      TopBar('حسابي'),
      Expanded(child: ListView(padding: const EdgeInsets.fromLTRB(20, 8, 20, 30), children: [
        Center(child: Stack(children: [
          const Avatar(size: 96),
          PositionedDirectional(bottom: 0, end: 0, child: GestureDetector(onTap: () => avatarSheet(context), child: Container(width: 34, height: 34,
              decoration: BoxDecoration(color: Brand.teal, shape: BoxShape.circle, border: Border.all(color: p.bgApp, width: 3)),
              alignment: Alignment.center, child: const SIcon('camera', size: 16, color: Colors.white, accent: Colors.white)))),
        ])),
        gap(12),
        T('أحمد محمد علي', align: TextAlign.center, style: ts(22, w: FontWeight.w700)),
        gap(4),
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [T('رقم الحساب', style: ts(14, c: p.text2)), const SizedBox(width: 6), Ltr('77 •• •• 12', style: ts(14, w: FontWeight.w600))]),
        gap(10),
        Center(child: Btn('رمز QR الخاص بي', icon: 'qr-code', kind: BtnKind.secondary, onTap: () => myQrSheet(context))),
        gap(20),
        group('الخصوصية والأمان', [
          sw(a.bio['login']!, a.bioLogin, (v) { a.bioLogin = v; a.touch(); }),
          sw(a.bio['auto']!, a.bioAuto, (v) { a.bioAuto = v; a.touch(); }),
          sw(a.bio['confirm']!, a.bioConfirm, (v) { a.bioConfirm = v; a.touch(); }),
          row('key', 'تغيير الرمز السري', () { a.mode = 'change'; Navigator.pushNamed(context, '/pin'); }),
          row('device', 'تغيير الجهاز المعتمد', () => showSheet(context, (c) => SheetBody(icon: 'device', title: 'تغيير الجهاز المعتمد',
              text: 'استخدم هذه الخدمة لاعتماد هذا الجهاز للدخول إلى حسابك. بعد التأكيد يصبح هذا الجهاز هو الجهاز المعتمد الوحيد.', children: [
                Row(crossAxisAlignment: CrossAxisAlignment.start, children: [const SIcon('warning', size: 20, color: Brand.gold), const SizedBox(width: 8),
                  Expanded(child: T('تنبيه أمني: لا تؤكد الطلب إلا إذا كنت أنت من طلب تغيير الجهاز.', style: ts(14, w: FontWeight.w700)))]),
                gap(16),
                Btn('تأكيد الطلب', onTap: () { Navigator.pop(c); toast(context, 'تم إرسال رمز التحقق إلى رقمك المسجّل.'); }),
                Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
              ]))),
        ]),
        group('إعدادات إضافية', [
          row('language', 'اللغة', () => langSheet(context), value: {'ar': 'العربية', 'fr': 'Français', 'en': 'English'}[a.lang]),
          row('theme', 'المظهر', () => showSheet(context, (c) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                T('اختر المظهر', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(14),
                Choice(label: 'نهاري', icon: 'sun', on: !a.dark, onTap: () { a.setDark(false); Navigator.pop(c); }),
                Choice(label: 'ليلي', icon: 'moon', on: a.dark, onTap: () { a.setDark(true); Navigator.pop(c); }),
              ])), value: context.t(a.dark ? 'ليلي' : 'نهاري')),
          row('info', 'حول التطبيق', () => showSheet(context, (c) => SheetBody(icon: 'info', title: 'حول التطبيق',
              text: 'مع محفظة سبأ تدير أموالك بسهولة: تحويل داخل جيبوتي وخارجها، الدفع بالرمز، سداد الفواتير، تعبئة الرصيد، والمتجر الرقمي.',
              children: [Btn('إغلاق', onTap: () => Navigator.pop(c))]))),
        ]),
        // review switches for the demo (not in the real app): device type and no-connection state
        group('المراجعة', [
          SwitchListTile(value: a.ios, onChanged: a.setIos, activeTrackColor: Brand.teal, secondary: const SIcon('face-id', size: 22), title: T('iPhone (Face ID)', style: ts(16))),
          SwitchListTile(value: a.offline, onChanged: (v) { a.offline = v; a.touch(); }, activeTrackColor: Brand.teal, secondary: const SIcon('wifi-off', size: 22), title: T('بدون اتصال', style: ts(16))),
        ]),
        group('', [row('logout', 'تسجيل الخروج', () => showSheet(context, (c) => SheetBody(icon: 'logout', title: 'تسجيل الخروج', text: 'هل تريد تسجيل الخروج من محفظة سبأ؟', children: [
              Btn('تسجيل الخروج', onTap: () => Navigator.of(context).pushNamedAndRemoveUntil('/signin', (_) => false)),
              Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
            ])), danger: true)]),
      ])),
    ])));
  }
}

/// shortcut: camera and gallery need image_picker; the demo offers the sample characters only.
void avatarSheet(BuildContext context) => showSheet(context, (c) {
      final a = c.app;
      const files = ['1.png', '2.svg', '3.svg', '4.svg', '5.svg', '6.svg', '7.svg'];
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        T('اختر شخصية', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(16),
        Wrap(alignment: WrapAlignment.center, spacing: 12, runSpacing: 12, children: [
          for (final f in files) GestureDetector(
            onTap: () { a.setAvatar('assets/avatars/avatar-$f'); Navigator.pop(c); toast(context, 'تم تحديث صورتك.'); },
            child: Container(width: 64, height: 64, padding: const EdgeInsets.all(3),
                decoration: BoxDecoration(shape: BoxShape.circle, border: Border.all(color: a.avatar.endsWith(f) ? Brand.gold : Colors.transparent, width: 2.5)),
                child: ClipOval(child: f.endsWith('.svg') ? SvgPicture.asset('assets/avatars/avatar-$f', fit: BoxFit.cover) : Image.asset('assets/avatars/avatar-$f', fit: BoxFit.cover))),
          ),
        ]),
        gap(16),
        if (a.avatar.isNotEmpty) Btn('إزالة الصورة', kind: BtnKind.secondary, onTap: () { a.setAvatar(''); Navigator.pop(c); toast(context, 'تمت إزالة الصورة.'); }),
        Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
      ]);
    });

/// Support chat with canned replies (sample).
class ChatScreen extends StatefulWidget {
  const ChatScreen({super.key});
  @override
  State<ChatScreen> createState() => _ChatState();
}

class _ChatState extends State<ChatScreen> {
  final msgs = <(bool, String)>[(false, 'مرحباً، كيف يمكننا مساعدتك اليوم؟')];
  final input = TextEditingController();
  final scroll = ScrollController();
  bool typing = false;
  void send(String s) {
    s = s.trim();
    if (s.isEmpty) return;
    setState(() { msgs.add((true, s)); typing = true; input.clear(); });
    _down();
    Timer(const Duration(milliseconds: 1100), () {
      if (!mounted) return;
      setState(() { typing = false; msgs.add((false, kReplies[s] ?? 'شكراً لرسالتك. سيرد عليك أحد موظفينا قريباً.')); });
      _down();
    });
  }
  void _down() => WidgetsBinding.instance.addPostFrameCallback((_) { if (scroll.hasClients) scroll.animateTo(scroll.position.maxScrollExtent, duration: const Duration(milliseconds: 300), curve: Motion.easeOut); });

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    Widget bubble(bool me, String s) => Align(
        alignment: me ? AlignmentDirectional.centerEnd : AlignmentDirectional.centerStart,
        child: Container(constraints: const BoxConstraints(maxWidth: 280), margin: const EdgeInsets.only(bottom: 8), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(color: me ? Brand.teal : p.bgSurface, borderRadius: BorderRadius.circular(18)),
            child: T(s, style: ts(15, c: me ? Colors.white : p.text, h: 1.4))));
    return Scaffold(body: SafeArea(child: Column(children: [
      // WhatsApp support 77 03 11 11 and the call centre 6666 (user 22-12)
      TopBar('خدمة العملاء', actions: [
        Row(children: [const CircleAvatar(radius: 4, backgroundColor: Brand.pos), const SizedBox(width: 6), T('متصل الآن', style: ts(13, c: p.text2))]),
        const SizedBox(width: 10),
        GlassBtn(icon: 'soc-whatsapp', label: 'واتساب', size: 40, onTap: () => launchUrl(Uri.parse('https://wa.me/25377031111'), mode: LaunchMode.externalApplication)),
        const SizedBox(width: 8),
        GlassBtn(icon: 'phone', label: 'اتصال', size: 40, onTap: () => launchUrl(Uri.parse('tel:6666'))),
      ]),
      Expanded(child: ListView(controller: scroll, padding: const EdgeInsets.all(20), children: [
        for (final m in msgs) bubble(m.$1, m.$2),
        if (typing) Align(alignment: AlignmentDirectional.centerStart, child: Text('•••', style: ts(22, c: p.text2))),
      ])),
      SizedBox(height: 44, child: ListView(scrollDirection: Axis.horizontal, padding: const EdgeInsets.symmetric(horizontal: 16), children: [
        for (final q in kReplies.keys) Padding(padding: const EdgeInsetsDirectional.only(end: 8), child: ActionChip(label: T(q, style: ts(14)), onPressed: () => send(q), shape: const StadiumBorder(), side: BorderSide(color: p.border))),
      ])),
      Padding(padding: const EdgeInsets.fromLTRB(16, 8, 16, 12), child: Row(children: [
        Expanded(child: FieldBox(child: TextField(controller: input, style: ts(16), decoration: bareInput(context, 'اكتب رسالتك…'), onSubmitted: send))),
        const SizedBox(width: 8),
        Padding(padding: const EdgeInsets.only(bottom: 16), child: SqBtn('send', label: 'إرسال', onTap: () => send(input.text))),
      ])),
    ])));
  }
}

/// QR scanner. shortcut: no camera package yet (mobile_scanner later); "scan" fills a sample cashier code.
class ScanScreen extends StatefulWidget {
  const ScanScreen({super.key});
  @override
  State<ScanScreen> createState() => _ScanState();
}

class _ScanState extends State<ScanScreen> with SingleTickerProviderStateMixin {
  late final c = AnimationController(vsync: this, duration: const Duration(milliseconds: 1800))..repeat(reverse: true);
  bool flash = false;
  @override
  void dispose() { c.dispose(); super.dispose(); }
  void found() {
    final pick = ModalRoute.of(context)?.settings.arguments == true;
    if (pick) { Navigator.pop(context, '482913'); } else { Navigator.pop(context); toast(context, 'تمت قراءة الرمز.'); }
  }
  @override
  Widget build(BuildContext context) => Scaffold(backgroundColor: Colors.black, body: SafeArea(child: Column(children: [
        Padding(padding: const EdgeInsets.all(16), child: Row(children: [
          GlassBtn(icon: 'close', label: 'إغلاق', onDark: true, size: 44, onTap: () => Navigator.pop(context)),
          const SizedBox(width: 12), Expanded(child: T('مسح رمز QR', style: ts(20, w: FontWeight.w600, c: Colors.white))),
        ])),
        T('وجّه الكاميرا نحو رمز الكاشير أو التاجر أو الوكيل.', align: TextAlign.center, style: ts(15, c: Colors.white70)),
        Expanded(child: Center(child: GestureDetector(onTap: found, child: SizedBox(width: 250, height: 250, child: Stack(children: [
          Container(decoration: BoxDecoration(border: Border.all(color: Brand.gold, width: 3), borderRadius: BorderRadius.circular(28))),
          AnimatedBuilder(animation: c, builder: (_, __) => Positioned(left: 20, right: 20, top: 20 + 206 * c.value, child: Container(height: 2, color: Brand.gold))),
        ]))))),
        Padding(padding: const EdgeInsets.fromLTRB(24, 0, 24, 24), child: Row(mainAxisAlignment: MainAxisAlignment.spaceEvenly, children: [
          for (final b in [('flash', 'الفلاش'), ('image', 'من الصور'), ('qr-code', 'رمزي')]) GestureDetector(
            onTap: () => b.$1 == 'flash' ? setState(() => flash = !flash) : b.$1 == 'image' ? found() : myQrSheet(context),
            child: Column(children: [
              GlassBtnStatic(icon: b.$1, on: b.$1 == 'flash' && flash), gap(6), T(b.$2, style: ts(13, c: Colors.white)),
            ])),
        ])),
      ])));
}

class GlassBtnStatic extends StatelessWidget {
  const GlassBtnStatic({super.key, required this.icon, this.on = false});
  final String icon;
  final bool on;
  @override
  Widget build(BuildContext context) => Glass(radius: 28, tint: on ? Brand.gold.withValues(alpha: .5) : Colors.white.withValues(alpha: .12),
      child: SizedBox(width: 56, height: 56, child: Center(child: SIcon(icon, size: 24, color: Colors.white, accent: Brand.gold))));
}

/// Glass two-option switch with a sliding thumb (branches/ATMs, month/6 months).
class GlassSwitch extends StatelessWidget {
  const GlassSwitch({super.key, required this.items, required this.value, required this.onChanged});
  final List<(String, String)> items; // (id, label)
  final String value;
  final ValueChanged<String> onChanged;
  @override
  Widget build(BuildContext context) {
    final i = items.indexWhere((e) => e.$1 == value);
    final p = Palette.of(context);
    return Glass(radius: 22, child: SizedBox(height: 44, width: 292, child: Stack(children: [
      AnimatedAlign(duration: const Duration(milliseconds: 320), curve: Motion.spring,
          alignment: AlignmentDirectional(i == 0 ? -1 : 1, 0).resolve(Directionality.of(context)),
          child: Container(width: 146, height: 44, padding: const EdgeInsets.all(4), child: Container(decoration: BoxDecoration(color: Brand.teal, borderRadius: BorderRadius.circular(18))))),
      Row(children: [for (final it in items) Expanded(child: GestureDetector(behavior: HitTestBehavior.opaque, onTap: () => onChanged(it.$1),
          child: Center(child: T(it.$2, style: ts(14, w: FontWeight.w600, c: it.$1 == value ? Colors.white : p.text)))))]),
    ])));
  }
}

/// Statistics & reports (sample figures; December = the history rows).
class StatsScreen extends StatefulWidget {
  const StatsScreen({super.key});
  @override
  State<StatsScreen> createState() => _StatsState();
}

class _StatsState extends State<StatsScreen> {
  String per = 'm';
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final months = per == 'm' ? kMonths.sublist(5) : kMonths;
    final inn = months.fold<int>(0, (s, m) => s + m.$2), out = months.fold<int>(0, (s, m) => s + m.$3);
    final cats = kCats[per]!;
    assert(cats.fold<int>(0, (s, c) => s + c.$3) == out, 'categories must sum to money out');
    final peak = kMonths.map((m) => max(m.$2, m.$3)).reduce(max);
    Widget card(Widget child) => Container(margin: const EdgeInsets.only(bottom: 14), padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(22)), child: child);
    Widget chip(String l, int v, Color c) => Expanded(child: Container(padding: const EdgeInsets.all(12), decoration: BoxDecoration(color: Colors.white.withValues(alpha: .1), borderRadius: BorderRadius.circular(16)),
        child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [T(l, style: ts(13, c: Colors.white70)), gap(4), money('${c == Brand.pos ? '+' : '−'}${fmt(v)}', 'DJF', size: 17, color: Colors.white)])));
    return Scaffold(body: Stack(children: [SafeArea(child: Column(children: [
      TopBar('الإحصائيات والتقارير'),
      Center(child: GlassSwitch(items: const [('m', 'هذا الشهر'), ('6', 'آخر 6 أشهر')], value: per, onChanged: (v) => setState(() => per = v))),
      gap(12),
      Expanded(child: ListView(padding: const EdgeInsets.fromLTRB(20, 4, 20, 110), children: [
        Container(margin: const EdgeInsets.only(bottom: 14), padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(gradient: const LinearGradient(colors: [Brand.teal, Brand.teal900]), borderRadius: BorderRadius.circular(24)),
            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              T('صافي الحركة', style: ts(14, c: Colors.white70)), gap(4),
              money('${inn - out >= 0 ? '+' : '−'}${fmt((inn - out).abs())}', 'DJF', size: 30, color: const Color(0xFFF1AF3B)),
              gap(16), Row(children: [chip('الوارد', inn, Brand.pos), const SizedBox(width: 10), chip('الصادر', out, Brand.neg)]),
            ])),
        card(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          T('الوارد والصادر', style: ts(17, w: FontWeight.w700)), gap(16),
          SizedBox(height: 150, child: Directionality(textDirection: TextDirection.ltr, child: Row(crossAxisAlignment: CrossAxisAlignment.end, children: [
            for (final m in kMonths) Expanded(child: Opacity(opacity: per == 'm' && m != kMonths.last ? .3 : 1, child: Column(mainAxisAlignment: MainAxisAlignment.end, children: [
              Row(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.end, children: [
                for (final v in [(m.$2, Brand.teal), (m.$3, Brand.gold)]) TweenAnimationBuilder<double>(tween: Tween(begin: 0, end: v.$1 / peak), duration: const Duration(milliseconds: 600), curve: Motion.easeOut,
                    builder: (_, k, __) => Container(width: 10, height: 120 * k + 2, margin: const EdgeInsets.symmetric(horizontal: 2), decoration: BoxDecoration(color: v.$2, borderRadius: BorderRadius.circular(4)))),
              ]),
              gap(6), FittedBox(child: T(m.$1, style: ts(11, c: p.text2))),
            ]))),
          ]))),
          gap(12),
          Row(children: [for (final l in [(Brand.teal, 'الوارد'), (Brand.gold, 'الصادر')]) ...[CircleAvatar(radius: 5, backgroundColor: l.$1), const SizedBox(width: 6), T(l.$2, style: ts(13, c: p.text2)), const SizedBox(width: 16)]]),
        ])),
        card(Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          T('أين تذهب أموالك', style: ts(17, w: FontWeight.w700)), gap(14),
          for (final c in cats) Padding(padding: const EdgeInsets.only(bottom: 12), child: Column(children: [
            Row(children: [SIcon(c.$2, size: 22, color: p.textBrand), const SizedBox(width: 10), Expanded(child: T(c.$1, style: ts(15))),
              Text('${(c.$3 * 100 / out).round()}%', style: ts(13, c: p.text2)), const SizedBox(width: 10), money(fmt(c.$3), 'DJF', size: 14)]),
            gap(6),
            ClipRRect(borderRadius: BorderRadius.circular(4), child: TweenAnimationBuilder<double>(tween: Tween(begin: 0, end: c.$3 / out), duration: const Duration(milliseconds: 600), curve: Motion.easeOut,
                builder: (_, k, __) => LinearProgressIndicator(value: k, minHeight: 6, color: Brand.teal, backgroundColor: p.brandSubtle))),
          ])),
        ])),
        card(Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          T('التقارير', style: ts(17, w: FontWeight.w700)), gap(8),
          ListTile(contentPadding: EdgeInsets.zero, leading: const SIcon('pdf', size: 24), title: T('كشف حساب PDF', style: ts(15)), trailing: SIcon('chevron-right', size: 18, color: p.text2, flipRtl: true),
              onTap: () => toast(context, 'تم تنزيل كشف الحساب بصيغة PDF.')),
          ListTile(contentPadding: EdgeInsets.zero, leading: const SIcon('reports', size: 24), title: T('تقارير الحوالات', style: ts(15)), trailing: SIcon('chevron-right', size: 18, color: p.text2, flipRtl: true),
              onTap: () => showSheet(context, (c) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
                    T('اختر الجهة', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(14),
                    for (final n in kSvc.first.kids!.where((k) => k.kids?.any((x) => x.id == 'reports') ?? false))
                      Choice(label: n.t, icon: n.i, onTap: () { Navigator.pop(c); reportsSheet(context, n.t); }),
                  ]))),
          ListTile(contentPadding: EdgeInsets.zero, leading: const SIcon('history', size: 24), title: T('سجل العمليات', style: ts(15)), trailing: SIcon('chevron-right', size: 18, color: p.text2, flipRtl: true),
              onTap: () => Navigator.pushNamed(context, '/history')),
        ])),
      ])),
    ])), const AppTabBar(current: 'stats')]));
  }
}

/// Branches & ATMs: map (Esri tiles, map / satellite), teardrop pins, card slider with peeking neighbours.
class PlacesScreen extends StatefulWidget {
  const PlacesScreen({super.key});
  @override
  State<PlacesScreen> createState() => _PlacesState();
}

class _PlacesState extends State<PlacesScreen> {
  late String type = (ModalRoute.of(context)?.settings.arguments as String?) ?? 'branch';
  bool sat = false;
  int cur = 0;
  final map = MapController();
  final pc = PageController(viewportFraction: .86);

  List<(String, double, double, int)> get list => kPlaces[type]!;
  void focus(int i, {bool slide = true}) {
    setState(() => cur = i);
    map.move(LatLng(list[i].$2, list[i].$3), 15);
    if (slide && pc.hasClients) pc.animateToPage(i, duration: const Duration(milliseconds: 380), curve: Motion.easeOut);
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final s = sat ? 'World_Imagery' : 'World_Street_Map';
    return Scaffold(body: Stack(children: [
      FlutterMap(mapController: map, options: MapOptions(initialCenter: const LatLng(11.585, 43.13), initialZoom: 13), children: [
        TileLayer(urlTemplate: 'https://server.arcgisonline.com/ArcGIS/rest/services/$s/MapServer/tile/{z}/{y}/{x}', userAgentPackageName: 'com.sabafrican.saba_wallet'),
        MarkerLayer(markers: [for (var i = 0; i < list.length; i++) Marker(
          point: LatLng(list[i].$2, list[i].$3), width: 40, height: 48, alignment: Alignment.topCenter,
          child: GestureDetector(onTap: () => focus(i), child: AnimatedScale(scale: i == cur ? 1.2 : 1, duration: const Duration(milliseconds: 200), alignment: Alignment.bottomCenter,
              child: CustomPaint(size: const Size(40, 48), painter: _Pin(i == cur ? Brand.gold : Brand.teal, type == 'atm' ? 'atm' : 'branch')))),
        )]),
        RichAttributionWidget(attributions: [TextSourceAttribution(sat ? '© Esri, Maxar' : '© Esri, OpenStreetMap')]),
      ]),
      SafeArea(child: Padding(padding: const EdgeInsets.all(16), child: Row(children: [
        const BackBtn(), const Spacer(),
        GlassSwitch(items: const [('branch', 'الفروع'), ('atm', 'الصرافات الآلية')], value: type, onChanged: (v) { setState(() { type = v; cur = 0; }); if (pc.hasClients) pc.jumpToPage(0); focus(0, slide: false); }),
      ]))),
      PositionedDirectional(end: 16, top: MediaQuery.paddingOf(context).top + 80, child: GlassBtn(icon: sat ? 'map' : 'satellite', label: sat ? 'خريطة' : 'قمر صناعي', size: 44, onTap: () => setState(() => sat = !sat))),
      // dots above the card, card above the tab bar (user 22-12)
      Positioned(left: 0, right: 0, bottom: 96 + MediaQuery.paddingOf(context).bottom, child: Column(children: [
        Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          for (var i = 0; i < list.length; i++) AnimatedContainer(duration: const Duration(milliseconds: 250), margin: const EdgeInsets.symmetric(horizontal: 2.5),
              width: i == cur ? 16 : 6, height: 6, decoration: BoxDecoration(borderRadius: BorderRadius.circular(3), color: i == cur ? Brand.gold : Colors.white.withValues(alpha: .8))),
        ]),
        gap(10),
        SizedBox(height: 132, child: PageView.builder(
          key: ValueKey(type), controller: pc, itemCount: list.length, onPageChanged: (i) => focus(i, slide: false),
          itemBuilder: (_, i) => Padding(padding: const EdgeInsets.symmetric(horizontal: 6), child: Container(
            padding: const EdgeInsets.all(16), decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(22),
                boxShadow: const [BoxShadow(color: Color(0x33000000), blurRadius: 20, offset: Offset(0, 8), spreadRadius: -8)]),
            child: Row(children: [
              Container(width: 48, height: 48, decoration: BoxDecoration(color: p.brandSubtle, borderRadius: BorderRadius.circular(14)), alignment: Alignment.center,
                  child: SIcon(type == 'atm' ? 'atm' : 'branch', size: 26)),
              const SizedBox(width: 12),
              Expanded(child: Column(mainAxisAlignment: MainAxisAlignment.center, crossAxisAlignment: CrossAxisAlignment.start, children: [
                type == 'atm' ? Text(list[i].$1, style: ts(16, w: FontWeight.w600), maxLines: 2, overflow: TextOverflow.ellipsis) : T(list[i].$1, style: ts(16, w: FontWeight.w600)),
                gap(4), T(type == 'atm' ? (list[i].$4 > 1 ? '${list[i].$4} صرافات آلية' : 'صراف آلي') : 'فرع بنك سبأ الأفريقي', style: ts(13, c: p.text2)),
              ])),
              SqBtn('directions', label: 'الاتجاهات', onTap: () => toast(context, 'تُفتح الاتجاهات في تطبيق الخرائط.')),
            ]),
          )),
        )),
      ])),
      const AppTabBar(current: 'places'),
    ]));
  }
}

/// Classic teardrop pin with the icon in a white circle.
class _Pin extends CustomPainter {
  _Pin(this.color, this.icon);
  final Color color;
  final String icon;
  @override
  void paint(Canvas c, Size s) {
    final r = s.width / 2;
    final path = Path()
      ..moveTo(r, s.height)
      ..cubicTo(r - 4, s.height - 10, 2, r + 10, 2, r)
      ..arcToPoint(Offset(s.width - 2, r), radius: Radius.circular(r - 2))
      ..cubicTo(s.width - 2, r + 10, r + 4, s.height - 10, r, s.height)
      ..close();
    c.drawShadow(path, Colors.black, 3, false);
    c.drawPath(path, Paint()..color = color);
    c.drawCircle(Offset(r, r), r * .5, Paint()..color = Colors.white);
    c.drawCircle(Offset(r, r), r * .2, Paint()..color = color);
  }
  @override
  bool shouldRepaint(_Pin o) => o.color != color;
}
