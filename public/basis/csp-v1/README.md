# Basis Universal transcoder

Built from [Basis Universal v1_50_0_2](https://github.com/BinomialLLC/basis_universal/tree/b76a431c6a39c07fe8bb2edf1cbf44781150ed6b) using Emscripten 6.0.8. The JavaScript wrapper and WebAssembly binary are deployed together. The versioned directory keeps older cached wrappers and binaries from mixing with this build.

In `webgl/transcoder/CMakeLists.txt`, set `CMAKE_CXX_STANDARD` to 17 for Embind and append these flags to the existing `LINK_FLAGS` value. Build with the activated Emscripten SDK.

```text
-sDYNAMIC_EXECUTION=0
-sEXPORTED_RUNTIME_METHODS=HEAP8
-sINCOMING_MODULE_JS_API=wasmBinary,onRuntimeInitialized,locateFile
-sENVIRONMENT=web,worker
```

```sh
emcmake cmake -S webgl/transcoder -B csp-build -G Ninja
cmake --build csp-build
```

Three.js passes the WebAssembly bytes to its worker and waits for `onRuntimeInitialized`. Keep these options when rebuilding. The accompanying regression test decodes the pitch texture with JavaScript string evaluation disabled.
