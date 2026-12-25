#!/bin/sh
# CI only: five journeys with real touches on an iOS 26 simulator, light then dark, on video (user 24-12). Run after ios-glass.sh and "npx cap sync ios",
# JOURNEYS=short: only what is new or not proven yet; what passed is not repeated on every push (user 24-12). Everything: start the workflow by hand.
# before ios-glass-test.sh, which changes the app's code. The page is put back at the end.
export DEVELOPER_DIR=$(ls -d /Applications/Xcode_2[67]*.app | grep -v -e Candidate -e _27.3 | sort -V | tail -1)/Contents/Developer
PAGE=ios/App/App/public/index.html
PLIST=ios/App/App/Info.plist
cp "$PAGE" page.keep; cp "$PLIST" plist.keep; mkdir -p journeys ios/App/Journeys
plutil -replace NSAppTransportSecurity -json '{"NSAllowsLocalNetworking":true}' "$PLIST" # this test only: the page tells the test where things are, over the computer's own address
cat > tell.cjs <<'JS'
const fs = require('fs'); require('http').createServer((q, s) => { let b = ''; q.on('data', d => { b += d; }); q.on('end', () => { if (b) { fs.writeFileSync('/tmp/page.new', b); fs.renameSync('/tmp/page.new', '/tmp/page.txt'); } s.end(); }); }).listen(8899, '127.0.0.1');
JS
rm -rf /tmp/page.txt /tmp/shots; mkdir -p /tmp/shots; node tell.cjs & TELL=$!

# a small reporter in the page: where things are and what moved (asking iOS for the page's text took 40 s each time, 24-12). The three dots at the edge open a page without looking for it
cat > probe.html <<'HTML'
<script>
addEventListener('load', () => {
  let shift = 0, toggles = 0; const see = () => { shift = Math.max(shift, Math.abs(scrollY), Math.abs(visualViewport.offsetTop)); }; addEventListener('scroll', see); visualViewport.addEventListener('scroll', see);
  new MutationObserver(l => l.forEach(m => { if (/\bng\b/.test(m.oldValue || '') !== m.target.classList.contains('ng')) toggles++; })).observe(device, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });
  let touch = '-', kbs = '-', wrong = '-'; addEventListener('pointerdown', e => { touch = [Math.round(e.clientX), Math.round(e.clientY), e.target.id || String(e.target.className?.baseVal ?? e.target.className).split(' ')[0] || e.target.localName].join(); }, true); let mv = '-'; { let n = 0, c = 0, p = 0; const put = () => { mv = [n, c, p].join(); }; addEventListener('touchstart', () => { n = c = p = 0; put(); }, { capture: true, passive: true }); addEventListener('touchmove', e => { n++; if (e.defaultPrevented) p++; put(); }, { passive: true }); addEventListener('touchcancel', () => { c++; put(); }, true); } addEventListener('error', e => { wrong = String(e.message).replace(/\s+/g, '_').slice(0, 90); });
  const was = window.kbInset; window.kbInset = v => { kbs = v; was(v); };
  const dot = (y, f) => { const b = document.body.appendChild(document.createElement('i')); b.style.cssText = `position:fixed;left:0;top:${y}px;width:14px;height:14px;z-index:99`; b.addEventListener('click', f); };
  dot(320, () => { tabbar.style.display = tabbar.style.display ? '' : 'none'; }); dot(360, () => { tabbar.classList.toggle('kb-off'); }); dot(400, () => openForm(findPath(['transfer', 'wallet']))); dot(440, () => go('places')); dot(480, () => { shift = toggles = 0; $('#homeScroll').scrollTop = 0; }); dot(520, () => { $('#homeScroll').scrollTop = 420; }); dot(560, () => go('onboarding')); dot(600, () => closeSheet()); dot(640, () => go(current === screens.home ? 'notif' : 'home')); dot(680, () => go('stats')); dot(720, () => setSlide((slide + 1) % 3)); dot(760, () => setSlide((slide + 2) % 3));
  const at = e => { if (!e || !e.getClientRects().length) return '0,0,0,0'; const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round).join(); }, q = s => current.querySelector(s);
  setInterval(() => { fetch('http://127.0.0.1:8899/', { method: 'POST', mode: 'no-cors', body: ['JJ', Object.keys(screens).find(k => screens[k] === current), 'shift=' + Math.round(shift), 'toggles=' + toggles, 'type=' + pl.type, 'busy=' + (loader.on ? 1 : 0), 'theme=' + device.dataset.theme, 'pin=' + at($('#loginPin')), 'enter=' + at(q('[type=submit]')), 'amt=' + at(q('#fAmt')), 'text=' + at(q('#svcFields textarea, #svcFields input:not([inputmode])')), 'next=' + at(q('#formNext')), 'title=' + at(q('.back')), 'seg=' + at(q('.pl-seg')), 'side=' + [...current.querySelectorAll('.pl-seg button')].findIndex(b => b.getAttribute('aria-selected') === 'true'), 'kb=' + kbs, 'touch=' + touch, 'mv=' + mv, 'focus=' + (document.activeElement?.id || '-'), 'high=' + innerHeight, 'lang=' + getLang(), 'slider=' + at(q('#obLang')), 'in=' + at(q('#obIn')), 'top=' + Math.round($('#homeScroll').scrollTop), 'sheet=' + !$('#sheetWrap').hidden, 'wrong=' + wrong].join(' ') }).catch(() => {}); }, 200);
});
</script>
HTML
cat probe.html >> "$PAGE"
# who the customer is must be known before the app's own code reads it: the first run waited on the welcome pages (24-12)
cat > first.html <<'HTML'
<script>
(() => { const n = +(localStorage.getItem('jn') || 0); localStorage.setItem('jn', n + 1); const set = { 'sw-tour': 1, 'sw-asked': 1, 'sw-ntf-asked': 1, 'sw-seen': 1, 'sw-user': '77123412', 'sw-phone': '77 12 34 12', 'sw-lang': 'ar', 'sw-kyc': '{"s":"review"}', 'sw-theme': n % 2 ? 'dark' : 'light' };
  for (const k in set) localStorage.setItem(k, set[k]); })();
