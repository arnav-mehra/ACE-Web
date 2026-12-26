#pragma once

// V3's aspiration loop with a cooperative deadline in place of std::async.
template<class Color>
MoveScore Search::search(Board& b, Context& ctx, U16 depth, double time_left, double increment) {
    const auto start = Clock::now();
    const auto budget = std::chrono::duration<double>(time_left / 20 + increment * 0.8 - 0.1);
    deadline = start + std::chrono::duration_cast<Clock::duration>(budget);
    checks = 0;
    in_null_search = false;
    stop_search = false;
    MoveScore best{};
    try {
        best = nega_max<Color>(b, ctx, 1, -INFINITY, INFINITY);
        int margin = 300;
        for (int d = 2; d <= depth && Clock::now() - start < budget * .67;) {
            if (best.score == INFINITY || best.score == -INFINITY) break;
            const int low = std::max(-INFINITY, best.score - margin);
            const int high = std::min(INFINITY, best.score + margin);
            best = nega_max<Color>(b, ctx, d, low, high);
            if (best.score <= low || best.score >= high) {
                margin = std::min(2 * INFINITY, margin * 8);
            } else {
                margin = 300 / ++d;
            }
        }
    } catch (const Timeout&) {}
    return best;
}
