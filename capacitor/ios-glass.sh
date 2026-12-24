#!/bin/sh
# Turns on Apple's Liquid Glass for the page (CSS -apple-visual-effect, iOS 26+). Run after "npx cap add ios".
# shortcut: _setUseSystemAppearance is private to WebKit and App Store review can refuse it, use UIGlassEffect in the store app
set -e
cd ios/App/App
plutil -replace UISupportedInterfaceOrientations -json '["UIInterfaceOrientationPortrait"]' Info.plist # portrait only, like the design
plutil -replace NSCameraUsageDescription -string 'لتصوير هويتك ومسح الرموز. Pour photographier votre pièce et scanner les codes.' Info.plist # iOS closes the app without it
# Apps built for iOS 27 open only with scenes, and Capacitor 7 has none yet
plutil -replace UIApplicationSceneManifest -json '{"UIApplicationSupportsMultipleScenes":false,"UISceneConfigurations":{"UIWindowSceneSessionRoleApplication":[{"UISceneConfigurationName":"Default","UISceneDelegateClassName":"$(PRODUCT_MODULE_NAME).SabaScene","UISceneStoryboardFile":"Main"}]}}' Info.plist
cat >> AppDelegate.swift <<'SWIFT'

class SabaScene: UIResponder, UIWindowSceneDelegate { var window: UIWindow? } // the storyboard fills it

import WebKit

