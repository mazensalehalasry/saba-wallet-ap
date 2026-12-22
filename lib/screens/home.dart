import 'dart:async';
import 'dart:math';
import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_svg/flutter_svg.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/app_state.dart';
import '../core/theme.dart';
import '../core/ui.dart';
import '../data.dart';
import 'services.dart';
import 'sheets.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeState();
}

class _HomeState extends State<HomeScreen> {
  final scroll = ScrollController();
  final svcPath = <String>[];
  final svcKey = GlobalKey();
  bool tabHidden = false;
  double lastY = 0;

  @override
  void initState() {
    super.initState();
    // tab bar hides while reading down and comes back on scroll up
    scroll.addListener(() {
      final y = scroll.offset;
      if ((y - lastY).abs() < 8) return;
      final hide = y > lastY && y > 60;
      if (hide != tabHidden) setState(() => tabHidden = hide);
      lastY = y;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final a = App.read(context);
      if (a.notice) { a.notice = false; Future.delayed(const Duration(milliseconds: 450), () { if (mounted) securityNotice(context); }); }
      if (a.offline) noInternet(context);
    });
  }

  void open(List<String> ids) {
    final trail = findPath(ids);
    if (trail == null) return;
    if (trail.last.kids != null) {
      setState(() { svcPath..clear()..addAll(ids); });
      Future.delayed(const Duration(milliseconds: 60), () { if (svcKey.currentContext != null) Scrollable.ensureVisible(svcKey.currentContext!, duration: const Duration(milliseconds: 380), curve: Motion.easeOut); });
      return;
    }
    openNode(context, trail);
  }

  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), a = context.app;
    final top = MediaQuery.paddingOf(context).top;
    return Scaffold(
      body: Stack(children: [
        CustomScrollView(controller: scroll, slivers: [
          // header (name, notifications, chat) stays pinned over a teal fade
          SliverPersistentHeader(pinned: true, delegate: _Header(top, p.hero, unread: a.unread.isNotEmpty)),
          SliverToBoxAdapter(child: Container(
            decoration: BoxDecoration(color: p.hero, borderRadius: const BorderRadius.vertical(bottom: Radius.circular(20))),
            padding: const EdgeInsets.fromLTRB(26, 0, 26, 96),
            child: Column(children: [
              gap(16),
              const CardStack(),
              gap(6),
              T('اسحب للأعلى للتبديل بين الحسابات', style: ts(13, c: Colors.white.withValues(alpha: .65))),
              gap(16),
              _Quick(onOpen: open),
            ]),
          )),
          SliverToBoxAdapter(child: Transform.translate(offset: const Offset(0, -78), child: const Padding(padding: EdgeInsets.symmetric(horizontal: 26), child: _Ads()))),
          SliverToBoxAdapter(child: Transform.translate(offset: const Offset(0, -56), child: Padding(key: svcKey, padding: const EdgeInsets.symmetric(horizontal: 26), child: _SvcGrid(
            path: svcPath, onOpen: open, onUp: () => setState(svcPath.removeLast))))),
          SliverToBoxAdapter(child: Transform.translate(offset: const Offset(0, -40), child: Padding(padding: const EdgeInsets.fromLTRB(26, 0, 26, 110), child: Column(children: [
            Row(children: [
              Expanded(child: T('آخر العمليات', style: ts(20))),
              TextButton(onPressed: () => Navigator.pushNamed(context, '/history'), child: T('عرض الكل', style: ts(14, c: p.textBrand))),
            ]),
            gap(6),
            for (var i = 0; i < 3; i++) HistRow(i),
          ])))),
        ]),
        AppTabBar(current: 'home', hidden: tabHidden, onHome: () { setState(svcPath.clear); scroll.animateTo(0, duration: const Duration(milliseconds: 400), curve: Motion.easeOut); }),
      ]),
    );
  }
}

/// Floating glass tab bar shown on every tab page (home · statistics · Saba Pay · branches · all services),
/// with a light pill that slides to the current tab (user 22-12). Saba Pay is an action, never "current".
class AppTabBar extends StatelessWidget {
  const AppTabBar({super.key, required this.current, this.hidden = false, this.onHome});
  final String current; // home | stats | places | services
  final bool hidden;
  final VoidCallback? onHome;
  static const _tabs = [('home', 'home', 'الرئيسية'), ('stats', 'reports', 'الإحصائيات والتقارير'), ('pay', '', ''), ('places', 'map-pin', 'الفروع والصرافات الآلية'), ('services', 'apps', 'كل الخدمات')];

