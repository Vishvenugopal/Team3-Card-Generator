import React from 'react';

/**
 * Chunky 5-arm flared asterisk stars matching the official TEAM3 card backs.
 * Uses currentColor so it adapts seamlessly between card backs, fronts, and buttons.
 */
const STAR_ANGLES = [-7, 62, 134, 198, 266];
const STAR_TILTS = [-3, 5, -4];

function SingleTeam3Star({ size = 24, tilt = 0 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="team3-star-svg"
      style={{ transform: `rotate(${tilt}deg)` }}
    >
      <g fill="currentColor">
        {STAR_ANGLES.map((deg, i) => (
          <polygon
            key={i}
            points="14.5,2.5 25.5,2.5 21.8,20.5 18.2,20.5"
            transform={`rotate(${deg} 20 20)`}
          />
        ))}
        <circle cx="20" cy="20" r="3.6" />
      </g>
    </svg>
  );
}

export default function Team3Stars({ count, size = 24, className = '', ariaHidden = false }) {
  return (
    <span
      className={`card-stars ${className}`}
      aria-hidden={ariaHidden || undefined}
      aria-label={ariaHidden ? undefined : `${count} star difficulty`}
    >
      {Array.from({ length: count }).map((_, i) => (
        <SingleTeam3Star
          key={i}
          size={size}
          tilt={STAR_TILTS[i % STAR_TILTS.length]}
        />
      ))}
    </span>
  );
}
