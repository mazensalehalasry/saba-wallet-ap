import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../core/ui.dart';
import '../data.dart';
import 'home.dart';
import 'sheets.dart';

/// Open a leaf service: a form, a screen, an info sheet or the "coming soon" note.
void openNode(BuildContext context, List<Svc> trail) {
  final n = trail.last;
  if (n.route != null) { Navigator.pushNamed(context, n.route!); return; }
  if (n.info == 'branches') { Navigator.pushNamed(context, '/places', arguments: 'branch'); return; }
  if (n.info == 'agents') {
    showSheet(context, (c) => SheetBody(icon: 'agent', title: 'عن طريق الوكيل', text: 'قائمة الوكلاء ومواقعهم تُضاف من بيانات البنك.', children: [Btn('حسناً', onTap: () => Navigator.pop(c))]));
    return;
  }
  if (n.info == 'reports') { reportsSheet(context, trail.length > 1 ? trail[trail.length - 2].t : n.t); return; }
  if (n.empty != null) {
    showSheet(context, (c) => SheetBody(icon: n.i, title: n.t, text: n.empty!.isEmpty ? 'تُضاف هذه الخدمة قريباً.' : n.empty, children: [Btn('حسناً', onTap: () => Navigator.pop(c))]));
    return;
  }
  if (n.form != null) Navigator.pushNamed(context, '/svcform', arguments: trail);
}

/// "All services": the whole tree as tiles, groups open in place.
class ServicesScreen extends StatefulWidget {
  const ServicesScreen({super.key});
  @override
  State<ServicesScreen> createState() => _ServicesState();
}

class _ServicesState extends State<ServicesScreen> {
  final path = <String>[];
  @override
  Widget build(BuildContext context) {
    final trail = findPath(path) ?? const [];
    final list = trail.isEmpty ? kSvc : trail.last.kids!;
    return PopScope(
      canPop: path.isEmpty,
      onPopInvokedWithResult: (did, _) { if (!did) setState(path.removeLast); },
      child: Scaffold(body: Stack(children: [SafeArea(child: Column(children: [
        TopBar(trail.isEmpty ? 'كل الخدمات' : trail.last.t, onBack: () => path.isEmpty ? Navigator.pop(context) : setState(path.removeLast)),
        Expanded(child: GridView.count(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 110), crossAxisCount: 3, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 1.1,
          children: [for (final n in list) Tile(n, onTap: () {
            final t = findPath([...path, n.id])!;
            if (n.kids != null) { setState(() => path.add(n.id)); } else { openNode(context, t); }
          })],
        )),
      ])), const AppTabBar(current: 'services')])),
    );
  }
}

/// One form screen for every service (fields from kForms), then confirm → PIN or biometrics → receipt.
class SvcFormScreen extends StatefulWidget {
  const SvcFormScreen({super.key});
  @override
  State<SvcFormScreen> createState() => _SvcFormState();
}

class _SvcFormState extends State<SvcFormScreen> {
  final ctl = <String, TextEditingController>{};
  final amount = TextEditingController();
  String cur = 'DJF', bank = 'بنك سبأ الأفريقي';
  bool tried = false;

  List<Svc> get trail => ModalRoute.of(context)!.settings.arguments as List<Svc>;
  String get form => trail.last.form!;
  List<Fld> get fields => kForms[form] ?? const [];
  TextEditingController c(String k) => ctl[k] ??= TextEditingController();
  double get amt => double.tryParse(amount.text.replaceAll(',', '')) ?? 0;
  String digits(String k) => c(k).text.replaceAll(RegExp(r'\D'), '');

  /// Error text per field key, or null when the field is valid.
  Map<String, String?> errors() {
    final e = <String, String?>{};
    for (final f in fields) {
      if (f.kind == 'amount') {
        e['amount'] = amt <= 0 ? 'أدخل المبلغ.' : amt > AppState.bal[cur]! && form != 'dmoney-in' ? 'المبلغ أكبر من رصيدك المتاح.' : null;
      } else if (f.kind == 'text') {
        final v = c(f.key).text.trim();
        e[f.key] = v.isEmpty ? f.err : f.phone && !RegExp(r'^77\d{6}$').hasMatch(digits(f.key)) ? 'أدخل رقماً من 8 أرقام يبدأ بـ 77.' : null;
      }
    }
    return e;
  }

  @override
  void dispose() { for (final x in ctl.values) { x.dispose(); } amount.dispose(); super.dispose(); }

