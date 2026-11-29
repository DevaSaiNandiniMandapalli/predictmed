/**
 * Decorative cardio-renal hero figure: a glossy anatomical heart with a
 * connector-node web and a soft halo. Purely presentational (aria-hidden);
 * it carries no measurement or diagnosis.
 */
export function HeartVisual({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 400 440" role="presentation" aria-hidden="true" className={`heart-art ${className}`}>
      <defs>
        <radialGradient id="heart-body" cx="38%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#ff9fae" />
          <stop offset="34%" stopColor="#f0536f" />
          <stop offset="66%" stopColor="#cf2450" />
          <stop offset="100%" stopColor="#8f0f38" />
        </radialGradient>
        <radialGradient id="heart-shade" cx="70%" cy="78%" r="70%">
          <stop offset="0%" stopColor="#4c0620" stopOpacity="0.55" />
          <stop offset="70%" stopColor="#4c0620" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="heart-vessel" x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#232f6b" />
          <stop offset="45%" stopColor="#4b5cb4" />
          <stop offset="100%" stopColor="#a7b6ff" />
        </linearGradient>
        <linearGradient id="heart-rim" x1="0%" y1="0%" x2="100%" y2="60%">
          <stop offset="0%" stopColor="#ffd7e4" stopOpacity="0" />
          <stop offset="60%" stopColor="#ffd7e4" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#c9b6ff" stopOpacity="0.6" />
        </linearGradient>
        <radialGradient id="heart-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8fb0ff" stopOpacity="0.55" />
          <stop offset="60%" stopColor="#6f8cf5" stopOpacity="0.16" />
          <stop offset="100%" stopColor="#6f8cf5" stopOpacity="0" />
        </radialGradient>
        <filter id="heart-soft" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        <clipPath id="heart-clip">
          <path d="M118 146 C108 104 132 68 174 74 C190 76 202 84 210 94 C214 74 228 66 244 70 C264 74 276 86 288 96 C316 84 340 108 344 146 C348 190 334 244 312 288 C290 332 254 374 222 400 C212 408 200 404 194 392 C170 348 140 302 122 252 C106 206 104 176 118 146 Z" />
        </clipPath>
      </defs>

      <ellipse cx="212" cy="232" rx="196" ry="200" fill="url(#heart-halo)" />

      {/* Connector web: thin lines terminating in small luminous nodes. */}
      <g stroke="#ffffff" strokeOpacity="0.32" strokeWidth="1">
        <line x1="44" y1="86" x2="140" y2="146" />
        <line x1="368" y1="96" x2="316" y2="140" />
        <line x1="384" y1="250" x2="342" y2="238" />
        <line x1="300" y1="416" x2="252" y2="368" />
        <line x1="70" y1="352" x2="126" y2="286" />
        <line x1="30" y1="208" x2="104" y2="206" />
      </g>
      <g fill="#ffffff">
        {[
          [44, 86],
          [368, 96],
          [384, 250],
          [300, 416],
          [70, 352],
          [30, 208],
        ].map(([cx, cy], index) => (
          <circle
            key={`${cx}-${cy}`}
            cx={cx}
            cy={cy}
            r="4"
            className="heart-node"
            style={{ animationDelay: `${index * 420}ms` }}
          />
        ))}
      </g>

      {/* Vessels sit behind the organ so their bases are hidden by the body. */}
      <g fill="none" strokeLinecap="round">
        <g stroke="url(#heart-vessel)">
          <path d="M236 104 C230 66 240 36 266 24 C296 10 324 24 332 54 C336 74 332 94 324 120" strokeWidth="22" />
          <path d="M210 98 C194 68 170 48 150 44 C132 40 122 52 126 68" strokeWidth="16" />
          <path d="M160 48 C157 28 166 14 180 6" strokeWidth="10" />
          <path d="M284 18 C294 8 308 6 318 12" strokeWidth="8" />
          <path d="M328 76 C348 72 360 80 362 94" strokeWidth="8" />
        </g>
        {/* Specular threads keep the vessels legible against the indigo panel. */}
        <g stroke="#cfd9ff" strokeOpacity="0.5" strokeWidth="2.2">
          <path d="M248 96 C244 64 252 40 272 30 C294 18 314 28 320 50" />
          <path d="M209 92 C195 68 174 52 156 48" />
        </g>
      </g>

      <g className="heart-body">
        <path
          d="M118 146 C108 104 132 68 174 74 C190 76 202 84 210 94 C214 74 228 66 244 70 C264 74 276 86 288 96 C316 84 340 108 344 146 C348 190 334 244 312 288 C290 332 254 374 222 400 C212 408 200 404 194 392 C170 348 140 302 122 252 C106 206 104 176 118 146 Z"
          fill="url(#heart-body)"
        />

        <g clipPath="url(#heart-clip)">
          {/* Organic shading: darker toward the apex, warm magenta at the crown. */}
          <path
            d="M118 146 C108 104 132 68 174 74 C190 76 202 84 210 94 C214 74 228 66 244 70 C264 74 276 86 288 96 C316 84 340 108 344 146 C348 190 334 244 312 288 C290 332 254 374 222 400 C212 408 200 404 194 392 C170 348 140 302 122 252 C106 206 104 176 118 146 Z"
            fill="url(#heart-shade)"
          />
          <g filter="url(#heart-soft)">
            <ellipse cx="252" cy="176" rx="44" ry="60" fill="#ffffff" fillOpacity="0.34" transform="rotate(-24 252 176)" />
            <ellipse cx="206" cy="292" rx="30" ry="22" fill="#ffd9e4" fillOpacity="0.22" transform="rotate(-12 206 292)" />
            <ellipse cx="300" cy="252" rx="16" ry="46" fill="#ff9db4" fillOpacity="0.28" transform="rotate(18 300 252)" />
            <ellipse cx="168" cy="196" rx="22" ry="34" fill="#7a0a30" fillOpacity="0.35" transform="rotate(10 168 196)" />
          </g>
          <path
            d="M140 150 C150 132 168 120 190 118"
            fill="none"
            stroke="#ffffff"
            strokeOpacity="0.5"
            strokeWidth="5"
            strokeLinecap="round"
            filter="url(#heart-soft)"
          />
          <path
            d="M326 128 C344 168 344 222 324 272 C306 318 268 364 240 390"
            fill="none"
            stroke="url(#heart-rim)"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
