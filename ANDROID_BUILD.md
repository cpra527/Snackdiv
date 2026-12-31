# Pendiv Android APK Setup

The Pendiv Android app wraps your live web platform (`https://tressles.vercel.app`) with a pure-black theme, deep links for creator profiles (`/@username`) and OAuth callbacks, and an automated GitHub Actions build that outputs `Pendiv.apk`.

## 1. Build `Pendiv.apk` on GitHub

1. Push this repository to GitHub (the workflow runs automatically when `capacitor.config.ts`, `android-theme/**`, or the workflow file changes).
2. Or go to **Actions → Build Android APK → Run workflow** to build on demand.
3. Once complete, GitHub publishes `Pendiv.apk` under the **Latest** release (`android-build-<N>`).

## 2. Connect the Desktop **Download Now** Button

Add this environment variable in your Vercel project settings (and redeploy once):

```text
ANDROID_APK_URL=https://github.com/<your-username>/<your-repo>/releases/latest/download/Pendiv.apk
```

After that, clicking **Download Now** on the desktop Overview page downloads `Pendiv.apk` directly.

## 3. Notes

- The **Download Now** button is shown on desktop/website views only (`lg+`) and stays hidden on mobile browsers and inside the installed Android app (`PendivAndroid` user agent).
- Because the app loads the live site with no-cache HTML/API headers, website updates appear immediately when users refresh.
- Native mobile authentication and custom screen designs can be added in a follow-up update.
