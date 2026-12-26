import React, { useEffect, useRef, useState } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faChessKnight, faCode, faStopwatch, faUndo, faTrophy, faHandshake } from '@fortawesome/free-solid-svg-icons';
import { opponents } from './opponents.js';
import EngineGuide from './EngineGuide.js';
import Square, { Piece, names } from './Square.js';

const files = 'abcdefgh';
const squares = Array.from({ length: 64 }, (_, i) => files[i % 8] + (8 - Math.floor(i / 8)));
const initial = 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR';
const draws = {
    repetition: 'Threefold repetition', fifty: '50-move rule',
    stalemate: 'Stalemate', dead: 'Dead position',
};

function gameResult(game, white) {
    if (!game?.end) return null;
    if (game.end !== 'checkmate') return { title: 'Draw', reason: draws[game.end], score: '½–½' };
    return {
        title: game.white === white ? 'ACE wins' : 'You win',
        reason: 'Checkmate',
        score: game.white ? '0–1' : '1–0',
    };
}

function MoveList({ moves }) {
    const list = useRef(null);
    useEffect(() => { list.current.scrollTop = list.current.scrollHeight; }, [moves]);
    return (
        <div className="moves" ref={list}>
            <table aria-label="Moves">
                <thead><tr><th>#</th><th>White</th><th>Black</th></tr></thead>
                <tbody>
                    {moves.map((move, i) => i % 2 === 0 && (
                        <tr key={i}><td>{i / 2 + 1}</td><td>{move}</td><td>{moves[i + 1]}</td></tr>
                    ))}
                </tbody>
            </table>
            {!moves.length && <p>Moves will appear here</p>}
        </div>
    );
}

