import React from 'react';

/**
 * Exact asymmetrical 6-arm asterisk star extracted from official TEAM3 artwork
 * (with background box removed). Uses currentColor so it adapts seamlessly
 * between card backs, fronts, difficulty buttons, and inline text.
 */
const OFFICIAL_STAR_PATH =
  'm 146.75276,160.93778 1.26,-9.57 19.62,3.72 -6.92,-18.96 14.22,-5.31 -0.99,20.5 13.77,-17.39 10.41,13.05 -22.16,8.97 19.96,10.64 -9.03,11.37 -14.08,-17.09 2.06,25.43 -15,-1.02 c 0.62,-3.61 6.86,-24.59 6.86,-24.59 l -20.86,5.35 z';

function SingleTeam3Star({ size = 24 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="144.8 129.8 54.4 57.5"
      aria-hidden="true"
      className="team3-star-svg"
    >
      <path d={OFFICIAL_STAR_PATH} fill="currentColor" />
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
        <SingleTeam3Star key={i} size={size} />
      ))}
    </span>
  );
}
