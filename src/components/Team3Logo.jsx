import React from 'react';

/**
 * Exact vector-traced TEAM3 wordmark from the official high-resolution cover art.
 */
export default function Team3Logo({ className = '', ariaHidden = false }) {
  return (
    <svg
      viewBox="0 0 396 216"
      className={className}
      aria-hidden={ariaHidden || undefined}
      role={ariaHidden ? undefined : 'img'}
      aria-label={ariaHidden ? undefined : 'TEAM3'}
    >
      {/* Faceted white "3" */}
      <path
        fill="#FFFFFF"
        d="M321 0L373 33L377 45L381 77L370 93L388 112L396 166L360 200L299 183L287 141L287 137L312 131L321 155L349 163L362 151L358 122L344 111L315 113L311 93L313 88L344 84L350 75L347 54L324 40L315 46L320 71L293 73L282 41L282 35Z"
      />
      {/* Interlocked dark charcoal "TEAM" (evenodd cuts out the A counter) */}
      <path
        fill="#11161C"
        fillRule="evenodd"
        d="M273 31L286 52L292 73L299 73L311 92L315 114L324 113L339 139L317 142L313 131L303 133L278 89L284 122L282 125L261 127L227 99L264 145L264 148L244 151L281 181L242 186L216 162L186 164L197 193L169 197L140 92L161 85L220 131L177 70L209 57L257 99L244 43Z M116 43L130 95L74 97L90 199L42 216L43 101L3 127L0 89Z M134 103L137 118L106 121L108 133L125 129L128 138L129 144L114 152L116 161L120 164L147 142L154 165L104 200L81 106Z M166 116L179 149L198 147Z"
      />
    </svg>
  );
}
