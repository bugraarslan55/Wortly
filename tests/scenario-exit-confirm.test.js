// @utils: scenario-exit, scenario-engine
// Senaryodan yarıda çıkış onayı: saf mantık (shouldPreventExit + createExitPrompt) ve ekran/paket sözleşmesi.
// SDK 58'de expo-router artık eski `beforeRemove` olayını yayınlamaz; çıkışı engelleyen tek yol `usePreventRemove`'dur.
// Bu testler eski olaya geri dönülmesini ve onay davranışının (tek uyarı, Devam et/kapatma, Çık) bozulmasını yakalar.
// Gerçek gezinme yığını, işletim sistemi uyarı penceresi ve kaydırma/donanım geri hareketi bu testlerin kapsamında
// DEĞİLDİR (simülatörde/cihazda elle doğrulanır); burada gerçek paketin sözleşmesi ve ekranın kablolaması denetlenir.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const out = process.env.UTILS_OUT;
if (!out) throw new Error('UTILS_OUT tanımlı değil; testleri `npm test` ile çalıştırın.');
const X = require(path.join(out, 'utils', 'scenario-exit.js'));
const E = require(path.join(out, 'utils', 'scenario-engine.js'));

const SCREEN_PATH = path.join(ROOT, 'app', 'senaryolar', '[id].tsx');
const EXIT_MODULE_PATH = path.join(ROOT, 'utils', 'scenario-exit.ts');
const screen = fs.readFileSync(SCREEN_PATH, 'utf8');
const exitModule = fs.readFileSync(EXIT_MODULE_PATH, 'utf8');

const SOLVED = { 0: { solved: true, firstTry: true, wrongIds: [] } };
const WRONG_ONLY = { 1: { solved: false, firstTry: false, wrongIds: ['wrong-0'] } };

/** Sahte uyarı + sayaçlar: gerçek Alert/gezinme olmadan işleyiciyi sürer. */
function harness() {
  const alerts = [];
  const calls = [];
  const prompt = X.createExitPrompt({
    alert: (title, message, buttons, options) => { alerts.push({ title, message, buttons, options }); },
    leave: () => { calls.push('leave'); },
  });
  const repeat = () => { calls.push('repeat'); };
  const button = (alertIndex, text) => alerts[alertIndex].buttons.find(item => item.text === text);
  return { alerts, calls, prompt, repeat, button };
}

// ─── (a) shouldPreventExit ───────────────────────────────────────────────────
test('shouldPreventExit doğruluk tablosu: yalnızca ilerleme var + bitmedi + çıkış onaylanmadı iken engeller', () => {
  const progressStates = [
    ['boş ilerleme', {}],
    ['çözülmüş adım', SOLVED],
    ['yalnızca yanlış deneme', WRONG_ONLY],
  ];
  for (const [label, progress] of progressStates) {
    for (const finished of [false, true]) {
      for (const leaving of [false, true]) {
        const expected = !leaving && E.needsExitConfirm(progress, finished);
        assert.equal(X.shouldPreventExit(progress, finished, leaving), expected, `${label} finished=${finished} leaving=${leaving}`);
      }
    }
  }
  assert.equal(X.shouldPreventExit(SOLVED, false, false), true);
  assert.equal(X.shouldPreventExit(WRONG_ONLY, false, false), true);
});

test('shouldPreventExit: leaving=true her durumda engeli kaldırır', () => {
  assert.equal(X.shouldPreventExit(SOLVED, false, true), false);
  assert.equal(X.shouldPreventExit(WRONG_ONLY, false, true), false);
});

test('shouldPreventExit: senaryo bittiyse (finished=true) engellemez', () => {
  assert.equal(X.shouldPreventExit(SOLVED, true, false), false);
  assert.equal(X.shouldPreventExit(WRONG_ONLY, true, false), false);
});

test('shouldPreventExit: boş ilerlemede engellemez (hiç cevap verilmediyse çıkış sorulmaz)', () => {
  assert.equal(X.shouldPreventExit({}, false, false), false);
  assert.equal(X.shouldPreventExit({ 0: E.EMPTY_PROGRESS }, false, false), false);
});

