const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

/**
 * Wires the personal release keystore into the generated Android project.
 *
 * `android/` is disposable — `expo prebuild --clean` throws it away and rebuilds
 * it — so the signing config cannot live there by hand. This plugin re-applies
 * it on every prebuild, reading the keystore location and passwords from
 * `signing.config.js` at the project root (which is gitignored).
 */
module.exports = function withReleaseSigning(config, props) {
  const { storeFile, storePassword, keyAlias, keyPassword } = props ?? {};
  if (!storeFile) return config;

  config = withGradleProperties(config, (cfg) => {
    const entries = {
      FUNNY_NOISE_STORE_FILE: storeFile,
      FUNNY_NOISE_STORE_PASSWORD: storePassword,
      FUNNY_NOISE_KEY_ALIAS: keyAlias,
      FUNNY_NOISE_KEY_PASSWORD: keyPassword,
    };

    for (const [key, value] of Object.entries(entries)) {
      const existing = cfg.modResults.find((item) => item.type === 'property' && item.key === key);
      if (existing) existing.value = value;
      else cfg.modResults.push({ type: 'property', key, value });
    }
    return cfg;
  });

  config = withAppBuildGradle(config, (cfg) => {
    let contents = cfg.modResults.contents;

    // 1. Declare the release keystore alongside the template's debug one.
    if (!contents.includes('FUNNY_NOISE_STORE_FILE')) {
      contents = contents.replace(
        /(signingConfigs \{\n)(\s+)(debug \{)/,
        `$1$2release {\n$2    storeFile file(FUNNY_NOISE_STORE_FILE)\n$2    storePassword FUNNY_NOISE_STORE_PASSWORD\n$2    keyAlias FUNNY_NOISE_KEY_ALIAS\n$2    keyPassword FUNNY_NOISE_KEY_PASSWORD\n$2}\n$2$3`,
      );
    }

    // 2. The template ships the release build type signed with the DEBUG key.
    //    Anchor on `buildTypes { … release {` so the debug build type — which
    //    legitimately uses signingConfigs.debug — is left alone.
    contents = contents.replace(
      /(buildTypes \{[\s\S]*?\n\s+release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig signingConfigs.release',
    );

    cfg.modResults.contents = contents;
    return cfg;
  });

  return config;
};
