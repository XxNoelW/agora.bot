# Agora for Windows

Electron shell around the real Agora web app (the files one folder up). The app is copied into `desktop/app` at build time by `scripts/sync-app.mjs` and served from the custom `agora://app/` origin, so fetch, IndexedDB model caching and localStorage work. WebGPU is switched on in `src/main.js` so Agora 1.0 loads through WebLLM; the older built-in models stay as the fallback. Links to other sites open in the default browser.

```
cd desktop
npm install
npm run icons        # optional, redraws build-assets/icon.png and icon.ico
npm start            # run it
npm run build:win    # release/Agora-Setup-<version>.exe and release/Agora-<version>-Portable.exe (x64)
```

Cross-building from Linux needs `wine` on the PATH (the WoW64 build works, 32-bit libraries are not needed). The installers are not code-signed, so Windows SmartScreen shows "Windows protected your PC". Click More info, then Run anyway.
