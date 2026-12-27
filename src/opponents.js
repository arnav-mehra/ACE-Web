// Local native estimates rounded to 50 Elo. See README for match results.
const release = 'v4.1.0';
export const opponents = [
    {
        version: 1, year: 2021, name: 'Original', elo: 1200,
        intro: 'The original ACE represents the board with 64-bit numbers called bitboards. It scores material and piece placement, switching to a different set of square values in the endgame.',
        search: 'Alpha-beta search looks for the strongest reply to each move. It explores promising captures first and follows exchanges beyond the usual depth with quiescence search.',
    },
    {
        version: 2, year: 2021, name: 'PeSTO', elo: 1250,
        intro: 'V2 keeps a separate bitboard for each piece type and color. It uses PeSTO to blend middlegame and endgame scores as pieces come off the board.',
        search: 'V2 orders captures by the value of the target and the attacker. It searches deeper with alpha-beta and follows captures at the end of each line. V1 and V2 both use a timer around their original fixed-depth searches.',
    },
    {
        version: 3, year: 2023, name: 'Classical', elo: 1650,
        intro: 'The 2023 rewrite keeps PeSTO and adds a timed search. V3 searches a little deeper on each pass and uses the previous score to narrow the range of scores it needs to check.',
        search: 'The killer and history heuristics prioritize moves that ruled out earlier lines. Null move pruning tests whether a position is strong enough to skip further analysis even after giving the opponent a free turn.',
    },
    {
        version: 4, year: 2026, name: 'Neural · E447', elo: 2500,
        intro: 'ACE looks ahead at possible moves and replies. A small neural network scores the positions it reaches. Even the opening moves are calculated live.',
    },
].map(bot => ({
    ...bot,
    label: bot.version === 4 ? 'V4.1' : 'V' + bot.version,
    source: `https://github.com/arnav-mehra/ACE/tree/${release}/V${bot.version}`,
}));
