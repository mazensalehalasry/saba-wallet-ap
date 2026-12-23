// CI only: on an Android 15 emulator, checks that the page ends exactly above the three buttons, and uses the full screen with gestures.
import { execSync } from 'node:child_process';
const APP = 'com.sabaafrican.prototype.wallet', run = c => execSync(c, { encoding: 'utf8', timeout: 60e3 }).trim(), wait = ms => new Promise(r => setTimeout(r, ms));
const sh = c => { // the emulator drops the line now and then ("error: closed", "device offline"): wait for it and ask again
  for (let i = 0; ; i++) try { return run(c); } catch (e) { if (i > 5 || (e.code !== 'ETIMEDOUT' && !/closed|offline|no devices|not found/.test(e.stderr || ''))) throw e; console.log(`::notice title=line dropped::${c}`); execSync('sleep 8; adb wait-for-device', { timeout: 90e3 }); }
};
async function page(expression) {
  const pid = sh(`adb shell pidof ${APP}`); sh(`adb forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
  const [t] = await (await fetch('http://127.0.0.1:9222/json')).json(), ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  const late = setTimeout(() => { throw new Error('the page did not answer in 60 s'); }, 60e3);
  const r = await new Promise(ok => { ws.onmessage = m => ok(JSON.parse(m.data)); ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
  clearTimeout(late); ws.close(); return r.result.result.value;
}
let bad = 0;
process.on('uncaughtException', e => { // say why in the summary, not only in the log
  let log = ''; try { log = sh(`adb logcat -d -t 400 | grep -iE "FATAL|AndroidRuntime|${APP}" | tail -12`); } catch {}
  console.log(`::error title=nav test::${(e.stack + ' || ' + (e.stderr || '') + ' || ' + log).replace(/\s+/g, ' ').slice(0, 3500)}`); process.exit(1);
});
for (const [mode, buttons] of [['threebutton', true], ['gestural', false]]) {
  sh(`adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.${mode}`); await wait(6000);
  sh(`adb shell am force-stop ${APP}`); sh(`adb shell am start -W -n ${APP}/.MainActivity`); await wait(15000);
  const r = await page(`(async () => { clearTimeout(splashTimer); ['sw-tour', 'sw-asked', 'sw-ntf-asked'].forEach(k => localStorage.setItem(k, '1')); flow.notice = false; go('home'); await new Promise(r => setTimeout(r, 1500));
    const b = s => Math.round(document.querySelector(s).getBoundingClientRect().bottom); return { nav: parseInt(document.documentElement.style.getPropertyValue('--nav-h')) || 0, screen: innerHeight, page: b('#device'), bar: b('.tabbar') }; })()`);
  const ok = r && (buttons ? r.nav >= 40 : r.nav === 0) && Math.abs(r.screen - r.nav - r.page) <= 1 && r.bar < r.page; if (!ok) bad++;
  console.log(`::${ok ? 'notice' : 'error'} title=nav ${mode}::${JSON.stringify(r)}`);
  sh(`adb exec-out screencap -p > nav-${mode}.png`);
}
process.exit(bad ? 1 : 0);
