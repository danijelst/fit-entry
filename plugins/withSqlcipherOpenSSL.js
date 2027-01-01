const { withProjectBuildGradle } = require('expo/config-plugins');

// expo-sqlite compiles SQLCipher from source and links it against a prefab OpenSSL
// (io.github.ronickg:openssl). The version expo-sqlite declares is 3.3.2-1, which is older than the
// build react-native-quick-crypto already ships (io.github.ronickg:openssl-static:3.6.2-3).
// Forcing the newer OpenSSL makes SQLCipher recompile against OpenSSL 3.6.2.
//
// This replaces only the crypto implementation, not SQLCipher's on-disk cipher format (page cipher,
// KDF iterations and HMAC are unchanged), so databases and backups created with the older build stay
// readable. Only the non-static `openssl` artifact is forced, which is the one expo-sqlite uses;
// react-native-quick-crypto keeps its own `openssl-static` build untouched.
const OPENSSL_VERSION = '3.6.2-3';
const MARKER = 'fit-entry-openssl-pin';
const FORCE = `
    // ${MARKER}: recompile SQLCipher (expo-sqlite) against a current OpenSSL
    configurations.all {
        resolutionStrategy {
            force 'io.github.ronickg:openssl:${OPENSSL_VERSION}'
        }
    }`;

module.exports = function withSqlcipherOpenSSL(config) {
  return withProjectBuildGradle(config, (c) => {
    if (c.modResults.language !== 'groovy') {
      throw new Error(`withSqlcipherOpenSSL: expected a Groovy build.gradle, got ${c.modResults.language}`);
    }
    const gradle = c.modResults.contents;
    if (gradle.includes(MARKER)) return c;
    const next = gradle.replace(/allprojects\s*\{/, (m) => m + FORCE);
    if (next === gradle) {
      throw new Error('withSqlcipherOpenSSL: no allprojects block found in the project build.gradle');
    }
    c.modResults.contents = next;
    return c;
  });
};
