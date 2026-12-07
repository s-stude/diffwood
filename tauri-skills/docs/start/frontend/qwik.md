# Qwik

Source: https://v2.tauri.app/start/frontend/qwik/

This guide will walk you through creating your Tauri app using the Qwik web framework. Learn more about Qwik at [https://qwik.dev](https://qwik.dev/).

## Checklist

-   Use [SSG](https://qwik.dev/docs/guides/static-site-generation/). Tauri doesn’t support server-based solutions.
-   Use `dist/` as `frontendDist` in `tauri.conf.json`.

## Example Configuration

1.  ##### Create a new Qwik app
    
    **npm**
    
    ```sh
    npm create qwik@latest
    cd <PROJECT>
    ```
    
    **yarn**
    
    ```sh
    yarn create qwik@latest
    cd <PROJECT>
    ```
    
    **pnpm**
    
    ```sh
    pnpm create qwik@latest
    cd <PROJECT>
    ```
    
    **deno**
    
    ```sh
    deno run -A npm:create-qwik@latest
    cd <PROJECT>
    ```
    
2.  ##### Install the `static adapter`
    
    **npm**
    
    ```sh
    npm run qwik add static
    ```
    
    **yarn**
    
    ```sh
    yarn qwik add static
    ```
    
    **pnpm**
    
    ```sh
    pnpm qwik add static
    ```
    
    **deno**
    
    ```sh
    deno task qwik add static
    ```
    
3.  ##### Add the Tauri CLI to your project
    
    **npm**
    
    ```sh
    npm install -D @tauri-apps/cli@latest
    ```
    
    **yarn**
    
    ```sh
    yarn add -D @tauri-apps/cli@latest
    ```
    
    **pnpm**
    
    ```sh
    pnpm add -D @tauri-apps/cli@latest
    ```
    
    **deno**
    
    ```sh
    deno add -D npm:@tauri-apps/cli@latest
    ```
    
4.  ##### Initiate a new Tauri project
    
    **npm**
    
    ```sh
    npm run tauri init
    ```
    
    **yarn**
    
    ```sh
    yarn tauri init
    ```
    
    **pnpm**
    
    ```sh
    pnpm tauri init
    ```
    
    **deno**
    
    ```sh
    deno task tauri init
    ```
    
5.  ##### Tauri configuration
    
    **npm**
    
    _tauri.conf.json_
    
    ```json
    {
      "build": {
        "devUrl": "http://localhost:5173"
        "frontendDist": "../dist",
        "beforeDevCommand": "npm run dev",
        "beforeBuildCommand": "npm run build"
      }
    }
    ```
    
    **yarn**
    
    _tauri.conf.json_
    
    ```json
    {
      "build": {
        "devUrl": "http://localhost:5173"
        "frontendDist": "../dist",
        "beforeDevCommand": "yarn dev",
        "beforeBuildCommand": "yarn build"
      }
    }
    ```
    
    **pnpm**
    
    _tauri.conf.json_
    
    ```json
    {
      "build": {
        "devUrl": "http://localhost:5173"
        "frontendDist": "../dist",
        "beforeDevCommand": "pnpm dev",
        "beforeBuildCommand": "pnpm build"
      }
    }
    ```
    
    **deno**
    
    _tauri.conf.json_
    
    ```json
    {
      "build": {
        "devUrl": "http://localhost:5173"
        "frontendDist": "../dist",
        "beforeDevCommand": "deno task dev",
        "beforeBuildCommand": "deno task build"
      }
    }
    ```
    
6.  ##### Start your `tauri` app
    
    **npm**
    
    ```sh
    npm run tauri dev
    ```
    
    **yarn**
    
    ```sh
    yarn tauri dev
    ```
    
    **pnpm**
    
    ```sh
    pnpm tauri dev
    ```
    
    **deno**
    
    ```sh
    deno task tauri dev
    ```
