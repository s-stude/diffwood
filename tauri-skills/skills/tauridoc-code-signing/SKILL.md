---
name: tauridoc-code-signing
description: Code signing and notarization for Tauri v2 apps on macOS, Windows, Linux, iOS and Android. Use when asked to sign a Tauri build, notarize, fix a "damaged / can't be opened" macOS warning or a Windows SmartScreen warning, or configure signing in CI (GitHub Actions, tauri-action). Covers signingIdentity, APPLE_SIGNING_IDENTITY, APPLE_CERTIFICATE, APPLE_CERTIFICATE_PASSWORD, APPLE_API_ISSUER, APPLE_API_KEY, APPLE_API_KEY_PATH, APPLE_ID, APPLE_PASSWORD, APPLE_TEAM_ID, --skip-stapling, ad-hoc signing, Developer ID Application, security find-identity, certificateThumbprint, digestAlgorithm, timestampUrl, signCommand, OV/EV certificates, Azure Key Vault with relic, Azure Artifact Signing (Trusted Signing) with artifact-signing-cli, cross-compiled Windows signing, AppImage gpg signing (SIGN, SIGN_KEY, APPIMAGETOOL_SIGN_PASSPHRASE), IOS_CERTIFICATE, IOS_MOBILE_PROVISION, provisioning profiles, Android keytool upload keystore, keystore.properties and build.gradle.kts signingConfigs.
---

# Tauri v2 code signing

Signing proves an installer comes from you and has not been tampered with. On macOS it is needed for the App Store and to avoid the "app is damaged / can't be opened" message on downloaded apps, and a Developer ID build must also be notarized. On Windows it is needed for the Microsoft Store and to reduce SmartScreen warnings, though unsigned apps still run. iOS and Android builds must be signed before they can go to a store or onto a device. On Linux signing is optional: an AppImage can carry a gpg signature that users check themselves. The Tauri CLI signs during `tauri build` once the right config keys or environment variables are set, so most of the work is getting certificates and passing them in, locally or from CI secrets.

## Related skills

- **tauridoc-distribute**: bundle formats, store submission (App Store, Microsoft Store, Google Play), GitHub Actions/tauri-action pipelines, CrabNebula Cloud.
- **tauridoc-updater**: update-artifact signing (`TAURI_SIGNING_PRIVATE_KEY`), which is separate from OS code signing.
- **tauridoc-config**: full `bundle > macOS` / `bundle > windows` config reference (`signingIdentity`, `signCommand`, ...).
- **tauridoc-cli**: `tauri build` flags and environment variables.
- **tauridoc-setup**: prerequisites (Xcode, Android Studio/JDK, Windows SDK).

## Pick the platform

| Platform | Required? | Mechanism | Read |
| --- | --- | --- | --- |
| macOS | For the App Store and to avoid the Gatekeeper warning | Apple certificate + `signingIdentity`, then notarization | [references/distribute/sign/macos.md](references/distribute/sign/macos.md) |
| Windows | For the Microsoft Store and to reduce SmartScreen warnings | OV cert thumbprint, or `signCommand` (Azure Key Vault, Azure Artifact Signing, any custom tool) | [references/distribute/sign/windows.md](references/distribute/sign/windows.md) |
| Linux | Optional | gpg signature embedded in the AppImage | [references/distribute/sign/linux.md](references/distribute/sign/linux.md) |
| iOS | Always, for devices and the App Store | Xcode automatic signing or `IOS_CERTIFICATE` + `IOS_MOBILE_PROVISION` | [references/distribute/sign/ios.md](references/distribute/sign/ios.md) |
| Android | Always, before upload | Java keystore + Gradle `signingConfigs` | [references/distribute/sign/android.md](references/distribute/sign/android.md) |

## macOS

1. You need an Apple Developer account and a Mac. A free account can sign for testing, but it cannot notarize, so the app still shows as not verified.
2. Create a CSR, then create a certificate under Certificates, IDs & Profiles: **Apple Distribution** for the App Store, **Developer ID Application** for distribution outside it. Only the Account Holder can create Developer ID certificates. Download the `.cer` and open it to install it into the keychain.
3. Find the signing identity:

