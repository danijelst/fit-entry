const { withAppBuildGradle } = require('expo/config-plugins');

// Android only installs an update that carries the same signature as the installed app.
// The key comes from the environment. Without it the release build is signed with the debug key.
const CONFIG = `
        release {
            if (System.getenv("RELEASE_KEYSTORE")) {
                storeFile file(System.getenv("RELEASE_KEYSTORE"))
                storePassword System.getenv("RELEASE_KEYSTORE_PASSWORD")
                keyAlias "fit-entry"
                keyPassword System.getenv("RELEASE_KEYSTORE_PASSWORD")
            }
        }`;

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (c) => {
    let gradle = c.modResults.contents;
    if (gradle.includes('RELEASE_KEYSTORE')) return c;
    const signed = gradle.replace(/signingConfigs \{/, (m) => m + CONFIG);
    const used = signed.replace(
      /(buildTypes \{[\s\S]*?release \{[\s\S]*?)signingConfig signingConfigs\.debug/,
      '$1signingConfig System.getenv("RELEASE_KEYSTORE") ? signingConfigs.release : signingConfigs.debug',
    );
    if (signed === gradle || used === signed) throw new Error('withReleaseSigning: build.gradle has changed');
    c.modResults.contents = used;
    return c;
  });
};
