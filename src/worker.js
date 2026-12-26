import loadEngine from './mychess.mjs';

// Each game has its own worker. No WASM state or search runs on the UI thread.
async function start() {
    const engine = await loadEngine();
    let state = engine.snapshot();
    self.postMessage({ state });

    self.onmessage = ({ data }) => {
        if (state.end) return;
        try {
            const move = data.type === 'search' ? engine.bestMove(data.ms, 40) : data.move;
            if (!state.legal.includes(move) || !engine.play(move)) throw new Error('Illegal move');
            state = engine.snapshot();
            self.postMessage({ state, move });
        } catch (error) {
            self.postMessage({ error: 'The engine stopped. Start a new game to retry.' });
            console.error(error);
        }
    };
}

start().catch(error => {
    self.postMessage({ error: 'Could not load V4. Check your connection and WebAssembly SIMD support.' });
    console.error(error);
});
