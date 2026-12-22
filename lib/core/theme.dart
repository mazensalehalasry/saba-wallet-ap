import 'package:flutter/material.dart';

/// Saba Wallet colours. Brand: teal #006878, gold #C09833 (identity file).
/// Light/Dark surfaces are the prototype's tokens (dark set still pending brand approval).
class Brand {
  static const teal = Color(0xFF006878);
  static const teal900 = Color(0xFF00343C);
  static const gold = Color(0xFFC09833);
  static const gold300 = Color(0xFFD9BC6E);
  static const pos = Color(0xFF2E9E6A); // pending approval
  static const neg = Color(0xFFD64545); // pending approval
}

@immutable
class Palette {
  final Color bgApp, bgSurface, bgElevated, brandSubtle, text, text2, textBrand, textAccent, icon, border, hero;
  const Palette({
    required this.bgApp, required this.bgSurface, required this.bgElevated, required this.brandSubtle,
    required this.text, required this.text2, required this.textBrand, required this.textAccent,
    required this.icon, required this.border, required this.hero,
  });

  static const light = Palette(
    bgApp: Color(0xFFF4F8F9), bgSurface: Colors.white, bgElevated: Colors.white, brandSubtle: Color(0xFFE8F2F3),
    text: Color(0xFF0B3A42), text2: Color(0xFF5C7C82), textBrand: Brand.teal, textAccent: Brand.gold,
    icon: Brand.teal, border: Color(0xFFDCE7E9), hero: Color(0xFF004651), // 35 % teal over teal-900 (user 22-12)
  );
  static const dark = Palette(
    bgApp: Color(0xFF071A1D), bgSurface: Color(0xFF0E2A2F), bgElevated: Color(0xFF133840), brandSubtle: Color(0xFF133840),
    text: Colors.white, text2: Color(0xFFA9C3C7), textBrand: Color(0xFF6CC3CF), textAccent: Brand.gold300,
    icon: Color(0xFF6CC3CF), border: Color(0xFF1E434A), hero: Color(0xFF0E2A2F),
  );

  static Palette of(BuildContext c) => Theme.of(c).brightness == Brightness.dark ? dark : light;
}

/// Motion tokens (same values as the prototype's CSS).
class Motion {
  static const easeOut = Cubic(.22, .8, .3, 1);
  static const spring = Cubic(.34, 1.45, .5, 1); // glass switch thumb
  static const screen = Duration(milliseconds: 340);
}

ThemeData buildTheme(Brightness b) {
  final p = b == Brightness.dark ? Palette.dark : Palette.light;
  final base = ThemeData(brightness: b, useMaterial3: true);
  return base.copyWith(
    scaffoldBackgroundColor: p.bgApp,
    colorScheme: ColorScheme.fromSeed(seedColor: Brand.teal, brightness: b, primary: b == Brightness.dark ? p.textBrand : Brand.teal),
    textTheme: base.textTheme.apply(fontFamily: 'Gilroy', fontFamilyFallback: const ['Tajawal'], bodyColor: p.text, displayColor: p.text),
    splashFactory: InkRipple.splashFactory,
  );
}

/// Gilroy for Latin and digits, Tajawal for Arabic (as in the developer build).
TextStyle ts(double size, {FontWeight w = FontWeight.w400, Color? c, double? h, double? ls}) =>
    TextStyle(fontFamily: 'Gilroy', fontFamilyFallback: const ['Tajawal'], fontSize: size, fontWeight: w, color: c, height: h, letterSpacing: ls);