</script>
HTML
node -e "const fs = require('fs'), f = '$PAGE', t = fs.readFileSync(f, 'utf8'); if (!t.includes('<head>')) process.exit(1); fs.writeFileSync(f, t.replace('<head>', () => '<head>' + fs.readFileSync('first.html', 'utf8')))" || { echo "::error title=journeys::the page has no head"; exit 1; }

cat > ios/App/Journeys/Journeys.swift <<'SWIFT'
import XCTest

final class Journeys: XCTestCase {
    let app = XCUIApplication(), zero = Date()
    var theme = "", bad: [String] = []
    let full = true

    func say(_ s: String) { // on the computer's own disk: the simulator shares it
        print(s)
        let f = "/tmp/journeys.txt"
        if !FileManager.default.fileExists(atPath: f) { FileManager.default.createFile(atPath: f, contents: nil) }
        if let h = FileHandle(forWritingAtPath: f) { h.seekToEndOfFile(); h.write((s + "\n").data(using: .utf8)!); h.closeFile() }
    }
    func mark(_ n: String) { say("MARK \(theme)-\(n) \(Date().timeIntervalSince1970)") }
    var shots = 0
    func check(_ ok: Bool, _ what: String, _ more: String = "") {
        shots += 1
        let p = page(), name = String(format: "%02d", shots)
        try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/shots/\(name).png"))
        say("\(ok ? "ok" : "FAIL") \(Int(Date().timeIntervalSince(zero)))s \(theme) \(what) \(more)" + (ok ? "" : " [\(name) at=\(p["at"] ?? "-") kb=\(p["kb"] ?? "-") touch=\(p["touch"] ?? "-") focus=\(p["focus"] ?? "-") sheet=\(p["sheet"] ?? "-") wrong=\(p["wrong"] ?? "-")]"))
        if !ok { bad.append(what) }
    }
    func look(_ n: String) { try? XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: "/tmp/shots/look-\(theme)-\(n).png")) }
    var keys: Bool { (Int(page()["kb"] ?? "") ?? 0) > 120 } // what the app itself was told
    func page() -> [String: String] {
        guard let t = try? String(contentsOfFile: "/tmp/page.txt", encoding: .utf8) else { return [:] }
        let w = t.split(separator: " ").map(String.init)
        var d = ["at": w.count > 1 ? w[1] : ""]
        for x in w.dropFirst(2) { let p = x.split(separator: "=", maxSplits: 1).map(String.init); if p.count == 2 { d[p[0]] = p[1] } }
        return d
    }
    func box(_ k: String) -> CGRect { let n = (page()[k] ?? "").split(separator: ",").compactMap { Double($0) }; return n.count == 4 ? CGRect(x: n[0], y: n[1], width: n[2], height: n[3]) : .zero }
    func spot(_ x: CGFloat, _ y: CGFloat) -> XCUICoordinate { if app.state != .runningForeground { say("FAIL \(Int(Date().timeIntervalSince(zero)))s \(theme) the app left the screen, state \(app.state.rawValue)"); bad.append("left the screen"); app.activate(); _ = app.wait(for: .runningForeground, timeout: 60) }; return app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: x, dy: y)) }
    func tap(_ k: String) { let r = box(k); spot(r.midX, r.midY).tap() }
    func until(_ s: Double, _ f: () -> Bool) -> Bool { let end = Date() + s; while Date() < end { if f() { return true }; usleep(150_000) }; return f() }
    func rest(_ s: Double) { usleep(UInt32(s * 1_000_000)) }
    func pull(_ x: CGFloat, _ a: CGFloat, _ b: CGFloat, _ v: XCUIGestureVelocity = .slow, hold: Double = 0) { spot(x, a).press(forDuration: 0.05, thenDragTo: spot(x, b), withVelocity: v, thenHoldForDuration: hold) }

    func pullX(_ a: CGFloat, _ b: CGFloat) { spot(a, 380).press(forDuration: 0.05, thenDragTo: spot(b, 380), withVelocity: .fast, thenHoldForDuration: 0) }

    // the same place in pictures taken one after another: how many times it changed
    func changes(_ r: CGRect, for seconds: Double) -> Int {
        var last: [UInt8]? = nil, n = 0; let end = Date() + seconds
        while Date() < end {
            guard let img = XCUIScreen.main.screenshot().image.cgImage else { continue }
            let k = CGFloat(img.width) / app.frame.width
            guard let cut = img.cropping(to: CGRect(x: r.minX * k, y: r.minY * k, width: r.width * k, height: r.height * k)) else { continue }
            var px = [UInt8](repeating: 0, count: 80 * 24)
            CGContext(data: &px, width: 80, height: 24, bitsPerComponent: 8, bytesPerRow: 80, space: CGColorSpaceCreateDeviceGray(), bitmapInfo: 0)?.draw(cut, in: CGRect(x: 0, y: 0, width: 80, height: 24))
            if let l = last, zip(l, px).contains(where: { abs(Int($0) - Int($1)) > 14 }) { n += 1 }
            last = px
        }
        return n
    }
    func keyboardTop() -> CGFloat { let k = app.keyboards.firstMatch; return k.exists ? k.frame.minY : app.frame.maxY } // where iOS says the keys are

    func run(_ name: String) {
        theme = name
        mark("1-open-f"); let t = Date()
        app.launch()
        let up = until(90) { page()["at"] == "signin" }
        check(up, "the app opens", String(format: "%.1f s", Date().timeIntervalSince(t)))
        if !up { let u = Date(); app.terminate(); app.launch(); say("note \(theme) opened once more: \(until(90) { page()["at"] == "signin" }) \(Int(Date().timeIntervalSince(u))) s") } // still a fault, but the rest of this half is checked (25-12)
        rest(1); check(page()["theme"] == name, "theme", page()["theme"] ?? "-")

        // the front door: Apple's glass, and no black behind the picture when a page comes back (user 24-12)
        mark("1b-door-f"); spot(7, 567).tap(); check(until(40) { page()["at"] == "onboarding" }, "the front door"); look("door"); rest(1.4)
        spot(app.frame.width - 60, 300).press(forDuration: 0.1, thenDragTo: spot(app.frame.width - 60, 310)) // the pages start their 3 s again
        mark("1b2-slider") // first, before the slow swipes (24-12)
        let l = box("slider"); check(l.width > 100, "its glass is up")
        spot(l.minX + l.width / 2, l.midY).tap(); check(until(20) { page()["lang"] == "fr" }, "the language slider: a tap", "lang=\(page()["lang"] ?? "-")"); rest(1)
        let was0 = page()["lang"]; spot(l.minX + l.width / 2, l.midY).press(forDuration: 0.1, thenDragTo: spot(l.minX + l.width * 0.17, l.midY), withVelocity: .slow, thenHoldForDuration: 0.3); check(was0 == "fr" && until(6) { page()["lang"] == "ar" }, "the language slider: a drag") /* it passed on a dead switch: it was in Arabic already */; rest(1)
        mark("1c-swipes")
        for _ in 0..<(full ? 4 : 1) { pullX(330, 60); rest(0.9); pullX(60, 330); rest(0.9) }
        for _ in 0..<(full ? 2 : 1) { pullX(60, 330); rest(0.8); pullX(60, 330); rest(0.8); pullX(330, 60); rest(0.8); pullX(330, 60); rest(0.8) }
        mark("1d-round"); rest(10); mark("1e-in")
        let go = box("in"); spot(go.midX, go.midY).press(forDuration: 0.1, thenDragTo: spot(go.midX + 26, go.midY), withVelocity: .slow, thenHoldForDuration: 0.4); rest(0.4); look("door-after")
        if page()["at"] == "onboarding" { tap("in") }
        check(until(10) { page()["at"] == "signin" }, "the glass button opens sign in"); rest(1); look("signin")

        mark("2-login")
        tap("pin"); check(until(20) { keys }, "keyboard on sign in"); rest(1)
        guard keys else { return end() }
        app.typeText("1234"); rest(0.5); mark("2b-enter-f"); tap("enter")
        check(until(30) { page()["at"] == "home" }, "home opens")
        if until(4, { page()["sheet"] == "true" }) { rest(0.6); spot(7, 607).tap() } // the safety notice after signing in: it stood over the page in the first runs, and nothing under it was tested
        check(until(6) { page()["sheet"] == "false" }, "nothing stands over home"); rest(1.6); look("home")
        for i in 1...4 { spot(7, 647).tap(); _ = until(10) { page()["at"] == "notif" } /* the dot goes there and back: one slow answer turned every later one round (25-12) */; rest(1.4); mark("2c-back\(i)\(i < 3 ? "-f" : "")"); spot(7, 647).tap(); check(until(6) { page()["at"] == "home" }, "back home \(i)"); rest(2.2) }
        mark("2d-home")
        if full {
        let head = CGRect(x: 0, y: 48, width: app.frame.width, height: 64)
        check(changes(head, for: 10) == 0, "nothing flickers in the header for 10 s")
        spot(7, 487).tap() // count from here
        pull(200, 700, 250, .fast); rest(0.6); pull(200, 250, 760, .fast); rest(0.3); pull(200, 300, 760, .fast); rest(2)
        check(changes(head, for: 3) == 0, "nothing flickers after a quick scroll", "toggles=\(page()["toggles"] ?? "-")")
        }

        // the finger may start anywhere above the tab bar (user 24-12: the lower third did not scroll on the phone)
        for (dotY, from) in [(CGFloat(487), 0), (CGFloat(527), 420)] {
            var moved: [String] = [], stuck: [Int] = []
            for y in [660, 790, 780, 765, 720, 600, 360] { // 24-12: 780 did not move, and it was also the first: now another one is first
                let top = { Int(self.page()["top"] ?? "") ?? -999 }
                spot(7, dotY).tap(); rest(0.5); _ = until(6) { abs(top() - from) < 4 } // the page tells its place a little late on a slow Mac: 24-12 it was read before it had moved
                let a = top()
                pull(250, CGFloat(y), CGFloat(y) - 180, .default); rest(1.1); _ = until(4) { top() - a >= 90 }
                let d = top() - a
                moved.append("\(y):\(d)"); if d < 90 { stuck.append(y); moved.append("(touch \(page()["touch"] ?? "-") moves,cancelled,prevented \(page()["mv"] ?? "-"))") }
                if page()["at"] != "home" { moved.append("left home to \(page()["at"] ?? "-")"); break }
            }
            check(stuck.isEmpty, "home scrolls from every height, from \(from)", moved.joined(separator: " "))
        }
        spot(7, 487).tap(); rest(0.6)
        for (what, dotY) in [("without the page's own bar", CGFloat(327)), ("without Apple's bar", CGFloat(367))] { // who holds the finger just above the bar (24-12)
            spot(7, dotY).tap(); rest(1.2); spot(7, 487).tap(); rest(0.6); let a = Int(page()["top"] ?? "") ?? -999
            pull(250, 785, 605, .default); rest(1.4); say("note \(theme) from 785 \(what): \((Int(page()["top"] ?? "") ?? -999) - a)")
            spot(7, dotY).tap(); rest(1)
        }
        spot(7, 487).tap(); rest(0.6)

        if !full {
            mark("6-stats-f"); spot(7, 687).tap(); check(until(6) { page()["at"] == "stats" }, "reports open"); rest(1.6); look("stats")
            let r = box("seg"), side = page()["side"]
            for x in [0.17, 0.83] where page()["side"] == side { spot(r.minX + r.width * x, r.midY).tap(); rest(1) }
            check(page()["side"] != side, "the reports' switch: a tap"); look("stats-other")
            mark("7-map-f"); spot(7, 447).tap(); check(until(6) { page()["at"] == "places" }, "the map opens"); rest(3); look("map")
            let s = box("seg"), was = page()["type"]
            for x in [0.25, 0.75] where page()["type"] == was { spot(s.minX + s.width * x, s.midY).tap(); rest(1) }
            check(page()["type"] != was, "the map's switch: a tap"); look("map-other")
            let left = spot(s.minX + s.width * 0.25, s.midY), right = spot(s.minX + s.width * 0.75, s.midY), now = page()["type"]
            right.press(forDuration: 0.1, thenDragTo: left, withVelocity: .slow, thenHoldForDuration: 0.5); rest(1)
            if page()["type"] == now { left.press(forDuration: 0.1, thenDragTo: right, withVelocity: .slow, thenHoldForDuration: 0.5); rest(1) }
            check(page()["type"] != now, "the map's switch: a drag")
            return end()
        }
        mark("3-refresh")
        pull(200, 330, 560, .slow, hold: 0.6); rest(5)
        check(page()["at"] == "home", "still home after the refresh")

        mark("4-pay")
        spot(7, 407).tap(); check(until(10) { page()["at"] == "svcform" || box("amt").width > 0 }, "the transfer page opens", page()["at"] ?? "-"); rest(1.2)
        spot(7, 487).tap()
        tap("amt"); check(until(15) { keys }, "number keys"); rest(1.4)
        var next = box("next"), top = keyboardTop()
        check(next.height > 30 && next.maxY <= top + 1 && next.minY > 80, "the button is whole over the number keys", "button \(Int(next.minY))-\(Int(next.maxY)) keys from \(Int(top))")
        check(!app.toolbars.firstMatch.exists, "no strip of arrows")
        app.typeText("100"); rest(0.4)
        let y = box("title").minY
        for _ in 0..<3 { pull(200, 420, 220, .default); rest(0.4) }
        check(abs(box("title").minY - y) < 1 && page()["shift"] == "0", "the page does not shake when scrolled", "shift=\(page()["shift"] ?? "-")")
        if box("text").width > 0, box("text").midY < top { tap("text"); rest(1.6); next = box("next"); top = keyboardTop()
            check(next.maxY <= top + 1 && next.height > 30, "the button is whole over the letters", "button \(Int(next.minY))-\(Int(next.maxY)) keys from \(Int(top))") }
        for _ in 0..<3 where keys { pull(200, 180, 330, .default); rest(0.8) }
        check(!keys, "a pull down closes the keys")

        mark("5-switch")
        spot(7, 447).tap(); check(until(10) { page()["at"] == "places" }, "the map opens"); rest(2.5)
        let s = box("seg"), was = page()["type"]
        for _ in 0..<2 { let left = spot(s.minX + s.width * 0.25, s.midY), right = spot(s.minX + s.width * 0.75, s.midY)
            right.press(forDuration: 0.1, thenDragTo: left, withVelocity: .slow, thenHoldForDuration: 0.5); rest(1); if page()["type"] != was { break }
            left.press(forDuration: 0.1, thenDragTo: right, withVelocity: .slow, thenHoldForDuration: 0.5); rest(1); if page()["type"] != was { break } }
        check(page()["type"] != was, "the switch follows the finger", "\(was ?? "-") to \(page()["type"] ?? "-")")
        end()
    }
    func end() { rest(1); mark("end"); app.terminate(); try? FileManager.default.removeItem(atPath: "/tmp/page.txt") }
    func testJourneys() {
        continueAfterFailure = true
        run("light"); run("dark")
        say("DONE \(bad.count) failed")
        XCTAssert(bad.isEmpty, bad.joined(separator: "; "))
    }
}
SWIFT