// ─── (b) uyarı bir kez, tam metinlerle ───────────────────────────────────────
test('engellenen çıkış tam olarak bir uyarı gösterir: birebir başlık, mesaj, düğme sırası/stilleri ve seçenekler', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  assert.equal(h.alerts.length, 1);
  const [shown] = h.alerts;
  assert.equal(shown.title, 'Senaryodan çıkılsın mı?');
  assert.equal(shown.message, 'Şu ana kadarki ilerlemen kaydedilmez. Senaryoyu baştan çalışabilirsin.');
  assert.equal(shown.buttons.length, 2);
  assert.equal(shown.buttons[0].text, 'Devam et');
  assert.equal(shown.buttons[0].style, 'cancel');
  assert.equal(shown.buttons[1].text, 'Çık');
  assert.equal(shown.buttons[1].style, 'destructive');
  assert.equal(typeof shown.buttons[0].onPress, 'function');
  assert.equal(typeof shown.buttons[1].onPress, 'function');
  assert.equal(shown.options.cancelable, true);
  assert.equal(typeof shown.options.onDismiss, 'function');
  assert.deepEqual(Object.keys(shown.options).sort(), ['cancelable', 'onDismiss']);
  assert.deepEqual(h.calls, [], 'uyarı açılırken çıkış sürdürülmez');
});

test('dışa aktarılan metin sabitleri uyarıdaki metinlerle aynı', () => {
  assert.equal(X.EXIT_ALERT_TITLE, 'Senaryodan çıkılsın mı?');
  assert.equal(X.EXIT_ALERT_MESSAGE, 'Şu ana kadarki ilerlemen kaydedilmez. Senaryoyu baştan çalışabilirsin.');
});

// ─── (c) uyarı açıkken ikinci deneme ─────────────────────────────────────────
test('uyarı açıkken gelen ikinci (ve üçüncü) engellenen deneme yeni uyarı açmaz ve çıkışı sürdürmez', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  h.prompt({ repeat: h.repeat });
  h.prompt({ repeat: h.repeat });
  assert.equal(h.alerts.length, 1);
  assert.deepEqual(h.calls, []);
});

// ─── (d) Devam et ve kapatma koruyu bırakır ──────────────────────────────────
test('"Devam et" korumayı bırakır: sonraki deneme yeniden sorar; leave/repeat hiç çağrılmaz', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  h.button(0, 'Devam et').onPress();
  assert.deepEqual(h.calls, []);
  h.prompt({ repeat: h.repeat });
  assert.equal(h.alerts.length, 2);
  assert.equal(h.alerts[1].title, 'Senaryodan çıkılsın mı?');
  assert.deepEqual(h.calls, []);
});

test('uyarıyı kapatmak (onDismiss) korumayı bırakır: sonraki deneme yeniden sorar; leave/repeat hiç çağrılmaz', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  h.alerts[0].options.onDismiss();
  assert.deepEqual(h.calls, []);
  h.prompt({ repeat: h.repeat });
  assert.equal(h.alerts.length, 2);
  assert.deepEqual(h.calls, []);
});

test('Devam et / kapatma sonrası da aynı döngü tekrarlanır (her seferinde bir uyarı)', () => {
  const h = harness();
  for (let round = 1; round <= 3; round += 1) {
    h.prompt({ repeat: h.repeat });
    h.prompt({ repeat: h.repeat });
    assert.equal(h.alerts.length, round);
    if (round % 2 === 0) h.alerts[round - 1].options.onDismiss();
    else h.button(round - 1, 'Devam et').onPress();
  }
  assert.deepEqual(h.calls, []);
});

// ─── (e) Çık ─────────────────────────────────────────────────────────────────
test('"Çık": leave() sonra repeat() tam birer kez ve bu sırayla çağrılır', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  assert.deepEqual(h.calls, []);
  h.button(0, 'Çık').onPress();
  assert.deepEqual(h.calls, ['leave', 'repeat']);
});

