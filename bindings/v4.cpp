#include "engine.hpp"
#include <emscripten/bind.h>

namespace {
using emscripten::val;
Engine engine;

// Engine::moves() generates pseudo-legal moves. Check king safety on a copy
// so asking for UI highlights never touches the live game's repetition history.
template<class Color>
val state() {
    auto board = engine.board();
    auto ctx = engine.context();
    auto moves = engine.moves();
    auto legal = val::array();
    int count = 0;
    for (auto move : moves.view()) {
        board.do_generated_move<Color>(move, ctx);
        if (!board.get_checks<Color>()) legal.set(count++, move.to_string());
        board.undo_move<Color>(move);
    }
    const bool checked = board.get_checks<Color>() != 0;
    const auto [repetitions, halfmoves] = board.draw_history().get_rule_stats();
    std::string end;
    if (!count) end = checked ? "checkmate" : "stalemate";
    else if (board.dead_position(ctx)) end = "dead";
    else if (repetitions >= 3) end = "repetition";
    else if (halfmoves >= 100) end = "fifty";

    std::string pieces;
    for (int sq = 0; sq < 64; ++sq) pieces += piece_to_char(board.get_board(sq));
    auto result = val::object();
    result.set("pieces", pieces);
    result.set("white", engine.white_to_move());
    result.set("rights", unsigned(ctx.rights));
    result.set("checked", checked);
    result.set("legal", end.empty() ? legal : val::array());
    result.set("end", end);
    return result;
}

val snapshot() {
    return engine.white_to_move() ? state<White>() : state<Black>();
}

std::string best_move(int milliseconds, int depth) {
    SearchLimits limits;
    limits.seconds = milliseconds / 1000.0;
    limits.depth = depth;
    auto move = engine.search(limits).move;
    return move.get_raw() ? move.to_string() : "";
}
}

EMSCRIPTEN_BINDINGS(ace) {
    emscripten::function("setPosition", +[](std::string fen) { return engine.set_position(fen); });
    emscripten::function("play", +[](std::string move) { return engine.play(move); });
    emscripten::function("snapshot", &snapshot);
    emscripten::function("bestMove", &best_move);
    emscripten::function("evaluate", +[]() { return engine.evaluate(); });
}