[ "$JOURNEYS" != short ] || sed -i '' 's/let full = true/let full = false/' ios/App/Journeys/Journeys.swift
[ "$FIRST" != dark ] || { sed -i '' 's/run("light"); run("dark")/run("dark"); run("light")/' ios/App/Journeys/Journeys.swift; sed -i '' "s/getItem('jn') || 0/getItem('jn') || 1/" "$PAGE"; }
cat > journeys.rb <<'RUBY'
require 'xcodeproj'
p = Xcodeproj::Project.open('ios/App/App.xcodeproj')
app = p.targets.find { |t| t.name == 'App' }
t = p.new_target(:ui_test_bundle, 'Journeys', :ios, '18.0')
t.add_file_references([p.new_group('Journeys', 'Journeys').new_file('Journeys.swift')])
t.add_dependency(app)
t.build_configurations.each { |c| c.build_settings.merge!('PRODUCT_BUNDLE_IDENTIFIER' => 'com.sabaafrican.prototype.wallet.journeys', 'PRODUCT_NAME' => 'Journeys', 'TEST_TARGET_NAME' => 'App', 'GENERATE_INFOPLIST_FILE' => 'YES', 'SWIFT_VERSION' => '5.0') }
(p.root_object.attributes['TargetAttributes'] ||= {})[t.uuid] = { 'TestTargetID' => app.uuid }
p.save
s = Xcodeproj::XCScheme.new
s.add_build_target(app); s.add_test_target(t); s.set_launch_target(app)
s.save_as(p.path, 'Journeys', true)
RUBY
cp -R ios/App/App.xcodeproj project.keep
ruby -e "require 'xcodeproj'" 2> /dev/null || gem install xcodeproj --no-document > /dev/null 2>&1 || sudo gem install xcodeproj --no-document > /dev/null
ruby journeys.rb || { echo "::error title=journeys::the test target was not made"; exit 1; }

