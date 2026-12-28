import React, { useRef } from 'react';
import { PIECE_DEFS } from '../engine/pieces.js';
import Team3Logo from './Team3Logo.jsx';
import Team3Stars from './Team3Stars.jsx';

function formatPoints(pts, toSvg) {
  return pts.map((p) => toSvg(p).join(',')).join(' ');
}

export default function BlueprintCard({ puzzle, flipped, animClass, justFlipped = false, onToggleFlip, onAnimEnd }) {
  const tiltRef = useRef(null);
  const rafRef = useRef(null);

  if (!puzzle) return null;

  // Very subtle mouse-only tilt + calm satin reflection (matches no-flash card stock)
  const handlePointerMove = (e) => {
    if (e.pointerType !== 'mouse' || !tiltRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      if (!tiltRef.current) return;
      const rx = (0.5 - py) * 3.6; // whisper-subtle ±1.8deg
      const ry = (px - 0.5) * 3.6;
      // Whisper-soft, smooth glare drift on hover
      const gx = (0.5 - px) * 14; // -7% .. +7%
      const gy = (0.5 - py) * 12; // -6% .. +6%
      tiltRef.current.style.setProperty('--tilt-rx', `${rx.toFixed(2)}deg`);
      tiltRef.current.style.setProperty('--tilt-ry', `${ry.toFixed(2)}deg`);
      tiltRef.current.style.setProperty('--gx', `${gx.toFixed(2)}%`);
      tiltRef.current.style.setProperty('--gy', `${gy.toFixed(2)}%`);
      tiltRef.current.style.setProperty('--front-glare-alpha', '0.54');
      tiltRef.current.style.setProperty('--back-glare-alpha', '0.32');
    });
  };

  const handlePointerLeave = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (!tiltRef.current) return;
    tiltRef.current.style.setProperty('--tilt-rx', '0deg');
    tiltRef.current.style.setProperty('--tilt-ry', '0deg');
    tiltRef.current.style.setProperty('--gx', '-6%');
    tiltRef.current.style.setProperty('--gy', '-8%');
    tiltRef.current.style.setProperty('--front-glare-alpha', '0.45');
    tiltRef.current.style.setProperty('--back-glare-alpha', '0.2');
  };

  // Compute bounding box of the puzzle in world units (table at y = 0)
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = 0;
  for (const p of puzzle.pieces) {
    if (p.bbox.minX < minX) minX = p.bbox.minX;
    if (p.bbox.maxX > maxX) maxX = p.bbox.maxX;
    if (p.bbox.maxY > maxY) maxY = p.bbox.maxY;
  }

  const structW = Math.max(2.5, maxX - minX);
  const structH = Math.max(2.5, maxY);

  // Clean square matte-satin card matching official TEAM3 blueprint proportions (no grid!)
  const svgSize = 420;
  const padX = 50;
  const padTop = 54;
  const padBottom = 56;
  const availW = svgSize - padX * 2;
  const availH = svgSize - padTop - padBottom;
  const scale = Math.min(availW / structW, availH / structH, 58);

  const centerX = (minX + maxX) * 0.5;
  const groundY = svgSize - padBottom;

  const toSvg = ([wx, wy]) => [
    Number((svgSize * 0.5 + (wx - centerX) * scale).toFixed(2)),
    Number((groundY - wy * scale).toFixed(2)),
  ];

  // Clean crisp ground line below the blocks with slight gap matching real TEAM3 cards
  const lineY = groundY + 11;
  const groundLeft = 42;
  const groundRight = svgSize - 42;

  const pieceNames = puzzle.pieces
    .map((p) => PIECE_DEFS[p.id]?.name)
    .filter(Boolean)
    .join(', ');
  const orientLabel = puzzle.orientation === 'diag' ? 'diagonal' : 'standard';

  return (
    <div
      className={`blueprint-card-shell ${flipped ? 'is-flipped' : ''} ${justFlipped ? 'just-flipped' : ''} ${animClass}`}
      onClick={(e) => {
        // Don't leave pointer focus on the card so later Space/Arrow shortcuts don't flash a Tab ring
        if (e.detail > 0) e.currentTarget.blur();
        onToggleFlip();
      }}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget && onAnimEnd) onAnimEnd();
      }}
      role="button"
      tabIndex={0}
      aria-label={flipped ? 'Reveal blueprint card' : 'Hide blueprint card'}
      onKeyDown={(e) => {
        // Space is handled once by the global shortcut (reveal if hidden, new card if revealed)
        if (e.key === 'Enter') {
          e.preventDefault();
          e.stopPropagation();
          onToggleFlip();
        }
      }}
    >
      <div className="blueprint-card-tilt" ref={tiltRef}>
        <div className="blueprint-card-inner">
          {/* FRONT: OFFICIAL-STYLE TEAM3 BLUEPRINT CARD */}
          <div className="blueprint-card-face blueprint-card-front">
            <div className="card-front-stars">
              <Team3Stars count={puzzle.difficulty} size={20} />
            </div>

            <svg
              viewBox={`0 0 ${svgSize} ${svgSize}`}
              className="blueprint-svg"
              role="img"
              aria-label={`TEAM3 ${puzzle.difficulty}-star ${orientLabel} blueprint using ${pieceNames}`}
            >
              {/* Solid crisp blocks separated by razor-thin matte card seam (no grid, no outlines) */}
              {puzzle.pieces.map((piece, idx) => {
                const def = PIECE_DEFS[piece.id];
                const polyPts = formatPoints(piece.outline, toSvg);
                return (
                  <polygon
                    key={`${piece.id}-${idx}`}
                    points={polyPts}
                    fill={def.color}
                    stroke="#FBFBF9"
                    strokeWidth="2.1"
                    strokeLinejoin="miter"
                  />
                );
              })}

              {/* Clean flat black ground line matching official cards */}
              <line
                x1={groundLeft}
                y1={lineY}
                x2={groundRight}
                y2={lineY}
                stroke="#11161C"
                strokeWidth="3.2"
                strokeLinecap="butt"
              />
            </svg>

            <span className="card-glare" aria-hidden="true" />
          </div>

          {/* BACK: OFFICIAL-STYLE TEAM3 CARD BACK */}
          <div className="blueprint-card-face blueprint-card-back">
            <Team3Logo className="card-back-logo-svg" ariaHidden />
            <Team3Stars count={puzzle.difficulty} size={42} className="card-back-stars" />
            <span className="card-back-hint">Tap to reveal</span>
            <span className="card-glare" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