  void submit() {
    setState(() => tried = true);
    if (errors().values.any((v) => v != null)) { HapticFeedback.heavyImpact(); return; }
    if (context.app.offline) return noInternet(context);
    final person = kPersonForms.contains(form);
    final to = c('to').text.trim();
    final name = form == 'remit' ? c('name').text.trim() : person && digits('to').length == 8 ? nameOf(to) : form == 'merchant' || form == 'pay' ? 'سوبرماركت' : '';
    final s = <String, dynamic>{
      'form': form, 'cur': cur, 'amt': fields.any((f) => f.kind == 'amount') ? amt : 0, 'to': to, 'name': name,
      'bank': fields.any((f) => f.key == 'bankName') ? bank : '', 'from': fields.any((f) => f.kind == 'from'),
      'partner': trail.length > 1 ? trail[trail.length - 2].t : trail.last.t,
    };
    final rows = <(String, Widget)>[
      ('الخدمة', T(trail.last.t)),
      if ((s['amt'] as num) > 0) ('المبلغ', money(fmt(amt), cur)),
      if (to.isNotEmpty) (fields.firstWhere((f) => f.key == 'to', orElse: () => const Fld('text', label: 'إلى')).label, Ltr(to)),
      if (name.isNotEmpty) ('الاسم', T(name)),
      if (s['from'] == true) ('من حساب', Text('${context.t(cur == 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي')} · \u206677 •• •• 12\u2069')),
      ('الرسوم', T('حسب تعرفة البنك', style: ts(14, c: Palette.of(context).text2))),
    ];
    void done() => receiptSheet(context, s, onRepeat: () {});
    void pin() => pinSheet(context, done);
    showSheet(context, (sc) => SheetBody(title: 'تأكيد العملية', text: 'راجع التفاصيل قبل التأكيد.', children: [
          sumRows(sc, rows), gap(18),
          Btn('تأكيد', onTap: () {
            Navigator.pop(sc);
            final a = context.app;
            if (a.bioConfirm) {
              bioConfirmSheet(context, summary: (s['amt'] as num) > 0 ? '${fmt(amt)} $cur' : '', onOk: done, onPin: pin);
            } else { pin(); }
          }),
          Btn('تعديل', kind: BtnKind.ghost, onTap: () => Navigator.pop(sc)),
        ]));
  }

