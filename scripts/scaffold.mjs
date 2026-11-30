#!/usr/bin/env node
/**
 * 一键生成一个**能编译、能装、能跑**的 RN 安卓工程。
 *
 *   node scripts/scaffold.mjs --dir ../my-app --name HabitLab --pkg com.example.habitlab
 *   node scripts/scaffold.mjs --dir ../my-app --name HabitLab --pkg com.example.habitlab --build
 *
 * 它做的事（每一步都有判据，失败会停在那一步并说清原因）：
 *   1. 用官方 CLI 拉起 RN 0.81.6 原生壳（版本是钉死的，不用你记）
 *   2. 覆写业务层（App.tsx / src / __tests__）为已验证的基线
 *   3. 打 6 个补丁（NDK 对齐、rootProject.name、edge-to-edge、app 名、包目录层级、npm scripts）
 *   4. 装 AsyncStorage，生成设计 token 的 TS 产物
 *   5. 可选：直接编 debug APK
 *
 * 设计约束：不写死盘符；模板来自 skill 自身 templates/ 目录；只用 Node 标准库。
 */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IS_WIN, findAndroidSdk, findJavaHome, run, runOrThrow, subdirs } from './lib/env.mjs';

const SKILL = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATES = join(SKILL, 'templates');

/* ------------------------------- 参数解析 -------------------------------- */
function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}
const flag = name => process.argv.includes(`--${name}`);

const target = resolve(arg('dir', './rn-app'));
const name = arg('name', basename(target));
const pkg = arg('pkg', `com.example.${name.toLowerCase().replace(/[^a-z0-9]/g, '')}`);
const rnVersion = arg('rn', '0.81.6');
const doBuild = flag('build');
const noInstall = flag('no-install');
const force = flag('force');

if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(name)) {
  console.error(`--name 只允许字母开头的字母/数字/下划线：收到 "${name}"`);
  process.exit(2);
}
if (!/^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/.test(pkg)) {
  console.error(`--pkg 必须是合法反向域名（如 com.example.app）：收到 "${pkg}"`);
  process.exit(2);
}

const parent = dirname(target);
const leaf = basename(target);
console.log(`\n[scaffold] 目标：${target}\n[scaffold] 应用名：${name}   包名：${pkg}   RN：${rnVersion}\n`);

/* --------------------------- 0. 目标目录预检 ---------------------------- */
if (existsSync(target) && readdirSync(target).length > 0) {
  if (!force) {
    console.error(`目标目录已存在且非空：${target}\n  用 --force 覆盖（旧目录会被改名备份，不会直接删），或换一个 --dir`);
    process.exit(2);
  }
  /* 护栏：删源码是不可逆操作，这几种情况一律拒绝 */
  const resolved = resolve(target);
  const cwd = resolve(process.cwd());
  const selfRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  if (resolved === cwd || cwd.startsWith(resolved + sep) || resolved === selfRoot || dirname(resolved) === resolved) {
    console.error(
      `[scaffold] 拒绝 --force：目标 ${resolved} 是当前目录 / 其父级 / 技能包根 / 盘符根。\n` +
      '  换一个 --dir（例如 ../my-app），或先把要保留的内容手动备份出去。',
    );
    process.exit(2);
  }
  /* 不再 rmSync：改名到带时间戳的备份，误操作可回滚 */
  const backup = `${resolved}.bak-${Date.now()}`;
  renameSync(resolved, backup);
  console.log(`[scaffold] --force：旧目录已改名备份到 ${backup}（不直接删除）`);
}
mkdirSync(parent, { recursive: true });

/* ------------------------ 1. 官方 CLI 拉原生壳 --------------------------- */
const env = {
  ...process.env,
  JAVA_HOME: findJavaHome().home ?? process.env.JAVA_HOME,
  ANDROID_HOME: findAndroidSdk().sdk ?? process.env.ANDROID_HOME,
  ANDROID_SDK_ROOT: findAndroidSdk().sdk ?? process.env.ANDROID_SDK_ROOT,
};

const cliArgs = [
  '--yes',
  '@react-native-community/cli@20',
  'init',
  name, // 项目名必须是合法标识符（CLI 拒绝连字符），所以用 --name 而不是目录名
  '--version',
  rnVersion,
  '--directory',
  leaf,
  '--package-name',
  pkg,
  '--skip-git-init',
  '--install-pods',
  'false',
];
if (noInstall) cliArgs.push('--skip-install');

