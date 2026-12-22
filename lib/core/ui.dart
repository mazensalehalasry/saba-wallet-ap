import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';

import 'app_state.dart';
import 'icons.g.dart';
import 'theme.dart';

String _hex(Color c) => '#${(c.toARGB32() & 0xFFFFFF).toRadixString(16).padLeft(6, '0')}';
final _svgCache = <String, String>{};

/// Lucide icon from the prototype's sprite: main colour + gold accent stroke (duotone, as in the identity).
class SIcon extends StatelessWidget {
  const SIcon(this.name, {super.key, this.size = 24, this.color, this.accent, this.flipRtl = false});
  final String name;
  final double size;
  final Color? color, accent;
  final bool flipRtl; // chevrons point the reading direction

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final main = color ?? p.icon, acc = accent ?? (color ?? Brand.gold);
    final key = '$name${main.toARGB32()}${acc.toARGB32()}';
    final svg = _svgCache[key] ??= (kIconSvg[name] ?? kIconSvg['info']!).replaceAll('#MAIN#', _hex(main)).replaceAll('#ACC#', _hex(acc));
    Widget w = SvgPicture.string(svg, width: size, height: size);
    if (flipRtl && Directionality.of(context) == TextDirection.ltr) w = Transform.flip(flipX: true, child: w);
    return w;
  }
}

/// Text that follows the language switch.
class T extends StatelessWidget {
  const T(this.ar, {super.key, this.style, this.align, this.maxLines, this.overflow});
  final String ar;
  final TextStyle? style;
  final TextAlign? align;
  final int? maxLines;
  final TextOverflow? overflow;
  @override
  Widget build(BuildContext context) => Text(context.t(ar), style: style, textAlign: align, maxLines: maxLines, overflow: overflow);
}

/// Numbers, phone numbers and amounts always read left-to-right.
class Ltr extends StatelessWidget {
  const Ltr(this.text, {super.key, this.style});
  final String text;
  final TextStyle? style;
  @override
  Widget build(BuildContext context) => Text(text, style: style, textDirection: TextDirection.ltr);
}

enum BtnKind { primary, secondary, ghost }

class Btn extends StatefulWidget {
  const Btn(this.label, {super.key, this.onTap, this.kind = BtnKind.primary, this.icon, this.busyMs = 0});
  final String label;
  final VoidCallback? onTap;
  final BtnKind kind;
  final String? icon;
  final int busyMs; // shows a spinner first, like the prototype's network wait
  @override
  State<Btn> createState() => _BtnState();
}

class _BtnState extends State<Btn> {
  bool busy = false, down = false;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    final on = widget.onTap != null;
    final bg = switch (widget.kind) { BtnKind.primary => Brand.teal, BtnKind.secondary => p.brandSubtle, BtnKind.ghost => Colors.transparent };
    final fg = widget.kind == BtnKind.primary ? Colors.white : p.textBrand;
    return GestureDetector(
      onTapDown: on ? (_) => setState(() => down = true) : null,
      onTapCancel: () => setState(() => down = false),
      onTapUp: (_) => setState(() => down = false),
      onTap: !on || busy ? null : () async {
        HapticFeedback.lightImpact();
        if (widget.busyMs > 0) {
          setState(() => busy = true);
          await Future.delayed(Duration(milliseconds: widget.busyMs));
          if (!mounted) return;
          setState(() => busy = false);
        }
        widget.onTap!();
      },
      child: AnimatedScale(
        scale: down ? .97 : 1, duration: const Duration(milliseconds: 120),
        child: AnimatedOpacity(
          opacity: on ? 1 : .45, duration: const Duration(milliseconds: 200),
          child: Container(
            height: 56, alignment: Alignment.center,
            decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(16)),
            child: busy
                ? SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.4, color: fg))
                : Row(mainAxisSize: MainAxisSize.min, children: [
                    if (widget.icon != null) ...[SIcon(widget.icon!, size: 20, color: fg), const SizedBox(width: 8)],
                    Flexible(child: Text(context.t(widget.label), style: ts(16, w: FontWeight.w600, c: fg), overflow: TextOverflow.ellipsis)),
                  ]),
          ),
        ),
      ),
    );
  }
}

