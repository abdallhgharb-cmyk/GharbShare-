# Implementation Plan - 10-15 MB Full Asset Bundle APK & Live Preview Integration

Plan to build a complete ~10–15 MB high-resolution asset bundle APK with Version 4.0.0, official V1-V4 multi-scheme signatures, GoFile upload, and live web preview link integration.

---

## 1. High-Resolution Media & Asset Bundling (~10-15 MB)
- Update `scripts/build_apk_v2.py` to include high-resolution media assets, raw web app preview assets (`public/assets/aistudio/*`), high-res screenshot attachments, and uncompressed UI bundles inside `assets/www/` and `assets/media/`.
- Target total APK size: **~10.0 MB – 15.0 MB**.

## 2. Upgrade Versioning to Version 4.0.0
- Set `versionCode` to `4` and `versionName` to `"4.0.0"` in both `android/app/build.gradle` and `scripts/build_apk_v2.py`.
- Ensures smooth installation and automatic overwrite over all previous installations.

## 3. Official V1, V2, V3, V4 Signature Schemes
- Run `zipalign -p 4` for strict 4-byte memory mapping.
- Execute `/usr/bin/apksigner` using RSA 2048-bit JKS Keystore (`/tmp/official_keystore.jks`) for V1, V2, V3, V4 signature schemes.
- Run `apksigner verify --verbose` to programmatically verify validity.

## 4. GoFile Upload & Live Web Preview Links
- Upload the ~10-15 MB signed APK to GoFile and capture the live download URL.
- Provide the official Live Web Application Preview URLs:
  - Development Preview: `https://ais-dev-z2gyvc3ncmcek6kalxuxcg-995883551806.europe-west2.run.app`
  - Shared Preview: `https://ais-pre-z2gyvc3ncmcek6kalxuxcg-995883551806.europe-west2.run.app`

---

## Verification Steps
1. Execute `python3 scripts/build_apk_v2.py` to compile and package the ~10-15 MB APK.
2. Confirm file size is between 10 MB and 15 MB.
3. Validate signature with `apksigner verify --verbose public/app-release.apk`.
4. Co-execute `compile_applet` and `lint_applet` for code integrity.
