# Grading TPH Checker V2.0 (development package)

## Included in this revision
- Splash screen with logo-style mark and the credit “Created by Adi Plasma Checker”.
- Short opening chime played after the user taps “Masuk Aplikasi” (Android/browser autoplay restrictions mean sound is user-initiated).
- Daily checker attendance gate; a session can be ended from Admin.
- Professional dashboard retained and refreshed with active-session indicator.
- Admin settings to add/remove checker, harvester, afdeling, and block options. Settings are stored locally on this device.
- Existing grading categories, records, watermark and CSV export retained.
- Build workflow uses Node.js 24.

## Build
```bash
npm install
npm run build
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug
```

## Important limitations before field deployment
- This remains a single-device/local-storage prototype. Admin lists and records are not shared between checkers, and there is no secure account login or server-side role enforcement.
- Camera and location still use the browser/WebView APIs in this revision. Native Android permission handling, reliable photo storage, and permission-denial recovery need device testing and a subsequent native-plugin integration.
- Photos are still stored as data URLs in localStorage. This is not suitable for large-scale or long-term use; migrate to IndexedDB/native filesystem before production.
- The “attendance” is a local session marker, not an HR attendance system or verified GPS attendance.
- No claim is made that this version is production-ready. Test permissions, photo watermark, offline behavior, and data preservation on the actual Android device before operational use.