test('"Çık" korumayı da bırakır (sonraki deneme yeniden uyarı açabilir) ve çağrıları ikilemez', () => {
  const h = harness();
  h.prompt({ repeat: h.repeat });
  h.button(0, 'Çık').onPress();
  h.alerts[0].options.onDismiss();
  assert.deepEqual(h.calls, ['leave', 'repeat'], 'sonradan gelen onDismiss çıkışı tekrar sürdürmez');
  h.prompt({ repeat: h.repeat });
  assert.equal(h.alerts.length, 2);
});

test('"Çık" yalnızca KENDİ denemesinin repeat işlevini çağırır (ilk engellenen eylem sürdürülür)', () => {
  const h = harness();
  const firstRepeat = () => { h.calls.push('first-repeat'); };
  const secondRepeat = () => { h.calls.push('second-repeat'); };
  h.prompt({ repeat: firstRepeat });
  h.prompt({ repeat: secondRepeat });
  h.button(0, 'Çık').onPress();
  assert.deepEqual(h.calls, ['leave', 'first-repeat']);
});

// ─── Akış: kanca durumu ile işleyicinin birlikte çalışması ───────────────────
test('akış: ilerleme varken geri engellenir ve sorulur; "Çık" ile engel kalkar ve eylem sürer', () => {
  const state = { progress: SOLVED, finished: false, leaving: false };
  const navigated = [];
  const alerts = [];
  const prompt = X.createExitPrompt({
    alert: (title, message, buttons) => { alerts.push(buttons); },
    leave: () => { state.leaving = true; },
  });
  // Kancanın davranışı: engel açıksa geri çağrı çalışır, değilse eylem doğrudan sürer.
  const attemptRemove = (action) => {
    if (X.shouldPreventExit(state.progress, state.finished, state.leaving)) {
      prompt({ repeat: () => { navigated.push(action); } });
    } else {
      navigated.push(action);
    }
  };

  attemptRemove('GO_BACK');
  assert.deepEqual(navigated, [], 'ilerleme varken çıkış engellenir');
  assert.equal(alerts.length, 1);

  alerts[0].find(item => item.text === 'Çık').onPress();
  assert.equal(state.leaving, true);
  assert.equal(X.shouldPreventExit(state.progress, state.finished, state.leaving), false, 'engel ile prop senkron kalkar');
  assert.deepEqual(navigated, ['GO_BACK']);
});

test('akış: ilerleme yokken ya da senaryo bitmişken çıkış sorulmadan sürer', () => {
  for (const state of [{ progress: {}, finished: false }, { progress: SOLVED, finished: true }]) {
    const navigated = [];
    let asked = 0;
    const prompt = X.createExitPrompt({ alert: () => { asked += 1; }, leave: () => {} });
    if (X.shouldPreventExit(state.progress, state.finished, false)) prompt({ repeat: () => {} });
    else navigated.push('GO_BACK');
    assert.equal(asked, 0);
    assert.deepEqual(navigated, ['GO_BACK']);
  }
});

// ─── (f) Ekran kaynak sözleşmesi ─────────────────────────────────────────────
test('ekran usePreventRemove\'u expo-router\'dan içe aktarır ve eski olayı/gezinme nesnesini kullanmaz', () => {
  assert.match(screen, /import \{[^}]*\busePreventRemove\b[^}]*\} from 'expo-router';/);
  assert.doesNotMatch(screen, /beforeRemove/);
  assert.doesNotMatch(screen, /navigation\.addListener/);
  assert.doesNotMatch(screen, /navigation\.dispatch/);
  assert.doesNotMatch(screen, /\bevent\.preventDefault\b/);
});

