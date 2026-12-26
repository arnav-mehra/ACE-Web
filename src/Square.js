import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
    faChessPawn, faChessKnight, faChessBishop, faChessRook, faChessQueen, faChessKing,
} from '@fortawesome/free-solid-svg-icons';

const icons = {
    p: faChessPawn, n: faChessKnight, b: faChessBishop,
    r: faChessRook, q: faChessQueen, k: faChessKing,
};
export const names = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };

export function Piece({ piece }) {
    return <FontAwesomeIcon className={piece === piece.toUpperCase() ? 'white' : 'black'}
        icon={icons[piece.toLowerCase()]} />;
}

export default function Square({ square, piece, index, last, selected, target, check, disabled, onClick }) {
    const row = Math.floor(index / 8);
    const col = index % 8;
    const empty = piece === '.';
    const color = piece === piece.toUpperCase() ? 'white' : 'black';
    const label = empty ? 'empty' : color + ' ' + names[piece.toLowerCase()];
    const style = ['square', (row + col) % 2 && 'blue', last && 'last', selected && 'selected',
        target && (empty ? 'target' : 'capture'), check && 'check'].filter(Boolean).join(' ');
    return (
        <button className={style} data-square={square} aria-label={square + ', ' + label}
            disabled={disabled} onClick={onClick} aria-pressed={selected}>
            {col === 0 && <span className="rank">{square[1]}</span>}
            {row === 7 && <span className="file">{square[0]}</span>}
            {!empty && <Piece piece={piece} />}
        </button>
    );
}