  void _go(BuildContext context, String id) {
    if (id == current) { if (id == 'home') onHome?.call(); return; }
    final nav = Navigator.of(context);
    if (id == 'home') { nav.popUntil((r) => r.settings.name == '/home'); return; }
    current == 'home' ? nav.pushNamed('/$id') : nav.pushReplacementNamed('/$id');
  }

  @override
  Widget build(BuildContext context) {
    final dark = Theme.of(context).brightness == Brightness.dark;
    return AnimatedPositioned(
      duration: const Duration(milliseconds: 320), curve: Motion.easeOut,
      left: 16, right: 16, bottom: hidden ? -100 : 18 + MediaQuery.paddingOf(context).bottom,
      child: AnimatedOpacity(opacity: hidden ? 0 : 1, duration: const Duration(milliseconds: 250), child: Glass(radius: 31, child: SizedBox(height: 62, child: Padding(
        padding: const EdgeInsets.all(6),
        child: Row(children: [
          for (final t in _tabs)
            if (t.$1 == 'pay')
              Semantics(button: true, label: context.t('مسح رمز QR'), child: GestureDetector(onTap: () => openNode(context, findPath(['pay'])!), child: Container(
                width: 72, height: 50, decoration: BoxDecoration(color: Brand.teal, borderRadius: BorderRadius.circular(25),
                    boxShadow: [BoxShadow(color: Brand.teal.withValues(alpha: .55), blurRadius: 18, offset: const Offset(0, 8), spreadRadius: -6)]),
                alignment: Alignment.center, child: Image.asset('assets/sabapay-mark-white.png', height: 30))))
            else
              Expanded(child: Semantics(button: true, selected: t.$1 == current, label: context.t(t.$3), child: InkWell(
                borderRadius: BorderRadius.circular(25), onTap: () => _go(context, t.$1),
                child: AnimatedContainer(duration: const Duration(milliseconds: 300), curve: Motion.easeOut, height: 50,
                    decoration: BoxDecoration(borderRadius: BorderRadius.circular(25),
                        color: t.$1 == current ? (dark ? const Color(0x296CC3CF) : const Color(0x1A006878)) : Colors.transparent),
                    child: Center(child: SIcon(t.$2, size: 26)))))),
        ]),
      )))),
    );
  }
}

class _Header extends SliverPersistentHeaderDelegate {
  _Header(this.top, this.bg, {required this.unread});
  final double top;
  final Color bg;
  final bool unread;
  @override
  double get minExtent => top + 78;
  @override
  double get maxExtent => top + 78;
  @override
  bool shouldRebuild(_Header o) => o.unread != unread || o.bg != bg || o.top != top;
  @override
  Widget build(BuildContext context, double shrink, bool overlaps) => Container(
        decoration: BoxDecoration(gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .58, 1], colors: [bg, bg, bg.withValues(alpha: 0)])),
        padding: EdgeInsets.fromLTRB(26, top + 8, 26, 22),
        child: Row(children: [
          Semantics(button: true, label: context.t('حسابي'), child: GestureDetector(
            onTap: () => Navigator.pushNamed(context, '/profile'),
            child: Glass(radius: 24, tint: Colors.white.withValues(alpha: .12), child: Padding(
              padding: const EdgeInsetsDirectional.fromSTEB(6, 4, 10, 4),
              child: Row(mainAxisSize: MainAxisSize.min, children: [
                const Avatar(size: 40), const SizedBox(width: 10),
                T('أحمد م.', style: ts(16, c: Colors.white)), const SizedBox(width: 6),
                const SIcon('chevron-left', size: 18, color: Colors.white, flipRtl: true),
              ]),
            )),
          )),
          const Spacer(),
          GlassBtn(icon: 'bell', label: 'الإشعارات', onDark: true, badge: unread, size: 44, onTap: () => Navigator.pushNamed(context, '/notif')),
          const SizedBox(width: 10),
          GlassBtn(icon: 'chat', label: 'تواصل معنا', onDark: true, size: 44, onTap: () => Navigator.pushNamed(context, '/chat')),
        ]),
      );
}