export default function App() {
    const worker = useRef(null);
    const [opponent, setOpponent] = useState(opponents[3]);
    const [game, setGame] = useState(null);
    const [moves, setMoves] = useState([]);
    const [white, setWhite] = useState(true);
    const [busy, setBusy] = useState(true);
    const [error, setError] = useState('');
    const [selected, select] = useState(null);
    const [promotions, setPromotions] = useState([]);
    const [viewBoard, setViewBoard] = useState(false);
    const result = gameResult(game, white);
    const moveTime = useRef(500);
    const canPlay = game && !game.end && !busy && !error && game.white === white;
    const board = game?.pieces ?? initial;
    const last = moves.at(-1) || '';

    // White played the even indices, Black the odd ones.
    const playerJustMoved = (moves.length % 2 === 1) === white;
    const lastPlayerMove = moves.length - (playerJustMoved ? 1 : 2);
    const canUndo = game && lastPlayerMove >= 0 && (!busy || game.white !== white);

    function start(asWhite, history = [], nextOpponent = opponent) {
        worker.current?.terminate();
        worker.current = null;
        setOpponent(nextOpponent);
        setGame(null);
        setViewBoard(false);
        setWhite(asWhite);
        setMoves(history);
        setError('');
        select(null);
        setPromotions([]);
        setBusy(true);

        try {
            const next = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
            worker.current = next;
            next.onerror = () => {
                if (worker.current === next) setError('Engine unavailable. Check WebAssembly SIMD support and retry.');
            };
            next.onmessage = ({ data }) => {
                if (worker.current !== next) return;
                if (data.error) return setError(data.error);
                const { state, move } = data;
                setGame(state);
                if (move) setMoves(previous => [...previous, move]);
                if (!state.end && state.white !== asWhite) {
                    next.postMessage({ type: 'search', ms: moveTime.current });
                } else {
                    setBusy(false);
                }
            };
            next.postMessage({ type: 'start', moves: history, version: nextOpponent.version });
        } catch {
            setError('Could not start the chess worker. Start a new game to retry.');
        }
    }

    useEffect(() => {
        start(true);
        return () => worker.current?.terminate();
    }, []);

    function play(move) {
        setBusy(true);
        select(null);
        setPromotions([]);
        worker.current.postMessage({ type: 'move', move });
    }

    const choices = selected ? game.legal.filter(move => move.startsWith(selected)) : [];
    function click(square) {
        if (!canPlay || promotions.length) return;
        const possible = choices.filter(move => move.slice(2, 4) === square);
        if (possible.length > 1) return setPromotions(possible);
        if (possible.length === 1) return play(possible[0]);
        select(square !== selected && game.legal.some(move => move.startsWith(square)) ? square : null);
    }

    function status() {
        if (error) return error;
        if (!game) return 'Loading engine…';
        if (result) return result.title + ' · ' + result.reason;
        if (promotions.length) return 'Choose a piece';
        if (busy) return 'ACE is thinking…';
        return game.checked ? 'Check · Your move' : 'Your move';
    }

    return (
        <main>
            <header>
                <h1><FontAwesomeIcon icon={faChessKnight} /> ACE <span>- A Chess Engine</span></h1>
                <EngineGuide opponent={opponent} />
            </header>
            <div className="layout">
                <div className="board" aria-label="Chessboard" role="group">
                    {squares.map((_, i) => {
                        const index = white ? i : 63 - i;
                        const square = squares[index];
                        const piece = board[index];
                        return <Square key={square} index={i} square={square} piece={piece}
                            selected={square === selected} last={last.includes(square)}
                            target={choices.some(move => move.slice(2, 4) === square)}
                            check={game?.checked && piece === (game.white ? 'K' : 'k')}
                            disabled={!canPlay || !!promotions.length} onClick={() => click(square)} />;
                    })}
                    {!!promotions.length && (
                        <div className="promotion" role="dialog" aria-label="Promote pawn">
                            {promotions.map(move => <button key={move} aria-label={names[move[4]]}
                                onClick={() => play(move)}>
                                <Piece piece={white ? move[4].toUpperCase() : move[4]} />
                            </button>)}
                            <button onClick={() => setPromotions([])}>Cancel</button>
                        </div>
                    )}
                    {result && !viewBoard && (
                        <div className="result" role="group" aria-label="Game over">
                            <div className="result-card">
                                <FontAwesomeIcon icon={game.end === 'checkmate' ? faTrophy : faHandshake} />
                                <strong>{result.title}</strong>
                                <span>{result.reason} · {result.score}</span>
                                <div className="sides">
                                    <button onClick={() => setViewBoard(true)}>View board</button>
                                    <button onClick={() => start(white)}>Play again</button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
                <aside>
                    <section className="status" role="status">
                        <strong>{status()}</strong>
                        <span>Playing as {white ? 'White' : 'Black'}</span>
                    </section>
                    <section className="opponent" aria-label="Choose opponent">
                        <div><h2>Opponent</h2><span>Est. Elo · 100 ms</span></div>
                        <div className="versions">
                            {opponents.map(bot => (
                                <button key={bot.version} aria-pressed={opponent === bot}
                                    title={'ACE V' + bot.version + ' · ' + bot.name}
                                    disabled={busy && game?.white === white && !error}
                                    onClick={() => {
                                        if (bot !== opponent) start(white, game?.end ? [] : moves, bot);
                                    }}>
                                    V{bot.version}<span>≈{bot.elo}</span>
                                </button>
                            ))}
                        </div>
                    </section>
                    <MoveList moves={moves} />
                    <section className="controls">
                        <button className="undo" disabled={!canUndo}
                            title="Take back your last move and any reply from ACE"
                            onClick={() => start(white, moves.slice(0, lastPlayerMove))}>
                            <FontAwesomeIcon icon={faUndo} /> Undo move
                        </button>
                        <label><FontAwesomeIcon icon={faStopwatch} /> Engine time
                            <select defaultValue="500" onChange={event => { moveTime.current = Number(event.target.value); }}>
                                <option value="100">0.1 sec</option><option value="500">0.5 sec</option>
                                <option value="1000">1 sec</option><option value="3000">3 sec</option>
                            </select>
                        </label>
                        <h2>New game</h2>
                        <div className="sides">
                            <button onClick={() => start(true)}><Piece piece="K" /> White</button>
                            <button onClick={() => start(false)}><Piece piece="k" /> Black</button>
                        </div>
                    </section>
                </aside>
            </div>
            <footer>
                <span>ACE V{opponent.version} · {opponent.name}</span>
                <a href={'https://github.com/arnav-mehra/my-chess/tree/main/V' + opponent.version} target="_blank" rel="noreferrer">
                    <FontAwesomeIcon icon={faCode} /> Arnav Mehra
                </a>
            </footer>
        </main>
    );
}
