import assert from 'node:assert/strict';
import test from 'node:test';
import loadEngine from '../dist/ace.mjs';

const engine = await loadEngine();
function position(fen = 'startpos') {
    assert(engine.setPosition(fen));
    return engine.snapshot();
}
function play(...moves) {
    for (const move of moves) {
        assert(engine.snapshot().legal.includes(move), move);
        assert(engine.play(move), move);
    }
    return engine.snapshot();
}

test('V4 search leaves the game intact and returns a legal move', () => {
    const initial = position();
    assert.equal(initial.legal.length, 20);
    assert.equal(engine.evaluate(), 14); // V4.1 E447 starting score in centipawns
    assert(!engine.play('e2e5'));
    const reply = engine.bestMove(100, 40);
    assert.deepEqual(engine.snapshot(), initial);
    assert.equal(play(reply).white, false);
});

test('pinned moves are excluded and castling rights survive board queries', () => {
    const pinned = position('4r1k1/8/8/8/8/8/4R3/4K3 w - - 0 1');
    assert(!pinned.legal.includes('e2d2'));
    assert(!engine.play('e2d2'));
    assert.deepEqual(engine.snapshot(), pinned);
    position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    const moved = play('h1h2', 'h8h7', 'h2h1', 'h7h8');
    assert(!moved.legal.includes('e1g1'));
    assert.equal(play('e1c1').pieces.slice(56), '..KR...R');
});

test('en passant and all promotion choices', () => {
    position();
    const result = play('e2e4', 'a7a5', 'e4e5', 'd7d5', 'e5d6');
    assert.equal(result.pieces[19], 'P');
    assert.equal(result.pieces[27], '.');
    for (const piece of 'qrbn') {
        position('4k3/P7/8/8/8/8/8/4K3 w - - 0 1');
        assert.equal(play('a7a8' + piece).pieces[0], piece.toUpperCase());
    }
});

test('mate, stalemate, dead positions, 50 moves and threefold repetition', () => {
    position();
    const mate = play('f2f3', 'e7e5', 'g2g4', 'd8h4');
    assert(mate.checked);
    assert.equal(mate.end, 'checkmate');
    assert.equal(position('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1').end, 'stalemate');
    assert.equal(position('7k/8/6K1/8/8/8/8/8 b - - 0 1').end, 'dead');
    position('7k/8/6K1/8/8/8/8/R7 w - - 99 51');
    assert.equal(play('a1b1').end, 'fifty');
    position();
    const cycle = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
    assert.equal(play(...cycle).end, '');
    assert.equal(play(...cycle).end, 'repetition');
    assert.equal(position().end, '');
});

test('the four castling bits survive querying and reflect rook moves', () => {
    assert.equal(position('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1').rights, 15);
    assert.equal(play('h1h2', 'a8a7').rights, 6);
});

for (const version of [1, 2, 3]) {
    test('V' + version + ' searches both sides before any worker fallback', async () => {
        const load = (await import('../dist/ace-v' + version + '.mjs')).default;
        const bot = await load();
        position();
        const moves = [];
        for (let ply = 0; ply < 4; ++ply) {
            const state = engine.snapshot();
            const move = version === 3
                ? bot.bestMove(moves.join(' '), 50)
                : bot.bestMove(state.pieces, state.white, state.rights, 50);
            assert(state.legal.includes(move), 'V' + version + ' returned ' + move);
            moves.push(move);
            play(move);
        }
    });
}
