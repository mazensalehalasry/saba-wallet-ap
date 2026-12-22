# Saba Wallet: Flutter build of Prototype-v2

This is a Flutter copy of the HTML prototype in `../../Prototype-v2`, with the same screens, flows and sample data. The prototype is still the design reference; this copy does not replace it.

**Sample data only.** No real customer data. The demo PIN is `1234` and the demo wallet is `77 12 34 12`.

## Run it

```
flutter pub get
flutter run -d chrome      # or an Android / iOS device
```

## Code layout

`lib/core/`:
- `theme.dart`: brand colours, light and dark palettes, motion curves, and `ts()` for text styles.
- `ui.dart`: shared building blocks:
  - SIcon (the duotone icons);
  - buttons;
  - Glass;
  - fields;
  - keypad;
  - PIN dots;
  - sheets;
  - toast.
- `app_state.dart`: theme, language, biometrics wording, quick access and avatar. These are saved on the device.
- `icons.g.dart` and `i18n.g.dart` are generated from the prototype's `assets/icons.svg` and `i18n.js`.

`lib/data.dart`: the services tree, form fields, receipts, branches and ATMs, statistics, and the amount in Arabic words.

`lib/screens/`:
- `auth.dart`: splash, onboarding, sign-in, OTP, PIN, unlock, forgot PIN, register and biometrics.
- `home.dart`: home screen, card stack, quick access, banners, services grid and tab bar.
- `services.dart`: all services, the form screen, the confirm step and the PIN sheet.
- `sheets.dart`: receipt ticket, biometric confirm, contacts, security notice, reports.
- `more.dart`: history, notifications, profile, chat, scan, statistics, branches and ATMs.

## Shortcuts to replace before release

Each one is marked `shortcut:` in the code.

| Shortcut now | Replace with |
|---|---|
| Biometrics are simulated with a timer | `local_auth` |
| The QR scanner is a mock | `mobile_scanner` |
| Profile photo offers the sample characters only | `image_picker` for camera and gallery |
| Translations are keyed by the Arabic text | ARB files (`flutter gen-l10n`) |
| Glass is a blur with a bright edge | `liquid_glass_renderer`, if the real refraction is wanted |
| Directions and PDF show a message only | `url_launcher` and a PDF package |

Colours waiting for brand approval: the dark-mode palette, success `#2E9E6A` and error `#D64545`.
