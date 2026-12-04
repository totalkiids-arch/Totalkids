/**
 * Sello «Sellado con cera de abeja» sobre la foto de los muebles de madera:
 * abeja al centro y el texto en círculo, con los colores de la marca.
 */
export function BeeswaxSeal({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="Sellado con cera de abeja"
      className={`drop-shadow-[0_2px_0_var(--color-brand-yellow-deep)] ${className}`}
    >
      <defs>
        {/* Arco de arriba (texto por fuera) y de abajo (texto derecho, por dentro). */}
        <path id="beeswax-top" d="M19 60 A41 41 0 0 1 101 60" />
        <path id="beeswax-bottom" d="M12 60 A48 48 0 0 0 108 60" />
      </defs>
      <circle cx="60" cy="60" r="58" fill="var(--color-brand-yellow)" />
      <circle cx="60" cy="60" r="52" fill="var(--color-brand-navy)" />
      <circle
        cx="60"
        cy="60"
        r="31"
        fill="none"
        stroke="var(--color-brand-yellow)"
        strokeWidth="1.5"
        strokeDasharray="2 3"
      />
      <g fill="var(--color-brand-yellow)" fontSize="11" fontWeight="800" letterSpacing="1.2">
        <text>
          <textPath href="#beeswax-top" startOffset="50%" textAnchor="middle">
            SELLADO CON
          </textPath>
        </text>
        <text>
          <textPath href="#beeswax-bottom" startOffset="50%" textAnchor="middle">
            CERA DE ABEJA
          </textPath>
        </text>
      </g>
      <circle cx="15" cy="60" r="2.5" fill="var(--color-brand-yellow)" />
      <circle cx="105" cy="60" r="2.5" fill="var(--color-brand-yellow)" />
      {/* Abeja: vuela en el sitio y bate las alas (sin movimiento si el usuario lo pide). */}
      <g transform="translate(60 61)">
        <g className="origin-center [transform-box:fill-box] motion-safe:animate-bee-hover">
          <g className="origin-bottom-right [transform-box:fill-box] motion-safe:animate-wing-left">
            <ellipse
              cx="-9"
              cy="-9"
              rx="9"
              ry="6"
              fill="#fff"
              opacity="0.9"
              transform="rotate(-25 -9 -9)"
            />
          </g>
          <g className="origin-bottom-left [transform-box:fill-box] motion-safe:animate-wing-right">
            <ellipse
              cx="9"
              cy="-9"
              rx="9"
              ry="6"
              fill="#fff"
              opacity="0.9"
              transform="rotate(25 9 -9)"
            />
          </g>
          <ellipse cx="0" cy="3" rx="9" ry="13" fill="var(--color-brand-yellow)" />
          <path
            d="M-8.6 -1h17.2M-9 5h18M-7.4 11h14.8"
            stroke="var(--color-brand-navy)"
            strokeWidth="3"
          />
          <circle cx="0" cy="-12" r="5" fill="var(--color-brand-yellow)" />
          <path
            d="M0 16l0 4"
            stroke="var(--color-brand-yellow)"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      </g>
    </svg>
  );
}
