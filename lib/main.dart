import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'core/app_state.dart';
import 'core/theme.dart';
import 'screens/auth.dart';
import 'screens/home.dart';
import 'screens/more.dart';
import 'screens/services.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  AppState.defaultTargetPlatformIsIOS = defaultTargetPlatform == TargetPlatform.iOS;
  final state = AppState(await SharedPreferences.getInstance());
  runApp(App(state: state, child: const SabaWallet()));
}

class SabaWallet extends StatelessWidget {
  const SabaWallet({super.key});
  @override
  Widget build(BuildContext context) {
    final a = context.app;
    return MaterialApp(
      title: 'Saba Wallet',
      debugShowCheckedModeBanner: false,
      theme: buildTheme(Brightness.light),
      darkTheme: buildTheme(Brightness.dark),
      themeMode: a.dark ? ThemeMode.dark : ThemeMode.light,
      locale: Locale(a.lang),
      supportedLocales: const [Locale('ar'), Locale('fr'), Locale('en')],
      localizationsDelegates: GlobalMaterialLocalizations.delegates,
      // the phone frame width on desktop/web, so the demo reads like the app
      builder: (c, child) => ColoredBox(color: Palette.of(c).bgApp, child: Center(child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 430), child: ClipRect(child: child)))),
      initialRoute: '/',
      routes: {
        '/': (_) => const SplashScreen(),
        '/onboarding': (_) => const OnboardingScreen(),
        '/signin': (_) => const SignInScreen(),
        '/otp': (_) => const OtpScreen(),
        '/pin': (_) => const PinScreen(),
        '/unlock': (_) => const UnlockScreen(),
        '/forgot': (_) => const ForgotScreen(),
        '/register': (_) => const RegisterScreen(),
        '/bio': (_) => const BioScreen(),
        '/home': (_) => const HomeScreen(),
        '/services': (_) => const ServicesScreen(),
        '/svcform': (_) => const SvcFormScreen(),
        '/history': (_) => const HistoryScreen(),
        '/notif': (_) => const NotifScreen(),
        '/profile': (_) => const ProfileScreen(),
        '/chat': (_) => const ChatScreen(),
        '/scan': (_) => const ScanScreen(),
        '/stats': (_) => const StatsScreen(),
        '/places': (_) => const PlacesScreen(),
      },
    );
  }
}