DEV=$(xcrun simctl list devices available | awk '/^-- iOS 2[67]/{on=1;next} /^--/{on=0} on && /iPhone/' | grep -E 'iPhone 1[678] Pro ' | grep -v Max | tail -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$DEV" ] || { echo "::error title=journeys::no iOS 26 or 27 simulator on this machine"; exit 1; }
echo "::notice title=simulator::$(xcrun simctl list devices available | awk '/^--/{s=$0} /'$DEV'/{print s, $0}')"
SPACE=$( [ -d ios/App/App.xcworkspace ] && echo "-workspace ios/App/App.xcworkspace" || echo "-project ios/App/App.xcodeproj" )
xcodebuild build-for-testing $SPACE -scheme Journeys -configuration Debug -destination "id=$DEV" -derivedDataPath jbuild -quiet > jb.txt 2>&1 || { echo "::error title=journeys build::$(grep -iE 'error' jb.txt | head -c 3000 | tr '\n' ' ')"; exit 1; }
xcrun simctl boot "$DEV" 2> /dev/null; xcrun simctl bootstatus "$DEV" -b > /dev/null
defaults write com.apple.iphonesimulator ConnectHardwareKeyboard -bool false # the keys on the screen, as on a phone
rm -f /tmp/journeys.txt /tmp/why.txt
xcrun simctl io "$DEV" recordVideo --codec h264 --force journeys/journeys.mov > rec.txt 2>&1 &
REC=$!
i=0; until grep -q 'Recording started' rec.txt || [ $i -ge 30 ]; do sleep 1; i=$((i + 1)); done
echo "START $(date +%s)" > journeys/result.txt
ID=com.sabaafrican.prototype.wallet
threads() { sudo rm -f /tmp/one.sample; sudo -n sample "$1" 2 -file /tmp/one.sample > /tmp/one.txt 2>&1; [ -s /tmp/one.sample ] || echo "pid=$1 $(tail -1 /tmp/one.txt | head -c 200)"; sudo -n chmod 644 /tmp/one.sample 2> /dev/null; awk '/com.apple.main-thread/{on=1;next} on && /Thread_[0-9]/{exit} on' /tmp/one.sample 2> /dev/null | grep -oE '[0-9]+ [^ ].*\(in [^)]+\)' | cut -c 1-110 | tail -${2:-14} | tr '\n' '<' | head -c ${3:-900}; }
why() { # what the app, the page's own process and the system say while nothing opens
  echo "load $(uptime | sed 's/.*averages*: //') | app: $(threads "$(pgrep -f 'App.app/App' | tail -1)" 22 1900)"
  for w in $(pgrep -f com.apple.WebKit.WebContent); do echo "| page process $w $(ps -o etime=,time=,stat= -p "$w"): $(threads "$w")"; done | head -c 1100
  echo "| log: $(xcrun simctl spawn "$DEV" log show --last 2m --style compact --predicate 'process == "App" OR process CONTAINS "com.apple.WebKit"' 2> /dev/null | grep -iE ' (E|F) |error|fail|terminat|crash|suspend|unresponsive' | grep -vE '8899|nw_utilities' | tail -14 | cut -c 25-210 | tr '\n' '<' | head -c 500)"
}
( N=0; while sleep 5; do # 25-12: three times the second opening stayed on the first colour, and only during the test
  if [ ! -s /tmp/page.txt ] && [ "$(grep -c MARK /tmp/journeys.txt 2> /dev/null)" -gt 1 ] && ! grep -q '^DONE' /tmp/journeys.txt; then N=$((N + 1)); else N=0; fi
  [ $N -lt 9 ] || { why | tr '\n' ' ' > /tmp/why.txt; break; }
done ) & EYE=$!
( sleep 1500; pkill -INT xcodebuild; sleep 30; pkill -KILL xcodebuild ) & DOG=$! # stopped from here, the film and the results are kept (24-12: the step's own limit threw them away)
xcodebuild test-without-building $SPACE -scheme Journeys -configuration Debug -destination "id=$DEV" -derivedDataPath jbuild > jt.txt 2>&1; CODE=$?; kill $DOG $EYE 2> /dev/null
[ ! -s /tmp/why.txt ] || echo "::notice title=did not open::$(head -c 3900 /tmp/why.txt)"
kill -INT $REC; wait $REC
# opened again and again, with no film and no test beside it: on iOS 27 the second opening stayed on the first colour for over 100 s (25-12). What the app and WebKit say goes with it
AGAIN=""; WHY=""
for n in 1 2 3 4 5 6; do
  xcrun simctl terminate "$DEV" $ID > /dev/null 2>&1; [ $((n % 2)) = 0 ] || sleep 4 # every second time at once, without a pause
  rm -f /tmp/page.txt; T0=$(date +%s); xcrun simctl launch "$DEV" $ID > /dev/null 2>&1
  while [ ! -s /tmp/page.txt ] && [ $(($(date +%s) - T0)) -lt 45 ]; do sleep 0.5; done
  S=$(($(date +%s) - T0)); AGAIN="$AGAIN $S"
  [ -s /tmp/page.txt ] || [ -n "$WHY" ] || WHY=$(why)
done
echo "::notice title=opened again::seconds$AGAIN | $WHY"
kill $TELL; cp /tmp/shots/*.png journeys/ 2> /dev/null
cat /tmp/journeys.txt >> journeys/result.txt
cp page.keep "$PAGE"; cp plist.keep "$PLIST"; rm -rf ios/App/App.xcodeproj ios/App/Journeys; mv project.keep ios/App/App.xcodeproj
echo "::notice title=journeys::$(grep -E '^(ok|FAIL|DONE|note)' journeys/result.txt | tr '\n' ';' | head -c 3900)"
[ $CODE = 0 ] || { grep -q '^DONE' journeys/result.txt || echo "::error title=journeys stopped::$(grep -iE 'error|failed|crash' jt.txt | tail -15 | tr '\n' ' ' | head -c 3000)"; exit 1; }
