const fs = require('fs');
const path = require('path');
const { withDangerousMod, withGradleProperties } = require('expo/config-plugins');

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function setGradleProperty(props, key, value) {
  const existing = props.find((item) => item.type === 'property' && item.key === key);
  if (existing) {
    existing.value = String(value);
  } else {
    props.push({ type: 'property', key, value: String(value) });
  }
}

/**
 * Ensures maximum compatibility across OEM Android installers (Vivo FuntouchOS, etc.):
 * 1. Targets Android 15 (API 35) rather than unreleased API 36 metadata where OEM parsers fail.
 * 2. Enables compressed native libraries (`expo.useLegacyPackaging = true`), halving APK size
 *    and preventing insufficient-storage / uncompressed-lib OEM installer failures.
 * 3. Fixes Expo prebuild's fake `.webp` mipmap icons that actually contain PNG magic bytes
 *    by renaming them to genuine `.png` resources.
 */
function withAndroidCompatibility(config) {
  config = withGradleProperties(config, (cfg) => {
    setGradleProperty(cfg.modResults, 'android.targetSdkVersion', '35');
    setGradleProperty(cfg.modResults, 'expo.useLegacyPackaging', 'true');
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const resDir = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main', 'res');
      if (!fs.existsSync(resDir)) return cfg;

      for (const entry of fs.readdirSync(resDir, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.startsWith('mipmap-')) continue;
        const mipmapDir = path.join(resDir, entry.name);
        for (const file of fs.readdirSync(mipmapDir)) {
          if (!file.endsWith('.webp')) continue;
          const srcPath = path.join(mipmapDir, file);
          const header = Buffer.alloc(8);
          const fd = fs.openSync(srcPath, 'r');
          try {
            fs.readSync(fd, header, 0, 8, 0);
          } finally {
            fs.closeSync(fd);
          }
          if (header.equals(PNG_MAGIC)) {
            const dstPath = path.join(mipmapDir, file.replace(/\.webp$/, '.png'));
            if (fs.existsSync(dstPath)) {
              fs.unlinkSync(srcPath);
            } else {
              fs.renameSync(srcPath, dstPath);
            }
          }
        }
      }
      return cfg;
    },
  ]);

  return config;
}

module.exports = withAndroidCompatibility;
