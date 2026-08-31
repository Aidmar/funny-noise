const fs = require('fs');
const path = require('path');

const base = require('./app.json');

/**
 * Everything static lives in app.json. This wrapper exists only to attach the
 * release signing plugin when local keystore credentials are present, so the
 * passwords never end up in a file that would be committed.
 */
function localSigning() {
  const file = path.join(__dirname, 'signing.config.js');
  if (!fs.existsSync(file)) return null;
  try {
    return require(file);
  } catch {
    return null;
  }
}

module.exports = () => {
  const expo = { ...base.expo };
  expo.plugins = [...(expo.plugins ?? []), './plugins/with-single-abi'];

  const credentials = localSigning();
  if (credentials?.storeFile) {
    expo.plugins = [...expo.plugins, ['./plugins/with-release-signing', credentials]];
  }

  return { expo };
};