```sh
security find-identity -v -p codesigning
```

4. Pass it through `tauri.conf.json > bundle > macOS > signingIdentity` or the `APPLE_SIGNING_IDENTITY` env var.
5. For CI, export the key from Keychain Access as `.p12`, base64 it, and set `APPLE_CERTIFICATE` and `APPLE_CERTIFICATE_PASSWORD`:

```sh
openssl base64 -A -in /path/to/certificate.p12 -out certificate-base64.txt
```

**Notarization** is required with a Developer ID Application certificate. Set either:
- App Store Connect API: `APPLE_API_ISSUER`, `APPLE_API_KEY` (the Key ID), and `APPLE_API_KEY_PATH` (the downloaded private key; you can only download it once), or
- Apple ID: `APPLE_ID`, `APPLE_PASSWORD` (an app-specific password), and `APPLE_TEAM_ID`.

Then rebuild, e.g. `pnpm tauri build --bundles dmg`. Append `--skip-stapling` to skip stapling on an initial notarization pass.

**Ad-hoc signing** (no Apple identity, useful because Apple Silicon requires a signature on apps from the internet). Users still have to allow the app in Privacy & Security:

```json
"signingIdentity": "-"
```

Gotcha: a certificate that is not associated with your Apple ID is not listed in Keychain Access > My Certificates or in `find-identity`. If the `.cer` lands in the wrong keychain, select "login" under Default Keychains.

## Windows

- **OV certificate (bought before June 1st 2023)**: convert it to `.pfx` (`openssl pkcs12 -export -in cert.cer -inkey private-key.key -out certificate.pfx`), import it with `Import-PfxCertificate` into `Cert:\CurrentUser\My`, and read the thumbprint and signature hash algorithm in `certmgr.msc`. Then set:

```json
"windows": {
        "certificateThumbprint": "A1B1A2B2A3B3A4B4A5B5A6B6A7B7A8B8A9B9A0B0",
        "digestAlgorithm": "sha256",
        "timestampUrl": "http://timestamp.comodoca.com"
}
```

  `tauri build` then runs `signtool` and logs `Successfully signed`. It has to be a *code signing* certificate; SSL certificates do not work.
