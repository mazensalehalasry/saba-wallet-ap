#!/bin/sh
# Tells the page how tall the three system buttons are, so nothing of ours sits behind them. Run after "npx cap add android".
# tappableElement = the three-button bar only: it is 0 with gesture navigation, and 0 where Android already keeps the app above the bar.
set -e
F=android/app/src/main/java/com/sabaafrican/prototype/wallet/MainActivity.java
grep -q "extends BridgeActivity {}" $F # fail the build if the template changes
cat > $F <<'JAVA'
package com.sabaafrican.prototype.wallet;

import android.content.pm.ActivityInfo;
import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.WebViewListener;

public class MainActivity extends BridgeActivity {
    private int nav = 0;

    @Override
    public void onCreate(Bundle state) {
        super.onCreate(state);
        forgetPhotos();
        turn(getResources().getConfiguration());
        WebView web = getBridge().getWebView();
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false); // no grey veil: the page colours that strip
        web.addJavascriptInterface(this, "SabaNav");
        ViewCompat.setOnApplyWindowInsetsListener(web, (v, insets) -> {
            boolean keyboard = insets.isVisible(WindowInsetsCompat.Type.ime()); // the keyboard covers the buttons
            nav = keyboard ? 0 : Math.round(insets.getInsets(WindowInsetsCompat.Type.tappableElement()).bottom / getResources().getDisplayMetrics().density);
            tell(web);
            return ViewCompat.onApplyWindowInsets(v, insets);
        });
        getBridge().addWebViewListener(new WebViewListener() {
            @Override
            public void onPageLoaded(WebView view) { tell(view); }
        });
    }

    // phones and closed foldables stay upright; from 600 dp (open foldable, tablet) the screen may turn: many open foldables are wider than tall
    private void turn(Configuration c) {
        setRequestedOrientation(c.smallestScreenWidthDp < 600 ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT : ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED);
    }

    @Override
    public void onConfigurationChanged(Configuration c) { super.onConfigurationChanged(c); turn(c); }

    private void tell(WebView web) { web.evaluateJavascript("window.navInset && navInset(" + nav + ")", null); }

    @JavascriptInterface
    public void forgetPhotos() { // the camera's own copies (Capacitor names them JPEG_...): the ID is not kept on the phone
        java.io.File[] all = { getExternalFilesDir(android.os.Environment.DIRECTORY_PICTURES), getCacheDir() };
        for (java.io.File d : all) { java.io.File[] f = d == null ? null : d.listFiles((x, n) -> n.startsWith("JPEG_")); if (f != null) for (java.io.File p : f) p.delete(); }
    }

    @JavascriptInterface
    public void lightStrip(boolean light) { // dark buttons on a light strip, white ones on a dark strip
        runOnUiThread(() -> WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView()).setAppearanceLightNavigationBars(light));
    }
}
JAVA
