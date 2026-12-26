# ACE - A Chess Engine

This AI-assisted update runs Arnav Mehra’s C++ V4 engine and embedded M4 E208 evaluator locally. A dedicated module worker owns the engine, including move history. Starting a new game terminates that worker, so a late reply cannot affect the next game. The engine uses 128-bit WebAssembly SIMD and one search thread. There is no server-side search, opening book, or shared memory requirement.

## Play locally

With Node 22 and npm, run `npm ci` then `npm start` and open [the local site](http://127.0.0.1:8080). Use a browser that supports WebAssembly SIMD and module workers. Select a piece and a highlighted destination. The time selector controls the engine's next search. Selecting either color starts a fresh game. The UI automatically claims threefold repetition and the fifty-move rule.

Use **Undo move** to take back your last move and ACE’s reply. You can also undo while ACE is thinking or after checkmate. The worker restarts and replays the retained moves, preserving the opening move when you play Black. **View board** dismisses the result card, and **Play again** keeps your color and time setting.

Open **About ACE** to explore the search heuristics, M4 E208 network architecture, training data and learned king placement preferences.

## Build

Run `npm run build` to bundle the React UI and worker with esbuild. This uses the prebuilt `dist/ace.mjs` and `dist/ace.wasm` included with the site. Publish the contents of `dist/` together. Serve the module as JavaScript and the WASM as `application/wasm` over HTTP or HTTPS.

To rebuild the C++ module, put the matching [my-chess revision a640457](https://github.com/arnav-mehra/my-chess/tree/a640457af271900043c040500b31585deb65b288) checkout beside this repository. The build uses the V4 CMake targets, model files and SIMD paths directly. The original V1 sources under `cpp/` and `bindings/SampleBindings.cpp` are historical and excluded from the build.

Install CMake 3.20+, Ninja and the Emscripten SDK (tested with 7.0.5). Activate the SDK in your shell before running the following commands.

```sh
npm run build:engine
npm run build
npm test
```

For a different location, configure once with `emcmake cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DV4_DIR=/absolute/path/to/V4`, then run the same three commands above.

## Verification

- `npm test` loads the compiled module in Node and checks move generation, search, legal moves, castling, en passant, underpromotions and game endings.
- `npm run test:browser` tests the built site in Chromium, including both colors, search cancellation, undo, checkmate, rematches, the guide and a mobile viewport. Set `CHROME_PATH` to a local Chromium executable or install the matching browser with `npx playwright-core install chromium`.
- `npm run test:native` compares 1,000 static scores and 200 depth-5 best moves against V4's native `build/release/tune_probe`. Set `V4_DIR` if the checkout is elsewhere.
- To inspect SIMD instructions, run `wasm-dis dist/ace.wasm -o build/ace.wat` using the SDK's Binaryen tools. Look for `i8x16.bitmask`, `f32x4.mul` and `f32x4.add`.