  Widget field(Fld f, Map<String, String?> e) {
    final p = Palette.of(context);
    final err = tried ? e[f.kind == 'amount' ? 'amount' : f.key] : null;
    switch (f.kind) {
      case 'amount':
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          FieldBox(label: 'المبلغ', error: err, child: Row(children: [
            Expanded(child: TextField(controller: amount, keyboardType: const TextInputType.numberWithOptions(decimal: true), textDirection: TextDirection.ltr,
                style: ts(22, w: FontWeight.w600), decoration: bareInput(context, '0'),
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[\d.]'))], onChanged: (_) => setState(() {}))),
            for (final k in ['DJF', 'USD']) Padding(padding: const EdgeInsetsDirectional.only(start: 6), child: ChoiceChip(
                label: Text(k, style: ts(13, c: cur == k ? Colors.white : p.text)), selected: cur == k, showCheckmark: false, selectedColor: Brand.teal,
                onSelected: (_) => setState(() => cur = k))),
          ])),
          if (amt > 0 && cur == 'DJF') Padding(padding: const EdgeInsets.only(bottom: 12), child: Text(
              context.app.lang == 'ar' ? '${arWords(amt)} فرنك جيبوتي' : '${fmt(amt)} DJF', style: ts(13, c: p.text2))),
          Padding(padding: const EdgeInsets.only(bottom: 16), child: Text('${context.t('الرصيد المتاح:')} ${fmt(AppState.bal[cur]!)} $cur', style: ts(13, c: p.text2))),
        ]);
      case 'from':
        return FieldBox(label: f.label, icon: 'wallet', child: Text('${context.t(cur == 'USD' ? 'حساب الدولار' : 'الحساب الرئيسي')} · \u206677 •• •• 12\u2069', style: ts(16)));
      case 'to':
        return FieldBox(label: 'إلى حساب', icon: 'wallet', child: Text('${context.t(cur == 'USD' ? 'الحساب الرئيسي' : 'حساب الدولار')} · \u206677 •• •• 12\u2069', style: ts(16)));
      case 'select':
        return FieldBox(label: f.label, icon: f.icon, child: DropdownButtonHideUnderline(child: DropdownButton<String>(
            value: bank, isExpanded: true, style: ts(16, c: p.text), dropdownColor: p.bgSurface, icon: const SIcon('chevron-down', size: 20),
            items: f.opts.map((o) => DropdownMenuItem(value: o, child: T(o))).toList(), onChanged: (v) => setState(() => bank = v!))));
      case 'note':
        return Container(margin: const EdgeInsets.only(bottom: 16), padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(color: p.brandSubtle, borderRadius: BorderRadius.circular(14)),
            child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [const SIcon('info', size: 20), const SizedBox(width: 10), Expanded(child: T(f.label, style: ts(14, h: 1.45)))]));
      default:
        final x = c(f.key);
        final side = f.side.isEmpty ? null : Row(mainAxisSize: MainAxisSize.min, children: [
          for (final s in f.side) Padding(padding: const EdgeInsetsDirectional.only(start: 8), child: SqBtn(
            s == 'contacts' ? 'contacts' : s == 'fav' ? 'heart' : 'scan',
            label: s == 'contacts' ? 'جهات الاتصال' : s == 'fav' ? 'المفضلة' : 'مسح رمز QR',
            onTap: () async {
              if (s == 'scan') {
                final v = await Navigator.pushNamed(context, '/scan', arguments: true);
                if (v is String) setState(() => x.text = v);
              } else {
                final v = await peopleSheet(context, s == 'fav');
                if (v != null) setState(() => x.text = v);
              }
            })),
        ]);
        final who = f.phone && digits(f.key).length == 8 && RegExp(r'^77').hasMatch(digits(f.key)) && form != 'remit' ? nameOf(x.text) : null;
        return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
          FieldBox(label: f.label, icon: f.icon, error: err, trailing: side, child: TextField(
            controller: x, style: ts(16), decoration: bareInput(context, f.hint.isEmpty ? null : f.hint),
            textDirection: f.ltr || f.phone ? TextDirection.ltr : null,
            keyboardType: f.phone || f.ltr ? TextInputType.number : TextInputType.text,
            inputFormatters: f.phone ? [FilteringTextInputFormatter.allow(RegExp(r'[\d ]')), LengthLimitingTextInputFormatter(11)] : null,
            onChanged: (_) => setState(() {}),
          )),
          if (who != null) Padding(padding: const EdgeInsets.only(top: 0, bottom: 14), child: Row(children: [
            const SIcon('check-circle', size: 18, color: Brand.pos, accent: Brand.pos), const SizedBox(width: 6), T(who, style: ts(14, w: FontWeight.w600)),
          ])),
        ]);
    }
  }

  @override
  Widget build(BuildContext context) {
    final e = errors();
    return Scaffold(body: SafeArea(child: Column(children: [
      TopBar(trail.last.t),
      Expanded(child: ListView(padding: const EdgeInsets.fromLTRB(22, 10, 22, 24), children: [for (final f in fields) field(f, e)])),
      Padding(padding: const EdgeInsets.fromLTRB(22, 0, 22, 16), child: Btn('متابعة', busyMs: 400, onTap: submit)),
    ])));
  }
}

/// PIN confirmation (the fallback, or when biometric confirm is off).
void pinSheet(BuildContext context, VoidCallback ok) => showSheet(context, (c) => _PinConfirm(ok));

class _PinConfirm extends StatefulWidget {
  const _PinConfirm(this.ok);
  final VoidCallback ok;
  @override
  State<_PinConfirm> createState() => _PinConfirmState();
}

class _PinConfirmState extends State<_PinConfirm> {
  String v = '';
  bool err = false, shake = false;
  void key(String k) {
    if (k == 'del') { if (v.isNotEmpty) setState(() => v = v.substring(0, v.length - 1)); return; }
    if (v.length == 4) return;
    setState(() { v += k; err = false; });
    if (v.length < 4) return;
    Future.delayed(const Duration(milliseconds: 180), () {
      if (!mounted) return;
      if (v == AppState.demoPin) { Navigator.pop(context); widget.ok(); return; }
      HapticFeedback.heavyImpact();
      setState(() { err = true; shake = !shake; v = ''; });
    });
  }
  @override
  Widget build(BuildContext context) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        T('أدخل رمزك السري', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(18),
        PinDots(count: v.length, shake: shake),
        if (err) Padding(padding: const EdgeInsets.only(top: 12), child: T('الرمز السري غير صحيح. حاول مرة أخرى.', align: TextAlign.center, style: ts(14, w: FontWeight.w700, c: Brand.neg))),
        gap(16), Keypad(onKey: key),
      ]);
}
