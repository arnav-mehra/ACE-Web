import React, { useRef } from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faCode, faInfoCircle, faTimes } from '@fortawesome/free-solid-svg-icons';

export default function EngineGuide({ opponent }) {
    const dialog = useRef(null);
    return (
        <>
            <button className="about" onClick={() => dialog.current.showModal()} aria-haspopup="dialog">
                <FontAwesomeIcon icon={faInfoCircle} /> About ACE
            </button>
            <dialog key={opponent.version} className="guide" ref={dialog} aria-labelledby="guide-title"
                onClick={event => { if (event.target === dialog.current) dialog.current.close(); }}>
                <div className="guide-title">
                    <h2 id="guide-title">Inside ACE {opponent.label}</h2>
                    <button aria-label="Close guide" onClick={() => dialog.current.close()}>
                        <FontAwesomeIcon icon={faTimes} />
                    </button>
                </div>
                <div className="guide-body">
                    <div className="edition">{opponent.year} · {opponent.name} · ≈{opponent.elo} Elo</div>
                    <p>{opponent.intro}</p>
                    <details>
                        <summary>How are the ratings estimated?</summary>
                        <p>We ran native versions on a Mac against engines with published CCRL Blitz
                            ratings. Each version played both colors from the same starting positions
                            as its opponents, targeting 100 ms per move.</p>
                        <p>V1 and V2 each played 96 games, including 24 against each other.
                            V3 played 48. The small gap between V1 and V2 is uncertain.</p>
                        <p>V4.1 scored 375 wins, 280 draws and 345 losses against
                            Blunder and Weiss in 1,000 confirmation games. Its estimate was 2,509 Elo.</p>
                        <p>These are rough engine ratings rounded to the nearest 50. Human ratings
                            use different scales. Your device and time setting affect playing
                            strength, but the labels stay fixed.</p>
                    </details>
                    <h3>How ACE chooses a move</h3>
                    {opponent.version === 4 ? <NeuralGuide /> : (
                        <>
                            <p>{opponent.search}</p>
                            <h3>Playing a historical version</h3>
                            <p>{opponent.label} searches the position. V4.1 handles the rules and
                                checks every move. If the older engine returns an illegal move or
                                no move, the site plays the first legal move in alphabetical
                                coordinate order, just as in the rating matches.</p>
                        </>
                    )}
                    <h3>Built for the browser</h3>
                    <p>Arnav Mehra built ACE in C++. V4 and the web upgrade are AI-assisted.
                        Search runs locally in a Web Worker so the board stays responsive.
                        V4.1 uses WebAssembly SIMD to calculate several values in one instruction.</p>
                    <a href={opponent.source}
                        target="_blank" rel="noreferrer">
                        <FontAwesomeIcon icon={faCode} /> Explore the engine source ↗
                    </a>
                </div>
            </dialog>
        </>
    );
}

function NeuralGuide() {
    return (
        <>
            <details>
                <summary>Look deeper with each pass</summary>
                <p><b>Iterative deepening</b> starts with a shallow search, then tries the best
                    move first on the next pass. More time per move lets ACE look further ahead.</p>
                <p><b>Alpha-beta search</b> stops exploring a line once a reply makes it
                    worse than an available alternative. <b>Principal variation search</b> first
                    asks whether a challenger can beat the leader. <b>Aspiration windows</b> narrow
                    the search around the previous score and widen if the estimate misses.</p>
            </details>
            <details>
                <summary>Try promising moves first</summary>
                <p>A <b>transposition table</b> remembers positions reached through different
                    move orders, along with scores and promising moves.</p>
                <p>ACE remembers quiet moves that ruled out a line. The <b>killer heuristic</b>
                    keeps two at each depth. The <b>history heuristic</b> rewards moves that
                    work repeatedly, giving more credit for deeper searches.</p>
            </details>
            <details>
                <summary>Spend less time on unlikely lines</summary>
                <p>With <b>late move reductions</b>, ACE can shorten its search of quiet
                    moves by one half-move starting with the fourth legal move. From the twelfth
                    move it can trim another half-move if at least four remain. Promising moves
                    get a full-depth search.</p>
                <p><b>Null move pruning</b> gives the opponent a hypothetical free turn.
                    If the position still looks strong enough, ACE can skip the rest of that line.</p>
            </details>
            <details>
                <summary>Finish exchanges before scoring</summary>
                <p>Imagine a queen takes a pawn but a rook can take the queen next.
                    <b>Quiescence search</b> follows captures, promotions and replies to check
                    beyond the usual depth so ACE can see that recapture.</p>
                <p><b>Static exchange evaluation</b> estimates the material balance of trades
                    on one square. ACE delays losing captures and skips some of them in quiescence.</p>
            </details>
            <h3>The neural network <small>E447</small></h3>
            <div className="layers">
                <span><b>772</b>Inputs</span>→<span><b>64</b>Hidden</span>→<span><b>4</b>Hidden</span>→<span><b>1</b>Score</span>
            </div>
            <p>V4.1 builds on the weights from V4.0. To train it, ACE searched
                six half-moves deep to score 3,466,760 pairs of training positions.
                Epoch 447 gave the lowest error on a separate validation set.
                A score of 100 centipawns is worth about one pawn.</p>
            <details>
                <summary>What did V4.0 learn about the king?</summary>
                <p>In the earlier E208 model, moving a king from b1 or g1 to the center with lots of material left
                    cost about <b>111 centipawns</b> on average in matched positions.
                    With little material left, the same change gained about <b>31 centipawns</b>.
                    ACE learned when to bring the king out without an explicit game-phase input.</p>
                <a href="https://github.com/arnav-mehra/static-eval-nn/blob/main/V2/model_history/053-depth4-208/preferences.md"
                    target="_blank" rel="noreferrer">See the piece placement study ↗</a>
            </details>
            <details>
                <summary>How do 772 inputs become one score?</summary>
                <p>Each of the 12 piece and color combinations has 64 square indicators.
                    Four more inputs track castling rights. For Black to move, ACE flips
                    the ranks and swaps colors so the player to move always looks like White.</p>
                <p>The first hidden layer uses squared clipped ReLU, the second uses leaky
                    ReLU, and the output is linear. That adds up to 49,737 weights and biases.</p>
                <p>ACE keeps a running sum for each perspective. For a move like e2–e4,
                    it can subtract the pawn’s contribution on e2 and add it on e4,
                    reusing the work for unchanged pieces.</p>
            </details>
        </>
    );
}