/// DJF and USD cards. Swipe up (or tap): the front card lifts, slides under, and the next one comes forward.
/// Spec: Handoff/motion-card-stack.md (lift 190 ms + drop 340 ms, ease-out, back card scale .92, opacity .6).
class CardStack extends StatefulWidget {
  const CardStack({super.key});
  @override
  State<CardStack> createState() => _CardStackState();
}

class _CardStackState extends State<CardStack> with SingleTickerProviderStateMixin {
  static const h = 196.0, stackH = 222.0, s = .92, liftY = -56.0;
  static const backY = stackH - h * s;
  var order = ['DJF', 'USD'];
  bool hidden = false;
  double dy = 0, fromY = 0;
  late final ctl = AnimationController(vsync: this, duration: const Duration(milliseconds: 530));
  bool cycling = false;

  @override
  void dispose() { ctl.dispose(); super.dispose(); }

  Future<void> next([double from = 0]) async {
    if (cycling) return;
    HapticFeedback.lightImpact();
    setState(() { cycling = true; fromY = from; dy = 0; });
    await ctl.forward(from: 0);
    setState(() { order = [order[1], order[0]]; cycling = false; ctl.value = 0; });
  }

  ({double y, double sc, double o}) frontPose(double t) {
    final top = min(fromY, liftY);
    if (t < .36) { final k = Curves.easeOut.transform(t / .36); return (y: lerpDouble(fromY, top, k)!, sc: lerpDouble(1, .97, k)!, o: 1); }
    final k = Cubic(.45, 0, .25, 1).transform((t - .36) / .64);
    return (y: lerpDouble(top, backY, k)!, sc: lerpDouble(.97, s, k)!, o: lerpDouble(.95, .6, k)!);
  }

  @override
  Widget build(BuildContext context) => GestureDetector(
        onTap: () => next(),
        onVerticalDragUpdate: cycling ? null : (d) => setState(() { final v = dy + d.delta.dy; dy = v > 0 ? min(v, 40) : v; }),
        onVerticalDragEnd: cycling ? null : (d) {
          if (-dy > h * .3 || (d.primaryVelocity ?? 0) < -700) { next(dy); } else { setState(() => dy = 0); }
        },
        child: SizedBox(height: stackH, child: AnimatedBuilder(animation: ctl, builder: (context, _) {
          final t = Curves.linear.transform(ctl.value);
          final pr = cycling ? Motion.easeOut.transform(t) : (-dy / h).clamp(0.0, 1.0);
          final f = cycling ? frontPose(t) : (y: dy, sc: 1.0, o: 1 - pr * .4);
          final back = _BalanceCard(order[1], hidden: hidden, onEye: toggle, faded: pr < .5);
          final front = _BalanceCard(order[0], hidden: hidden, onEye: toggle, faded: cycling && t > .37);
          Widget place(Widget c, double y, double sc, double o) => Positioned(left: 0, right: 0, top: 0,
              child: Transform.translate(offset: Offset(0, y), child: Transform.scale(scale: sc, alignment: Alignment.topCenter, child: Opacity(opacity: o.clamp(0, 1), child: c))));
          final backW = place(back, backY * (1 - pr), s + (1 - s) * pr, .6 + .4 * pr);
          final frontW = place(front, f.y, f.sc, f.o);
          return Stack(clipBehavior: Clip.none, children: cycling && t > .37 ? [frontW, backW] : [backW, frontW]);
        })),
      );

  void toggle() => setState(() => hidden = !hidden);
}