test('ekran çağrısı shouldPreventExit(...) ve createExitPrompt işleyicisini kancaya verir', () => {
  assert.match(screen, /import \{[^}]*\bcreateExitPrompt\b[^}]*\bshouldPreventExit\b[^}]*\} from '\.\.\/\.\.\/utils\/scenario-exit';/);
  assert.match(
    screen,
    /usePreventRemove\(\s*shouldPreventExit\(\s*progress,\s*finished,\s*leaving\s*\)\s*,\s*exitPrompt\.current\s*\)/,
  );
  assert.match(screen, /const exitPrompt = useRef\(createExitPrompt\(\{/);
  assert.match(screen, /alert: \([^)]*\) => Alert\.alert\(/);
});

test('ekran "Çık" için leaving durumunu kurar (leave: setLeaving(true))', () => {
  assert.match(screen, /const \[leaving, setLeaving\] = useState\(false\);/);
  assert.match(screen, /leave: \(\) => setLeaving\(true\)/);
});

test('"Çık" yolu engellenen eylemi repeat() ile sürdürür (createExitPrompt kaynağı)', () => {
  // "Çık" düğmesinin başlangıcından uyarı seçeneklerine (cancelable) kadar olan kesit.
  const exitButton = exitModule.slice(exitModule.indexOf("text: 'Çık'"), exitModule.indexOf('cancelable: true'));
  assert.ok(exitButton.startsWith("text: 'Çık'"), 'Çık düğmesi kaynakta bulunamadı');
  assert.match(exitButton, /\brelease\(\)/);
  assert.match(exitButton, /\bleave\(\)/);
  assert.match(exitButton, /\brepeat\(\)/);
  assert.ok(exitButton.indexOf('leave()') < exitButton.indexOf('repeat()'), 'leave() repeat()\'ten önce çağrılmalı');
  assert.doesNotMatch(exitModule, /beforeRemove/);
  assert.doesNotMatch(exitModule, /from 'react-native'/, 'saf mantık modülü react-native içe aktarmamalı');
});

test('ekran artık exitAlertOpenRef/confirmRef tutmaz (koruma createExitPrompt içinde)', () => {
  assert.doesNotMatch(screen, /exitAlertOpenRef/);
  assert.doesNotMatch(screen, /confirmRef/);
});

// ─── (g) Depo genelinde koruma ───────────────────────────────────────────────
function sourceFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const found = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...sourceFiles(full));
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) found.push(full);
  }
  return found;
}

test('depoda (app, components, hooks, utils, store) hiçbir dosya "beforeRemove" içermez', () => {
  const files = ['app', 'components', 'hooks', 'utils', 'store'].flatMap(dir => sourceFiles(path.join(ROOT, dir)));
  assert.ok(files.length > 20, 'kaynak dosyaları bulunamadı; tarama bozuk olabilir');
  const offenders = files.filter(file => fs.readFileSync(file, 'utf8').includes('beforeRemove')).map(file => path.relative(ROOT, file));
  assert.deepEqual(offenders, [], `SDK 58'de olay yayınlanmaz; usePreventRemove kullanın: ${offenders.join(', ')}`);
});

// ─── (h) Kurulu paket sözleşmesi ─────────────────────────────────────────────
const routerBuild = path.join(ROOT, 'node_modules', 'expo-router', 'build');
const routerMissing = fs.existsSync(routerBuild) ? false : 'node_modules/expo-router yok (npm install çalıştırılmamış); paket sözleşmesi testi atlandı';

test('kurulu expo-router usePreventRemove\'u dışa aktarır', { skip: routerMissing }, () => {
  const exportsDts = fs.readFileSync(path.join(routerBuild, 'exports.d.ts'), 'utf8');
  assert.match(exportsDts, /\busePreventRemove\b/);
});

test('kurulu expo-router derlemesindeki hiçbir .js dosyası "beforeRemove" içermez (SDK 58 olguları; gelecekte geri gelirse gözden geçirin)', { skip: routerMissing }, () => {
  const jsFiles = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.js')) jsFiles.push(full);
    }
  };
  walk(routerBuild);
  assert.ok(jsFiles.length > 50, 'expo-router derleme dosyaları bulunamadı; tarama bozuk olabilir');
  const offenders = jsFiles.filter(file => fs.readFileSync(file, 'utf8').includes('beforeRemove')).map(file => path.relative(ROOT, file));
  assert.deepEqual(
    offenders,
    [],
    `expo-router artık "beforeRemove" olayı yayınlıyor olabilir; ekranın usePreventRemove kullanımını gözden geçirin: ${offenders.join(', ')}`,
  );
});
