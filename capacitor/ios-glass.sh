#!/bin/sh
# Turns on Apple's Liquid Glass for the page (CSS -apple-visual-effect, iOS 26+). Run after "npx cap add ios".
# shortcut: _setUseSystemAppearance is private to WebKit and App Store review can refuse it, use UIGlassEffect in the store app
set -e
cd ios/App/App
cat >> AppDelegate.swift <<'SWIFT'

import WebKit

class SabaViewController: CAPBridgeViewController {
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let config = super.webViewConfiguration(for: instanceConfiguration)
        let selector = NSSelectorFromString("_setUseSystemAppearance:")
        if #available(iOS 26.0, *), config.preferences.responds(to: selector) {
            typealias Setter = @convention(c) (AnyObject, Selector, ObjCBool) -> Void
            unsafeBitCast(config.preferences.method(for: selector), to: Setter.self)(config.preferences, selector, true)
        }
        return config
    }
}
SWIFT
sed -i '' 's/customClass="CAPBridgeViewController" customModule="Capacitor"/customClass="SabaViewController" customModule="App" customModuleProvider="target"/' Base.lproj/Main.storyboard
grep -q SabaViewController Base.lproj/Main.storyboard # fail the build if the template changes
