import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import loadEngine from '../dist/mychess.mjs';

const root = process.env.V4_DIR || '../my-chess/V4';
const csv = readFileSync(root + '/bench/paired/positions.csv', 'utf8');
const fens = csv.trim().split(/\r?\n/).slice(1).map(line => line.split(',')[3]);
assert.equal(fens.length, 1000);
const engine = await loadEngine();
for (const [depth, positions] of [[0, fens], [5, fens.slice(0, 200)]]) {
    const output = execFileSync(root + '/build/release/tune_probe', [String(depth)], {
        input: positions.join('\n') + '\n', encoding: 'utf8',
    });
    const native = output.trim().split('\n').slice(1);
    assert.equal(native.length, positions.length);
    for (const [i, fen] of positions.entries()) {
        assert(engine.setPosition(fen), fen);
        const [, score, move] = native[i].split(',');
        if (depth) assert.equal(engine.bestMove(10000, depth), move, fen);
        else assert.equal(engine.evaluate(), Number(score), fen);
    }
    console.log(positions.length, 'positions matched native V4 at depth', depth);
}
