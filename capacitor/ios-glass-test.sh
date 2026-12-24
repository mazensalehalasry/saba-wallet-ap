#!/bin/sh
# CI only, after the .ipa is saved: runs the app on an iOS 26 simulator and fails unless WebKit applies the glass material.
export DEVELOPER_DIR=$(ls -d /Applications/Xcode_2[67]*.app | grep -v -e Candidate -e _27.3 | sort -V | tail -1)/Contents/Developer
APP_ID=com.sabaafrican.prototype.wallet
cat >> ios/App/App/public/index.html <<'HTML'
<script>
setTimeout(() => {
  clearTimeout(splashTimer); ['sw-tour', 'sw-asked', 'sw-ntf-asked'].forEach(k => localStorage.setItem(k, '1')); go('signin');
  setTimeout(() => {
    const fx = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).getPropertyValue('-apple-visual-effect') : 'missing'; };
    console.log('GLASSTEST supports=' + CSS.supports('-apple-visual-effect', '-apple-system-glass-material') + ' os=' + document.querySelector('#device').dataset.os + ' login=' + fx('.glass-actions button') + ' tabbar=' + fx('.tabbar') + ' ' + navigator.userAgent);
    setTimeout(() => { go('home'); setTimeout(() => console.log('NTSTEP home'), 9000); setTimeout(() => { setLang('fr'); setTheme('dark'); go('services'); }, 24000); setTimeout(() => console.log('NTSTEP dark'), 33000); }, 9000);
  }, 1500);
}, 5000);
</script>
HTML
# the shape of the glass (23-12): prints every glass view with the safe area it sees, once as shipped and once with the fix taken out, to prove the fix is what keeps it whole
sed -i '' 's|^        return view$|        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { if #available(iOS 26.0, *) { self.glassReport(0) } }; return view|; s|guard let w = view.window?.safeAreaInsets else { return }|guard !glassRaw, let w = view.window?.safeAreaInsets else { return }|' ios/App/App/AppDelegate.swift
cat >> ios/App/App/AppDelegate.swift <<'SWIFT'
var glassRaw = false
@available(iOS 26.0, *)
extension SabaViewController {
    // the quick actions: the page is scrolled by 40, the native buttons and the page's own must land on the same line, and a touch there must reach the native one
    func glassRide() {
        guard let g = view.subviews.compactMap({ $0 as? SabaGlass }).first, let id = g.rides.keys.min(), let page = g.rides[id], let v = g.live[id] else { print("GLASSRIDE none"); return }
        let was = v.frame.minY
        page.contentOffset.y = 40
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) {
            let hit = g.web?.hitTest(g.web!.convert(CGPoint(x: v.frame.midX, y: v.frame.midY), from: g), with: nil), native = v.frame.minY
            g.web?.evaluateJavaScript("[document.querySelector('#quick button').getBoundingClientRect().y, document.querySelector('#homeScroll').scrollTop].join(' ')") { r, _ in
                let q = (r as? String ?? "").split(separator: " ").compactMap { Double($0) }
                print("GLASSRIDE \(q.count == 2 && abs(q[0] - native) < 1.5 && abs(was - native - 40) < 1.5 && (hit.map { $0 === v || $0.isDescendant(of: v) } ?? false) ? "ok" : "off") n=\(g.rides.count) was=\(was) native=\(native) page=\(q) hit=\(hit.map { "\(type(of: $0))" } ?? "-")")
                page.contentOffset.y = 0
            }
        }
    }
    // every native control on this screen, then the switch and the back button pressed like a finger would
    func glassTaps() {
        guard let g = view.subviews.compactMap({ $0 as? SabaGlass }).first, let w = view as? WKWebView ?? g.web else { return }
        func tree(_ v: UIView, _ d: Int) -> String { d > 4 ? "" : v.subviews.map { let f = $0.convert($0.bounds, to: nil); return "\(d)\(String(describing: type(of: $0)).prefix(26)) \(Int(f.minX)),\(Int(f.minY)) \(Int(f.width))x\(Int(f.height)); " + tree($0, d + 1) }.joined() }
        print("GLASSVIEWS n=\(g.live.count) switch=\(g.live.values.contains { $0 is SabaGlass.Switch }) :: \(g.live.values.map { "\(type(of: $0)) \($0.frame)" }.joined(separator: "; ")) :: \(g.live.values.first { $0 is SabaGlass.Switch }.map { tree($0, 0) } ?? "")")
        DispatchQueue.main.asyncAfter(deadline: .now() + 20) {
            if let s = g.live.values.compactMap({ $0 as? SabaGlass.Switch }).first { s.pick(1) }
            DispatchQueue.main.asyncAfter(deadline: .now() + 3) { w.evaluateJavaScript("pl.type") { r, _ in
                let back = g.live.values.compactMap { $0 as? UIButton }.min { $0.frame.minY + $0.frame.minX / 1000 < $1.frame.minY + $1.frame.minX / 1000 }
                back?.sendActions(for: .touchUpInside)
                DispatchQueue.main.asyncAfter(deadline: .now() + 3) { w.evaluateJavaScript("Object.keys(screens).find(k => screens[k] === current)") { b, _ in print("GLASSTAP switch=\(r ?? "-") back=\(b ?? "-")") } }
            } }
        }
    }
    func glassReport(_ n: Int) {
        var out: [String] = [], bad = 0
        func walk(_ v: UIView) {
            if v is SabaTabs || v is SabaGlass { return }
            let c = String(describing: type(of: v))
            if (c.contains("Material") || c.contains("Hosting")), v.bounds.width > 20 {
                let f = v.convert(v.bounds, to: nil), s = v.safeAreaInsets
                if s.top + s.bottom + s.left + s.right > 0.5 { bad += 1 }
                out.append("\(c.prefix(26)) y\(Int(f.minY)) \(Int(f.width))x\(Int(f.height)) safe\(Int(s.top))/\(Int(s.bottom))")
            }
            v.subviews.forEach(walk)
        }
        view.window.map(walk)
        let tabs = view.subviews.compactMap { $0 as? SabaTabs }.first, ready = out.count > 0 && n > 20 && tabs?.isHidden == false
        if ready, !glassRaw, let t = tabs {
            DispatchQueue.main.asyncAfter(deadline: .now() + 6) { self.glassRide() } // Apple's buttons fade in once the page rests
            func tree(_ v: UIView, _ d: Int) -> String { d > 7 ? "" : v.subviews.map { let f = $0.convert($0.bounds, to: nil); return "\(d)\(String(describing: type(of: $0)).prefix(30)) \(Int(f.minX)),\(Int(f.minY)) \(Int(f.width))x\(Int(f.height)); " + tree($0, d + 1) }.joined() }
            let g = t.glass(in: t.bar).map { $0.convert($0.bounds, to: nil) } ?? .zero, want = t.convert(t.bounds, to: nil)
            print("TABSHAPE \(abs(g.minX - want.minX) + abs(g.maxY - want.maxY) + abs(g.width - want.width) + abs(g.height - want.height) < 3 ? "ok" : "off") glass=\(g) plan=\(want) pay=\(t.pay.convert(t.pay.bounds, to: nil)) bar=\(t.bar.frame) screen=\(view.bounds.size) rtl=\(t.bar.effectiveUserInterfaceLayoutDirection == .rightToLeft) :: \(tree(t, 0))")
            DispatchQueue.main.asyncAfter(deadline: .now() + 60) { t.tabBar(t.bar, didSelect: t.bar.items![2]); DispatchQueue.main.asyncAfter(deadline: .now() + 3) { t.web?.evaluateJavaScript("Object.keys(screens).find(k => screens[k] === current)") { r, e in print("NATIVETAP \(r ?? "-") \(e.map { "\($0)" } ?? "")"); self.glassTaps() } } }
        }
        if ready { print("GLASSSHAPE \(glassRaw ? "without-fix" : "shipped") cut=\(bad) window=\(view.window!.safeAreaInsets.top)/\(view.window!.safeAreaInsets.bottom) page=\(view.safeAreaInsets.top)/\(view.safeAreaInsets.bottom) :: \(out.prefix(14).joined(separator: "; "))")
            if glassRaw { return }; glassRaw = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 70) { self.additionalSafeAreaInsets = .zero } } // after the screenshots
        DispatchQueue.main.asyncAfter(deadline: .now() + (ready ? 73 : 1)) { self.glassReport(n + 1) }
    }
}
SWIFT
xcodebuild $( [ -d ios/App/App.xcworkspace ] && echo "-workspace ios/App/App.xcworkspace" || echo "-project ios/App/App.xcodeproj" ) -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath simbuild CODE_SIGNING_ALLOWED=NO -quiet > sim.txt 2>&1 || { echo "::error title=simulator build::$(grep -i error sim.txt | head -c 2000 | tr '\n' ' ')"; exit 1; }
DEV=$(xcrun simctl list devices available | awk '/^-- iOS 26/{on=1;next} /^--/{on=0} on && /iPhone/' | grep -E 'iPhone 1[67]' | grep Pro | head -1 | grep -oE '[0-9A-F-]{36}') # one with a home bar: the last in the list was an SE, which has no safe area at the bottom
[ -n "$DEV" ] || { echo "::error title=glass::no iOS 26 simulator on this machine"; exit 1; }
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl install "$DEV" simbuild/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch --console-pty "$DEV" $APP_ID > app.txt 2>&1 & # the first start on a cold Intel simulator takes minutes
i=0; until grep -q GLASSTEST app.txt || [ $i -ge 420 ]; do sleep 1; i=$((i + 1)); done
shot() { i=0; until grep -q "$2" app.txt || [ $i -ge 150 ]; do sleep 1; i=$((i + 1)); done; xcrun simctl io "$DEV" screenshot "glass-$1.png"; }
xcrun simctl io "$DEV" screenshot glass-login.png; shot home 'NTSTEP home'; shot dark 'NTSTEP dark'
i=0; until grep -q 'GLASSSHAPE without-fix' app.txt || [ $i -ge 150 ]; do sleep 1; i=$((i + 1)); done
sleep 3; xcrun simctl io "$DEV" screenshot glass-raw.png
i=0; until grep -q GLASSTAP app.txt || [ $i -ge 60 ]; do sleep 1; i=$((i + 1)); done
SHAPE=$(grep -m1 'GLASSSHAPE shipped' app.txt | tr -d '\r'); echo "::notice title=glass without the fix::$(grep -m1 'GLASSSHAPE without-fix' app.txt | tr -d '\r' | head -c 1800)"
# small pictures, readable from the log: the header, and the tab bar in light and dark
cat > pic.cjs <<'JS'
const sharp = require('sharp'), [, , f, name, y] = process.argv;
(async () => { const m = await sharp(f).metadata(); let q = 60, b; do { b = await sharp(f).extract({ left: 0, top: Math.round(m.height * +y), width: m.width, height: Math.round(m.height * .13) }).resize(560).jpeg({ quality: q }).toBuffer(); q -= 6; } while (b.length > 2900 && q > 5);
  console.log(`::notice title=picture ${name}::${b.toString('base64')}`); })();