/// iOS-style Liquid Glass: frosted fill, background blur 24, bright edge.
/// shortcut: blur + edge only; the prototype's refraction (displacement map) can use the liquid_glass_renderer package later.
class Glass extends StatelessWidget {
  const Glass({super.key, required this.child, this.radius = 24, this.tint, this.padding});
  final Widget child;
  final double radius;
  final Color? tint;
  final EdgeInsetsGeometry? padding;
  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(borderRadius: BorderRadius.circular(radius), boxShadow: [
        BoxShadow(color: const Color(0xFF00343C).withValues(alpha: dark ? .45 : .16), blurRadius: 24, offset: const Offset(0, 8), spreadRadius: -10),
      ]),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(radius),
        child: BackdropFilter(
          filter: ImageFilter.blur(sigmaX: 24, sigmaY: 24),
          child: Container(
            padding: padding,
            decoration: BoxDecoration(
              color: tint ?? (dark ? const Color(0xFF0E2A2F).withValues(alpha: .55) : Colors.white.withValues(alpha: .62)),
              borderRadius: BorderRadius.circular(radius),
              border: Border.all(color: Colors.white.withValues(alpha: dark ? .16 : .7), width: 1.2),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

/// Round glass button (back, header buttons, map controls).
class GlassBtn extends StatelessWidget {
  const GlassBtn({super.key, required this.icon, required this.onTap, this.label, this.size = 48, this.badge = false, this.onDark = false, this.flip = false});
  final String icon;
  final VoidCallback onTap;
  final String? label;
  final double size;
  final bool badge, onDark, flip;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Semantics(
      button: true, label: label == null ? null : context.t(label!),
      child: GestureDetector(
        onTap: onTap,
        child: Glass(
          radius: size / 2,
          tint: onDark ? Colors.white.withValues(alpha: .12) : null,
          child: SizedBox(width: size, height: size, child: Stack(alignment: Alignment.center, children: [
            SIcon(icon, size: 22, color: onDark ? Colors.white : p.text, flipRtl: flip),
            if (badge) const PositionedDirectional(top: 11, end: 12, child: CircleAvatar(radius: 4, backgroundColor: Brand.gold)),
          ])),
        ),
      ),
    );
  }
}

/// Back chevron: points to the start side in every language.
class BackBtn extends StatelessWidget {
  const BackBtn({super.key, this.onTap});
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => GlassBtn(icon: 'chevron-left', label: 'رجوع', size: 44, flip: true,
      onTap: onTap ?? () => Navigator.of(context).maybePop());
}

/// Top bar of inner screens: back + title (+ trailing actions).
class TopBar extends StatelessWidget {
  const TopBar(this.title, {super.key, this.actions = const [], this.onBack});
  final String title;
  final List<Widget> actions;
  final VoidCallback? onBack;
  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
        child: Row(children: [
          BackBtn(onTap: onBack),
          const SizedBox(width: 12),
          Expanded(child: T(title, style: ts(20, w: FontWeight.w600), maxLines: 1, overflow: TextOverflow.ellipsis)),
          ...actions,
        ]),
      );
}

/// Labelled input box with its own bold error under it.
class FieldBox extends StatelessWidget {
  const FieldBox({super.key, this.label, required this.child, this.icon, this.error, this.trailing, this.optional = false});
  final String? label, icon, error;
  final Widget child;
  final Widget? trailing;
  final bool optional;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        if (label != null) Padding(padding: const EdgeInsets.only(bottom: 8),
            child: Text.rich(TextSpan(text: context.t(label!), children: [if (optional) TextSpan(text: ' ${context.t('(اختياري)')}', style: ts(13, c: p.text2))]),
                style: ts(14, w: FontWeight.w600, c: p.text))),
        Row(children: [
          Expanded(child: Container(
            height: 56, padding: const EdgeInsets.symmetric(horizontal: 14),
            decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(16),
                border: Border.all(color: error != null ? Brand.neg : p.border, width: 1.5)),
            child: Row(children: [
              if (icon != null) ...[SIcon(icon!, size: 22), const SizedBox(width: 10)],
              Expanded(child: child),
            ]),
          )),
          if (trailing != null) ...[const SizedBox(width: 8), trailing!],
        ]),
        if (error != null) Padding(padding: const EdgeInsets.only(top: 8), child: Row(children: [
          const SIcon('error', size: 18, color: Brand.neg),
          const SizedBox(width: 6),
          Expanded(child: T(error!, style: ts(13, w: FontWeight.w700, c: Brand.neg))),
        ])),
      ]),
    );
  }
}

