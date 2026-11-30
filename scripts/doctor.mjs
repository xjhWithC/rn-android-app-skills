#!/usr/bin/env node
/**
 * RN 安卓环境体检（只读，不改任何东西）
 *
 *   node scripts/doctor.mjs            # 人读
 *   node scripts/doctor.mjs --json     # 机读
 *   node scripts/doctor.mjs --strict   # WARN 也算失败（CI 用）
 *
 * 判据：FAIL=0 才算环境可用；WARN 是"能跑但会踩坑"。
 */
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import {
  IS_WIN,
  adbPath,
  emulatorPath,
  findAndroidSdk,
  findJavaHome,
  javaVersion,
  reachable,
  reporter,
  run,
  subdirs,
  versionGte,
} from './lib/env.mjs';

const argv = process.argv.slice(2);
const JSON_OUT = argv.includes('--json');
const STRICT = argv.includes('--strict');

const RN_VERSION = '0.81.6';
const NEED_PLATFORM = '36';
const NEED_BUILD_TOOLS = '36.0.0';
const PREFERRED_NDK = ['27.1', '27.0'];

const R = reporter(`RN 安卓环境体检（目标 RN ${RN_VERSION}）`);

/* 1. Node / npm ----------------------------------------------------------- */
const nodeMajor = Number(process.versions.node.split('.')[0]);
if (nodeMajor >= 20) R.pass('Node.js', `v${process.versions.node}`);
else R.fail('Node.js', `v${process.versions.node} 太旧，RN 0.81 要求 >= 20`);

const npm = run(IS_WIN ? 'npm.cmd' : 'npm', ['-v']);
if (npm.ok) R.pass('npm', `v${npm.out.trim()}`);
else R.fail('npm', '没找到 npm（Node 安装不完整？）');

const git = run('git', ['--version']);
if (git.ok) R.pass('git', git.out.trim());
else R.warn('git', '没装 git：CLI 初始化仍能跑，但 --skip-git-init 之外的操作会缺工具');

/* 2. JDK ------------------------------------------------------------------ */
const java = findJavaHome();
if (!java.home) {
  R.fail('JDK', '没找到 JDK：设 JAVA_HOME 或装 JDK 17');
} else {
  const v = javaVersion(java.home);
  if (!v) {
    R.warn('JDK', `${java.home}（版本解析失败）`);
  } else if (v.major === 17) {
    R.pass('JDK', `17（${java.home}，来源 ${java.source}）`);
  } else if (v.major > 17 && v.major <= 21) {
    R.pass('JDK', `${v.major}（可用，但 AGP 官方基线是 17）`);
  } else {
    R.fail('JDK', `${v.major}：RN 0.81 / AGP 8.x 需要 17，请装 JDK 17 并设 JAVA_HOME`);
  }
}

/* 3. Android SDK ---------------------------------------------------------- */
const { sdk, source } = findAndroidSdk();
if (!sdk) {
  R.fail('Android SDK', '没找到：设 ANDROID_HOME，或装 Android Studio / cmdline-tools');
} else {
  R.pass('Android SDK', `${sdk}（来源 ${source}）`);

  const platforms = subdirs(join(sdk, 'platforms')).map(s => s.replace(/^android-/, ''));
  const maxPlatform = platforms.sort((a, b) => (versionGte(a, b) ? -1 : 1))[0];
  if (platforms.some(p => versionGte(p, NEED_PLATFORM))) {
    R.pass('platforms', `android-${maxPlatform}（需要 >= ${NEED_PLATFORM}）`);
  } else {
    R.fail('platforms', `只有 [${platforms.join(', ') || '空'}]，需要 android-${NEED_PLATFORM}+（sdkmanager "platforms;android-36"）`);
  }

  const bt = subdirs(join(sdk, 'build-tools')).sort((a, b) => (versionGte(a, b) ? -1 : 1));
  if (bt.some(v => versionGte(v, NEED_BUILD_TOOLS))) {
    R.pass('build-tools', `${bt[0]}（需要 >= ${NEED_BUILD_TOOLS}）`);
  } else {
    R.fail('build-tools', `只有 [${bt.join(', ') || '空'}]，需要 >= ${NEED_BUILD_TOOLS}`);
  }

  const ndks = subdirs(join(sdk, 'ndk'));
  const hit = ndks.find(v => PREFERRED_NDK.some(p => v.startsWith(p)));
  if (hit) {
    R.pass('NDK', `${hit}；scaffold 会把它写进 android/build.gradle 的 ndkVersion`);
  } else if (ndks.length) {
    R.warn('NDK', `装了 [${ndks.join(', ')}]，但没有 27.x；RN 0.81 默认要 27.1.12297006。`
      + ' 注意：27.x 只保证能编，16 KB 页对齐要 NDK r28+ 或显式 -Wl,-z,max-page-size=16384（Play 2025-11-01 起强制）');
  } else {
    R.fail('NDK', '一个都没有：sdkmanager "ndk;27.1.12297006"；要满足 16 KB 页对齐请装 r28+');
  }

  const adb = adbPath(sdk);
  if (adb) {
    const devices = run(adb, ['devices']);
    const lines = devices.out.split('\n').slice(1).filter(l => l.trim() && !l.includes('offline'));
    const online = lines.filter(l => /\bdevice\b/.test(l));
    R.pass('adb', `${adb}（在线设备 ${online.length} 台）`);
    if (online.length) R.pass('设备/模拟器', online.map(l => l.split(/\s+/)[0]).join(', '));

    const emu = emulatorPath(sdk);
    if (emu) {
      const avds = run(emu, ['-list-avds']).out.split('\n').map(s => s.trim()).filter(Boolean);
      let via = 'emulator -list-avds';
      let list = avds;
      if (!list.length) {
        // 本机实测坑：ANDROID_AVD_HOME 指向空目录时，-list-avds 会假装没有 AVD
        const fallbackDir = join(homedir(), '.android', 'avd');
        if (existsSync(fallbackDir)) {
          list = subdirs(fallbackDir).filter(d => d.endsWith('.avd'));
          via = `${fallbackDir}（ANDROID_AVD_HOME 可能指错）`;
        }
      }
      if (list.length) R.pass('AVD', `${list.join(', ')}｜来源 ${via}`);
      else if (!online.length) R.warn('AVD', '没有 AVD 也没连真机：出包能过，但跑不起来（avdmanager create avd ...）');
    } else {
      R.warn('emulator', '没装 emulator 组件（只出包可以不要）');
    }
  } else {
    R.fail('adb', 'platform-tools 缺失：sdkmanager "platform-tools"');
  }
}

/* 4. 网络（第一次构建一定要能下载） -------------------------------------- */
const nets = [
  ['npm registry', 'https://registry.npmjs.org/react-native/latest'],
  ['Google Maven', 'https://dl.google.com/dl/android/maven2/androidx/core/core-ktx/1.13.1/core-ktx-1.13.1.pom'],
  ['Gradle 发行版', 'https://services.gradle.org/distributions/'],
];
for (const [name, url] of nets) {
  const r = await reachable(url);
  if (r.ok) R.pass(`网络 ${name}`, `${r.ms}ms`);
  else R.fail(`网络 ${name}`, `不可达：配置代理或换镜像（${r.error ?? r.status}）`);
}

/* 5. 结论 ---------------------------------------------------------------- */
const s = R.print({ json: JSON_OUT });
if (JSON_OUT) {
  console.error(`\nFAIL=${s.fail} WARN=${s.warn}`);
}
if (s.fail > 0 || (STRICT && s.warn > 0)) process.exit(1);
