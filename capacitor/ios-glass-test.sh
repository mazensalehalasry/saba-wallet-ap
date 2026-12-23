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
xcodebuild $( [ -d ios/App/App.xcworkspace ] && echo "-workspace ios/App/App.xcworkspace" || echo "-project ios/App/App.xcodeproj" ) -scheme App -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath simbuild CODE_SIGNING_ALLOWED=NO -quiet > sim.txt 2>&1 || { echo "::error title=simulator build::$(grep -i error sim.txt | head -c 2000 | tr '\n' ' ')"; exit 1; }
DEV=$(xcrun simctl list devices available | awk '/^-- iOS 26/{on=1;next} /^--/{on=0} on && /iPhone/' | tail -1 | grep -oE '[0-9A-F-]{36}')
[ -n "$DEV" ] || { echo "::error title=glass::no iOS 26 simulator on this machine"; exit 1; }
xcrun simctl boot "$DEV"; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl install "$DEV" simbuild/Build/Products/Debug-iphonesimulator/App.app
xcrun simctl launch --console-pty "$DEV" $APP_ID > app.txt 2>&1 & # the first start on a cold Intel simulator takes minutes
i=0; until grep -q GLASSTEST app.txt || [ $i -ge 420 ]; do sleep 1; i=$((i + 1)); done
xcrun simctl io "$DEV" screenshot glass-login.png; sleep 14; xcrun simctl io "$DEV" screenshot glass-home.png
LINE=$(grep -m1 GLASSTEST app.txt | tr -d '\r')
case "$LINE" in
  *"supports=true os=ios login=-apple-system-glass-material tabbar=-apple-system-glass-material"*) echo "::notice title=glass OK::$LINE" ;;
  *) echo "::error title=glass::${LINE:-no answer from the app after ${i}s, running: $(xcrun simctl spawn "$DEV" launchctl list | grep -c "$APP_ID"), output: $(tail -c 1500 app.txt | tr '\n' ' ')}"; exit 1 ;;
esac
