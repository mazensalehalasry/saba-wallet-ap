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
        return view
    }
}
SWIFT
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="SabaViewController" customModule="App" customModuleProvider="target"/' Base.lproj/Main.storyboard
grep -q SabaViewController Base.lproj/Main.storyboard # fail the build if the template changes
