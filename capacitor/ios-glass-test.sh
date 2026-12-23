#!/bin/sh
# CI only, after the .ipa is saved: runs the app on an iOS 26 simulator and fails unless WebKit applies the glass material.
export DEVELOPER_DIR=/Applications/Xcode_26.3.app/Contents/Developer
APP_ID=com.sabaafrican.prototype.wallet
cat >> ios/App/App/public/index.html <<'HTML'
<script>
setTimeout(() => {
  clearTimeout(splashTimer); localStorage.setItem('sw-tour', '1'); go('signin');
  setTimeout(() => {
    const fx = s => { const e = document.querySelector(s); return e ? getComputedStyle(e).getPropertyValue('-apple-visual-effect') : 'missing'; };
    console.log('GLASSTEST supports=' + CSS.supports('-apple-visual-effect', '-apple-system-glass-material') + ' os=' + document.querySelector('#device').dataset.os + ' login=' + fx('.lg .lg-bio') + ' tabbar=' + fx('.tabbar') + ' ' + navigator.userAgent);
    setTimeout(() => go('home'), 9000);
  }, 1500);
}, 5000);
</script>
HTML
# the shape of the glass (23-12): prints every glass view with the safe area it sees, once as shipped and once with the fix taken out, to prove the fix is what keeps it whole
sed -i '' 's|^        return view$|        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { self.glassReport(0) }; return view|; s|guard let w = view.window?.safeAreaInsets else { return }|guard !glassRaw, let w = view.window?.safeAreaInsets else { return }|' ios/App/App/AppDelegate.swift
cat >> ios/App/App/AppDelegate.swift <<'SWIFT'
var glassRaw = false
extension SabaViewController {
    func glassReport(_ n: Int) {
        var out: [String] = [], bad = 0
        func walk(_ v: UIView) {
            let c = String(describing: type(of: v))
            if (c.contains("Material") || c.contains("Hosting")), v.bounds.width > 20 {
                let f = v.convert(v.bounds, to: nil), s = v.safeAreaInsets
                if s.top + s.bottom + s.left + s.right > 0.5 { bad += 1 }
                out.append("\(c.prefix(26)) y\(Int(f.minY)) \(Int(f.width))x\(Int(f.height)) safe\(Int(s.top))/\(Int(s.bottom))")
            }
            v.subviews.forEach(walk)
        }
        view.window.map(walk)
        let ready = out.count > 0 && n > 20
        if ready { print("GLASSSHAPE \(glassRaw ? "without-fix" : "shipped") cut=\(bad) window=\(view.window!.safeAreaInsets.top)/\(view.window!.safeAreaInsets.bottom) page=\(view.safeAreaInsets.top)/\(view.safeAreaInsets.bottom) :: \(out.prefix(14).joined(separator: "; "))")
            if glassRaw { return }; glassRaw = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 25) { self.additionalSafeAreaInsets = .zero } } // after the screenshots
        DispatchQueue.main.asyncAfter(deadline: .now() + (ready ? 28 : 1)) { self.glassReport(n + 1) }
    }
}
SWIFT
xcodebuild $( [ -d ios/App/App.xcworkspace ] && echo "-workspace ios/App/App.xcworkspace" || echo "-project ios/App/App.xcodeproj" ) -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath simbuild CODE_SIGNING_ALLOWED=NO -quiet > sim.txt 2>&1 || { echo "::error title=simulator build::$(grep -i error sim.txt | head -c 2000 | tr '\n' ' ')"; exit 1; }
DEV=$(xcrun simctl list devices available | awk '/^-- iOS 26/{on=1;next} /^--/{on=0} on && /iPhone/' | tail -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$DEV" ] || { echo "::error title=glass::no iOS 26 simulator on this machine"; exit 1; }
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl install "$DEV" simbuild/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch --console-pty "$DEV" $APP_ID > app.txt 2>&1 & # the first start on a cold Intel simulator takes minutes
i=0; until grep -q GLASSTEST app.txt || [ $i -ge 420 ]; do sleep 1; i=$((i + 1)); done
xcrun simctl io "$DEV" screenshot glass-login.png; sleep 14; xcrun simctl io "$DEV" screenshot glass-home.png
i=0; until grep -q 'GLASSSHAPE without-fix' app.txt || [ $i -ge 90 ]; do sleep 1; i=$((i + 1)); done
SHAPE=$(grep -m1 'GLASSSHAPE shipped' app.txt | tr -d '\r'); echo "::notice title=glass without the fix::$(grep -m1 'GLASSSHAPE without-fix' app.txt | tr -d '\r' | head -c 1800)"
# two small pictures of the home page, readable from the log: header and tab bar
W=$(sips -g pixelWidth glass-home.png | awk '/pixelWidth/{print $2}'); H=$(sips -g pixelHeight glass-home.png | awk '/pixelHeight/{print $2}')
for P in "top $((H / 20))" "bar $((H - H / 9))"; do set -- $P
  sips -c $((H / 9)) $W --cropOffset $2 0 glass-home.png --out c.png > /dev/null; sips -Z 420 -s format jpeg -s formatOptions 35 c.png --out c.jpg > /dev/null; echo "::notice title=picture $1::$(base64 -i c.jpg | tr -d '\n' | head -c 3900)"; done
case "$SHAPE" in *" cut=0 "*) echo "::notice title=glass shape OK::$(echo "$SHAPE" | head -c 1800)" ;; *) echo "::error title=glass shape::${SHAPE:-no report}"; exit 1 ;; esac
LINE=$(grep -m1 GLASSTEST app.txt | tr -d '\r')
case "$LINE" in
  *"supports=true os=ios login=-apple-system-glass-material tabbar=-apple-system-glass-material"*) echo "::notice title=glass OK::$LINE" ;;
  *) echo "::error title=glass::${LINE:-no answer from the app after ${i}s, running: $(xcrun simctl spawn "$DEV" launchctl list | grep -c "$APP_ID"), output: $(tail -c 1500 app.txt | tr '\n' ' ')}"; exit 1 ;;
esac