InputDecoration bareInput(BuildContext c, [String? hint]) => InputDecoration(
      border: InputBorder.none, isCollapsed: true, hintText: hint == null ? null : c.t(hint),
      hintStyle: ts(16, c: Palette.of(c).text2.withValues(alpha: .7)));

/// Square side button next to a field (contacts, favourites, scan, show balance).
class SqBtn extends StatelessWidget {
  const SqBtn(this.icon, {super.key, required this.onTap, this.label});
  final String icon;
  final String? label;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Semantics(button: true, label: label == null ? null : context.t(label!), child: InkWell(
      onTap: onTap, borderRadius: BorderRadius.circular(16),
      child: Container(width: 56, height: 56, decoration: BoxDecoration(color: p.brandSubtle, borderRadius: BorderRadius.circular(16)),
          alignment: Alignment.center, child: SIcon(icon, size: 22)),
    ));
  }
}

/// Number pad (OTP, PIN, unlock, confirm). Digits stay LTR in every language.
class Keypad extends StatelessWidget {
  const Keypad({super.key, required this.onKey, this.bioIcon});
  final void Function(String k) onKey;
  final String? bioIcon; // shows a biometrics key bottom-left
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    Widget key(String k, Widget child) => Expanded(child: Padding(
          padding: const EdgeInsets.all(4),
          child: Material(color: Colors.transparent, child: InkWell(
            borderRadius: BorderRadius.circular(16), onTap: () { HapticFeedback.selectionClick(); onKey(k); },
            child: SizedBox(height: 60, child: Center(child: child)),
          )),
        ));
    Widget n(String d) => key(d, Text(d, style: ts(26, c: p.text)));
    return Directionality(textDirection: TextDirection.ltr, child: Column(children: [
      for (final row in [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']]) Row(children: row.map(n).toList()),
      Row(children: [
        bioIcon == null ? const Expanded(child: SizedBox()) : key('bio', SIcon(bioIcon!, size: 30)),
        n('0'),
        key('del', SvgPicture.string('<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M9 6h11v12H9l-6-6zM12 10l4 4m0-4-4 4" fill="none" stroke="${_hex(p.icon)}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>', width: 30, height: 30)),
      ]),
    ]));
  }
}

/// PIN dots with a shake on a wrong code.
class PinDots extends StatelessWidget {
  const PinDots({super.key, required this.count, this.length = 4, this.shake = false});
  final int count, length;
  final bool shake;
  @override
  Widget build(BuildContext context) {
    final c = Palette.of(context).textBrand;
    return TweenAnimationBuilder<double>(
      key: ValueKey(shake), tween: Tween(begin: shake ? 1 : 0, end: 0), duration: const Duration(milliseconds: 420),
      builder: (_, v, child) => Transform.translate(offset: Offset(12 * v * (1 - v) * 4 * (v * 6).remainder(2) - 6 * v, 0), child: child),
      child: Directionality(textDirection: TextDirection.ltr, child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        for (var i = 0; i < length; i++) AnimatedContainer(
          duration: const Duration(milliseconds: 150), margin: const EdgeInsets.symmetric(horizontal: 9),
          width: i < count ? 17.6 : 16, height: i < count ? 17.6 : 16,
          decoration: BoxDecoration(shape: BoxShape.circle, color: i < count ? c : Colors.transparent, border: Border.all(color: c, width: 2)),
        ),
      ])),
    );
  }
}

