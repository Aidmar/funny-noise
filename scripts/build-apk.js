/**
 * Builds the signed release APK and (optionally) installs it on the phone.
 *
 *   npm run apk              build only
 *   npm run apk -- --install build, then adb install to the connected device
 *
 * Exists because the toolchain lives in places that aren't on PATH on this
 * machine: Android Studio's bundled JDK and the SDK under AppData.
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const ANDROID_DIR = path.join(ROOT, 'android');

const JAVA_HOME =
  process.env.JAVA_HOME || 'C:\\Program Files\\Android\\Android Studio\\jbr';
const ANDROID_HOME =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');

const env = { ...process.env, JAVA_HOME, ANDROID_HOME, ANDROID_SDK_ROOT: ANDROID_HOME };

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', env, shell: true, ...options });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

function check(label, target) {
  if (fs.existsSync(target)) return;
  console.error(`\n  ${label} not found at:\n    ${target}\n`);
  console.error('  Set JAVA_HOME / ANDROID_HOME to override.\n');
  process.exit(1);
}

check('Java (Android Studio JDK)', path.join(JAVA_HOME, 'bin', 'java.exe'));
check('Android SDK', ANDROID_HOME);

// The native project is generated, not committed — recreate it if it's missing.
if (!fs.existsSync(ANDROID_DIR)) {
  console.log('\n> android/ missing — running expo prebuild\n');
  run('npx', ['expo', 'prebuild', '-p', 'android']);
}

const localProps = path.join(ANDROID_DIR, 'local.properties');
if (!fs.existsSync(localProps)) {
  fs.writeFileSync(localProps, `sdk.dir=${ANDROID_HOME.replace(/\\/g, '/')}\n`);
}

console.log('\n> gradle assembleRelease\n');
run(path.join(ANDROID_DIR, 'gradlew.bat'), ['-p', ANDROID_DIR, 'assembleRelease']);

const apk = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk');
if (!fs.existsSync(apk)) {
  console.error('\n  Build reported success but the APK is missing.\n');
  process.exit(1);
}

const sizeMb = (fs.statSync(apk).size / 1024 / 1024).toFixed(1);
console.log(`\n  APK ready (${sizeMb} MB):\n    ${apk}\n`);

if (process.argv.includes('--install')) {
  const adb = path.join(ANDROID_HOME, 'platform-tools', 'adb.exe');
  console.log('> adb install -r\n');
  run(adb, ['install', '-r', `"${apk}"`]);
  console.log('\n  Installed. Look for "Funny Noise" in your app drawer.\n');
}