class _BalanceCard extends StatelessWidget {
  const _BalanceCard(this.cur, {required this.hidden, required this.onEye, this.faded = false});
  final String cur;
  final bool hidden, faded;
  final VoidCallback onEye;
  @override
  Widget build(BuildContext context) {
    final usd = cur == 'USD';
    final amt = fmt(AppState.bal[cur]!);
    return Container(
      height: 196, clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(24),
        gradient: usd ? null : const LinearGradient(begin: Alignment(-1, -.8), end: Alignment(1, .8), colors: [Brand.teal, Brand.teal900]),
        color: usd ? Brand.teal900 : null,
        border: usd ? Border.all(color: Brand.gold.withValues(alpha: .42)) : null,
        boxShadow: const [BoxShadow(color: Color(0x66000000), blurRadius: 32, offset: Offset(0, 22), spreadRadius: -22)],
      ),
      child: Stack(children: [
        Positioned.fill(child: Opacity(opacity: .1, child: SvgPicture.asset('assets/card/card-arc.svg', fit: BoxFit.cover))),
        Positioned.fill(child: Opacity(opacity: .12, child: SvgPicture.asset('assets/card/card-notes.svg', fit: BoxFit.cover))),
        AnimatedOpacity(opacity: faded ? 0 : 1, duration: const Duration(milliseconds: 250), child: Padding(padding: const EdgeInsets.all(26), child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Row(children: [
            SvgPicture.asset('assets/card/card-logo.svg', height: 30),
            const Spacer(),
            Ltr('77 •• •• 12', style: ts(11.5, c: Colors.white.withValues(alpha: .85), ls: .5)),
          ]),
          const Spacer(),
          Row(children: [
            T(usd ? 'الرصيد بالدولار' : 'الرصيد بالفرنك', style: ts(11, c: Colors.white.withValues(alpha: .92))),
            IconButton(visualDensity: VisualDensity.compact, onPressed: onEye, tooltip: context.t(hidden ? 'إظهار الرصيد' : 'إخفاء الرصيد'),
                icon: SIcon(hidden ? 'eye-off' : 'eye', size: 16, color: Colors.white, accent: Colors.white)),
          ]),
          Directionality(textDirection: TextDirection.ltr, child: Row(crossAxisAlignment: CrossAxisAlignment.baseline, textBaseline: TextBaseline.alphabetic, children: [
            hidden ? Text('••••••', style: ts(30, w: FontWeight.w600, c: const Color(0xFFF1AF3B)))
                : money(amt, '', size: 30, color: const Color(0xFFF1AF3B)),
            const SizedBox(width: 6),
            Text(cur, style: ts(11.5, c: Colors.white.withValues(alpha: .9))),
          ])),
        ]))),
      ]),
    );
  }
}

/// Three quick-access slots the user fills with any service (long-press to change).
class _Quick extends StatelessWidget {
  const _Quick({required this.onOpen});
  final void Function(List<String>) onOpen;
  @override
  Widget build(BuildContext context) {
    final a = context.app;
    return Row(children: [
      for (var i = 0; i < 3; i++) ...[
        if (i > 0) const SizedBox(width: 10),
        Expanded(child: Builder(builder: (context) {
          final path = a.quick[i];
          final n = path == null ? null : findPath(path.split('/'))?.last;
          return GestureDetector(
            onTap: () => n == null ? pickQuick(context, i) : onOpen(path!.split('/')),
            onLongPress: n == null ? null : () { HapticFeedback.mediumImpact(); manageQuick(context, i); },
            child: Glass(radius: 20, tint: Colors.white.withValues(alpha: .12), child: SizedBox(height: 64, child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
              SIcon(n?.i ?? 'plus', size: 22, color: Colors.white, accent: Brand.gold),
              gap(4),
              Padding(padding: const EdgeInsets.symmetric(horizontal: 4), child: FittedBox(fit: BoxFit.scaleDown, child: T(n?.t ?? 'إضافة', style: ts(13, c: Colors.white), maxLines: 1))),
            ]))),
          );
        })),
      ],
    ]);
  }
}

void pickQuick(BuildContext context, int slot) {
  final a = context.app;
  final groups = <(String, List<(String, Svc)>)>[
    ('خدمات رئيسية', [for (final n in kSvc.where((n) => n.kids == null)) (n.id, n)]),
    for (final g in kSvc.where((n) => n.kids != null)) (g.t, [for (final k in g.kids!) ('${g.id}/${k.id}', k)]),
  ];
  showSheet(context, (c) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        T('اختر خدمة للوصول السريع', align: TextAlign.center, style: ts(20, w: FontWeight.w700)),
        for (final g in groups) ...[
          gap(14), T(g.$1, style: ts(15, w: FontWeight.w700, c: Palette.of(c).text2)), gap(8),
          GridView.count(crossAxisCount: 3, shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 1.25, children: [
            for (final it in g.$2) Tile(it.$2, disabled: a.quick.contains(it.$1), onTap: () {
              final first = !a.quick.any((e) => e != null);
              a.setQuick(slot, it.$1);
              Navigator.pop(c);
              toast(context, first ? 'أُضيفت. اضغط مطولاً على الاختصار لتغييره.' : 'أُضيفت إلى الوصول السريع.');
            }),
          ]),
        ],
        gap(10), Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
      ]));
}

