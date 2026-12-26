#include <algorithm>
#include <array>
#include <chrono>
#include <cstdint>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <vector>
#ifdef __EMSCRIPTEN__
#include <emscripten/bind.h>
#endif

using Clock = std::chrono::steady_clock;
struct Timeout {};
static Clock::time_point deadline;
static unsigned checks;

static void pollClock() {
    if ((++checks & 255) == 0 && Clock::now() >= deadline) throw Timeout{};
}

#if ACE_VERSION == 3
#undef assert // V3 defines its own assertion overloads.
#undef INFINITY
struct InvalidHistory {};
#include "board/impl/index.hpp"
#include "move/impl/index.hpp"

static void initialize() { init(); }

static std::string bestMove(std::string fen, std::string moves, int ms) {
    Board board{};
    bool white;
    auto ctx = board.from_fen(fen, white);
    if (!moves.empty()) {
        try {
            play_moves(moves, board, ctx, white);
        } catch (const InvalidHistory&) {
            return "";
        }
    }
    const double remaining = 20.0 * (ms / 1000.0 + 0.1);
    auto result = white ? Search::search<White>(board, ctx, 40, remaining, 0)
                        : Search::search<Black>(board, ctx, 40, remaining, 0);
    return result.move.get_raw() ? result.move.to_string() : "";
}
#else
#include "MagicMoves.h"
#if ACE_VERSION == 1
#include "moveData.h"
#include "move.h"
#include "board.h"
#include "moveGen.h"
#else
#include "data.h"
#include "piece.h"
#include "move.h"
#include "board.h"
#include "interface.h"
#include "transposition.h"
#include "generation.h"
#include "moving.h"
#include "evaluation.h"
#endif
#include "search.h"

static void initialize() {
    initmagicmoves();
#if ACE_VERSION == 2
    init_tables();
#endif
}

static std::string squareName(int index) {
    return {char('a' + index % 8), char('8' - index / 8)};
}

static std::string bestMove(std::string pieces, bool white, unsigned rights, int ms) {
    if (pieces.size() != 64) return "";
    Board board{};
    board.setBoard(pieces.data());
#if ACE_VERSION == 1
    board.wRRookMoves = !(rights & 1);
    board.wLRookMoves = !(rights & 2);
    board.bRRookMoves = !(rights & 4);
    board.bLRookMoves = !(rights & 8);
    Search search(board);
#else
    board.turn = white;
    board.wRRookSqMoves = !(rights & 1);
    board.wLRookSqMoves = !(rights & 2);
    board.bRRookSqMoves = !(rights & 4);
    board.bLRookSqMoves = !(rights & 8);
    Search search(board, true, true);
#endif
    // Search successively deeper with the original fixed-depth entry point.
    // A timeout discards this local board and keeps the last finished answer.
    Move best(false);
    deadline = Clock::now() + std::chrono::milliseconds(ms);
    checks = 0;
    try {
        for (int depth = 1; depth <= 40; ++depth) {
#if ACE_VERSION == 1
            Move move = search.abNegaMaxCall(depth, white);
#else
            Move move = search.abNegaMaxCall(depth);
#endif
            if (move.fromSq == move.toSq) break;
            best = move;
            if (search.eval >= 10000 || Clock::now() >= deadline) break;
        }
    } catch (const Timeout&) {}
    if (best.fromSq == best.toSq) return "";
    std::string uci = squareName(best.fromSq) + squareName(best.toSq);
    if ((pieces[best.fromSq] == 'P' && best.toSq < 8) ||
        (pieces[best.fromSq] == 'p' && best.toSq >= 56)) {
#if ACE_VERSION == 1
        uci += best.piece < 0 ? " nbrq"[-best.piece] : 'q';
#else
        uci += best.piece >= 8 ? "nbrq"[best.piece - 8] : 'q';
#endif
    }
    return uci;
}
#endif

#ifdef __EMSCRIPTEN__
EMSCRIPTEN_BINDINGS(classic) {
    initialize();
#if ACE_VERSION == 3
    emscripten::function("bestMove", +[](std::string moves, int ms) {
        return bestMove("startpos", moves, ms);
    });
#else
    emscripten::function("bestMove", &bestMove);
#endif
}
#else
int main() {
    initialize();
    std::string line;
    while (std::getline(std::cin, line)) {
#if ACE_VERSION == 3
        const auto split = line.find('|');
        auto move = bestMove(line.substr(0, split), line.substr(split + 1), 100);
#else
        std::istringstream in(line);
        std::string layout, side, castle, pieces;
        in >> layout >> side >> castle;
        for (char c : layout) {
            if (c >= '1' && c <= '8') pieces.append(c - '0', '.');
            else if (c != '/') pieces += c;
        }
        unsigned mask = 0;
        for (int i = 0; i < 4; ++i)
            if (castle.find("KQkq"[i]) != std::string::npos) mask |= 1u << i;
        auto move = bestMove(pieces, side == "w", mask, 100);
#endif
        std::cout << (move.empty() ? "0000" : move) << std::endl;
    }
}
#endif