console.log(`[scaffold] 1/6 拉取 RN ${rnVersion} 模板（要下载 npm 包，第一次 2-5 分钟）…`);
const cli = run(IS_WIN ? 'npx.cmd' : 'npx', cliArgs, { cwd: parent, timeout: 900_000 });
// 这个 CLI 在成功时也可能返回非 0（它把日志写 stderr），所以判据是产物而不是退出码
if (!existsSync(join(target, 'package.json'))) {
  console.error('[scaffold] CLI 没产出工程，原始输出末尾：');
  console.error((cli.err || cli.out).slice(-3000));
  process.exit(1);
}
console.log('[scaffold]   ok：package.json 已生成');

/* --------------------------- 2. 覆写业务层 ------------------------------ */
console.log('[scaffold] 2/6 覆写业务层（App.tsx / src / __tests__）…');
cpSync(join(TEMPLATES, 'app', 'App.tsx'), join(target, 'App.tsx'));
cpSync(join(TEMPLATES, 'app', 'src'), join(target, 'src'), { recursive: true });

const testsDir = join(target, '__tests__');
mkdirSync(testsDir, { recursive: true });
for (const f of readdirSync(join(TEMPLATES, 'app', '__tests__'))) {
  cpSync(join(TEMPLATES, 'app', '__tests__', f), join(testsDir, f));
}
// 模板自带的 App.test.tsx 会渲染整棵树（需要 AsyncStorage mock），换成领域单测
for (const stale of ['App.test.tsx', 'App.test.js']) {
  const p = join(testsDir, stale);
  if (existsSync(p)) rmSync(p);
}

const designDir = join(target, 'design');
mkdirSync(designDir, { recursive: true });
cpSync(join(TEMPLATES, 'design', 'tokens.json'), join(designDir, 'tokens.json'));

/* ------------------------------ 3. 打补丁 ------------------------------- */
console.log('[scaffold] 3/6 打补丁（NDK / rootProject.name / edge-to-edge / app 名 / 包目录）…');
const patched = [];
const patchFile = (path, fn, label) => {
  if (!existsSync(path)) return;
  const before = readFileSync(path, 'utf8');
  const after = fn(before);
  if (after !== before) {
    writeFileSync(path, after, 'utf8');
    patched.push(label);
  }
};