void manageQuick(BuildContext context, int slot) => showSheet(context, (c) => Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      T('الوصول السريع', align: TextAlign.center, style: ts(20, w: FontWeight.w700)), gap(14),
      Choice(label: 'تغيير الخدمة', icon: 'edit', onTap: () { Navigator.pop(c); pickQuick(context, slot); }),
      Choice(label: 'إزالة من الوصول السريع', icon: 'trash', onTap: () { c.app.setQuick(slot, null); Navigator.pop(c); toast(context, 'أُزيلت من الوصول السريع.'); }),
      Btn('إلغاء', kind: BtnKind.ghost, onTap: () => Navigator.pop(c)),
    ]));

/// Ad carousel: marketing banner artwork only, auto every 6 s, swipe and dots.
class _Ads extends StatefulWidget {
  const _Ads();
  @override
  State<_Ads> createState() => _AdsState();
}

class _AdsState extends State<_Ads> {
  final pc = PageController();
  int cur = 0;
  Timer? timer;
  @override
  void initState() {
    super.initState();
    timer = Timer.periodic(const Duration(seconds: 6), (_) { if (pc.hasClients) pc.animateToPage((cur + 1) % 3, duration: const Duration(milliseconds: 500), curve: Motion.easeOut); });
  }
  @override
  void dispose() { timer?.cancel(); pc.dispose(); super.dispose(); }
  @override
  Widget build(BuildContext context) {
    final dark = context.app.dark;
    return Column(children: [
      AspectRatio(aspectRatio: 1080 / 334, child: PageView.builder(
        controller: pc, itemCount: 3, onPageChanged: (v) => setState(() => cur = v),
        itemBuilder: (_, i) => GestureDetector(onTap: () => _openBanner(context, i),
            child: ClipPath(clipper: _AdClip(context.app.ios ? 22 : 16, i == 0 ? 82 : 72),
                child: Image.asset('assets/banners/banner-${i + 1}.png', fit: BoxFit.cover, semanticLabel: _bannerLabels[i]))),
      )),
      gap(10),
      Row(mainAxisAlignment: MainAxisAlignment.center, children: [
        for (var i = 0; i < 3; i++) GestureDetector(onTap: () => pc.animateToPage(i, duration: const Duration(milliseconds: 400), curve: Motion.easeOut),
            child: AnimatedContainer(duration: const Duration(milliseconds: 300), margin: const EdgeInsets.symmetric(horizontal: 3, vertical: 10), width: i == cur ? 18 : 6, height: 6,
                decoration: BoxDecoration(borderRadius: BorderRadius.circular(3),
                    color: i == cur ? (dark ? Brand.gold : Brand.teal) : (dark ? Colors.white24 : Brand.teal.withValues(alpha: .25))))),
      ]),
    ]);
  }
}

/// Services grid on home: groups open in place with a back row.
class _SvcGrid extends StatelessWidget {
  const _SvcGrid({required this.path, required this.onOpen, required this.onUp});
  final List<String> path;
  final void Function(List<String>) onOpen;
  final VoidCallback onUp;
  @override
  Widget build(BuildContext context) {
    final trail = findPath(path) ?? const [];
    final here = trail.isEmpty ? null : trail.last;
    final list = here?.kids ?? kSvc;
    return AnimatedSwitcher(duration: const Duration(milliseconds: 250), child: Column(key: ValueKey(path.join('/')), crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      if (here != null) Padding(padding: const EdgeInsets.only(bottom: 12), child: Row(children: [BackBtn(onTap: onUp), const SizedBox(width: 12), Expanded(child: T(here.t, style: ts(18, w: FontWeight.w600)))])),
      GridView.count(crossAxisCount: 3, shrinkWrap: true, physics: const NeverScrollableScrollPhysics(), padding: EdgeInsets.zero, mainAxisSpacing: 10, crossAxisSpacing: 10, childAspectRatio: 1.32,
          children: [for (final n in list) Tile(n, onTap: () => onOpen([...path, n.id]))]),
    ]));
  }
}

