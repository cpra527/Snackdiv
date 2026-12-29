import type { NavRoute } from '../types/library';

interface ClayIconProps {
  route: NavRoute;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_MAP = {
  sm: { box: 'h-11 w-11 rounded-[15px]', svg: 'h-5 w-5' },
  md: { box: 'h-16 w-16 rounded-[21px]', svg: 'h-8 w-8' },
  lg: { box: 'h-[72px] w-[72px] rounded-[24px]', svg: 'h-9 w-9' },
};

/**
 * Tactile blue claymorphic icon badge with symbolic looping vector animations.
 * Each route icon animates according to what it represents (sweeping compass,
 * stacking cubes, fanning layers, assembling blocks, turning book pages, etc.).
 */
export function ClayIcon({ route, size = 'md', className = '' }: ClayIconProps) {
  const { box, svg } = SIZE_MAP[size];

  return (
    <span
      aria-hidden="true"
      className={`clay-icon-tile relative inline-flex shrink-0 items-center justify-center ${box} ${className}`}
    >
      <span className="clay-icon-gloss pointer-events-none" />
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`clay-icon-svg relative z-10 ${svg}`}
      >
        {renderGlyph(route)}
      </svg>
    </span>
  );
}

function renderGlyph(route: NavRoute) {
  switch (route) {
    /* Components: three modular cubes levitating & docking in cascade */
    case 'components':
      return (
        <g>
          <path
            className="clay-part clay-cube-top"
            d="M18 5.5L26 9.8V16.2L18 20.5L10 16.2V9.8L18 5.5Z"
            fill="rgba(255,255,255,0.96)"
          />
          <path
            className="clay-part clay-cube-top"
            d="M18 14L26 9.8V16.2L18 20.5V14Z"
            fill="rgba(163,196,255,0.68)"
          />
          <path
            className="clay-part clay-cube-left"
            d="M10.5 18.8L16.8 22.2V28.6L10.5 32L4.2 28.6V22.2L10.5 18.8Z"
            fill="rgba(235,244,255,0.92)"
          />
          <path
            className="clay-part clay-cube-left"
            d="M10.5 25.4L16.8 22.2V28.6L10.5 32V25.4Z"
            fill="rgba(130,175,255,0.62)"
          />
          <path
            className="clay-part clay-cube-right"
            d="M25.5 18.8L31.8 22.2V28.6L25.5 32L19.2 28.6V22.2L25.5 18.8Z"
            fill="rgba(235,244,255,0.92)"
          />
          <path
            className="clay-part clay-cube-right"
            d="M25.5 25.4L31.8 22.2V28.6L25.5 32V25.4Z"
            fill="rgba(130,175,255,0.62)"
          />
        </g>
      );

    /* Patterns: stacked diamond planes fanning apart vertically */
    case 'patterns':
      return (
        <g>
          <path
            className="clay-part clay-layer-bot"
            d="M18 20.5L29.5 25.8L18 31L6.5 25.8L18 20.5Z"
            fill="rgba(168,202,255,0.68)"
          />
          <path
            className="clay-part clay-layer-mid"
            d="M18 13.5L29.5 18.8L18 24L6.5 18.8L18 13.5Z"
            fill="rgba(222,236,255,0.88)"
          />
          <path
            className="clay-part clay-layer-top"
            d="M18 6.5L29.5 11.8L18 17L6.5 11.8L18 6.5Z"
            fill="#FFFFFF"
          />
        </g>
      );

    /* Blocks & Sections: 4 grid tiles assembling rhythmically */
    case 'blocks':
      return (
        <g>
          <rect
            className="clay-part clay-block-1"
            x="6.5"
            y="6.5"
            width="10.2"
            height="10.2"
            rx="3.2"
            fill="#FFFFFF"
          />
          <rect
            className="clay-part clay-block-2"
            x="19.3"
            y="6.5"
            width="10.2"
            height="10.2"
            rx="3.2"
            fill="rgba(204,225,255,0.82)"
          />
          <rect
            className="clay-part clay-block-3"
            x="6.5"
            y="19.3"
            width="10.2"
            height="10.2"
            rx="3.2"
            fill="rgba(204,225,255,0.82)"
          />
          <rect
            className="clay-part clay-block-4"
            x="19.3"
            y="19.3"
            width="10.2"
            height="10.2"
            rx="3.2"
            fill="#FFFFFF"
          />
        </g>
      );

    /* Templates: page layout wireframe shimmering & gliding into place */
    case 'templates':
      return (
        <g>
          <rect
            className="clay-part clay-tpl-bar"
            x="6"
            y="6.5"
            width="24"
            height="6.4"
            rx="2.6"
            fill="#FFFFFF"
          />
          <rect
            className="clay-part clay-tpl-side"
            x="6"
            y="15.6"
            width="7.6"
            height="14"
            rx="2.6"
            fill="rgba(200,222,255,0.85)"
          />
          <rect
            className="clay-part clay-tpl-main"
            x="16.2"
            y="15.6"
            width="13.8"
            height="14"
            rx="2.6"
            fill="rgba(244,248,255,0.95)"
          />
        </g>
      );

    /* Icons & Illustrations: geometric trio gently orbiting & bobbing */
    case 'icons':
      return (
        <g>
          <path
            className="clay-part clay-shape-tri"
            d="M18 6L26 19.5H10L18 6Z"
            fill="#FFFFFF"
          />
          <circle
            className="clay-part clay-shape-circ"
            cx="11.2"
            cy="25.8"
            r="5.2"
            fill="rgba(186,214,255,0.92)"
          />
          <rect
            className="clay-part clay-shape-sq"
            x="19.6"
            y="20.6"
            width="10"
            height="10"
            rx="3"
            fill="rgba(240,246,255,0.95)"
          />
        </g>
      );

    /* Design Systems: palette tilting while swatches gleam in turn */
    case 'design-systems':
      return (
        <g className="clay-part clay-palette">
          <path
            d="M18 6C11.37 6 6 11.15 6 17.5C6 23.85 11.37 29 18 29C19.65 29 21 27.66 21 26C21 25.24 20.7 24.53 20.22 24C19.76 23.5 19.5 22.84 19.5 22.14C19.5 20.68 20.68 19.5 22.14 19.5H25C28.31 19.5 31 16.81 31 13.5C31 9.1 25.18 6 18 6Z"
            fill="rgba(255,255,255,0.94)"
          />
          <circle className="clay-swatch clay-swatch-1" cx="12.2" cy="14.5" r="2.1" fill="#1C34CA" />
          <circle className="clay-swatch clay-swatch-2" cx="17.5" cy="11.2" r="2.1" fill="#4A78FF" />
          <circle className="clay-swatch clay-swatch-3" cx="23.4" cy="13.2" r="2.1" fill="#7FB2FF" />
          <circle className="clay-swatch clay-swatch-4" cx="12.8" cy="21" r="2.1" fill="#2A4DF0" />
        </g>
      );

    /* Explore: magnetic compass needle sweeping & seeking */
    case 'explore':
      return (
        <g>
          <circle
            cx="18"
            cy="18"
            r="11.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            fill="rgba(255,255,255,0.14)"
          />
          <g className="clay-part clay-compass-needle">
            <path d="M22.8 13.2L19.6 19.6L13.2 22.8L16.4 16.4L22.8 13.2Z" fill="#FFFFFF" />
            <path d="M22.8 13.2L19.6 19.6L16.4 16.4L22.8 13.2Z" fill="#9FC3FF" />
            <circle cx="18" cy="18" r="1.4" fill="#1C34CA" />
          </g>
        </g>
      );

    /* Playground: code brackets breathing outward & slash pulsing */
    case 'playground':
      return (
        <g>
          <path
            className="clay-part clay-code-left"
            d="M13 11.5L7 18L13 24.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="clay-part clay-code-right"
            d="M23 11.5L29 18L23 24.5"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            className="clay-part clay-code-slash"
            d="M20.2 9.5L15.8 26.5"
            stroke="rgba(190,218,255,0.95)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        </g>
      );

    /* Documentation: open book with gently turning right page */
    case 'documentation':
      return (
        <g>
          <path
            d="M18 11.5C15.8 9.7 11.8 8.8 7 9V25.5C11.8 25.3 15.8 26.2 18 28V11.5Z"
            fill="rgba(220,235,255,0.9)"
          />
          <path
            className="clay-part clay-book-page"
            d="M18 11.5C20.2 9.7 24.2 8.8 29 9V25.5C24.2 25.3 20.2 26.2 18 28V11.5Z"
            fill="#FFFFFF"
          />
        </g>
      );

    /* My Workspace: user silhouette nodding with pulsing verification check */
    case 'workspace':
      return (
        <g>
          <circle cx="15" cy="12.5" r="4.5" fill="#FFFFFF" />
          <path
            d="M7.5 26.8C7.5 22.6 10.9 19.6 15 19.6C17.2 19.6 19.2 20.4 20.6 21.8"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            fill="none"
          />
          <path
            className="clay-part clay-check-pop"
            d="M21 24.2L23.5 26.7L28.5 21.2"
            stroke="#A8CBFF"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </g>
      );

    /* Projects: kanban cards gently gliding in columns */
    case 'projects':
      return (
        <g>
          <rect x="6.5" y="7" width="6.2" height="19" rx="2.4" fill="rgba(255,255,255,0.95)" className="clay-part clay-kanban-1" />
          <rect x="14.9" y="7" width="6.2" height="13" rx="2.4" fill="rgba(210,228,255,0.88)" className="clay-part clay-kanban-2" />
          <rect x="23.3" y="7" width="6.2" height="22" rx="2.4" fill="#FFFFFF" className="clay-part clay-kanban-3" />
        </g>
      );

    /* Collections: folder subtly breathing open */
    case 'collections':
      return (
        <g>
          <path d="M6.5 11.5C6.5 9.8 7.8 8.5 9.5 8.5H14.5L17 11.5H26.5C28.2 11.5 29.5 12.8 29.5 14.5V25C29.5 26.7 28.2 28 26.5 28H9.5C7.8 28 6.5 26.7 6.5 25V11.5Z" fill="rgba(182,212,255,0.82)" />
          <rect className="clay-part clay-folder-peek" x="9.5" y="13" width="17" height="11" rx="2.5" fill="#FFFFFF" />
          <rect x="6.5" y="16" width="23" height="12" rx="3.4" fill="rgba(244,248,255,0.94)" />
        </g>
      );

    /* Receipts: thermal slip gently feeding down */
    case 'receipts':
      return (
        <g className="clay-part clay-receipt-slip">
          <path
            d="M10 6.5H26V28.5L23.3 26.4L20.7 28.5L18 26.4L15.3 28.5L12.7 26.4L10 28.5V6.5Z"
            fill="#FFFFFF"
          />
          <rect x="13.2" y="11" width="9.6" height="2" rx="1" fill="#3462FF" />
          <rect x="13.2" y="15.5" width="7" height="2" rx="1" fill="#8CB4FF" />
          <rect x="13.2" y="20" width="8.5" height="2" rx="1" fill="#8CB4FF" />
        </g>
      );

    /* Community: floating speech bubble with pulsing typing dots */
    case 'community':
      return (
        <g className="clay-part clay-chat-bob">
          <path
            d="M7 10.5C7 8.8 8.3 7.5 10 7.5H26C27.7 7.5 29 8.8 29 10.5V21C29 22.7 27.7 24 26 24H15.5L10.2 28.5V24H10C8.3 24 7 22.7 7 21V10.5Z"
            fill="#FFFFFF"
          />
          <circle className="clay-dot clay-dot-1" cx="13.5" cy="15.8" r="1.7" fill="#1C34CA" />
          <circle className="clay-dot clay-dot-2" cx="18" cy="15.8" r="1.7" fill="#1C34CA" />
          <circle className="clay-dot clay-dot-3" cx="22.5" cy="15.8" r="1.7" fill="#1C34CA" />
        </g>
      );

    default:
      return <circle cx="18" cy="18" r="8" fill="#FFFFFF" />;
  }
}
