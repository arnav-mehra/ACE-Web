"""Stage compatible headers without modifying the historical engines."""
from pathlib import Path
import shutil
import sys

source, dest = map(Path, sys.argv[1:])
for version in ('V1', 'V2', 'V3'):
    for header in (source / version).rglob('*.h*'):
        if header.suffix not in ('.h', '.hpp'):
            continue
        target = dest / header.relative_to(source)
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(header, target)


def patch(name, old, new):
    path = dest / name
    contents = path.read_text()
    if old not in contents:
        raise ValueError(f'Unexpected historical source in {name}: {old}')
    path.write_text(contents.replace(old, new))


# Both originals store a pointer to a by-value constructor argument.
for v in ('V1', 'V2'):
    patch(f'{v}/search.h', 'Search(Board board', 'Search(Board& board')
    for method in ('alphaBetaNegaMax', 'quiesce'):
        path = dest / v / 'search.h'
        text = path.read_text()
        start = text.index('{', text.index('int16_t ' + method + '(')) + 1
        path.write_text(text[:start] + '\n            pollClock();' + text[start:])

# Keep the original square mapping, padding the possible index 64.
patch('V1/moveData.h', 'EvalTable[2][64]', 'EvalTable[2][65]')
patch('V1/search.h', 'uint8_t alphaIndex', 'int alphaIndex')
patch('V1/move.h', 'captureVal[c] - captureVal[p]', 'captureVal[c] - captureVal[p < 0 ? 0 : p]')
patch('V2/board.h', 'constexpr void', 'void')
patch('V2/search.h', 'int8_t i=', 'int i=')
patch('V2/search.h', 'int8_t alphaIndex', 'int16_t alphaIndex')
# Color is encoded in captured piece indices, promotion IDs run through 11.
patch('V2/move.h', 'captureVal[c]', 'captureVal[c % 6]')
patch('V2/move.h', 'quietVal[p+4]', 'quietVal[p >= 8 ? 11 - p : p + 4]')

# V3 normally runs each depth via std::async. Use the worker's own thread.
patch('V3/util/data.hpp', '#define MAX_NUM_MOVES 216', '#define MAX_NUM_MOVES 512')
# Replaying a full game can exceed the old 1,024-entry draw stack.
patch('V3/search/DrawTable.hpp', 'array<Entry, 1024>', 'array<Entry, 16384>')
patch('V3/util/data.hpp', '#define MAX_DEPTH 40', '#define MAX_DEPTH 41')
patch('V3/search/impl/nega_max.hpp', 'negamax_nodes++;', 'negamax_nodes++; pollClock();')
patch('V3/search/impl/quiesce.hpp', 'quiesce_nodes++;', 'quiesce_nodes++; pollClock();')
patch('V3/board/impl/interface.hpp', 'ml.print();\n            exit(1);', 'throw InvalidHistory{};')
shutil.copyfile(Path(__file__).with_name('timed_search.hpp'), dest / 'V3/search/impl/timed_search.hpp')
