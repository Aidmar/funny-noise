const { withGradleProperties } = require('expo/config-plugins');

/**
 * Builds native code for one CPU architecture instead of four.
 *
 * The default APK carries armeabi-v7a, arm64-v8a, x86 and x86_64 so it can run
 * anywhere — which costs ~70 MB and a lot of build time. This app is installed
 * by hand on one phone, and every Android device since roughly 2018 is
 * arm64-v8a, so the other three are dead weight.
 *
 * If you ever need to run it on an emulator, set the architecture to
 * `x86_64,arm64-v8a` here.
 */
const ARCHITECTURES = 'arm64-v8a';

module.exports = function withSingleAbi(config) {
  return withGradleProperties(config, (cfg) => {
    const existing = cfg.modResults.find(
      (item) => item.type === 'property' && item.key === 'reactNativeArchitectures',
    );
    if (existing) existing.value = ARCHITECTURES;
    else
      cfg.modResults.push({
        type: 'property',
        key: 'reactNativeArchitectures',
        value: ARCHITECTURES,
      });
    return cfg;
  });
};
