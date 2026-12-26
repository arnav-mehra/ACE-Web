import loadEngine from './ace.mjs';

// Each game has its own worker. No WASM state or search runs on the UI thread.
async function start({ moves, version }) {
    // V4 referees every game. Only fetch a legacy search module if selected.
    const [engine, classic] = await Promise.all([
        loadEngine(),
        version === 4 ? null : import(new URL('./ace-v' + version + '.mjs', import.meta.url))
            .then(module => module.default()),
    ]);
    // Replaying through the engine also reconstructs castling, en passant and draw history.
    for (const move of moves) {
        if (!engine.play(move)) throw new Error('Cannot replay ' + move);
    }
    let state = engine.snapshot();
    self.postMessage({ state });

    function search(ms) {
        if (!classic) return engine.bestMove(ms, 40);
        const candidate = version === 3
            ? classic.bestMove(moves.join(' '), ms)
            : classic.bestMove(state.pieces, state.white, state.rights, ms);
        // Older engines can return no move or overlook a rule such as king adjacency.
        // Use the same deterministic legal fallback as the rating matches.
        return state.legal.includes(candidate) ? candidate : [...state.legal].sort()[0];
    }

    self.onmessage = ({ data }) => {
        if (state.end) return;
        try {
            const move = data.type === 'search' ? search(data.ms) : data.move;
            if (!state.legal.includes(move) || !engine.play(move)) throw new Error('Illegal move');
            moves.push(move);
            state = engine.snapshot();
            self.postMessage({ state, move });
        } catch (error) {
            self.postMessage({ error: 'The engine stopped. Start a new game to retry.' });
            console.error(error);
        }
    };
}

self.onmessage = ({ data }) => {
    start(data).catch(error => {
        self.postMessage({ error: 'Could not load ACE. Check your connection and WebAssembly SIMD support.' });
        console.error(error);
    });
};
