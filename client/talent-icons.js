/**
 * Custom Procedural SVG Fantasy Icons & Atmospheric Spec Backdrop Art
 *
 * 100% original inline vector art for all 48 talent icon glyphs and all 14
 * specialization backdrop illustrations (dark low-poly silhouettes, energy
 * arcs, and moody radial vignette lighting matching our dual-pane tree theme).
 */

const ICON_PATHS = {
  sword: `<path d="M18.5 3.5L20.5 5.5L10.2 15.8L8.2 13.8Z" fill="currentColor"/><path d="M6.5 12.2L11.8 17.5L10.3 19L8.2 16.9L5.3 19.8L4.2 18.7L7.1 15.8L5 13.7Z" fill="currentColor" opacity="0.88"/><path d="M16.5 5.5L18.5 3.5L20.5 3.5L20.5 5.5L18.5 7.5Z" fill="#fff" opacity="0.45"/>`,
  greatsword: `<path d="M12 2L14.6 5.4L13.7 15.2H10.3L9.4 5.4Z" fill="currentColor"/><path d="M12 2.4V15.2" stroke="#fff" stroke-opacity="0.55" stroke-width="1"/><path d="M6.2 14.8H17.8L16.4 17H7.6Z" fill="currentColor" opacity="0.9"/><rect x="10.9" y="17" width="2.2" height="3.6" fill="currentColor" opacity="0.75"/><circle cx="12" cy="21.3" r="1.4" fill="currentColor"/>`,
  shield: `<path d="M12 2.5L19.5 5.6V11.6C19.5 16.4 16.3 19.9 12 21.6C7.7 19.9 4.5 16.4 4.5 11.6V5.6Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M12 5V18.8M7.2 9.5H16.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M12 5L16.5 7V11.2C16.5 14.4 14.6 16.8 12 18.2Z" fill="#fff" opacity="0.16"/>`,
  helm: `<path d="M5 13C5 7.8 8 4.2 12 4.2C16 4.2 19 7.8 19 13V18.8L14.8 20.5V14.5H9.2V20.5L5 18.8Z" fill="currentColor" opacity="0.92"/><path d="M12 2.2V10.5M7.2 11.5L12 13L16.8 11.5" stroke="#0c1118" stroke-width="1.5" stroke-linecap="round"/><path d="M10.8 4.8L12 2.2L13.2 4.8Z" fill="#fff" opacity="0.55"/>`,
  axe: `<path d="M11 3H13V21H11Z" fill="currentColor" opacity="0.75"/><path d="M13 5C16.8 4.4 19.8 6.8 20.4 10.2C19.8 13.4 16.8 15.2 13 14.6Z" fill="currentColor"/><path d="M11 6.2C8.4 6 6.2 7.6 5.6 10.2C6.2 12.6 8.4 13.8 11 13.4Z" fill="currentColor" opacity="0.85"/><path d="M17.8 6.8C19.2 8.4 19.5 11.6 17.8 13.2" stroke="#fff" stroke-opacity="0.55" stroke-width="1.2" fill="none"/>`,
  anvil: `<path d="M3 8.5H20.5L18 12.2H14.8L16.5 17.5H19V19.8H5V17.5H7.5L9.2 12.2H6.5C4.4 12.2 3 10.8 3 8.5Z" fill="currentColor"/><path d="M7.5 6.2H16.5V8.5H7.5Z" fill="#fff" opacity="0.35"/>`,
  shout: `<path d="M4.2 14.8C4.2 10.2 6.8 6.8 10.5 6.8C11.8 6.8 12.5 8 12.5 9.5L11 14.8L12.6 18.5H5.8Z" fill="currentColor" opacity="0.88"/><path d="M14.5 9.5C16.2 10.8 16.2 13.6 14.5 14.9M16.8 6.8C19.8 9.2 19.8 15.2 16.8 17.6M19.2 4.5C22.4 8.2 22.4 16.2 19.2 19.9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>`,
  boot: `<path d="M8.5 3.5H14.2L13.5 12.2L18.8 15.2C20 15.8 20.5 17 20.5 18.4V19.5H5.2V16.8L7.6 12.5Z" fill="currentColor"/><path d="M4 19.5H20.8V21H4Z" fill="#fff" opacity="0.4"/><path d="M3.5 7.5L7.2 7.5M2.5 10.5L6.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" opacity="0.7"/>`,
  bow: `<path d="M6.8 3.5C14.8 4.8 18.6 8.8 18.6 12C18.6 15.2 14.8 19.2 6.8 20.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/><path d="M6.8 3.8L6.8 20.2" stroke="#fff" stroke-opacity="0.5" stroke-width="1"/><path d="M4.5 12H20.5M17.2 9.4L20.8 12L17.2 14.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
  arrow: `<path d="M4.5 19.5L18.8 5.2" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M12.2 4.5L20 4L19.5 11.8L16.4 8.6Z" fill="currentColor"/><path d="M4.2 15.5L7.8 16.2L8.5 19.8L4.8 19.2Z" fill="currentColor" opacity="0.78"/>`,
  quiver: `<path d="M7.5 8.5L14.5 6.2L18 18.5L11.2 20.8Z" fill="currentColor" opacity="0.9"/><path d="M8.5 8L6.8 3.5M11.2 7.2L10.6 2.8M13.8 6.4L14.5 2.8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><path d="M9.4 13.2L16.2 11" stroke="#fff" stroke-opacity="0.4" stroke-width="1.4"/>`,
  volley: `<path d="M5 17L12 4M11 19L17 5M15.5 20L20.5 9" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9.5 4.8L12.5 3.2L13 6.6Z" fill="currentColor"/><path d="M14.5 5.8L17.5 4.2L18 7.6Z" fill="currentColor"/><path d="M18 9.6L21 8.2L21.2 11.5Z" fill="currentColor"/>`,
  crosshair: `<circle cx="12" cy="12" r="6.8" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 2.5V6.8M12 17.2V21.5M2.5 12H6.8M17.2 12H21.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  trap: `<path d="M3.8 14.5C3.8 10 7.4 6.5 12 6.5C16.6 6.5 20.2 10 20.2 14.5L18 18.5H6Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.7"/><path d="M5.5 13.5L7.6 10L9.8 13.5L12 9.6L14.2 13.5L16.4 10L18.5 13.5" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none"/><circle cx="12" cy="15.8" r="1.8" fill="currentColor"/>`,
  wind: `<path d="M3.5 9.2H15.2C17.2 9.2 18.5 7.9 18.5 6.3C18.5 4.8 17.3 3.7 15.8 3.7C14.5 3.7 13.5 4.5 13.3 5.6" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M2.8 13.2H18.4C20.2 13.2 21.4 14.4 21.4 16C21.4 17.5 20.2 18.6 18.7 18.6C17.5 18.6 16.6 17.8 16.4 16.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M5.5 17H12.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity="0.72"/>`,
  leaf: `<path d="M19.5 4.5C11.5 4.5 5.5 9.2 5.2 18.8C14.8 18.5 19.5 12.5 19.5 4.5Z" fill="currentColor" opacity="0.9"/><path d="M4.2 20L15.8 8.2" stroke="#fff" stroke-opacity="0.55" stroke-width="1.5" stroke-linecap="round"/><path d="M9.8 14.2V10.6M12.6 11.4H16" stroke="#fff" stroke-opacity="0.4" stroke-width="1.1" stroke-linecap="round"/>`,
  lantern: `<path d="M9 4.5H15L16.5 7H7.5Z" fill="currentColor"/><path d="M8 7H16L17.5 15.2L15.2 19H8.8L6.5 15.2Z" fill="currentColor" fill-opacity="0.28" stroke="currentColor" stroke-width="1.6"/><path d="M12 9.2C13.6 11 14 12.8 13.2 14.4C12.7 15.3 11.3 15.3 10.8 14.4C10 12.8 10.4 11 12 9.2Z" fill="#fff" opacity="0.9"/><path d="M10 4.5C10 3 14 3 14 4.5M8.5 19H15.5V20.8H8.5Z" stroke="currentColor" stroke-width="1.4" fill="currentColor"/>`,
  staff: `<path d="M5.2 19.8L14.6 10.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M13.5 6.8L17.2 3L21 6.8L17.2 10.6Z" fill="currentColor"/><path d="M17.2 4.6L19.4 6.8L17.2 9L15 6.8Z" fill="#fff" opacity="0.65"/><circle cx="17.2" cy="6.8" r="5" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" fill="none" opacity="0.6"/>`,
  crystal: `<path d="M12 2.2L18.2 8.4L15.4 20.6L12 21.8L8.6 20.6L5.8 8.4Z" fill="currentColor" opacity="0.92"/><path d="M12 2.2L15.2 9.5L12 21.8L8.8 9.5Z" fill="#fff" opacity="0.32"/><path d="M5.8 8.4L12 10.2L18.2 8.4" stroke="#fff" stroke-opacity="0.5" stroke-width="1" fill="none"/>`,
  frost: `<path d="M12 2.5V21.5M3.8 7.2L20.2 16.8M20.2 7.2L3.8 16.8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M9.6 4.8L12 7.2L14.4 4.8M9.6 19.2L12 16.8L14.4 19.2M5.2 10.2L7.8 9.5L7.1 6.8M18.8 13.8L16.2 14.5L16.9 17.2" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="2.2" fill="#fff" opacity="0.8"/>`,
  star: `<path d="M12 2.2L14.7 9.1L21.8 12L14.7 14.9L12 21.8L9.3 14.9L2.2 12L9.3 9.1Z" fill="currentColor"/><path d="M12 6L13.5 10.5L18 12L13.5 13.5L12 18L10.5 13.5L6 12L10.5 10.5Z" fill="#fff" opacity="0.55"/>`,
  lightning: `<path d="M13.8 2L5.5 13H11.5L9.8 22L18.8 10.5H12.8Z" fill="currentColor"/><path d="M12.6 4.5L8.2 11.8H12.2L11.2 18.2Z" fill="#fff" opacity="0.35"/>`,
  rift: `<ellipse cx="12" cy="12" rx="4.5" ry="9" fill="currentColor" opacity="0.3"/><path d="M12 2.5C15.5 6.8 15.5 17.2 12 21.5C8.5 17.2 8.5 6.8 12 2.5Z" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 5V19" stroke="#fff" stroke-width="1.5" opacity="0.85"/>`,
  blink: `<circle cx="16.2" cy="8.2" r="3" fill="currentColor"/><path d="M13 12.2L19.2 12.2L17.8 19.5H14.4Z" fill="currentColor"/><path d="M3.5 8.5H10.5M4.8 12.5H11M3 16.5H11.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" opacity="0.72"/>`,
  skull: `<path d="M12 3.2C7.4 3.2 4.5 6.5 4.5 10.8C4.5 13.5 5.8 15.5 7.5 16.6V19.6C7.5 20.4 8.2 21 9 21H15C15.8 21 16.5 20.4 16.5 19.6V16.6C18.2 15.5 19.5 13.5 19.5 10.8C19.5 6.5 16.6 3.2 12 3.2Z" fill="currentColor" opacity="0.92"/><circle cx="9.2" cy="11.2" r="1.9" fill="#0b0f17"/><circle cx="14.8" cy="11.2" r="1.9" fill="#0b0f17"/><path d="M11.1 14.8L12 13.2L12.9 14.8ZM10 18.2V21M12 18.2V21M14 18.2V21" stroke="#0b0f17" stroke-width="1.2"/>`,
  orb: `<circle cx="12" cy="12" r="7.4" fill="currentColor" fill-opacity="0.34" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="4.2" fill="currentColor"/><circle cx="10.2" cy="9.8" r="1.6" fill="#fff" opacity="0.78"/><path d="M4.2 14.5C7.8 18 16.2 6 19.8 9.5" stroke="#fff" stroke-opacity="0.4" stroke-width="1.2" fill="none"/>`,
  curse: `<circle cx="12" cy="12" r="7.8" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2" fill="currentColor" fill-opacity="0.16"/><path d="M12 5.2L16.8 17.5L6.5 10H17.5L7.2 17.5Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/><circle cx="12" cy="12.2" r="1.8" fill="#fff" opacity="0.75"/>`,
  chain: `<rect x="4.5" y="9" width="8.2" height="5" rx="2.5" transform="rotate(-38 8.6 11.5)" stroke="currentColor" stroke-width="2" fill="none"/><rect x="11.3" y="10" width="8.2" height="5" rx="2.5" transform="rotate(-38 15.4 12.5)" stroke="currentColor" stroke-width="2" fill="none"/>`,
  eye: `<path d="M2.5 12C5.2 7.2 8.4 5.5 12 5.5C15.6 5.5 18.8 7.2 21.5 12C18.8 16.8 15.6 18.5 12 18.5C8.4 18.5 5.2 16.8 2.5 12Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.4" fill="currentColor"/><ellipse cx="12" cy="12" rx="1.1" ry="2.8" fill="#0b0f17"/><circle cx="13.2" cy="10.8" r="0.8" fill="#fff"/>`,
  hourglass: `<path d="M6.5 3.5H17.5V5.5C17.5 8.8 14.8 10.6 13 12C14.8 13.4 17.5 15.2 17.5 18.5V20.5H6.5V18.5C6.5 15.2 9.2 13.4 11 12C9.2 10.6 6.5 8.8 6.5 5.5Z" fill="currentColor" fill-opacity="0.25" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M8.8 6.2H15.2L12 10.2ZM8.8 18.4H15.2L12 14.8Z" fill="currentColor"/>`,
  heart: `<path d="M12 20.4C12 20.4 4.2 15.2 4.2 9.4C4.2 6.6 6.4 4.5 9 4.5C10.5 4.5 11.4 5.2 12 6.2C12.6 5.2 13.5 4.5 15 4.5C17.6 4.5 19.8 6.6 19.8 9.4C19.8 15.2 12 20.4 12 20.4Z" fill="currentColor"/><path d="M8 7.5C6.8 7.8 6.2 9 6.5 10.5" stroke="#fff" stroke-opacity="0.55" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
  drop: `<path d="M12 2.8C12 2.8 18.2 10.2 18.2 14.6C18.2 18.1 15.4 20.8 12 20.8C8.6 20.8 5.8 18.1 5.8 14.6C5.8 10.2 12 2.8 12 2.8Z" fill="currentColor"/><path d="M9.2 14.2C9.2 16 10.2 17.4 11.5 17.8" stroke="#fff" stroke-opacity="0.6" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
  sun: `<circle cx="12" cy="12" r="4.6" fill="currentColor"/><path d="M12 2.2V5.2M12 18.8V21.8M2.2 12H5.2M18.8 12H21.8M5 5L7.2 7.2M16.8 16.8L19 19M19 5L16.8 7.2M7.2 16.8L5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="12" r="2.2" fill="#fff" opacity="0.65"/>`,
  flame: `<path d="M12.5 2.4C16.4 6.5 18.5 10.1 18.5 14C18.5 17.8 15.6 20.8 12 20.8C8.4 20.8 5.5 17.8 5.5 14C5.5 11.4 6.8 9.1 8.5 7.4C8.4 9.2 9.4 10.3 10.4 10.6C9.6 7.8 10.4 4.8 12.5 2.4Z" fill="currentColor"/><path d="M12 11.5C13.8 13.4 14.6 15.2 14.2 17C13.8 18.4 10.2 18.4 9.8 17C9.4 15.4 10.4 13.4 12 11.5Z" fill="#fff" opacity="0.58"/>`,
  ash: `<path d="M12 3.2L17 9.8L14.5 19.8H9.5L7 9.8Z" fill="currentColor" opacity="0.85"/><circle cx="6.2" cy="6.2" r="1.4" fill="currentColor"/><circle cx="18.2" cy="5.5" r="1.1" fill="currentColor"/><circle cx="19" cy="14.2" r="1.3" fill="currentColor"/><circle cx="5" cy="15.4" r="1.1" fill="currentColor"/><path d="M12 7.5L14 14H10Z" fill="#fff" opacity="0.4"/>`,
  crown: `<path d="M3.5 18L5.2 7.5L9.5 11.6L12 5.2L14.5 11.6L18.8 7.5L20.5 18Z" fill="currentColor"/><rect x="4" y="18.2" width="16" height="2.4" rx="1" fill="currentColor" opacity="0.88"/><circle cx="12" cy="14.6" r="1.4" fill="#fff" opacity="0.8"/>`,
  wing: `<path d="M4 18.5C4.5 10.5 10.5 4.5 20.2 4.2C19.2 8.2 17 10.8 14 12.2C15.8 12.6 17.4 12.4 18.5 12C16.8 15.4 13.8 17 10.4 17.2C11.8 18 13.2 18.2 14.2 18.1C11.4 20.2 7.4 20.2 4 18.5Z" fill="currentColor"/><path d="M6.8 16.5C9.4 12 13 8.8 17.5 6.8" stroke="#fff" stroke-opacity="0.45" stroke-width="1.2" fill="none"/>`,
  feather: `<path d="M19.5 4.2C14.2 4.5 8.8 8.2 6.8 15.5L4.2 20L8.8 17.5C15.5 15.8 19.2 10.2 19.5 4.2Z" fill="currentColor" opacity="0.9"/><path d="M4.5 19.5L17 6.8" stroke="#fff" stroke-opacity="0.6" stroke-width="1.3" stroke-linecap="round"/>`,
  hammer: `<path d="M4.8 19.5L12.8 11.5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M10.5 5.2L14.8 3.2L20.6 9L18.6 13.2L15.6 13.8L10 8.2Z" fill="currentColor"/><path d="M13 6L18 11" stroke="#fff" stroke-opacity="0.45" stroke-width="1.3"/>`,
  spiral: `<path d="M12 12C12 10.6 13.4 10 14.4 10.8C15.8 11.9 15.4 14.3 13.6 15.2C11 16.5 7.9 14.8 7.4 11.9C6.8 8.1 9.9 4.9 13.8 5C18.2 5.1 21 9.2 20.2 13.8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="1.6" fill="#fff" opacity="0.8"/>`,
  diamond: `<path d="M12 2.4L20.4 12L12 21.6L3.6 12Z" fill="currentColor" fill-opacity="0.85"/><path d="M12 5.8L17 12L12 18.2L7 12Z" fill="#fff" opacity="0.38"/><path d="M12 2.4V21.6M3.6 12H20.4" stroke="#fff" stroke-opacity="0.32" stroke-width="0.9"/>`,
  cross: `<path d="M9.6 3.2H14.4V9.6H20.8V14.4H14.4V20.8H9.6V14.4H3.2V9.6H9.6Z" fill="currentColor"/><path d="M11 5H13V11H19V13H13V19H11V13H5V11H11Z" fill="#fff" opacity="0.35"/>`,
  roar: `<path d="M5 18.5C5 12 7.5 6 12 4.5C16.5 6 19 12 19 18.5L15.2 16.2L12 19.5L8.8 16.2Z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.7"/><path d="M8.5 11.5L10.5 13.2L12 11L13.5 13.2L15.5 11.5" stroke="currentColor" stroke-width="1.6" fill="none"/><circle cx="9.2" cy="8.8" r="1.2" fill="currentColor"/><circle cx="14.8" cy="8.8" r="1.2" fill="currentColor"/>`,
  fang: `<path d="M7.2 4.2C7.5 10.4 9 15.8 11.8 20.2C11.4 14.5 11.8 9.2 12.6 4.2Z" fill="currentColor"/><path d="M14.2 4.2C14.6 8.8 15.6 12.8 17.5 16.2C17.4 11.8 17.8 7.8 18.4 4.2Z" fill="currentColor" opacity="0.72"/><path d="M8.8 5.2L10.6 15.2" stroke="#fff" stroke-opacity="0.5" stroke-width="1"/>`,
  book: `<path d="M3.5 6.2C6.5 4.8 9.5 5 12 6.8C14.5 5 17.5 4.8 20.5 6.2V18.6C17.5 17.2 14.5 17.4 12 19.2C9.5 17.4 6.5 17.2 3.5 18.6Z" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M12 6.8V19.2M6.2 9.8H9.6M6.2 12.8H9.6M14.4 9.8H17.8M14.4 12.8H17.8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>`,
  chalice: `<path d="M6.2 4.2H17.8V8.4C17.8 11.8 15.2 14.4 12 14.4C8.8 14.4 6.2 11.8 6.2 8.4Z" fill="currentColor"/><path d="M11 14.4H13V18.6H16.2V20.4H7.8V18.6H11Z" fill="currentColor" opacity="0.88"/><path d="M8.4 6.2H15.6" stroke="#fff" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round"/>`,
  moon: `<path d="M16.5 15.6C12.2 15.6 8.8 12.2 8.8 7.9C8.8 6.1 9.4 4.5 10.4 3.2C6.4 4 3.5 7.6 3.5 11.9C3.5 16.8 7.5 20.8 12.4 20.8C16.2 20.8 19.4 18.4 20.6 15C19.4 15.4 18 15.6 16.5 15.6Z" fill="currentColor"/><circle cx="16.5" cy="7.2" r="1.4" fill="#fff" opacity="0.72"/>`,
  rune: `<path d="M12 2.8V21.2M12 3.4L17.4 8.2L12 12.8M12 8.6L6.6 13.4L12 18.2M8.2 6.5L12 9.2" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="12" cy="12" r="1.4" fill="#fff" opacity="0.75"/>`,
};

