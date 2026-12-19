/**
 * Custom Crisp Ability Icon Glyphs — 54 abilities (9 classes ×6)
 * Each entry is pure SVG inner markup (viewBox 0 0 24 24) using currentColor.
 * Shared by character creator (#class-abilities-list) and in-game ability bar.
 */
export const ABILITY_ICON_PATHS = {
  // Warrior
  heavy_slash:
    `<path d="M4.2 19.8L15.4 7.2" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M14.8 3.8L19.8 5.6L18 10.6Z" fill="currentColor"/><path d="M5.5 12.2L3.5 18.5L9.8 17.2Z" fill="currentColor" opacity="0.9"/><circle cx="16.2" cy="7.8" r="1.1" fill="#fff" opacity="0.75"/>`,
  goading_shout:
    `<path d="M4 10.5H7.5L12.2 7.2V16.8L7.5 13.5H4Z" fill="currentColor" stroke="#0b0f17" stroke-width="1" stroke-linejoin="round"/><path d="M14.2 8.2C16.2 9.6 16.2 14.4 14.2 15.8M16.6 6.2C19.8 8.4 19.8 15.6 16.6 17.8M18.6 4.2C22.2 7.4 22.2 16.6 18.6 19.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>`,
  bull_rush:
    `<path d="M5 14.5C4.2 8.2 7.2 4.2 10.5 3.2L12 5.5M14 3.2C17.3 4.2 20.4 8.2 19.5 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M8.5 9.5L10 7L11.5 9.5M13 9.5L14.5 7L16 9.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><rect x="9.5" y="12" width="5" height="7.5" rx="1.2" fill="currentColor"/><path d="M7 16.5L11.5 12L17.5 16.5L12 20Z" fill="currentColor" opacity="0.85"/>`,
  iron_brace:
    `<path d="M12 2.8L19.2 5.8V12.2C19.2 16.2 16.6 19.2 12 21.5C7.4 19.2 4.8 16.2 4.8 12.2V5.8Z" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M7.2 9.2H16.8M7.2 12.2H16.8M7.2 15.2H16.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M10.5 12.2H13.5V15.5H10.5Z" fill="#fff" opacity="0.85"/>`,
  pommel_strike:
    `<circle cx="7.5" cy="16.2" r="3.2" fill="currentColor"/><path d="M10.2 13.5L16.5 7.2" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/><path d="M14.2 5.5L17.8 3.8L20.2 7.4L16.6 9.1Z" fill="currentColor"/><path d="M17.2 11.2L19 14.2L16 16L14.2 13Z" fill="#fff" opacity="0.7"/>`,
  stand_firm:
    `<path d="M3.5 18.5H20.5V20.5H3.5Z" fill="currentColor"/><path d="M6.5 7.5H10.5V18.5H6.5ZM13.5 7.5H17.5V18.5H13.5ZM8.5 4.5H10.5V7.5H8.5ZM13.5 4.5H15.5V7.5H13.5Z" fill="currentColor" opacity="0.95"/><path d="M5.5 7.5H18.5L19.5 9.5H4.5Z" fill="currentColor" stroke="#fff" stroke-opacity="0.35" stroke-width="0.9"/>`,

  // Ranger
  quick_shot:
    `<path d="M4 11.5H18.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M15.2 7.5L20.2 11.5L15.2 15.5Z" fill="currentColor"/><path d="M6.2 7.2L8.5 11.5L6.2 15.8" stroke="#fff" stroke-opacity="0.55" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  full_draw:
    `<path d="M6.8 3.5C15.2 5.6 18.8 9 18.8 12C18.8 15 15.2 18.4 6.8 20.5" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M7 4.5V19.5" stroke="#fff" stroke-opacity="0.45" stroke-width="1"/><path d="M3.5 12H20.8M16.5 8.8L20.8 12L16.5 15.2" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>`,
  hobble_shot:
    `<path d="M4 11.5H16.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M14.2 7.8L19.2 11.5L14.2 15.2Z" fill="currentColor"/><path d="M6.5 17.5L9.2 15.2L11.5 17.5M8.8 17.5L11.5 14.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><ellipse cx="10.2" cy="17.5" rx="5.5" ry="1.2" fill="currentColor" opacity="0.35"/>`,
  arrow_rain:
    `<path d="M6 4.5L8.5 10.5M12 3.2L12 12M17.5 4.5L15 10.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M4.5 9.5L6.2 5.8L8.8 7.2Z" fill="currentColor"/><path d="M10.5 11.2L12 7.5L13.5 11.2Z" fill="currentColor"/><path d="M13.5 9.5L15.2 5.8L17.8 7.2Z" fill="currentColor"/><path d="M5.5 15.5H18.5" stroke="currentColor" stroke-width="1" stroke-dasharray="2 1.5" opacity="0.5"/>`,
  muzzle_shot:
    `<circle cx="12" cy="12" r="6.8" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 3.5V7.2M12 16.8V20.5M3.5 12H7.2M16.8 12H20.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M16.8 16.8L20.5 20.5" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><path d="M7.2 7.2L10 10" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity="0.6"/>`,
  gale_quiver:
    `<path d="M7.2 8.5L14 6.2L17.2 17.5L10.4 19.8Z" fill="currentColor" opacity="0.9"/><path d="M8.2 8.2L6.5 3.2M10.8 7.2L10.2 2.5M13.2 6.4L14 2.8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M4.2 6.5H16.5C18 6.5 19 5.2 19 4C19 2.8 17.9 2 16.6 2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><path d="M3.2 10.5H17.2C18.6 10.5 19.6 11.6 19.6 12.8C19.6 14 18.5 15 17.2 15" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,

  // Cleric
  gleam:
    `<circle cx="12" cy="12" r="3.8" fill="currentColor"/><path d="M12 2.5V5.8M12 18.2V21.5M2.5 12H5.8M18.2 12H21.5M5.2 5.2L7.4 7.4M16.6 16.6L18.8 18.8M18.8 5.2L16.6 7.4M7.4 16.6L5.2 18.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="12" r="1.6" fill="#fff" opacity="0.7"/>`,
  mend:
    `<path d="M12 4.2C12 4.2 6.2 8.2 6.2 12.2C6.2 14.8 8.2 17 10.8 17C12.2 17 13 16.2 14 14.8C15 16.2 15.8 17 17.2 17C19.8 17 21.8 14.8 21.8 12.2C21.8 8.2 12 4.2 12 4.2Z" fill="currentColor"/><path d="M8.5 11.5H15.5M12 8V15" stroke="#0b0f17" stroke-width="1.6" stroke-linecap="round"/>`,
  lingering_grace:
    `<path d="M12 3.8C8 5.2 5.2 8.5 5.2 12.5C5.2 17.2 8.2 20.2 12 20.2C15.8 20.2 18.8 17.2 18.8 12.5C18.8 8.5 16 5.2 12 3.8Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6"/><path d="M12 7.5C10.2 9.2 9 10.8 9 12.8C9 14.6 10.2 16.2 12 16.2C13.8 16.2 15 14.6 15 12.8C15 10.8 13.8 9.2 12 7.5Z" fill="currentColor"/><path d="M12 7.5V16.2" stroke="#fff" stroke-opacity="0.55" stroke-width="1.1" stroke-linecap="round"/>`,
  chorus_of_light:
    `<circle cx="12" cy="10.5" r="2.6" fill="currentColor"/><path d="M8.2 19.5C8.2 16.2 9.6 14 12 14C14.4 14 15.8 16.2 15.8 19.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M4.5 12.5L6 9.2L7.5 12.5M16.5 12.5L18 9.2L19.5 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/><circle cx="6" cy="11.2" r="1.6" fill="currentColor" opacity="0.8"/><circle cx="18" cy="11.2" r="1.6" fill="currentColor" opacity="0.8"/>`,
  purify:
    `<path d="M12 3.2C12 3.2 18 9.2 18 14.2C18 17.6 15.4 20.2 12 20.2C8.6 20.2 6 17.6 6 14.2C6 9.2 12 3.2 12 3.2Z" fill="currentColor"/><path d="M9.2 14.5C9.2 16 10 17.2 11.2 17.8" stroke="#fff" stroke-opacity="0.6" stroke-width="1.4" stroke-linecap="round" fill="none"/><path d="M15.5 7.2L17.2 8.5L15.2 10.5M8.5 7.2L6.8 8.5L8.8 10.5" stroke="#fff" stroke-opacity="0.45" stroke-width="1.2" stroke-linecap="round"/>`,
  lantern_hymn:
    `<path d="M9 4.5H15L16 7H8Z" fill="currentColor"/><path d="M8 7H16L17 15.5L14.8 19H9.2L7 15.5Z" fill="currentColor" fill-opacity="0.24" stroke="currentColor" stroke-width="1.5"/><path d="M12 9.5C13.6 11.2 14 13 13.2 14.5C12.6 15.5 11.4 15.5 10.8 14.5C10 13 10.4 11.2 12 9.5Z" fill="#fff" opacity="0.9"/><path d="M9.5 19H14.5V20.8H9.5Z" fill="currentColor" opacity="0.9"/><path d="M4 12.5L5.5 10.8L7 12.5M17 12.5L18.5 10.8L20 12.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,

  // Wizard
  frost_shard:
    `<path d="M12 2.8L17.2 8.2L12 20.8L6.8 8.2Z" fill="currentColor"/><path d="M12 2.8L12 20.8M6.8 8.2H17.2M8.2 12.5H15.8" stroke="#fff" stroke-opacity="0.5" stroke-width="1"/><path d="M12 5.5L13.8 8.5L12 10.5Z" fill="#fff" opacity="0.65"/>`,
  starburst:
    `<path d="M12 2.5L14.5 8.5L20.8 9.2L16.2 13.2L17.5 19.5L12 16.2L6.5 19.5L7.8 13.2L3.2 9.2L9.5 8.5Z" fill="currentColor"/><path d="M12 6.5L13.2 9.5L16.2 10.2L13.8 12L14.5 15L12 13.5L9.5 15L10.2 12L7.8 10.2L10.8 9.5Z" fill="#fff" opacity="0.55"/>`,
  rime_ring:
    `<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 3.2V6.5M12 17.5V20.8M3.2 12H6.5M17.5 12H20.8M5.5 5.5L7.8 7.8M16.2 16.2L18.5 18.5M18.5 5.5L16.2 7.8M7.8 16.2L5.5 18.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="12" cy="12" r="2" fill="#fff" opacity="0.78"/>`,
  forked_bolt:
    `<path d="M14.2 2.2L6.2 12.5H11L9.2 21.8L18.2 10.2H13.2Z" fill="currentColor"/><path d="M12.6 4.5L8.8 11.2H12.2L11.2 18" stroke="#fff" stroke-opacity="0.38" stroke-width="1.2" fill="none"/>`,
  phase_step:
    `<ellipse cx="12" cy="12" rx="4.2" ry="7.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="3 2"/><path d="M12 6.2V17.8M8.5 10.2L12 6.2L15.5 10.2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M5 17.5H19" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" opacity="0.6"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>`,
  prism_focus:
    `<path d="M12 2.5L20 12L12 21.5L4 12Z" fill="currentColor" fill-opacity="0.85"/><path d="M12 5.5L17 12L12 18.5L7 12Z" fill="#fff" opacity="0.38"/><path d="M12 2.5V21.5M4 12H20" stroke="#fff" stroke-opacity="0.35" stroke-width="0.9"/>`,

  // Warlock
  dusk_bolt:
    `<circle cx="12" cy="10.5" r="5.5" fill="currentColor" fill-opacity="0.32" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="10.5" r="2.8" fill="currentColor"/><path d="M8.2 17.5L10.5 14.2L12 17.5L13.5 14.2L15.8 17.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/><circle cx="10" cy="9" r="1" fill="#fff" opacity="0.7"/>`,
  blight_curse:
    `<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2" fill="currentColor" fill-opacity="0.14"/><path d="M12 5.5L15.2 16.2L8.2 10.2H15.8L8.8 16.2Z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" fill="none"/><circle cx="12" cy="11.8" r="1.6" fill="#fff" opacity="0.75"/>`,
  life_tether:
    `<path d="M7.5 10.5C7.5 7.8 9 5.8 11 5.8C12 5.8 13 6.5 13.5 7.5C14 6.5 15 5.8 16 5.8C18 5.8 19.5 7.8 19.5 10.5C19.5 13.5 13.5 17.2 13.5 17.2C13.5 17.2 7.5 13.5 7.5 10.5Z" fill="currentColor"/><path d="M5.5 9.5H8.5M5.5 12H8.5M5.5 14.5H8.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.6"/><path d="M15.5 9.5H18.5M15.5 12H18.5M15.5 14.5H18.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" opacity="0.6"/>`,
  ruin_orb:
    `<circle cx="12" cy="11.2" r="6.2" fill="currentColor" fill-opacity="0.3" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="11.2" r="3" fill="currentColor"/><path d="M7.8 6.2L9.5 8.5M14.5 5.5L16 7.8M6.5 13.5L8.2 11.8M15.8 13.5L17.5 11.8" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/><path d="M10 9.5L12 12L10.5 14.2" stroke="#fff" stroke-opacity="0.5" stroke-width="1.2" stroke-linecap="round" fill="none"/>`,
  hush_curse:
    `<path d="M6.2 13.2C6.2 9.5 8.8 6.5 12 6.5C15.2 6.5 17.8 9.5 17.8 13.2C17.8 15.2 16.8 16.8 13.5 18.5H10.5C7.2 16.8 6.2 15.2 6.2 13.2Z" fill="currentColor"/><path d="M8.5 11.2H15.5" stroke="#0b0f17" stroke-width="1.8" stroke-linecap="round"/><path d="M11.2 7.2L12.8 8.8M12.8 7.2L11.2 8.8" stroke="#0b0f17" stroke-width="1.4" stroke-linecap="round"/><path d="M15.5 14.5L20.5 19.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>`,
  eclipse_pact:
    `<circle cx="12" cy="12" r="7.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6"/><path d="M16.5 11.5C12.2 11.5 8.8 8.5 8.8 5.5C8.8 4.2 9.3 3.2 10.2 2.2C6.2 3.2 3.5 6.8 3.5 11C3.5 15.8 7.4 19.8 12.2 19.8C15.8 19.8 18.8 17.5 20.2 14.2C19 13.5 17.8 11.5 16.5 11.5Z" fill="currentColor"/><circle cx="16" cy="7.5" r="1.2" fill="#fff" opacity="0.7"/>`,

  // Templar (Dawnsworn)
  sunsteel_cut:
    `<path d="M12 2L14.2 5.2L13.3 14.8H10.7L9.8 5.2Z" fill="currentColor"/><path d="M12 2.5V14.8" stroke="#fff" stroke-opacity="0.5" stroke-width="1"/><path d="M7 14.8H17L15.5 17H8.5Z" fill="currentColor" opacity="0.9"/><rect x="11" y="17" width="2" height="3.2" fill="currentColor" opacity="0.75"/><circle cx="12" cy="21" r="1.2" fill="currentColor"/>`,
  halo_sweep:
    `<path d="M3.5 14.5C3.5 8.2 7.5 4.2 12 4.2C16.5 4.2 20.5 8.2 20.5 14.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M3.5 14.5H7.2L12 9.8L16.8 14.5H20.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="12" cy="8.5" r="1" fill="#fff" opacity="0.8"/>`,
  fetter_of_light:
    `<rect x="5" y="9.5" width="7.5" height="4.2" rx="2.1" transform="rotate(-28 8.8 11.6)" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="11.5" y="9.8" width="7.5" height="4.2" rx="2.1" transform="rotate(-28 15.2 11.9)" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="8.8" cy="11.6" r="1" fill="currentColor"/><circle cx="15.2" cy="11.9" r="1" fill="currentColor"/>`,
  righteous_stride:
    `<path d="M7.5 7.5H14.2L13.2 12.2L18.5 15.8C19.5 16.4 20 17.5 20 18.8V19.5H5.2V16.8L7 12.2Z" fill="currentColor"/><path d="M4.2 19.5H20V21H4.2Z" fill="#fff" opacity="0.38"/><path d="M7.2 4.2L9 6.5L11.2 4.2L13 6.2L15.2 4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none" opacity="0.7"/>`,
  solar_rebuke:
    `<circle cx="12" cy="11.2" r="4.2" fill="currentColor"/><path d="M12 2.5V5.2M12 17.2V20.2M3.2 11.2H6M18 11.2H20.8M5.2 5.2L7 7M17 7L15.2 8.8M5.2 17.2L7 15.4M17 17.2L15.2 15.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M10.8 9.8L12 11.2L13.2 9.8" stroke="#0b0f17" stroke-width="1.2" stroke-linecap="round" fill="none"/>`,
  crest_of_dawn:
    `<path d="M3.5 17.5L5 8L9.2 11.2L12 4.8L14.8 11.2L19 8L20.5 17.5Z" fill="currentColor"/><rect x="4.2" y="17.5" width="15.6" height="2" rx="1" fill="currentColor" opacity="0.88"/><circle cx="12" cy="13.5" r="1.2" fill="#fff" opacity="0.8"/><path d="M12 6.5V9.2" stroke="#fff" stroke-width="1" opacity="0.6"/>`,

  // Reaver (mirrored)
  grim_slash:
    `<path d="M6.2 6.5C6.2 6.5 9.2 5 12 8.5L7.2 13.5Z" fill="currentColor"/><path d="M12 8.5L14.5 4.2L16.8 6.8L14.2 11Z" fill="currentColor" opacity="0.88"/><path d="M6.2 18.5L12 8.5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M8.2 15.2L12 11.5L15.8 15.5" stroke="#fff" stroke-opacity="0.35" stroke-width="1"/>`,
  ashen_sweep:
    `<path d="M4.5 16.5L12 12L19.5 16.5L12 19Z" fill="currentColor" opacity="0.85"/><path d="M6.5 12L12 5.5L17.5 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><circle cx="6.5" cy="5.5" r="1" fill="currentColor"/><circle cx="17.5" cy="6.2" r="0.8" fill="currentColor"/><circle cx="19" cy="10.5" r="0.9" fill="currentColor"/>`,
  mire_shackle:
    `<rect x="5" y="10.2" width="7.8" height="4.6" rx="2.3" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="11.2" y="10.2" width="7.8" height="4.6" rx="2.3" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M6.5 12.5H10.5M13.5 12.5H17.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><circle cx="12" cy="7.5" r="1" fill="#fff" opacity="0.5"/>`,
  dread_stride:
    `<path d="M8.2 6.8L12 4.5L15.8 6.8L13.5 12.5H10.5Z" fill="currentColor"/><path d="M6.5 12.5H17.5C17.5 15.5 15.2 18.5 12 18.5C8.8 18.5 6.5 15.5 6.5 12.5Z" fill="currentColor" fill-opacity="0.72"/><path d="M4 19.5H20V21H4Z" fill="#fff" opacity="0.38"/><path d="M10 9.5L12 11.2L14 9.5" stroke="#fff" stroke-opacity="0.55" stroke-width="1.2"/>`,
  ash_rebuke:
    `<path d="M12 4.5C12 4.5 5.5 8.5 5.5 13.2C5.5 15.2 7.2 17 10 17.5V19.5H14V17.5C16.8 17 18.5 15.2 18.5 13.2C18.5 8.5 12 4.5 12 4.5Z" fill="currentColor" fill-opacity="0.85"/><path d="M8.5 11L12 14.5L15.5 11" stroke="#fff" stroke-opacity="0.45" stroke-width="1.5" stroke-linecap="round" fill="none"/><circle cx="9.2" cy="9.5" r="1" fill="#0b0f17" opacity="0.8"/><circle cx="14.8" cy="9.5" r="1" fill="#0b0f17" opacity="0.8"/>`,
  mantle_of_ash:
    `<path d="M4 17.5L12 4.5L20 17.5L12 20.2Z" fill="currentColor" fill-opacity="0.88"/><path d="M7.2 12.5L12 7.2L16.8 12.5" stroke="#fff" stroke-opacity="0.42" stroke-width="1.3" fill="none"/><circle cx="12" cy="13.2" r="1.4" fill="#fff" opacity="0.82"/><path d="M5.5 5.2L7.2 7M18.5 5.2L16.8 7" stroke="currentColor" stroke-width="1.2" stroke-linecap="round"/>`,

  // Druid
  thorn_wrath:
    `<path d="M6 20C6 20 4.5 12.2 10.5 8.5C12.2 7.5 14.2 3.2 18.5 2.5C15.5 6.2 15.2 9.2 13.5 10.8C11.8 12.4 8.8 13.2 6 20Z" fill="currentColor"/><path d="M10.5 12.2L12 14M13.5 10.8L15.2 12.2M8.2 14.5L9.8 16.2" stroke="#fff" stroke-opacity="0.55" stroke-width="1.2" stroke-linecap="round"/>`,
  rejuvenating_bloom:
    `<circle cx="12" cy="12.5" r="2.2" fill="currentColor"/><ellipse cx="12" cy="6.2" rx="2.6" ry="3.2" fill="currentColor"/><ellipse cx="16.8" cy="9.2" rx="2.6" ry="3.2" transform="rotate(72 16.8 9.2)" fill="currentColor"/><ellipse cx="16.2" cy="15.8" rx="2.6" ry="3.2" transform="rotate(144 16.2 15.8)" fill="currentColor"/><ellipse cx="7.8" cy="15.8" rx="2.6" ry="3.2" transform="rotate(216 7.8 15.8)" fill="currentColor"/><ellipse cx="7.2" cy="9.2" rx="2.6" ry="3.2" transform="rotate(288 7.2 9.2)" fill="currentColor"/>`,
  entangling_roots:
    `<circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6"/><path d="M12 3.5C12 6.2 13.8 8.2 16.2 9M12 3.5C12 6.2 10.2 8.2 7.8 9M12 20.5C12 17.8 13.8 15.8 16.2 15M12 20.5C12 17.8 10.2 15.8 7.8 15M3.5 12C6.2 12 8.2 10.2 9 7.8M20.5 12C17.8 12 15.8 10.2 15 7.8M3.5 12C6.2 12 8.2 13.8 9 16.2M20.5 12C17.8 12 15.8 13.8 15 16.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/>`,
  bear_embrace:
    `<ellipse cx="12" cy="10.2" rx="5.5" ry="4.8" fill="currentColor"/><path d="M7.5 6.2C7.5 4.5 9 3.2 10.5 4.2L10.5 6.5M16.5 6.2C16.5 4.5 15 3.2 13.5 4.2L13.5 6.5" fill="currentColor"/><circle cx="9.8" cy="9.5" r="1" fill="#0b0f17"/><circle cx="14.2" cy="9.5" r="1" fill="#0b0f17"/><path d="M9.2 15.2L7.5 18.5L10.2 17.2M14.8 15.2L16.5 18.5L13.8 17.2" fill="currentColor" opacity="0.8"/>`,
  verdant_swarm:
    `<circle cx="8.5" cy="9.5" r="1.4" fill="currentColor"/><circle cx="12" cy="7.2" r="1.4" fill="currentColor"/><circle cx="15.5" cy="9.5" r="1.4" fill="currentColor"/><circle cx="10.2" cy="13.2" r="1.4" fill="currentColor"/><circle cx="13.8" cy="13.2" r="1.4" fill="currentColor"/><path d="M8.5 9.5L6.2 7.2M12 7.2L12 4.8M15.5 9.5L17.8 7.2" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" opacity="0.6"/><path d="M12 15.8H12V17.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  heart_of_the_grove:
    `<path d="M12 18.5C12 18.5 5.2 14.2 5.2 10.2C5.2 7.8 7 5.8 9.5 5.8C11 5.8 12 6.8 12 8.2C12 6.8 13 5.8 14.5 5.8C17 5.8 18.8 7.8 18.8 10.2C18.8 14.2 12 18.5 12 18.5Z" fill="currentColor"/><path d="M9 3.5L10.5 5.5L12 3.2L13.5 5.5L15 3.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none" opacity="0.7"/><rect x="11.2" y="18.5" width="1.6" height="2.8" fill="currentColor"/>`,

  // Rogue
  sinister_strike:
    `<path d="M13.5 3.2L17.2 4.5L14.8 14.2L11 18L7.2 14.2Z" fill="currentColor"/><path d="M13.5 3.2V18" stroke="#fff" stroke-opacity="0.55" stroke-width="1" stroke-linecap="round"/><path d="M5.5 17.5L7.2 19.2L9.2 17.5L7.5 15.8Z" fill="currentColor" opacity="0.85"/>`,
  eviscerate:
    `<path d="M5.2 5.2L18.8 18.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M18.8 5.2L5.2 18.8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M5.2 5.2L8.5 4L9.2 7.5ZM18.8 5.2L15.5 4L14.8 7.5Z" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="#fff" opacity="0.85"/>`,
  garrote:
    `<path d="M4.5 7.5C4.5 7.5 7.2 5.5 12 5.5C16.8 5.5 19.5 7.5 19.5 7.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M8.2 12.5L12 10.2L15.8 12.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><circle cx="12" cy="14.2" r="1" fill="currentColor"/><path d="M9.5 8.2L12 10.2L14.5 8.2" stroke="#fff" stroke-opacity="0.45" stroke-width="1"/>`,
  shadow_step:
    `<path d="M3.5 8.5H10.5M4.8 12.5H11M3 16.5H11.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" opacity="0.8"/><circle cx="15.5" cy="8.2" r="2.8" fill="currentColor"/><path d="M13.2 12.2H17.8L16.5 18.5H14.5Z" fill="currentColor"/><path d="M15.5 4.5L17.2 5.8L15.5 7.2L13.8 5.8Z" fill="#fff" opacity="0.6"/>`,
  kidney_shot:
    `<path d="M12 6.5C9.2 6.5 6.8 8.5 6.8 11.2V15.5C6.8 16.8 7.8 17.8 9.2 17.8H14.8C16.2 17.8 17.2 16.8 17.2 15.5V11.2C17.2 8.5 14.8 6.5 12 6.5Z" fill="currentColor"/><path d="M9.5 9.5L10.8 11.2L12 9.8L13.2 11.2L14.5 9.5" stroke="#0b0f17" stroke-width="1.5" stroke-linecap="round" fill="none"/><circle cx="9.2" cy="8.5" r="1" fill="#0b0f17"/><circle cx="14.8" cy="8.5" r="1" fill="#0b0f17"/>`,
  cloak_of_shadows:
    `<path d="M12 3.2C7.2 6.2 4.2 9.8 4.2 14.2C4.2 17.2 6.2 19.5 9.2 20.5L12 18.2L14.8 20.5C17.8 19.5 19.8 17.2 19.8 14.2C19.8 9.8 16.8 6.2 12 3.2Z" fill="currentColor" fill-opacity="0.92"/><path d="M8.5 12.2L12 9.5L15.5 12.2" stroke="#0b0f17" stroke-width="1.4" stroke-linecap="round" fill="none"/><circle cx="12" cy="13.5" r="1.2" fill="#fff" opacity="0.85"/>`,

  // Monk (Dawnsworn)
  palm_strike:
    `<circle cx="12" cy="12" r="3.2" fill="currentColor"/><path d="M7 8.5C9 6.2 11.2 5.2 12 5.2C12.8 5.2 15 6.2 17 8.5M12 15.2V19.5M12 5.2V8.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><path d="M8.2 13.5H15.8" stroke="#0b0f17" stroke-width="1.2" stroke-linecap="round"/>`,
  whirling_kick:
    `<circle cx="12" cy="12" r="5.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-dasharray="2.5 2"/><path d="M12 5.2L14.5 7.8L12 10.5L9.5 7.8Z" fill="currentColor"/><path d="M7.2 12.5H10.5M13.5 12.5H16.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>`,
  paralyzing_palm:
    `<path d="M12 3.5C7.2 5.5 4.2 8.8 4.2 12.8C4.2 16.2 6.2 19 9.2 20.2L12 17.5L14.8 20.2C17.8 19 19.8 16.2 19.8 12.8C19.8 8.8 16.8 5.5 12 3.5Z" fill="currentColor" fill-opacity="0.92"/><circle cx="12" cy="12.2" r="2" fill="#fff" opacity="0.9"/><path d="M8 11H16M8 13.2H16" stroke="#0b0f17" stroke-width="1.3" stroke-linecap="round"/>`,
  stone_stance:
    `<path d="M4.5 16.5L12 7.2L19.5 16.5H4.5Z" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.5 16.5L12 11.2L16.5 16.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><rect x="5.5" y="16.5" width="13" height="1.6" rx="0.8" fill="currentColor"/>`,
  wind_rebuke:
    `<path d="M3.5 10.2C8.2 9.5 12 8.5 15.5 9.2M3.5 12.5H15.5M3.5 14.8C7.5 15.5 11.2 14.8 15.5 13.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/><circle cx="17.5" cy="12.5" r="2.2" fill="currentColor"/><path d="M16.5 11.2L17.5 12.5L16.5 13.8" stroke="#fff" stroke-width="1.2" stroke-linecap="round" fill="none"/>`,
  serenity:
    `<circle cx="12" cy="12" r="6.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.6"/><path d="M12 5.5C14.5 7.2 15.8 9.5 15.8 12C15.8 14.5 14.5 16.8 12 18.5C9.5 16.8 8.2 14.5 8.2 12C8.2 9.5 9.5 7.2 12 5.5Z" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="#fff" opacity="0.9"/>`,

  // Racial (extra, for ability bar racial slot)
  rallying_vow:
    `<path d="M12 3.5L15.2 8.5H20.5L16.8 11.2L18 16.5L12 12.8L6 16.5L7.2 11.2L3.5 8.5H8.8Z" fill="currentColor"/><circle cx="12" cy="12" r="1.8" fill="#fff" opacity="0.85"/>`,
  emberblood_surge:
    `<path d="M12 2.5C15.2 5.2 17.5 9.2 17.5 13.2C17.5 17 14.8 19.8 12 19.8C9.2 19.8 6.5 17 6.5 13.2C6.5 9.2 8.8 5.2 12 2.5Z" fill="currentColor"/><path d="M12 10.5C13.2 12 13.8 13.5 13.2 15C12.8 16 11.2 16 10.8 15C10.2 13.5 10.8 12 12 10.5Z" fill="#fff" opacity="0.6"/>`,
  moonlit_trance:
    `<circle cx="12" cy="12" r="7.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M15.8 8.5C12.8 8.5 10.2 10.8 10.2 13.8C10.2 16.2 11.8 18.2 14.2 18.8C10.5 18.5 7.5 15.8 7.5 12.2C7.5 8.2 10.8 5.2 14.8 5.2M14.8 7.2L15.2 8.2" stroke="currentColor" stroke-width="1.4" fill="currentColor" stroke-linecap="round"/>`,
  stonewarden_patience:
    `<path d="M12 3.5L18.5 7.2V14.8L12 18.5L5.5 14.8V7.2Z" fill="currentColor" fill-opacity="0.88" stroke="currentColor" stroke-width="1.2"/><path d="M5.5 7.2L12 10.5L18.5 7.2M12 10.5V18.5" stroke="#fff" stroke-opacity="0.4" stroke-width="1"/>`,
  sparkwire_jolt:
    `<path d="M13.5 3.2L7.5 11.5H11.5L9.8 19.5L16.5 10.2H12.5Z" fill="currentColor"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 2" opacity="0.5"/>`,
  fae_flit:
    `<path d="M12 3.2C12 3.2 7.2 6.2 6.2 10.5L12 12L17.8 10.5C16.8 6.2 12 3.2 12 3.2Z" fill="currentColor"/><path d="M6.2 10.5L4.5 14.2L9.2 12.8M17.8 10.5L19.5 14.2L14.8 12.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/><circle cx="12" cy="12" r="1" fill="#fff"/>`,
  hearthstep_slip:
    `<path d="M7.5 15.5C7.5 12.5 9.5 9.5 12 9.5C14.5 9.5 16.5 12.5 16.5 15.5C16.5 16.8 15.5 17.8 14.2 17.8H9.8C8.5 17.8 7.5 16.8 7.5 15.5Z" fill="currentColor" fill-opacity="0.85"/><path d="M9.2 9.5L10.5 7.2L12 9.5L13.5 7.2L14.8 9.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  gloomveil_breach:
    `<path d="M12 3.2C12 3.2 5.5 7.2 5.5 12.5C5.5 15.8 7.5 18.2 12 18.2C16.5 18.2 18.5 15.8 18.5 12.5C18.5 7.2 12 3.2 12 3.2Z" fill="currentColor" fill-opacity="0.2" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2"/><path d="M12 7.2L9.5 12.5L12 17.8L14.5 12.5Z" fill="currentColor"/>`,
  clearwater_focus:
    `<circle cx="12" cy="10.5" r="5.2" fill="currentColor" fill-opacity="0.22" stroke="currentColor" stroke-width="1.6"/><path d="M8.2 10.5C9.2 12.8 10.5 14.5 12 15.2C13.5 14.5 14.8 12.8 15.8 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" fill="none"/><circle cx="12" cy="15.2" r="1.2" fill="currentColor"/><path d="M6.5 17.5H17.5" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" opacity="0.6"/>`,
  starfall_snare:
    `<path d="M12 3.5L14.2 9.2H20.2L15.5 12.8L17.2 18.5L12 14.8L6.8 18.5L8.5 12.8L3.8 9.2H9.8Z" fill="currentColor"/><circle cx="12" cy="12" r="6.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="2 2" opacity="0.45"/>`,
  basalt_brace:
    `<path d="M12 3.2L18.8 6.5V12.8C18.8 15.8 16.5 18 12 20.2C7.5 18 5.2 15.8 5.2 12.8V6.5Z" fill="currentColor" fill-opacity="0.26" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M7.5 11H16.5M7.5 14H16.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  shock_coil_ward:
    `<path d="M12 3.2L6.5 10.2H10.2L8 18.5L15.5 12H11.8Z" fill="currentColor"/><path d="M12 3.2V18.5" stroke="currentColor" stroke-width="1.2" stroke-dasharray="2 1.6" opacity="0.45"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="1.1" opacity="0.5"/>`,
  gossamer_flit:
    `<path d="M12 3.5C12 3.5 7 6.5 6 10.5H12H18C17 6.5 12 3.5 12 3.5Z" fill="currentColor" opacity="0.9"/><path d="M6 10.5L4.2 14.5L9 12.8M18 10.5L19.8 14.5L15 12.8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/><path d="M12 10.5V18.8" stroke="#fff" stroke-width="1" stroke-dasharray="2 1.2" opacity="0.5"/>`,
  mothdust_shift:
    `<ellipse cx="12" cy="12" rx="3.8" ry="7.2" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.5"/><path d="M7.5 7.2C10.2 8.5 12 10.5 12 12M16.5 7.2C13.8 8.5 12 10.5 12 12M7.5 16.8C10.2 15.5 12 13.5 12 12M16.5 16.8C13.8 15.5 12 13.5 12 12" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" fill="none"/>`,
  scramble_and_scatter:
    `<path d="M6.5 7.5L8.2 12.5L11 7.5L12.8 12.5L15.5 7.5L17.2 16.5H6.8Z" fill="currentColor"/><path d="M6.5 7.5L8.2 5.2L11 7.5M12.8 7.5L15.5 5.2" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" fill="none"/>`,
  feline_grace:
    `<path d="M7.5 5.5L9.2 8.5L11 5.5M13 5.5L14.8 8.5L16.5 5.5" fill="currentColor"/><path d="M7.2 9.5C7.2 14.5 9.2 17.2 12 17.2C14.8 17.2 16.8 14.5 16.8 9.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/><path d="M10.2 12.5L12 14.2L13.8 12.5" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>`,
  lunar_hunt:
    `<path d="M12 3.2C8.2 3.2 5.2 6.2 5.2 10.2C5.2 12.8 6.5 14.8 8.8 16.2L12 13.5L15.2 16.2C17.5 14.8 18.8 12.8 18.8 10.2C18.8 6.2 15.8 3.2 12 3.2Z" fill="currentColor"/><path d="M9.5 8.2L10.5 9.5M14.5 8.2L13.5 9.5" stroke="#0b0f17" stroke-width="1.3" stroke-linecap="round"/><path d="M12 10.2V13.5" stroke="#0b0f17" stroke-width="1.1"/>`,
};

export const ABILITY_ICON_SVGS = ABILITY_ICON_PATHS;

export function renderAbilityIconSvg(abilityId, size = 24) {
  const inner = ABILITY_ICON_PATHS[abilityId] || ABILITY_ICON_PATHS.heavy_slash;
  return `<svg class="ability-glyph" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${inner}</svg>`;
}

// Alias for backwards compat with existing talent callers that may import from here
export const ICON_PATHS = ABILITY_ICON_PATHS;
