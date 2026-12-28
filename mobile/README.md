# SportFo mobile app

An Android and iOS shell, built with [Capacitor 9](https://capacitorjs.com), that opens the deployed SportFo web app. There is no second UI: every screen, rule and permission check is the web app's own. The shell adds what a browser tab can't do: push notifications, links that open the app, saving files, the Android back button, and a screen for when there is no connection.

## Status

Checked here: the settings validation and its tests, TypeScript, `cap sync` for both platforms, and the web side of the bridge against a simulated shell in Chrome.

**Not checked: neither app has been compiled or run.** This was built without the Android SDK or Xcode. Before a release, someone must build both, and work through [Device checks](#device-checks) on real phones.

## What you need

| | Version |
|---|---|
| Node | 24 or newer (the web app itself needs only 22) |
| Android | Android Studio 2026.1.4 or newer, SDK 37. Runs on Android 8 (API 26) and up |
| iOS | A Mac with Xcode 27 or newer. Runs on iOS 16 and up |

## Set up

```bash
cd mobile
npm ci
cp .env.example .env     # set SPORTFO_APP_URL to the deployed web app
npm run sync             # run again after changing .env or the version
npm run check            # types and tests
npm run open:android     # or open:ios
```

`npm run sync` refuses anything but an https origin, writes `android/sportfo.properties` and `ios/App/SportFo.xcconfig` (app ID, version, link host), and copies the "didn't load" page into both projects. Those generated files aren't in git, so the Android build stops with a clear message if you skip this step.

To use your local web server with the Android emulator, set `SPORTFO_APP_URL=http://10.0.2.2:3000` and `SPORTFO_ALLOW_HTTP=1`. Never release a build made that way.

## How it stays safe

- **One origin.** Only the address in `SPORTFO_APP_URL` opens in the app. Every other link, including payment pages, opens in the system browser. Capacitor gives native functions to every host in `SPORTFO_ALLOWED_HOSTS`, so leave it empty unless SportFo runs a second host.
- **A narrow bridge.** `src/features/mobile/native.ts` lists every native call the web app makes. Links from deep links and notifications pass through `permittedPath()` in `links.ts`, which accepts only this app's own pages; the tests cover disguised addresses.
- **No tokens cross the bridge.** The session stays in the WebView's cookie store. It is left out of Android backups and phone transfers. Links never carry a session.
- **Files stay private.** Private documents are fetched inside the app, kept only in its temporary folder (one at a time) and handed to the phone's own open or save sheet. The signed link isn't given to another app.
- **Permissions on use.** Camera, microphone and notifications are asked for at the moment they are needed.

The Camera plugin is installed but the web app doesn't call it. Ordinary file inputs already open the camera and photo picker in both shells. Remove the plugin if native camera controls turn out not to be needed.

## Push notifications

The web app shows its notifications switch only in builds made with `SPORTFO_PUSH=1`.

- **Android:** create a Firebase project, add an app with the same app ID, and put `google-services.json` in `android/app/`. Without that file the push plugin crashes on registration, so `npm run sync` refuses `SPORTFO_PUSH=1` if it is missing.
- **iOS:** enable Push Notifications for the app ID in the Apple developer account and create an APNs key. The app registers the raw APNs token; it doesn't use Firebase.
- **Server:** tokens arrive through `register_push_device`. The sender must use FCM for `android` tokens and APNs for `ios` tokens, and send the page to open as `data.url` (a path such as `/workspace/messages/…`). The sending keys belong on the server, never here.

Signing out makes the phone drop its token, so the next person to use it doesn't get someone else's notifications.

## Links that open the app

1. Set `MOBILE_ANDROID_PACKAGE`, `MOBILE_ANDROID_CERT_SHA256` and `MOBILE_IOS_APP_ID` on the web deployment. Use the Play App Signing fingerprint from Play Console, and add the upload key's fingerprint if you test builds outside Play.
2. Check that `/.well-known/assetlinks.json` and `/.well-known/apple-app-site-association` answer with JSON on the live domain, without a redirect.
3. Install a signed build and open a link from another app.

The areas that open in the app are listed in `src/features/mobile/links.ts` and in `AndroidManifest.xml`; a web test fails if they differ. If the app isn't installed, the same links open in the browser.

## Versions

`version` in `package.json` is the version people see. The store build number is worked out from it (`1.4.2` becomes `10402`), or set `SPORTFO_BUILD_NUMBER`. Both stores need it to rise with every upload. Most changes ship with the web app and need no store release; a new shell is needed only for changes in this folder.

The web app sees the shell version as `SportFoApp/<version>` in the user agent.

## Sign and build

**Android.** Create an upload key once and store it, with its passwords, in the team's password manager:

```bash
keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 4096 -validity 10000
```

Put these lines in `android/key.properties` (ignored by git; `storeFile` is relative to `android/`):

```properties
storeFile=/secure/path/upload.jks
storePassword=…
keyAlias=upload
keyPassword=…
```

Then run `cd android && ./gradlew bundleRelease`. The bundle is `android/app/build/outputs/bundle/release/app-release.aab`. Turn on Play App Signing.

**iOS.** Open the project, choose your team under Signing & Capabilities, check that Push Notifications and Associated Domains are listed, then Product > Archive.

## Store checklist

- [ ] The app ID is confirmed. It can't change after the first upload.
- [ ] Privacy, terms and safeguarding pages are approved and live, and their addresses are in both listings.
- [ ] Play Data safety and App Store privacy answers match the privacy notice and `ios/App/App/PrivacyInfo.xcprivacy`.
- [ ] The audience and content ratings mention under-18 members. Read Google's Families policy and Apple's Kids guidance with whoever owns safeguarding.
- [ ] Both stores require a way to ask for account deletion inside the app: Settings in the workspace. Play also needs a web address for it.
- [ ] Reviewers have a working sign-in that doesn't depend on receiving a text message.
- [ ] App Review can see the native value (push, links, files). Apple rejects shells that only repackage a website (guideline 4.2).
- [ ] When payments open: digital features sold inside the app may need the stores' own billing. Fees for real-world services and events don't.
- [ ] Screenshots, support address, crash reporting in Play Console and App Store Connect.

## Device checks

Do these on at least one recent and one oldest-supported phone per platform.

- [ ] Sign in with a real text message, close the app, reopen: still signed in. Sign out: signed out after reopening.
- [ ] Upload a photo from the camera, one from the library and a PDF. Deny the camera permission and try again.
- [ ] Open a private document and a CSV export.
- [ ] Android back closes a dialog, goes back a page, and leaves the app from the home page. iOS swipe goes back.
- [ ] An outside link and a payment link open in the browser, and a SportFo link from another app opens the right page, with the app closed and already open.
- [ ] Turn notifications on, receive one with the app closed, tap it, and land on the right page. Sign out and check that no more arrive.
- [ ] Airplane mode on launch shows "SportFo didn't load"; Try again works once connected. Airplane mode while using the app shows the notice.
- [ ] Leave the app for an hour and return.
- [ ] Large text, VoiceOver and TalkBack, both orientations, a phone with a notch.

On Android, the "didn't load" page also appears when a full page load returns an error such as 404, because Capacitor treats both the same way.
