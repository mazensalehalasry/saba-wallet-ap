import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'i18n.g.dart';

/// One app-wide state: theme, language, biometrics platform, sign-in journey, quick access, avatar.
/// Sample data only. In production the balances, history etc. come from the developer's API.
class AppState extends ChangeNotifier {
  AppState(this._prefs)
      : dark = _prefs.getBool('dark') ?? false,
        lang = _prefs.getString('lang') ?? 'ar',
        ios = _prefs.getBool('ios') ?? (defaultTargetPlatformIsIOS),
        savedWallet = _prefs.getString('wallet'),
        quick = List<String?>.from((_prefs.getStringList('quick') ?? ['', '', '']).map((e) => e.isEmpty ? null : e)),
        avatar = _prefs.getString('avatar') ?? 'assets/avatars/avatar-1.png';

  final SharedPreferences _prefs;
  static bool defaultTargetPlatformIsIOS = false;

  static const demoWallet = '77123412', demoPin = '1234'; // sample data only
  static const bal = {'DJF': 24750.0, 'USD': 185.40};

  bool dark;
  String lang; // ar | fr | en
  bool ios; // Face ID (iPhone) or fingerprint (Android)
  String? savedWallet;
  List<String?> quick;
  String avatar; // asset path, or '' for initials
  String mode = 'login'; // login | signup | reset | change
  bool notice = false; // show the security notice once after sign-in
  bool offline = false; // review switch: shows the no-connection state
  bool bioLogin = true, bioAuto = true, bioConfirm = true;
  final unread = <int>{0, 1};

  bool get rtl => lang == 'ar';

  void _save() => notifyListeners();
  void setDark(bool v) { dark = v; _prefs.setBool('dark', v); _save(); }
  void setLang(String v) { lang = v; _prefs.setString('lang', v); _save(); }
  void setIos(bool v) { ios = v; _prefs.setBool('ios', v); _save(); }
  void rememberWallet(String? w) { savedWallet = w; w == null ? _prefs.remove('wallet') : _prefs.setString('wallet', w); _save(); }
  void setQuick(int slot, String? path) { quick[slot] = path; _prefs.setStringList('quick', quick.map((e) => e ?? '').toList()); _save(); }
  void setAvatar(String v) { avatar = v; _prefs.setString('avatar', v); _save(); }
  void setMode(String v) { mode = v; _save(); }
  void readNotif(int? i) { i == null ? unread.clear() : unread.remove(i); _save(); }
  void touch() => _save();

  /// Translate an Arabic source string into the current language (the prototype's table).
  /// shortcut: keyed by the Arabic text like the prototype; move to ARB files (flutter gen-l10n) before release.
  String t(String ar) {
    if (lang == 'ar') return ar;
    final i = lang == 'fr' ? 0 : 1;
    final k = ar.trim();
    final hit = kTr[k] ?? kTr[k.replaceAll(RegExp(r'[:：]$'), '')];
    if (hit != null) return ar.replaceFirst(k, hit[i]);
    var s = ar;
    for (final e in _parts) {
      if (s.contains(e.key)) s = s.split(e.key).join(e.value[i]);
    }
    return s.replaceAll('،', ',');
  }

  static final _parts = (kTr.entries.where((e) => e.key.length >= 5).toList()..sort((a, b) => b.key.length.compareTo(a.key.length)));

  // biometric wording per platform (prototype BIO_SET)
  Map<String, String> get bio => ios ? _bioIos : _bioAndroid;
  static const _bioIos = {
    'icon': 'face-id', 'name': 'بصمة الوجه', 'login': 'الدخول ببصمة الوجه', 'auto': 'إظهار بصمة الوجه تلقائياً', 'confirm': 'تأكيد العمليات ببصمة الوجه',
    'use': 'استخدم بصمة الوجه', 'on': 'تفعيل بصمة الوجه', 'why': 'استخدم بصمة الوجه بدلاً من الرمز السري.', 'off': 'بصمة الوجه غير مفعّلة بعد',
    'confirmBtn': 'تأكيد ببصمة الوجه', 'tap': 'اضغط على الأيقونة ثم انظر إلى هاتفك', 'scanning': 'انظر إلى هاتفك…', 'signin': 'انظر إلى هاتفك لتسجيل الدخول.',
  };
  static const _bioAndroid = {
    'icon': 'fingerprint', 'name': 'البصمة', 'login': 'الدخول بالبصمة', 'auto': 'إظهار البصمة تلقائياً', 'confirm': 'تأكيد العمليات بالبصمة',
    'use': 'استخدم البصمة', 'on': 'تفعيل البصمة', 'why': 'استخدم بصمة الإصبع بدلاً من الرمز السري.', 'off': 'البصمة غير مفعّلة بعد',
    'confirmBtn': 'تأكيد بالبصمة', 'tap': 'ضع إصبعك على المستشعر', 'scanning': 'ضع إصبعك على المستشعر', 'signin': 'ضع إصبعك على المستشعر لتسجيل الدخول.',
  };
}

/// Finds the app state from any widget.
class App extends InheritedNotifier<AppState> {
  const App({super.key, required AppState state, required super.child}) : super(notifier: state);
  static AppState of(BuildContext c) => c.dependOnInheritedWidgetOfExactType<App>()!.notifier!;
  static AppState read(BuildContext c) => c.getInheritedWidgetOfExactType<App>()!.notifier!;
}

extension Tr on BuildContext {
  String t(String ar) => App.of(this).t(ar);
  AppState get app => App.of(this);
}