JS
node pic.cjs glass-home.png top 0.02; node pic.cjs glass-home.png light 0.87; node pic.cjs glass-dark.png dark 0.87; node pic.cjs glass-dark.png fixtop 0.02; node pic.cjs glass-home.png quick 0.38; node pic.cjs glass-login.png login 0.02; node pic.cjs glass-login.png biometric 0.5; node pic.cjs glass-raw.png maptop 0.02; node pic.cjs glass-raw.png mapside 0.42
TABS=$(grep -m1 TABSHAPE app.txt | tr -d '\r'); echo "::notice title=native tabs::$(echo "$TABS" | head -c 3800)"; echo "::notice title=native tap::$(grep -m1 NATIVETAP app.txt | tr -d '\r')"
case "$TABS" in "TABSHAPE ok"*) ;; *) echo "::error title=native tabs::not on the plan"; BAD=1 ;; esac
grep -q 'NATIVETAP places' app.txt || { echo "::error title=native tap::did not open the page"; BAD=1; }
VIEWS=$(grep -m1 GLASSVIEWS app.txt | tr -d '\r'); echo "::notice title=native glass::$(echo "$VIEWS" | head -c 3800)"; echo "::notice title=native glass taps::$(grep -m1 GLASSTAP app.txt | tr -d '\r')"
RIDE=$(grep -m1 GLASSRIDE app.txt | tr -d '\r'); echo "::notice title=quick actions::$RIDE"
case "$RIDE" in "GLASSRIDE ok n=3"*) ;; *) echo "::error title=quick actions::not moving with the page: $(echo "$RIDE" | head -c 600)"; BAD=1 ;; esac
case "$VIEWS" in *"switch=true"*) ;; *) echo "::error title=native glass::no native switch on the map"; BAD=1 ;; esac
grep -q 'GLASSTAP switch=atm back=home' app.txt || { echo "::error title=native glass taps::the page did not follow"; BAD=1; }
case "$SHAPE" in *" cut=0 "*) echo "::notice title=glass shape OK::$(echo "$SHAPE" | head -c 1800)" ;; *) echo "::error title=glass shape::${SHAPE:-no report}"; BAD=1 ;; esac
LINE=$(grep -m1 GLASSTEST app.txt | tr -d '\r')
case "$LINE" in
  *"supports=true os=ios login=none tabbar=none"*) echo "::notice title=glass OK::$LINE" ;;
  *) echo "::error title=glass::${LINE:-no answer from the app after ${i}s, running: $(xcrun simctl spawn "$DEV" launchctl list | grep -c "$APP_ID"), output: $(tail -c 1500 app.txt | tr '\n' ' ')}"; exit 1 ;;
esac
[ -z "$BAD" ]