// 3.1 NDK：把模板里的版本换成这台机器真实装了的版本
const { sdk: sdkPath } = findAndroidSdk();
const ndks = sdkPath ? subdirs(join(sdkPath, 'ndk')) : [];
const pickNdk = ndks.find(v => v.startsWith('27.1')) ?? ndks.find(v => v.startsWith('27.'));
if (!pickNdk) {
  /* 不再 fallback 到 ndks[0]：那会把 26.x/21.x 这类未验证版本写进 ndkVersion，
     编出来的 .so 可能不满足 16 KB 页对齐（Play 2025-11-01 起上传即拒）。 */
  console.error(
    `[scaffold] 拒绝继续：找不到 NDK 27.x（已装：[${ndks.join(', ') || '无'}]）。\n`
    + '  装一个 27.1：sdkmanager "ndk;27.1.12297006"\n'
    + '  要满足 16 KB 页对齐（上架必需），请改用 NDK r28+，或对 27.x 显式加 -Wl,-z,max-page-size=16384。',
  );
  process.exit(2);
}
patchFile(
  join(target, 'android', 'build.gradle'),
  src => (pickNdk ? src.replace(/ndkVersion\s*=\s*"[^"]*"/, `ndkVersion = "${pickNdk}"`) : src),
  `ndkVersion -> ${pickNdk ?? '(未找到 NDK，保持模板值)'}`,
);

// 3.2 gradle 工程名（CLI 会把包名当工程名，导致产物名很奇怪）
patchFile(
  join(target, 'android', 'settings.gradle'),
  src => src.replace(/rootProject\.name\s*=\s*'[^']*'/, `rootProject.name = '${name}'`),
  'settings.gradle rootProject.name',
);

// 3.3 边到边：不打开的话状态栏/导航栏是系统默认黑条，和设计稿永远差一截
patchFile(
  join(target, 'android', 'gradle.properties'),
  src => src.replace(/edgeToEdgeEnabled\s*=\s*false/, 'edgeToEdgeEnabled=true'),
  'edgeToEdgeEnabled=true',
);

// 3.4 桌面图标下的应用名
patchFile(
  join(target, 'android', 'app', 'src', 'main', 'res', 'values', 'strings.xml'),
  src => src.replace(/<string name="app_name">[^<]*<\/string>/, `<string name="app_name">${name}</string>`),
  'app_name',
);

// 3.5 包目录层级：CLI 传 --package-name 时会生成 java/com/com.x.y 这种怪路径（实测）
const javaRoot = join(target, 'android', 'app', 'src', 'main', 'java');
function fixPackageDirs() {
  if (!existsSync(javaRoot)) return null;
  const stack = [javaRoot];
  while (stack.length) {
    const dir = stack.pop();
    for (const entry of readdirSync(dir)) {
      const p = join(dir, entry);
      if (statSync(p).isDirectory()) {
        if (entry.includes('.')) {
          // 把 "com.example.app" 这种整段目录摊成 com/example/app
          const parts = entry.split('.');
          let cur = dir;
          for (const part of parts) {
            cur = join(cur, part);
            mkdirSync(cur, { recursive: true });
          }
          for (const f of readdirSync(p)) renameSync(join(p, f), join(cur, f));
          rmSync(p, { recursive: true, force: true });
          return `包目录 ${entry} -> ${parts.join('/')}`;
        }
        stack.push(p);
      }
    }
  }
  return null;
}
const dirFix = fixPackageDirs();
if (dirFix) patched.push(dirFix);

// 3.6 补两条常用脚本（tsc 与领域单测单独跑）
patchFile(
  join(target, 'package.json'),
  src => {
    const json = JSON.parse(src);
    json.scripts = {
      ...json.scripts,
      typecheck: 'tsc --noEmit',
      'test:domain': 'jest --silent',
    };
    return JSON.stringify(json, null, 2) + '\n';
  },
  'package.json scripts',
);

/* --------------------------- 4. 依赖与 token ---------------------------- */
if (!noInstall) {
  console.log('[scaffold] 4/6 安装 AsyncStorage…');
  const r = run(IS_WIN ? 'npm.cmd' : 'npm', ['install', '@react-native-async-storage/async-storage@2.2.0', '--no-audit', '--no-fund'], {
    cwd: target,
    timeout: 600_000,
  });
  if (!r.ok) {
    console.error('[scaffold] AsyncStorage 安装失败：\n' + (r.err || r.out).slice(-2000));
    process.exit(1);
  }
  console.log('[scaffold]   ok');
} else {
  console.log('[scaffold] 4/6 跳过安装（--no-install）：记得自己跑 npm install');
}

console.log('[scaffold] 5/6 生成设计 token 产物…');
const tokens = run(process.execPath, [join(SKILL, 'scripts', 'tokens.mjs'), '--project', target]);
if (!tokens.ok) {
  console.error('[scaffold] token 生成失败：\n' + (tokens.err || tokens.out).slice(-1500));
  process.exit(1);
}
console.log('[scaffold]   ok：src/theme/tokens.generated.ts');

/* --------------------------- 5. 可选构建 -------------------------------- */
let apk = null;
if (doBuild) {
  console.log('[scaffold] 6/6 编 debug APK（arm64-v8a + x86_64）…');
  const gradlew = IS_WIN ? 'gradlew.bat' : './gradlew';
  const b = run(gradlew, ['assembleDebug', '-PreactNativeArchitectures=arm64-v8a,x86_64', '--console=plain', '--no-daemon'], {
    cwd: join(target, 'android'),
    timeout: 1_800_000,
    env,
  });
  if (!b.ok) {
    console.error('[scaffold] 构建失败，末尾日志：\n' + (b.err || b.out).slice(-3000));
    process.exit(1);
  }
  apk = join(target, 'android', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  if (!existsSync(apk)) {
    console.error('[scaffold] 构建成功但找不到 APK');
    process.exit(1);
  }
} else {
  console.log('[scaffold] 6/6 跳过构建（加 --build 可直接出包）');
}

/* ------------------------------ 6. 收尾 --------------------------------- */
console.log(`\n[scaffold] 完成。补丁：${patched.length} 项`);
for (const p of patched) console.log(`  - ${p}`);
console.log(`
下一步：
  cd "${target}"
  npx react-native start                     # 终端 A（debug 包需要它）
  cd android && ${IS_WIN ? '.\\gradlew.bat' : './gradlew'} assembleDebug -PreactNativeArchitectures=arm64-v8a,x86_64
  adb install -r app/build/outputs/apk/debug/app-debug.apk
  adb reverse tcp:8081 tcp:8081
  adb shell am start -n ${pkg}/.MainActivity

要做可分发的东西（不要 Metro、能装真机）：
  cd android && ${IS_WIN ? '.\\gradlew.bat' : './gradlew'} assembleRelease -PreactNativeArchitectures=arm64-v8a,x86_64

门禁：
  node "${join(SKILL, 'scripts', 'gates', 'check_all.mjs')}" --project "${target}"
${apk ? `\nAPK：${apk}` : ''}`);