/** Build crisp inline SVG markup for a single talent icon glyph. */
export function renderTalentIconSvg(iconKey, size = 24) {
  const body = ICON_PATHS[iconKey] || ICON_PATHS.star;
  return `<svg class="talent-glyph" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`;
}

/**
 * Dramatic atmospheric low-poly vector backdrop art positioned behind the right-hand
 * Specialization tree — echoes the moody dark-fantasy energy of our reference tree
 * using 100% original inline SVG geometry.
 */
export function renderSpecBackdropSvg(emblem, accent = '#38bdf8') {
  const commonDefs = `
    <defs>
      <radialGradient id="sb-glow" cx="68%" cy="32%" r="58%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.42"/>
        <stop offset="48%" stop-color="${accent}" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#05080f" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="sb-crest" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${accent}" stop-opacity="0.34"/>
        <stop offset="60%" stop-color="${accent}" stop-opacity="0.12"/>
        <stop offset="100%" stop-color="#05080f" stop-opacity="0.02"/>
      </linearGradient>
    </defs>
    <rect width="600" height="720" fill="url(#sb-glow)"/>
  `;

  const motifs = {
    frost_wyrm: `
      <!-- Spectral Frost Wyrm head, horns, ribs & crackling ice arcs -->
      <path d="M90 290L185 160L280 120L365 85L455 110L545 148L565 188L510 212L545 245L495 270L432 252L390 290L315 275L265 385L245 530L145 570L75 470Z" fill="url(#sb-crest)"/>
      <path d="M290 112L355 32L345 102M348 92L435 28L398 106M398 106L495 55L445 118M455 110L535 92" stroke="${accent}" stroke-opacity="0.38" stroke-width="3" fill="none"/>
      <path d="M402 152L462 142L448 166L398 164Z" fill="#e0f2fe" opacity="0.82"/>
      <path d="M448 212L460 238L474 214L486 244L500 216L514 238L526 208" stroke="${accent}" stroke-opacity="0.45" stroke-width="2.5" fill="none"/>
      <path d="M180 250C220 265 250 300 258 340M155 305C205 320 240 355 248 400M135 365C185 380 222 415 230 462" stroke="${accent}" stroke-opacity="0.22" stroke-width="5" stroke-linecap="round" fill="none"/>
      <path d="M480 280L452 340L486 368L442 440M530 198L572 255L548 292L585 360" stroke="#bae6fd" stroke-opacity="0.24" stroke-width="1.8" fill="none"/>
    `,
    star_prism: `
      <polygon points="340,70 505,270 340,560 175,270" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.28" stroke-width="2"/>
      <polygon points="340,120 455,270 340,490 225,270" fill="none" stroke="${accent}" stroke-opacity="0.24" stroke-width="1.5"/>
      <circle cx="340" cy="270" r="145" fill="none" stroke="${accent}" stroke-opacity="0.16" stroke-dasharray="8 8" stroke-width="2"/>
      <path d="M120 270H560M340 40V600M210 140L470 400M470 140L210 400" stroke="${accent}" stroke-opacity="0.14" stroke-width="1.5"/>
      <path d="M340 205L358 252L405 270L358 288L340 335L322 288L275 270L322 252Z" fill="#e0e7ff" opacity="0.45"/>
    `,
    blight_eye: `
      <path d="M85 260C185 120 420 120 535 260C420 400 185 400 85 260Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.32" stroke-width="2.5"/>
      <circle cx="310" cy="260" r="88" fill="#060c0e" fill-opacity="0.6" stroke="${accent}" stroke-opacity="0.4" stroke-width="2"/>
      <ellipse cx="310" cy="260" rx="22" ry="74" fill="${accent}" opacity="0.45"/>
      <circle cx="310" cy="260" r="160" fill="none" stroke="#a855f7" stroke-opacity="0.18" stroke-dasharray="12 8" stroke-width="2"/>
      <path d="M210 420C240 480 280 540 265 620M310 425C312 495 330 560 320 645M410 420C380 485 360 550 385 625" stroke="${accent}" stroke-opacity="0.18" stroke-width="3" fill="none"/>
    `,
    eclipse_crown: `
      <circle cx="355" cy="240" r="135" fill="${accent}" opacity="0.22"/>
      <circle cx="332" cy="240" r="122" fill="#05060d" opacity="0.88"/>
      <path d="M185 180L255 62L320 120L355 32L390 120L455 62L525 180" fill="none" stroke="${accent}" stroke-opacity="0.34" stroke-width="3.5" stroke-linejoin="round"/>
      <circle cx="355" cy="240" r="178" fill="none" stroke="${accent}" stroke-opacity="0.14" stroke-dasharray="6 10" stroke-width="2"/>
      <path d="M160 440L355 375L550 440L355 640Z" fill="url(#sb-crest)" opacity="0.5"/>
    `,
    fortress: `
      <path d="M170 110L340 50L510 110V330C510 475 435 568 340 620C245 568 170 475 170 330Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.3" stroke-width="3"/>
      <path d="M225 175H265V145H305V175H375V145H415V175H455V420H225Z" fill="#070a12" fill-opacity="0.38" stroke="${accent}" stroke-opacity="0.24" stroke-width="2"/>
      <path d="M340 80V590M190 275H490" stroke="${accent}" stroke-opacity="0.18" stroke-width="3"/>
    `,
    anvil_axe: `
      <path d="M130 105L490 465M490 105L130 465" stroke="${accent}" stroke-opacity="0.22" stroke-width="14" stroke-linecap="round"/>
      <path d="M310 60H350V610H310Z" fill="${accent}" opacity="0.16"/>
      <path d="M350 115C470 95 545 170 560 275C545 370 470 425 350 405Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.3" stroke-width="2.5"/>
      <path d="M310 140C210 125 145 188 135 275C145 352 210 400 310 385Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.24" stroke-width="2"/>
    `,
    longbow: `
      <path d="M190 60C430 115 510 245 510 350C510 455 430 585 190 640" fill="none" stroke="${accent}" stroke-opacity="0.34" stroke-width="10" stroke-linecap="round"/>
      <line x1="195" y1="68" x2="195" y2="632" stroke="${accent}" stroke-opacity="0.18" stroke-width="2"/>
      <line x1="90" y1="350" x2="565" y2="350" stroke="${accent}" stroke-opacity="0.28" stroke-width="5"/>
      <polygon points="575,350 495,310 515,350 495,390" fill="${accent}" opacity="0.35"/>
      <circle cx="340" cy="350" r="130" fill="none" stroke="${accent}" stroke-opacity="0.14" stroke-dasharray="10 8" stroke-width="2"/>
    `,
    tempest_hawk: `
      <path d="M80 215C190 105 290 130 350 220C410 130 495 100 570 190C515 265 460 285 395 280L350 470L305 280C220 300 135 280 80 215Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.28" stroke-width="2.5"/>
      <path d="M90 365C220 325 360 390 540 310M115 445C245 405 385 470 555 395" fill="none" stroke="${accent}" stroke-opacity="0.22" stroke-width="4" stroke-linecap="round"/>
    `,
    lantern_wings: `
      <path d="M330 240C240 120 130 95 60 155C95 250 175 300 285 310ZM350 240C440 120 530 95 585 155C555 250 480 300 395 310Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.28" stroke-width="2"/>
      <polygon points="280,175 400,175 425,380 340,460 255,380" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.35" stroke-width="2.5"/>
      <ellipse cx="340" cy="295" rx="34" ry="56" fill="#fef9c3" opacity="0.35"/>
    `,
    sun_quill: `
      <circle cx="360" cy="230" r="95" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.34" stroke-width="3"/>
      <path d="M360 55V115M360 345V405M185 230H245M475 230H535M236 106L278 148M442 312L484 354M484 106L442 148M278 312L236 354" stroke="${accent}" stroke-opacity="0.28" stroke-width="5" stroke-linecap="round"/>
      <path d="M120 560C215 390 340 255 510 155C455 340 330 465 120 560Z" fill="url(#sb-crest)" opacity="0.7"/>
    `,
    dawn_shield: `
      <circle cx="340" cy="230" r="155" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="10 6"/>
      <path d="M185 130L340 62L495 130V325C495 455 425 548 340 600C255 548 185 455 185 325Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.34" stroke-width="3"/>
      <path d="M340 120L370 230L465 260L370 290L340 420L310 290L215 260L310 230Z" fill="#fef08a" opacity="0.3"/>
    `,
    solar_glaive: `
      <circle cx="350" cy="240" r="138" fill="url(#sb-crest)" opacity="0.55"/>
      <path d="M350 38L395 215L365 620H335L305 215Z" fill="${accent}" opacity="0.28"/>
      <path d="M135 280C240 215 460 215 565 280C460 325 240 325 135 280Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.34" stroke-width="2"/>
    `,
    cinder_shield: `
      <circle cx="340" cy="230" r="155" fill="none" stroke="${accent}" stroke-opacity="0.18" stroke-width="2" stroke-dasharray="10 6"/>
      <path d="M185 130L340 62L495 130V325C495 455 425 548 340 600C255 548 185 455 185 325Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.36" stroke-width="3"/>
      <path d="M245 170L340 265L435 170L390 315L445 430L340 375L235 430L290 315Z" fill="${accent}" opacity="0.22"/>
    `,
    dread_halberd: `
      <circle cx="350" cy="240" r="138" fill="url(#sb-crest)" opacity="0.55"/>
      <path d="M335 40L350 18L365 40V625H335Z" fill="${accent}" opacity="0.24"/>
      <path d="M365 110C485 130 545 210 540 330C475 315 420 345 365 390Z" fill="url(#sb-crest)" stroke="${accent}" stroke-opacity="0.34" stroke-width="2.5"/>
      <path d="M335 160L215 210L335 255Z" fill="${accent}" opacity="0.26"/>
    `,
  };

  return `<svg class="spec-backdrop-svg" viewBox="0 0 600 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${commonDefs}${motifs[emblem] || motifs.star_prism}</svg>`;
}