- **EV certificates and OV certificates issued after June 1st 2023**: follow your issuer's docs and plug their tool into `signCommand`.
- **SmartScreen**: since 2024, EV certificates no longer give instant reputation. EV and OV certs build reputation the same way, so sign every release with the same certificate. You can also submit the file to Microsoft for manual review.
- **Azure Key Vault**: use [relic](https://github.com/sassoftware/relic) with a `src-tauri/relic.conf`, set `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_CLIENT_SECRET` from a Microsoft Entra app registration, and give that app the "Key Vault Certificate User" and "Key Vault Crypto User" roles.

```json
{
  "bundle": {
    "windows": {
      "signCommand": "relic sign --file %1 --key azure --config relic.conf"
    }
  }
}
```

- **Azure Artifact Signing** (formerly Azure Code Signing / Trusted Signing): run `cargo install artifact-signing-cli`, set the same three `AZURE_*` variables, and pass `-e` endpoint, `-a` account, `-c` certificate profile and `-d` description (the `-d` value becomes the MSI name in the UAC prompt):

```json
{
  "bundle": {
    "windows": {
      "signCommand": "artifact-signing-cli -e https://wus2.codesigning.azure.net -a MyAccount -c MyProfile -d MyApp %1"
    }
  }
}
```

- **Cross-compiling** Windows installers from Linux or macOS requires a custom `signCommand`, because the default signing only works on Windows. In `signCommand`, `%1` is the file path.

## Linux (AppImage)

Generate a key with `gpg2 --full-gen-key` and back it up. Build with `SIGN=1`, optionally `SIGN_KEY=<key id>`, and set `APPIMAGETOOL_SIGN_PASSPHRASE` (required in CI, otherwise gpg opens a dialog). Set `APPIMAGETOOL_FORCE_SIGN=1` to fail the build when signing fails; by default the AppImage is still produced. Inspect the signature with `<file>.AppImage --appimage-signature`. AppImage does **not** verify the signature itself: users must run the `validate-$PLATFORM.AppImage` tool, and you need to publish your key ID on an authenticated channel.

## iOS

- **Automatic signing** (the default) uses the Xcode account from Xcode > Settings > Accounts. In CI, set `APPLE_API_ISSUER`, `APPLE_API_KEY` and `APPLE_API_KEY_PATH` from an App Store Connect API key with **Admin** access.
- **Manual signing**: set `IOS_CERTIFICATE` (the base64 `.p12`), `IOS_CERTIFICATE_PASSWORD`, and `IOS_MOBILE_PROVISION` (the base64 `.mobileprovision`). Produce the base64 with `base64 -i <file> | pbcopy`. The App ID's Bundle ID must match the Tauri `identifier`. Use an "App Store Connect" profile for store distribution.
- Certificate type per export method: debugging uses Apple Development or iOS App Development. app-store-connect and ad-hoc use Apple Distribution or iOS Distribution.

## Android

1. Create an upload keystore:

```plaintext
keytool -genkey -v -keystore ~/upload-keystore.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
```

   On Windows use `$env:USERPROFILE\upload-keystore.jks -storetype JKS`. If `keytool` is not on your PATH, it ships in Android Studio's `jbr/bin`.
2. Create `src-tauri/gen/android/keystore.properties` with `password`, `keyAlias` and `storeFile`. Never commit it or the keystore.
3. Edit `src-tauri/gen/android/app/build.gradle.kts` (the one that has a `buildTypes` block): add `import java.io.FileInputStream`, a `signingConfigs { create("release") ... }` block, and `signingConfig = signingConfigs.getByName("release")` in the release build type. Release builds are then signed automatically.
4. In CI, write `keystore.properties` from secrets and decode the base64 keystore into `$RUNNER_TEMP`.

Play App Signing is Google's additional, separate signing mechanism for App Bundles distributed through the Play Store.

## Reference map

- [references/distribute/sign/macos.md](references/distribute/sign/macos.md): certificate types, CSR, keychain export to `.p12`, the full GitHub Actions keychain-import job, notarization env vars, ad-hoc signing. Read it for any macOS signing or notarization question.
- [references/distribute/sign/windows.md](references/distribute/sign/windows.md) (~300 lines): OV cert conversion/import, `certificateThumbprint`/`digestAlgorithm`/`timestampUrl`, GitHub Actions secrets and import step, Azure Key Vault with relic, custom `signCommand`, Azure Artifact Signing. Navigate with `grep -n '^##' references/distribute/sign/windows.md`.
- [references/distribute/sign/linux.md](references/distribute/sign/linux.md): AppImage gpg signing env vars and validating with the validate tool.
- [references/distribute/sign/ios.md](references/distribute/sign/ios.md): automatic vs manual signing, `IOS_*` vars, provisioning profile creation, certificate type per export method.
- [references/distribute/sign/android.md](references/distribute/sign/android.md): keytool commands per OS, `keystore.properties`, Gradle `signingConfigs`, CI step.

## Examples

- [examples/macos-signing-workflow.yml](examples/macos-signing-workflow.yml): GitHub Actions job that imports the Apple certificate into a temporary keychain and runs tauri-action with `APPLE_SIGNING_IDENTITY`.
- [examples/windows-import-certificate-step.yml](examples/windows-import-certificate-step.yml): workflow step that decodes `WINDOWS_CERTIFICATE` and imports the `.pfx` on `windows-latest`.
- [examples/relic.conf](examples/relic.conf): `src-tauri/relic.conf` for Azure Key Vault signing through `signCommand`.
- [examples/keystore.properties](examples/keystore.properties): Android keystore reference file.
- [examples/build.gradle.kts](examples/build.gradle.kts): release `signingConfigs` and `buildTypes` edits for the Android app module.
- [examples/android-signing-step.yml](examples/android-signing-step.yml): GitHub Actions step that generates `keystore.properties` from secrets.