class SabaViewController: CAPBridgeViewController {
    override func webView(with frame: CGRect, configuration: WKWebViewConfiguration) -> WKWebView {
        let view = super.webView(with: frame, configuration: configuration)
        let selector = NSSelectorFromString("_setUseSystemAppearance:") // set before the page loads
        if #available(iOS 26.0, *) {
            typealias Setter = @convention(c) (AnyObject, Selector, ObjCBool) -> Void
            for target in [view, configuration.preferences] as [NSObject] where target.responds(to: selector) {
                unsafeBitCast(target.method(for: selector), to: Setter.self)(target, selector, true)
            }
        }
        view.isOpaque = false // white showed between the opening screen and the first picture of the page
        view.backgroundColor = UIColor(red: 0, green: 104 / 255, blue: 120 / 255, alpha: 1)
        if #available(iOS 26.0, *) { view.addSubview(SabaGlass(web: view, talk: configuration.userContentController)); view.addSubview(SabaTabs(web: view, talk: configuration.userContentController)) }
        return view
    }

    // The keyboard (24-12): the page makes its own room for it (kbInset in app.js), so WebKit must not move the page as well: the two together shook it.
    // The strip of arrows over the keyboard covered the button under the field, so it goes; a tap beside the field or a pull down closes the keyboard.
    var pin: NSKeyValueObservation?
    override func viewDidLoad() {
        super.viewDidLoad()
        guard let web = webView else { return }
        web.scrollView.isScrollEnabled = false
        web.scrollView.bounces = false
        pin = web.scrollView.observe(\.contentOffset) { s, _ in MainActor.assumeIsolated { if s.contentOffset != .zero { s.contentOffset = .zero } } }
        let news = NotificationCenter.default
        for name in [UIResponder.keyboardWillShowNotification, UIResponder.keyboardDidShowNotification, UIResponder.keyboardWillHideNotification, UIResponder.keyboardDidHideNotification, UIResponder.keyboardWillChangeFrameNotification, UIResponder.keyboardDidChangeFrameNotification] {
            news.removeObserver(web, name: name, object: nil)
        }
        news.addObserver(self, selector: #selector(keyboard), name: UIResponder.keyboardWillChangeFrameNotification, object: nil)
        news.addObserver(self, selector: #selector(keyboard), name: UIResponder.keyboardWillHideNotification, object: nil)
        noStrip(web)
    }
    @objc func keyboard(_ n: Notification) {
        guard let web = webView, let end = n.userInfo?[UIResponder.keyboardFrameEndUserInfoKey] as? CGRect else { return }
        let over = n.name == UIResponder.keyboardWillHideNotification ? 0 : max(0, web.bounds.maxY - web.convert(end, from: nil).minY)
        web.evaluateJavaScript("window.kbInset && kbInset(\(Int(over.rounded())))")
    }
    func noStrip(_ web: WKWebView) {
        guard let page = web.scrollView.subviews.first(where: { String(describing: type(of: $0)).hasPrefix("WKContent") }), let base = object_getClass(page) else { return }
        let name = "SabaPageView"
        if NSClassFromString(name) == nil, let made = objc_allocateClassPair(base, name, 0) {
            let none: @convention(block) (AnyObject) -> UIView? = { _ in nil }
            class_addMethod(made, #selector(getter: UIResponder.inputAccessoryView), imp_implementationWithBlock(none), "@@:")
            objc_registerClassPair(made)
        }
        if let bare = NSClassFromString(name) { object_setClass(page, bare) }
    }

    // WebKit draws each glass element in a SwiftUI view, and SwiftUI keeps its content out of the safe area: glass under the status bar or over the
    // home bar came out cut, with its icon pushed aside. The page already leaves that room itself, so the page gets no safe area.
    func fillScreen() {
        guard let w = view.window?.safeAreaInsets else { return }
        let none = UIEdgeInsets(top: -w.top, left: -w.left, bottom: -w.bottom, right: -w.right)
        if additionalSafeAreaInsets != none { additionalSafeAreaInsets = none }
    }
    override func viewSafeAreaInsetsDidChange() { super.viewSafeAreaInsetsDidChange(); fillScreen() }
    override func viewDidLayoutSubviews() { super.viewDidLayoutSubviews(); fillScreen() }
}

// Apple's own tab bar over the page, so its lens and movement are Apple's. app.js says where it stands and what it shows, and takes the taps.
@available(iOS 26.0, *)
final class SabaTabs: UIView, UITabBarDelegate, WKScriptMessageHandler {
    let bar = UITabBar(), pay = UIButton(configuration: .prominentGlass())
    weak var web: WKWebView?
    var icons: [String] = [], shown = "off", small = false

    init(web: WKWebView, talk: WKUserContentController) {
        self.web = web
        super.init(frame: .zero)
        layer.anchorPoint = CGPoint(x: 0.5, y: 1) // it gets smaller towards the bottom
        isHidden = true
        bar.items = (0..<4).map { UITabBarItem(title: nil, image: nil, tag: $0) }
        bar.delegate = self
        pay.configuration?.cornerStyle = .capsule
        pay.configuration?.baseBackgroundColor = UIColor(red: 0, green: 104 / 255, blue: 120 / 255, alpha: 1)
        pay.configuration?.contentInsets = .zero
        if let file = Bundle.main.path(forResource: "sabapay-mark-white", ofType: "png", inDirectory: "public/assets"), let mark = UIImage(contentsOfFile: file)?.cgImage {
            pay.configuration?.image = UIImage(cgImage: mark, scale: CGFloat(mark.height) / 30, orientation: .up).withRenderingMode(.alwaysOriginal)
        }
        pay.addAction(UIAction { [weak self] _ in self?.tap(-1) }, for: .touchUpInside)
        addSubview(bar); addSubview(pay)
        talk.add(self, name: "sabaTabs")
    }
    required init?(coder: NSCoder) { fatalError("built in code only") }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { bounds.contains(point) || pay.frame.contains(point) } // the page keeps every other touch
    func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) { tap(item.tag) }
    func tap(_ i: Int) { web?.evaluateJavaScript("nativeTab(\(i))") }

    func userContentController(_ talk: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let s = message.body as? [String: Any], let b = s["bar"] as? [Double], let p = s["pay"] as? [Double], b.count == 4, p.count == 4,
              let show = s["show"] as? String, let names = s["names"] as? [String], names.count == 5, let art = s["icons"] as? [String], art.count == 4 else { return }
        let look: UIUserInterfaceStyle = s["dark"] as? Bool == true ? .dark : .light, rtl = s["rtl"] as? Bool == true
        if overrideUserInterfaceStyle != look { overrideUserInterfaceStyle = look }
        if (traitOverrides.contains(UITraitLayoutDirection.self) ? traitOverrides.layoutDirection == .rightToLeft : !rtl) != rtl {
            traitOverrides.layoutDirection = rtl ? .rightToLeft : .leftToRight
            bar.semanticContentAttribute = rtl ? .forceRightToLeft : .forceLeftToRight
        }
        for (i, item) in (bar.items ?? []).enumerated() {
            item.accessibilityLabel = names[i]
            if icons != art, let data = Data(base64Encoded: art[i]) { item.image = UIImage(data: data, scale: 3)?.withRenderingMode(.alwaysOriginal); item.selectedImage = item.image }
        }
        icons = art
        pay.accessibilityLabel = names[4]
        let size = CGSize(width: b[2], height: b[3]), payAt = CGRect(x: p[0] - b[0], y: p[1] - b[1], width: p[2], height: p[3])
        center = CGPoint(x: b[0] + b[2] / 2, y: b[1] + b[3])
        if bounds.size != size { bounds.size = size; fit() }
        if pay.frame != payAt { pay.frame = payAt }
        if let at = s["at"] as? Int, let items = bar.items, items.indices.contains(at), bar.selectedItem !== items[at] { bar.selectedItem = items[at] }
        move(to: show, small: s["small"] as? Bool == true)
    }

    // UITabBar keeps a margin around its glass, so it is set by the glass itself: that lands exactly on the page's plan
    func fit() {
        bar.frame = CGRect(x: -21, y: 0, width: bounds.width + 42, height: bounds.height)
        for _ in 0..<3 {
            bar.layoutIfNeeded()
            guard let g = glass(in: bar) else { return }
            let f = g.convert(g.bounds, to: self)
            bar.frame = CGRect(x: bar.frame.minX - f.minX, y: bar.frame.minY + bounds.height - f.maxY, width: bar.frame.width + bounds.width - f.width, height: bar.frame.height + bounds.height - f.height)
        }
    }
    func glass(in v: UIView) -> UIView? {
        for s in v.subviews { if String(describing: type(of: s)).contains("Platter") { return s }; if let g = glass(in: s) { return g } }
        return nil
    }

    // It never fades: glass that is partly see-through goes flat, and the page looked like Android for a moment (user 24-12)
    func move(to show: String, small: Bool) {
        if show == shown && small == self.small { return }
        let fast = show == "under" || shown == "under" // a sheet, the tour or the lock: the page's own bar stands in the same place already
        let away = CGAffineTransform(translationX: 0, y: max(bounds.height, (superview?.bounds.height ?? 0) - center.y + bounds.height) + 8)
        let shape: CGAffineTransform = show == "off" ? away : small ? CGAffineTransform(scaleX: 0.82, y: 0.82) : .identity
        if show == "on" && isHidden { isHidden = false; transform = fast ? shape : away }
        shown = show; self.small = small
        if fast { transform = shape; isHidden = show != "on"; return }
        UIView.animate(withDuration: 0.4, delay: 0, usingSpringWithDamping: 0.82, initialSpringVelocity: 0, options: [.beginFromCurrentState, .allowUserInteraction], animations: { self.transform = shape }) { _ in self.isHidden = self.shown != "on" }
    }
}
// Apple's own glass buttons and two-way switch over the page's fixed controls. app.js says where they stand and what they show, and takes the taps.
@available(iOS 26.0, *)
final class SabaGlass: UIView, WKScriptMessageHandler, UIGestureRecognizerDelegate {
    // Two sides under one sheet of glass (24-12). Apple's segmented control turned its thumb clear while it was dragged and the names could not be read:
    // here the thumb stays teal, and each name is drawn twice, dark and white, with the white one showing only where the thumb is.
    final class Switch: UIVisualEffectView {
        let thumb = UIView(), white = UIView(), hole = UIView()
        var dark: [UIImageView] = [], light: [UIImageView] = [], at = 0, rtl = false, x: CGFloat?, picked: (Int) -> Void = { _ in }
        override init(effect: UIVisualEffect?) {
            super.init(effect: effect)
            thumb.backgroundColor = UIColor(red: 0, green: 104 / 255, blue: 120 / 255, alpha: 1)
            hole.backgroundColor = .black
            white.mask = hole
            for v in [thumb, white] { v.isUserInteractionEnabled = false }
            contentView.addSubview(thumb); contentView.addSubview(white)
            addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tapped))) // on the glass itself, like Drop: on its content the tap never came (iPhone checks of 24-12)
            addGestureRecognizer(UIPanGestureRecognizer(target: self, action: #selector(dragged)))
        }
        required init?(coder: NSCoder) { fatalError("built in code only") }
        var count: Int { max(1, dark.count) }
        var part: CGFloat { (bounds.width - 8) / CGFloat(count) }
        func left(_ i: Int) -> CGFloat { 4 + part * CGFloat(rtl ? count - 1 - i : i) }
        func side(_ x: CGFloat) -> Int { let i = min(count - 1, max(0, Int((x - 4) / part))); return rtl ? count - 1 - i : i }
        func show(_ pictures: [UIImage?]) { // first every name dark, then every name white
            for v in dark + light { v.removeFromSuperview() }
            let half = pictures.count / 2, make = { (p: UIImage?) in let v = UIImageView(image: p); v.contentMode = .center; return v }
            dark = pictures.prefix(half).map(make); light = pictures.suffix(half).map(make)
            for v in dark { contentView.insertSubview(v, belowSubview: thumb) }
            for v in light { white.addSubview(v) }
            place()
        }
        func place(big: Bool = false) {
            guard bounds.width > 8 else { return }
            white.frame = bounds
            for (i, v) in dark.enumerated() { v.frame = CGRect(x: left(i), y: 0, width: part, height: bounds.height) }
            for (i, v) in light.enumerated() { v.frame = CGRect(x: left(i), y: 0, width: part, height: bounds.height) }
            let f = CGRect(x: x ?? left(at), y: 4, width: part, height: bounds.height - 8).insetBy(dx: big ? -2 : 0, dy: big ? -2 : 0)
            thumb.frame = f; hole.frame = f
            thumb.layer.cornerRadius = f.height / 2; hole.layer.cornerRadius = f.height / 2
        }
        override func layoutSubviews() { super.layoutSubviews(); if x == nil { place() } }
        func go(_ i: Int) {
            at = i; x = nil
            UIView.animate(withDuration: 0.38, delay: 0, usingSpringWithDamping: 0.78, initialSpringVelocity: 0, options: [.beginFromCurrentState, .allowUserInteraction]) { self.place() }
        }
        func pick(_ i: Int) { let new = i != at; go(i); if new { picked(i) } }
        @objc func tapped(_ g: UITapGestureRecognizer) { pick(side(g.location(in: contentView).x)) }
        @objc func dragged(_ g: UIPanGestureRecognizer) {
            switch g.state {
            case .began, .changed: x = min(4 + part * CGFloat(count - 1), max(4, g.location(in: contentView).x - part / 2)); place(big: true)
            case .ended: pick(side(g.location(in: contentView).x))
            default: go(at)
            }
        }
    }
    // Apple's own segmented control on glass, with its lens (user 24-12): a light thumb, so the names stay readable when it turns clear
    final class Segments: UIVisualEffectView {
        let bar = UISegmentedControl()
        var names: [UIImage?] = [], at = 0, picked: (Int) -> Void = { _ in }
        override init(effect: UIVisualEffect?) {
            super.init(effect: effect)
            bar.backgroundColor = .clear
            bar.addAction(UIAction { [weak self] _ in guard let self else { return }; self.go(self.bar.selectedSegmentIndex); self.picked(self.at) }, for: .valueChanged)
            contentView.addSubview(bar)
        }
        required init?(coder: NSCoder) { fatalError("built in code only") }
        override func layoutSubviews() { super.layoutSubviews(); bar.frame = contentView.bounds.insetBy(dx: 4, dy: 4) }
        func go(_ i: Int) { // first every name as it rests, then every name as it is chosen
            at = i
            let half = names.count / 2
            for k in 0..<min(half, bar.numberOfSegments) { bar.setImage(names[k == i ? half + k : k], forSegmentAt: k) }
            if bar.selectedSegmentIndex != i { bar.selectedSegmentIndex = i }
        }
        func show(_ pictures: [UIImage?], rtl: Bool) {
            names = pictures
            bar.semanticContentAttribute = rtl ? .forceRightToLeft : .forceLeftToRight
            while bar.numberOfSegments < names.count / 2 { bar.insertSegment(with: nil, at: bar.numberOfSegments, animated: false) }
            go(at)
        }
    }
    // One of the two buttons on the front pages. Both live in one sheet of glass (pair), so they flow into each other like drops when they meet
    final class Drop: UIVisualEffectView {
        let name = UIImageView()
        var teal: Bool?, tapped: () -> Void = {}
        override init(effect: UIVisualEffect?) {
            super.init(effect: effect)
            cornerConfiguration = .capsule()
            name.contentMode = .center
            contentView.addSubview(name)
            addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(tap)))
        }
        required init?(coder: NSCoder) { fatalError("built in code only") }
        @objc func tap() { tapped() }
        override func layoutSubviews() { super.layoutSubviews(); name.frame = contentView.bounds }
        func paint(_ teal: Bool) {
            if self.teal == teal { return }
            self.teal = teal
            let glass = UIGlassEffect(style: .regular)
            glass.isInteractive = true
            if teal { glass.tintColor = SabaGlass.teal }
            effect = glass
        }
    }
    static let teal = UIColor(red: 0, green: 104 / 255, blue: 120 / 255, alpha: 0.88) // a little of the page shows through; white letters keep 4.5 to 1 and more
    var pair: UIVisualEffectView?
    weak var web: WKWebView?
    var live: [Int: UIView] = [:], art: [Int: [String]] = [:]
    var place: [Int: CGRect] = [:], rides: [Int: UIScrollView] = [:], watch: [Int: NSKeyValueObservation] = [:], from: CGFloat = 0 // controls inside a scrolling page

    init(web: WKWebView, talk: WKUserContentController) {
        self.web = web
        super.init(frame: web.bounds)
        autoresizingMask = [.flexibleWidth, .flexibleHeight]
        accessibilityElementsHidden = true // VoiceOver reads the page's own control in the same place
        talk.add(self, name: "sabaGlass")
    }
    required init?(coder: NSCoder) { fatalError("built in code only") }

    override func point(inside point: CGPoint, with event: UIEvent?) -> Bool { live.values.contains { !$0.isHidden && $0.isUserInteractionEnabled && $0.frame.contains(point) } } // the page keeps every other touch
    func tap(_ id: Int, _ part: Int = -1) { web?.evaluateJavaScript("nativeGlass(\(id),\(part))") }

    func userContentController(_ talk: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let list = message.body as? [[String: Any]] else { return }
        var kept: Set<Int> = [], born: [(Drop, CGRect)] = []
        for s in list {
            guard let id = s["id"] as? Int, let b = s["box"] as? [Double], b.count == 4, let r = s["r"] as? Double, let img = s["img"] as? [String], let at = s["at"] as? Int else { continue }
            kept.insert(id)
            let new = live[id] == nil, v = live[id] ?? make(id, s), frame = CGRect(x: b[0], y: b[1], width: b[2], height: b[3]), look: UIUserInterfaceStyle = s["dark"] as? Bool == true ? .dark : .light
            if v.overrideUserInterfaceStyle != look { v.overrideUserInterfaceStyle = look }
            if let p = s["page"] as? [Double], p.count == 3 {
                place[id] = frame
                if rides[id]?.window == nil {
                    guard let page = web.flatMap({ find(p, in: $0.scrollView) }) else { drop(id); web?.evaluateJavaScript("nativeGlassLost()"); continue }
                    rides[id] = page
                    watch[id] = page.observe(\.contentOffset) { [weak self] _, _ in MainActor.assumeIsolated { self?.follow(id) } }
                    if v.gestureRecognizers?.contains(where: { $0 is UIPanGestureRecognizer }) != true {
                        let pan = UIPanGestureRecognizer(target: self, action: #selector(drag))
                        pan.delegate = self
                        v.addGestureRecognizer(pan)
                        if s["hold"] as? Bool == true { let hold = UILongPressGestureRecognizer(target: self, action: #selector(held)); hold.minimumPressDuration = 0.55; v.addGestureRecognizer(hold) }
                    }
                }
                follow(id)
            } else {
                if rides[id] != nil { rides[id] = nil; watch[id] = nil; place[id] = nil; v.isHidden = false; v.isUserInteractionEnabled = true }
                if v.frame != frame { v.frame = frame }
                if new, let d = v as? Drop { born.append((d, frame)) }
            }
            let pictures = art[id] == img ? nil : img.map { Data(base64Encoded: $0).flatMap { UIImage(data: $0, scale: 3) }?.withRenderingMode(.alwaysOriginal) }
            art[id] = img
            if let button = v as? UIButton {
                let kyc = s["kyc"] as? String, tone = s["gold"] as? Bool == true ? 1 : s["teal"] as? Bool == true ? 2 : kyc == "review" ? 3 : kyc == "redo" ? 4 : 0
                if pictures != nil || button.tag != tone {
                    var c: UIButton.Configuration = tone > 0 ? .prominentGlass() : .glass()
                    if tone == 1 { c.baseBackgroundColor = UIColor(red: 192 / 255, green: 152 / 255, blue: 51 / 255, alpha: 0.6) }
                    if tone == 2 { c.baseBackgroundColor = SabaGlass.teal }
                    if tone == 3 { c.baseBackgroundColor = UIColor(red: 192 / 255, green: 152 / 255, blue: 51 / 255, alpha: 0.92) } // the account is being checked: gold under dark letters
                    if tone == 4 { c.baseBackgroundColor = UIColor(red: 191 / 255, green: 86 / 255, blue: 0, alpha: 0.95) } // new photos are needed: orange under white ones
                    c.contentInsets = .zero
                    if r >= b[3] / 2 - 2 { c.cornerStyle = .capsule } else { c.cornerStyle = .fixed; c.background.cornerRadius = r }
                    c.image = pictures?.first ?? button.configuration?.image
                    button.configuration = c; button.tag = tone
                }
            } else if let d = v as? Drop {
                d.paint(s["teal"] as? Bool == true)
                d.overrideUserInterfaceStyle = look
                if let pictures { d.name.image = pictures.first ?? nil }
            } else if let bar = v as? Segments {
                if let pictures { bar.at = at; bar.show(pictures, rtl: s["rtl"] as? Bool == true) } else if bar.at != at { bar.go(at) }
            } else if let sw = v as? Switch {
                let rtl = s["rtl"] as? Bool == true
                if sw.rtl != rtl { sw.rtl = rtl; sw.place() }
                if sw.at != at, sw.x == nil { if sw.dark.isEmpty { sw.at = at } else { sw.go(at) } }
                if let pictures { sw.show(pictures) }
            }
        }
        for id in live.keys where !kept.contains(id) { drop(id) }
        if born.count == 2, !UIAccessibility.isReduceMotionEnabled { // the two come out of one drop
            let whole = born[0].1.union(born[1].1)
            for (d, f) in born {
                if d.teal == true { d.frame = whole } else { d.frame = f.insetBy(dx: f.width * 0.2, dy: 6); d.name.alpha = 0 }
                d.layoutIfNeeded()
            }
            UIView.animate(withDuration: 0.6, delay: 0.18, usingSpringWithDamping: 0.78, initialSpringVelocity: 0, options: [.allowUserInteraction]) { for (d, f) in born { d.frame = f; d.name.alpha = 1; d.layoutIfNeeded() } }
        }
    }
    func drop(_ id: Int) { // at once: the page's own control is back under it already, or its page is leaving
        live[id]?.removeFromSuperview()
        live[id] = nil; art[id] = nil; place[id] = nil; rides[id] = nil; watch[id] = nil
        if pair?.contentView.subviews.isEmpty == true { pair?.removeFromSuperview(); pair = nil }
    }

    // The page scrolls in WebKit's own scroll view: the control moves in the same frame. Near the header the page's own takes its place, for it can go under the header
    func follow(_ id: Int) {
        guard let v = live[id], var f = place[id], let page = rides[id] else { return }
        f.origin.y -= page.contentOffset.y
        if v.frame != f { v.frame = f }
        let under = f.minY < 112 && page.contentOffset.y > 0 // a very quick scroll, before the page has answered
        if v.isHidden != under { v.isHidden = under }
    }
    func find(_ p: [Double], in v: UIView) -> UIScrollView? {
        for s in v.subviews {
            if let page = s as? UIScrollView, abs(page.bounds.width - p[0]) < 2, abs(page.bounds.height - p[1]) < 2, abs(page.contentSize.height - p[2]) < 2 { return page }
            if let page = find(p, in: s) { return page }
        }
        return nil
    }
    // a finger that lands on the control and moves up or down scrolls the page, as it does everywhere else
    override func gestureRecognizerShouldBegin(_ g: UIGestureRecognizer) -> Bool {
        guard let pan = g as? UIPanGestureRecognizer else { return true }
        let v = pan.velocity(in: self)
        return abs(v.y) > abs(v.x)
    }
    @objc func drag(_ g: UIPanGestureRecognizer) {
        guard let id = live.first(where: { $0.value === g.view })?.key, let page = rides[id] else { return }
        let end = max(0, page.contentSize.height - page.bounds.height), at = { (y: CGFloat) in CGPoint(x: page.contentOffset.x, y: min(end, max(0, y))) }
        switch g.state {
        case .began: from = page.contentOffset.y
        case .changed: page.contentOffset = at(from - g.translation(in: self).y)
        case .ended:
            let to = at(page.contentOffset.y - g.velocity(in: self).y * 0.35)
            UIView.animate(withDuration: 0.7, delay: 0, options: [.curveEaseOut, .allowUserInteraction]) { page.contentOffset = to }
        default: break
        }
    }
    @objc func held(_ g: UILongPressGestureRecognizer) {
        if g.state == .began, let id = live.first(where: { $0.value === g.view })?.key { tap(id, -2) }
    }

    func make(_ id: Int, _ s: [String: Any]) -> UIView {
        let v: UIView
        var home: UIView = self
        if s["apple"] as? Bool == true {
            let bar = Segments(effect: UIGlassEffect(style: .regular))
            bar.cornerConfiguration = .capsule()
            bar.picked = { [weak self] i in self?.tap(id, i) }
            v = bar
        } else if s["at"] as? Int ?? -1 >= 0 {
            let sw = Switch(effect: UIGlassEffect(style: .regular))
            sw.cornerConfiguration = .capsule()
            sw.picked = { [weak self] i in self?.tap(id, i) }
            v = sw
        } else if s["pair"] as? Bool == true {
            let d = Drop(effect: nil)
            d.tapped = { [weak self] in self?.tap(id) }
            if pair == nil {
                let glass = UIGlassContainerEffect()
                glass.spacing = 14 // they stand 12 apart: as they come near they join
                let both = UIVisualEffectView(effect: glass)
                both.frame = bounds
                both.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                addSubview(both)
                pair = both
            }
            home = pair!.contentView
            v = d
        } else {
            v = UIButton(configuration: .glass(), primaryAction: UIAction { [weak self] _ in self?.tap(id) })
        }
        live[id] = v
        home.addSubview(v)
        return v
    }
}
SWIFT
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="SabaViewController" customModule="App" customModuleProvider="target"/' Base.lproj/Main.storyboard
grep -q SabaViewController Base.lproj/Main.storyboard # fail the build if the template changes
