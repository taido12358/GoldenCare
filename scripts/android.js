#!/usr/bin/env node
/**
 * Wrapper script: ensures ANDROID_HOME and adb are in PATH before
 * calling react-native run-android. Fixes the "exit code 1" issue on Windows
 * caused by adb not being found by the React Native CLI.
 */
const {spawnSync} = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

// Resolve SDK path: prefer local.properties > ANDROID_HOME > default location
function getSdkPath() {
  const localProps = path.join(__dirname, '..', 'android', 'local.properties');
  if (fs.existsSync(localProps)) {
    const content = fs.readFileSync(localProps, 'utf8');
    const match = content.match(/^sdk\.dir\s*=\s*(.+)$/m);
    if (match) {
      // Java properties: \: → :, \\ → \
      return match[1].replace(/\\(.)/g, '$1').trim();
    }
  }
  if (process.env.ANDROID_HOME) {
    return process.env.ANDROID_HOME;
  }
  return path.join(os.homedir(), 'AppData', 'Local', 'Android', 'Sdk');
}

const sdkPath = getSdkPath();
const platformTools = path.join(sdkPath, 'platform-tools');

process.env.ANDROID_HOME = sdkPath;
process.env.PATH = `${platformTools}${path.delimiter}${process.env.PATH}`;

console.log(`ANDROID_HOME = ${sdkPath}`);
console.log(`adb path     = ${path.join(platformTools, 'adb.exe')}`);

const extraArgs = process.argv.slice(2);
const result = spawnSync(
  'node',
  [
    path.join(__dirname, '..', 'node_modules', '@react-native-community', 'cli', 'build', 'bin.js'),
    'run-android',
    ...extraArgs,
  ],
  {
    stdio: 'inherit',
    cwd: path.join(__dirname, '..'),
    env: process.env,
    shell: false,
  },
);
process.exit(result.status ?? 1);