/// Service tile: duotone icon straight on the tile, label on one line.
class Tile extends StatefulWidget {
  const Tile(this.n, {super.key, required this.onTap, this.disabled = false});
  final Svc n;
  final VoidCallback onTap;
  final bool disabled;
  @override
  State<Tile> createState() => _TileState();
}

class _TileState extends State<Tile> {
  bool down = false;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context);
    return Opacity(opacity: widget.disabled ? .4 : 1, child: GestureDetector(
      onTapDown: (_) => setState(() => down = true), onTapCancel: () => setState(() => down = false), onTapUp: (_) => setState(() => down = false),
      onTap: widget.disabled ? null : widget.onTap,
      child: AnimatedScale(scale: down ? .96 : 1, duration: const Duration(milliseconds: 120), child: Container(
        decoration: BoxDecoration(color: p.bgSurface, borderRadius: BorderRadius.circular(20)),
        padding: const EdgeInsets.symmetric(horizontal: 4),
        child: Column(mainAxisAlignment: MainAxisAlignment.center, children: [
          SIcon(widget.n.i, size: 28, color: p.textBrand), gap(),
          FittedBox(fit: BoxFit.scaleDown, child: T(widget.n.t, style: ts(13), maxLines: 1)),
        ]),
      )),
    ));
  }
}

/// History row (home and history screen); tap for the ticket.
class HistRow extends StatelessWidget {
  const HistRow(this.i, {super.key});
  final int i;
  @override
  Widget build(BuildContext context) {
    final p = Palette.of(context), h = kHist[i];
    final pos = h[4] == 'pos';
    return Padding(padding: const EdgeInsets.only(bottom: 10), child: Material(color: p.bgSurface, borderRadius: BorderRadius.circular(18), child: InkWell(
      borderRadius: BorderRadius.circular(18), onTap: () => histSheet(context, i),
      child: Padding(padding: const EdgeInsets.all(16), child: Row(children: [
        SIcon(h[5], size: 26, color: p.textBrand), const SizedBox(width: 12),
        Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [T(h[0], style: ts(16)), gap(2), T(h[1], style: ts(13, c: p.text2))])),
        money('${pos ? '+' : '−'}${h[2]}', h[3], size: 15, color: pos ? Brand.pos : Brand.neg, w: FontWeight.w400),
      ])),
    )));
  }
}

/// Ad banner corners follow the platform: iPhone 22 pt, Android 16 dp (user 22-12).
/// The panel starts 82 px down the 1080 px artwork; above it only the wallet art shows, so that strip is kept whole.
class _AdClip extends CustomClipper<Path> {
  _AdClip(this.r, this.pt);
  final double r, pt; // pt: panel top in the 1080 px artwork (82 Le choix sûr, 72 the two new banners)
  @override
  Path getClip(Size s) {
    final top = s.width * pt / 1080;
    return Path.combine(PathOperation.union, Path()..addRect(Rect.fromLTWH(0, 0, s.width, top)),
        Path()..addRRect(RRect.fromRectAndRadius(Rect.fromLTWH(0, top, s.width, s.height - top), Radius.circular(r))));
  }
  @override
  bool shouldReclip(_AdClip o) => o.r != r || o.pt != pt;
}

/// Home banners open their own target (user 22-12): Saba Wallet -> its store page, QR -> Linktree, Saba Pay -> pay in the app.
const _bannerLabels = ['Saba Wallet — Le choix sûr', 'Scannez-moi — Pour tous les lieux, à tous les moments', 'Saba Pay — Pour tous les lieux, à tous les moments'];
// Official store listings (Saba Wallet/qr saba wallet). shortcut: the Linktree address is not in the project yet; set it when marketing sends it.
const _storeIos = 'https://apps.apple.com/sa/app/saba-wallet/id6745034560';
const _storeAndroid = 'https://play.google.com/store/apps/details?id=com.bank.sabaafrican.wallet';
const _linktree = '';
void _openBanner(BuildContext context, int i) {
  if (i == 2) { openNode(context, findPath(['pay'])!); return; }
  final url = i == 0 ? (Theme.of(context).platform == TargetPlatform.iOS ? _storeIos : _storeAndroid) : _linktree;
  if (url.isEmpty) { toast(context, 'يُضاف رابط Linktree عند استلامه من فريق التسويق.'); return; }
  launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
}
