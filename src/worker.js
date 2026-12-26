import loadEngine from './ace.mjs';

// Each game has its own worker. No WASM state or search runs on the UI thread.
async function start(moves) {
    const engine = await loadEngine();
    // Replaying through the engine also reconstructs castling, en passant and draw history.
    for (const move of moves) {
        if (!engine.play(move)) throw new Error('Cannot replay ' + move);
    }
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

self.onmessage = ({ data }) => {
    start(data.moves).catch(error => {
        self.postMessage({ error: 'Could not load ACE. Check your connection and WebAssembly SIMD support.' });
        console.error(error);
    });
};
