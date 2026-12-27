# ACE - A Chess Engine

ACE-Web is the browser version of [ACE - A Chess Engine](https://github.com/arnav-mehra/ACE). Play any of Arnav Mehra’s four C++ engines locally. This AI-assisted update defaults to V4.1 with its FP32 E447 evaluator. A dedicated module worker owns the engine, including move history. Starting a new game terminates that worker, so a late reply cannot affect the next game. The engine uses 128-bit WebAssembly SIMD and one search thread. There is no server-side search, opening book, or shared memory requirement.

## Play locally

With Node 22 and npm, run `npm ci` then `npm start` and open [the local site](http://127.0.0.1:8080). Use a browser that supports WebAssembly SIMD and module workers. Select a piece and a highlighted destination. The time selector controls the engine's next search. Selecting either color starts a fresh game. The UI automatically claims threefold repetition and the fifty-move rule.

Use **Undo move** to take back your last move and ACE’s reply. You can also undo while ACE is thinking or after checkmate. The worker restarts and replays the retained moves, preserving the opening move when you play Black. **View board** dismisses the result card, and **Play again** keeps your color and time setting.

Select **V1**, **V2**, **V3** or **V4.1** to switch opponents. Switching during a game keeps the position and restarts any pending search. Switching after the result starts a new game. **About ACE** describes the selected engine, including the E447 network and its training for V4.1.

## Opponents and estimated ratings

The labels round local native estimates to the nearest 50 Elo. The target was 100 ms per move on an Apple M5 Pro, one search thread per game. Browser speed depends on the device. The labels stay fixed when you change the time setting. These estimates do not measure human Elo or official CCRL performance.

| Version | Evaluation | Site Elo | Games | Wins / draws / losses |
| --- | --- | ---: | ---: | --- |
| V1 | Material and piece-square tables | ≈1200 | 96 | 1 / 30 / 65 |
| V2 | Tapered PeSTO | ≈1250 | 96 | 8 / 26 / 62 |
| V3 | Classical PeSTO | ≈1650 | 48 | 14 / 6 / 28 |
| V4.1 | Neural E447 | ≈2500 | 1000 | 375 / 280 / 345 |

Each start was played in both colors. V1 and V2 each played 48 games against Shallow Blue 2.0.0 (1578), 24 against Berserk 1.2.2 (2114) and 24 against each other. V2 scored 5 wins, 18 draws and 1 loss against V1. V3 played 24 games per reference engine. The [V4.1 estimate](https://github.com/arnav-mehra/ACE/blob/v4.1.0/V4/README.md#playing-strength) uses 1,000 confirmation games against Blunder 7.1.0 (2387) and Weiss 0.8 (2607), following 500 screening games. The native V4.1 executable matched the rated E447 binary byte for byte. The paired 95% interval was 2492–2525.

We fitted expected Elo scores with fixed CCRL Blitz anchors, counting draws as half points and fitting V1 and V2 jointly. The estimates were 1224.7, 1274.2, 1674 and 2509. V1 and V2 scored few points against the reference engines. Their absolute ratings and small difference are particularly uncertain. CCRL uses a different time control and the opponents varied in how closely they hit the target.

After fixing the sign of V2’s king-capture score, we replayed all 96 of its games with the same starts, colors and 100 ms target. V2 improved from 14½ to 21 points. The joint fit also shifted V1’s estimate because the 24 direct games changed. V1’s other 72 games and the V3 sample stayed unchanged.

## Historical engines

The V4 module handles legal moves, game state and adjudication for every version. The worker fetches only the selected historical search module. V1 and V2 get the current board, turn and castling rights. Their original search lacks en passant. V3 replays the game from the start. If a historical engine returns no move or an illegal one, both the site and the native matches use the lexicographically first legal UCI move. V4 never searches on behalf of an older engine.

The adapter in `bindings/classic.cpp` wraps the V1 and V2 fixed-depth searches with iterative deepening and a deadline. V3 runs its timed aspiration loop on the worker thread with cooperative time checks. `bindings/prepare.py` stages the historical headers under the build directory and applies compatibility and safety fixes for compiler errors, dangling board pointers, index ranges and array bounds. The staging step leaves the source checkout untouched. This build includes the V2 king-capture evaluation fix. These adaptations can affect playing strength.

## Build

Run `npm run build` to bundle the React UI and worker with esbuild. This uses the four prebuilt pairs of `.mjs` and `.wasm` files in `dist/`. Publish the contents of `dist/` together. Serve the module as JavaScript and the WASM as `application/wasm` over HTTP or HTTPS.

To rebuild the C++ modules, put the matching [ACE](https://github.com/arnav-mehra/ACE) release `v4.1.0` checkout beside this repository so the two folders are named `ACE` and `ACE-Web`. The build uses the V4 CMake targets, model files and SIMD paths directly. V1–V3 come from the same checkout. The old browser port under `cpp/` and `bindings/SampleBindings.cpp` stays excluded.

Install Python 3, CMake 3.20+, Ninja and the Emscripten SDK (tested with 7.0.5). Activate the SDK in your shell before running the following commands.

```sh
npm run build:engine
npm run build
npm test
```

For a different location, configure once with `emcmake cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DV4_DIR=/absolute/path/to/V4`, then run the same three commands above.

## Verification

- `npm test` loads all four compiled modules in Node and checks move generation, search, legal moves, castling, en passant, underpromotions and game endings.
- `npm run test:browser` tests the built site in Chromium, including version switching, both colors, search cancellation, undo, checkmate, rematches, the guide and a mobile viewport. Set `CHROME_PATH` to a local Chromium executable or install the matching browser with `npx playwright-core install chromium`.
- `npm run test:native` compares 1,000 static scores and 200 depth-5 best moves against V4's native `build/release/tune_probe`. Set `V4_DIR` if the checkout is elsewhere.
- To inspect SIMD instructions, run `wasm-dis dist/ace.wasm -o build/ace.wat` using the SDK's Binaryen tools. Look for `i8x16.bitmask`, `f32x4.mul` and `f32x4.add`.
