#!/bin/sh
# Turns on Apple's Liquid Glass for the page (CSS -apple-visual-effect, iOS 26+). Run after "npx cap add ios".
# shortcut: _setUseSystemAppearance is private to WebKit and App Store review can refuse it, use UIGlassEffect in the store app
set -e
cd ios/App/App
plutil -replace UISupportedInterfaceOrientations -json '["UIInterfaceOrientationPortrait"]' Info.plist # portrait only, like the design
cat >> AppDelegate.swift <<'SWIFT'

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
        if #available(iOS 26.0, *) { view.addSubview(SabaTabs(web: view, talk: configuration.userContentController)) }
        return view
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

    func move(to show: String, small: Bool) {
        if show == shown && small == self.small { return }
        let fast = show == "under" || shown == "under" // a sheet, the tour or the lock: the page's own bar takes this place at once
        let shape: CGAffineTransform = show == "off" ? CGAffineTransform(translationX: 0, y: bounds.height + 26) : small ? CGAffineTransform(scaleX: 0.82, y: 0.82) : .identity
        shown = show; self.small = small
        if show == "on" { isHidden = false }
        let change = { self.transform = shape; self.alpha = show == "off" ? 0 : 1 }
        if fast { change(); isHidden = show != "on"; return }
        UIView.animate(withDuration: 0.4, delay: 0, usingSpringWithDamping: 0.82, initialSpringVelocity: 0, options: [.beginFromCurrentState, .allowUserInteraction], animations: change) { _ in self.isHidden = self.shown != "on" }
    }
}
SWIFT
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="SabaViewController" customModule="App" customModuleProvider="target"/' Base.lproj/Main.storyboard
grep -q SabaViewController Base.lproj/Main.storyboard # fail the build if the template changes
