// Source: references/develop/tests/webdriver.md (minimal @wdio/tauri-service config)
// Scaffold with: npm create wdio@latest ./  (Desktop Testing -> Tauri)
export const config: WebdriverIO.Config = {
  services: [
    [
      'tauri',
      {
        appBinaryPath: './src-tauri/target/release/my-tauri-app',
        driverProvider: 'embedded',
      },
    ],
  ],
};