/// Bottom sheet in the app's style.
Future<T?> showSheet<T>(BuildContext context, WidgetBuilder builder) => showModalBottomSheet<T>(
      context: context, isScrollControlled: true, backgroundColor: Colors.transparent, useSafeArea: true,
      builder: (c) {
        final p = Palette.of(c);
        return Container(
          decoration: BoxDecoration(color: p.bgSurface, borderRadius: const BorderRadius.vertical(top: Radius.circular(28))),
          padding: EdgeInsets.fromLTRB(22, 10, 22, 22 + MediaQuery.viewInsetsOf(c).bottom),
          child: SafeArea(top: false, child: SingleChildScrollView(child: Column(mainAxisSize: MainAxisSize.min, crossAxisAlignment: CrossAxisAlignment.stretch, children: [
            Center(child: Container(width: 40, height: 5, margin: const EdgeInsets.only(bottom: 16), decoration: BoxDecoration(color: p.border, borderRadius: BorderRadius.circular(3)))),
            builder(c),
          ]))),
        );
      },
    );

/// Standard sheet body: icon, title, text, buttons.
class SheetBody extends StatelessWidget {
  const SheetBody({super.key, this.icon, required this.title, this.text, this.children = const [], this.error = false});
  final String? icon, text;
  final String title;
  final List<Widget> children;
  final bool error;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (icon != null) Center(child: Container(width: 64, height: 64, margin: const EdgeInsets.only(bottom: 14),
          decoration: BoxDecoration(color: error ? Brand.neg.withValues(alpha: .12) : p.brandSubtle, shape: BoxShape.circle),
          alignment: Alignment.center, child: SIcon(icon!, size: 30, color: error ? Brand.neg : null))),
      T(title, align: TextAlign.center, style: ts(20, w: FontWeight.w700)),
      if (text != null) Padding(padding: const EdgeInsets.only(top: 8), child: T(text!, align: TextAlign.center, style: ts(15, c: p.text2, h: 1.45))),
      const SizedBox(height: 18),
      ...children,
    ]);
  }
}

Widget gap([double h = 10]) => SizedBox(height: h);

void toast(BuildContext context, String ar) {
  final m = ScaffoldMessenger.maybeOf(context);
  m?.hideCurrentSnackBar();
  m?.showSnackBar(SnackBar(
    content: Text(context.t(ar), style: ts(14, c: Colors.white)), behavior: SnackBarBehavior.floating,
    backgroundColor: Brand.teal900, shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
    margin: const EdgeInsets.fromLTRB(16, 0, 16, 96), duration: const Duration(milliseconds: 2200),
  ));
}

/// '185.40' → 185 + smaller .40 (bank-statement style).
Widget money(String v, String cur, {double size = 15, Color? color, FontWeight w = FontWeight.w600}) {
  final m = RegExp(r'^(.*?)(\.\d+)?$').firstMatch(v)!;
  return Text.rich(TextSpan(children: [
    TextSpan(text: m[1], style: ts(size, w: w, c: color)),
    if (m[2] != null) TextSpan(text: m[2], style: ts(size * .72, w: w, c: color)),
    TextSpan(text: ' $cur', style: ts(size * .72, c: color)),
  ]), textDirection: TextDirection.ltr);
}

String fmt(num v) {
  final r = (v * 100).round() / 100;
  final s = r.toStringAsFixed(r == r.roundToDouble() ? 0 : 2).split('.');
  final i = s[0].replaceAllMapped(RegExp(r'\B(?=(\d{3})+(?!\d))'), (_) => ',');
  return s.length > 1 ? '$i.${s[1].replaceAll(RegExp(r'0$'), '')}' : i;
}
