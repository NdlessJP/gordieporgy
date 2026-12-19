/**
 * Centralized Client Input & Key-Binding Module
 *
 * Single source of truth on the client for:
 * - Action definitions (data-driven `ACTIONS` list with id, name, group, defaultKey)
 * - Current physical-key bindings (`KeyboardEvent.code` so layouts stay consistent)
 * - Currently held actions (`isActionHeld`) & one-shot action presses (`onActionPress`)
 * - Startup validation that catches duplicate default keys (logs a clear error)
 * - Friendly key labels (`formatKeyCode`) so HUD elements never hard-code key strings
 * - Safe browser rules: ignores keys while typing or holding Ctrl/Alt/Meta, calls
 *   `preventDefault()` on bound game keys (e.g. Tab, Space), and clears held keys on
 *   window blur, tab hide, text-box focus, disable, or binding change
 * - Mouse-drag third-person camera orbit, scroll-wheel zoom, and tap-click callback
 *
 * Adding a new action later only takes ONE entry in `ACTIONS` below plus calling
 * `input.isActionHeld('your_id')` or `input.onActionPress('your_id', fn)`.
 */

import { FLIGHT } from '../shared/constants.js';
import { lerpAngle, wrapAngle } from '../shared/movement.js';

// ---------- Action Groups, Data-Driven Actions & Fixed Mouse Controls ----------

export const ACTION_GROUPS = [
  { id: 'movement', label: 'Movement' },
  { id: 'flight', label: 'Flight' },
  { id: 'combat', label: 'Combat' },
  { id: 'windows', label: 'Windows' },
  { id: 'fishing', label: 'Fishing' },
  { id: 'gathering', label: 'Gathering' },
];

export const ACTIONS = [
  // Movement (Classic MMO default: A/D turn slowly & become strafe while holding RMB; Q/E always strafe full speed)
  { id: 'move_forward', name: 'Move Forward / Dive (Glide)', group: 'movement', defaultKey: 'KeyW' },
  { id: 'move_back', name: 'Backpedal / Climb (Glide)', group: 'movement', defaultKey: 'KeyS' },
  { id: 'turn_left', name: 'Turn Left (Strafe w/ RMB)', group: 'movement', defaultKey: 'KeyA' },
  { id: 'turn_right', name: 'Turn Right (Strafe w/ RMB)', group: 'movement', defaultKey: 'KeyD' },
  { id: 'strafe_left', name: 'Strafe Left', group: 'movement', defaultKey: 'KeyQ' },
  { id: 'strafe_right', name: 'Strafe Right', group: 'movement', defaultKey: 'KeyE' },
  { id: 'jump', name: 'Jump / Ascend / Wingbeat', group: 'movement', defaultKey: 'Space' },

  // Flight (F freed for Fishing; flight moved to V)
  { id: 'toggle_flight', name: 'Toggle Flight (Take Off / Land)', group: 'flight', defaultKey: 'KeyV' },
  { id: 'toggle_flight_mode', name: 'Switch Mode (Hover ↔ Glide)', group: 'flight', defaultKey: 'KeyG' },
  { id: 'descend', name: 'Descend (Hover Flight)', group: 'flight', defaultKey: 'KeyX' },

  // Combat
  { id: 'ability_1', name: 'Ability 1', group: 'combat', defaultKey: 'Digit1' },
  { id: 'ability_2', name: 'Ability 2', group: 'combat', defaultKey: 'Digit2' },
  { id: 'ability_3', name: 'Ability 3', group: 'combat', defaultKey: 'Digit3' },
  { id: 'ability_4', name: 'Ability 4', group: 'combat', defaultKey: 'Digit4' },
  { id: 'ability_5', name: 'Ability 5 (Interrupt / Utility)', group: 'combat', defaultKey: 'Digit5' },
  { id: 'ability_6', name: 'Ability 6 (Major Cooldown)', group: 'combat', defaultKey: 'Digit6' },
  { id: 'racial_ability', name: 'Racial Ability', group: 'combat', defaultKey: 'KeyR' },
  { id: 'target_next', name: 'Target Next Enemy', group: 'combat', defaultKey: 'Tab' },

  // Fishing
  { id: 'start_fishing', name: 'Start Fishing / Cancel', group: 'fishing', defaultKey: 'KeyF' },

  // Gathering
  { id: 'start_gathering', name: 'Gather / Harvest (near tree/vein)', group: 'gathering', defaultKey: 'KeyH' },

  // Windows
  { id: 'quest_log', name: 'Quest Log', group: 'windows', defaultKey: 'KeyL' },
  { id: 'open_map', name: 'Open Map', group: 'windows', defaultKey: 'KeyM' },
  { id: 'open_talents', name: 'Skill Tree / Talents', group: 'windows', defaultKey: 'KeyN' },
  { id: 'open_inventory', name: 'Open Inventory', group: 'windows', defaultKey: 'KeyI' },
  { id: 'open_crafting', name: 'Crafting', group: 'windows', defaultKey: 'KeyK' },
];

export const ABILITY_ACTION_IDS = [
  'ability_1',
  'ability_2',
  'ability_3',
  'ability_4',
  'ability_5',
  'ability_6',
];
export const RACIAL_ACTION_ID = 'racial_ability';

/** Fixed mouse & system controls (read-only; cannot be rebound). */
export const FIXED_CONTROLS = [
  { name: 'Target / Talk to Leader', control: 'Left Click' },
  { name: 'Free Look (Orbit Camera)', control: 'Left Drag' },
  { name: 'Steer Character & Camera', control: 'Right Drag' },
  { name: 'Hybrid Mouse Auto-Run', control: 'Left + Right Drag' },
  { name: 'Zoom (1st-Person ↔ Tactical)', control: 'Scroll Wheel' },
  { name: 'Close Window / Clear Target', control: 'Escape' },
];

// ---------- Reserved / Unbindable Physical Keys ----------

const FORBIDDEN_CODES = new Set([
  'Escape',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
  'F1',
  'F2',
  'F3',
  'F4',
  'F5',
  'F6',
  'F7',
  'F8',
  'F9',
  'F10',
  'F11',
  'F12',
]);

export function isForbiddenKeyCode(code) {
  return typeof code !== 'string' || code.length === 0 || FORBIDDEN_CODES.has(code);
}

// ---------- Friendly Key Display Names ----------

const SPECIAL_KEY_LABELS = {
  Space: { full: 'Space', short: 'Space' },
  Tab: { full: 'Tab', short: 'Tab' },
  Enter: { full: 'Enter', short: 'Enter' },
  NumpadEnter: { full: 'Num Enter', short: 'N↵' },
  Backspace: { full: 'Backspace', short: 'Bksp' },
  Delete: { full: 'Delete', short: 'Del' },
  Insert: { full: 'Insert', short: 'Ins' },
  Home: { full: 'Home', short: 'Home' },
  End: { full: 'End', short: 'End' },
  PageUp: { full: 'Page Up', short: 'PgUp' },
  PageDown: { full: 'Page Down', short: 'PgDn' },
  ArrowUp: { full: 'Up Arrow', short: '↑' },
  ArrowDown: { full: 'Down Arrow', short: '↓' },
  ArrowLeft: { full: 'Left Arrow', short: '←' },
  ArrowRight: { full: 'Right Arrow', short: '→' },
  ShiftLeft: { full: 'Left Shift', short: 'LShift' },
  ShiftRight: { full: 'Right Shift', short: 'RShift' },
  CapsLock: { full: 'Caps Lock', short: 'Caps' },
  Minus: { full: '-', short: '-' },
  Equal: { full: '=', short: '=' },
  BracketLeft: { full: '[', short: '[' },
  BracketRight: { full: ']', short: ']' },
  Backslash: { full: '\\', short: '\\' },
  Semicolon: { full: ';', short: ';' },
  Quote: { full: "'", short: "'" },
  Comma: { full: ',', short: ',' },
  Period: { full: '.', short: '.' },
  Slash: { full: '/', short: '/' },
  Backquote: { full: '`', short: '`' },
  NumpadAdd: { full: 'Num +', short: 'N+' },
  NumpadSubtract: { full: 'Num -', short: 'N-' },
  NumpadMultiply: { full: 'Num *', short: 'N*' },
  NumpadDivide: { full: 'Num /', short: 'N/' },
  NumpadDecimal: { full: 'Num .', short: 'N.' },
  IntlBackslash: { full: '\\', short: '\\' },
  Escape: { full: 'Esc', short: 'Esc' },
};

/**
 * Convert a `KeyboardEvent.code` string into a human-friendly key name.
 * Pass `{ short: true }` for tight HUD badges (such as ability slot corners).
 */
export function formatKeyCode(code, { short = false } = {}) {
  if (!code) return short ? '—' : 'Unbound';
  if (Object.hasOwn(SPECIAL_KEY_LABELS, code)) {
    return short ? SPECIAL_KEY_LABELS[code].short : SPECIAL_KEY_LABELS[code].full;
  }
  if (/^Key[A-Z]$/.test(code)) {
    return code.slice(3);
  }
  if (/^Digit[0-9]$/.test(code)) {
    return code.slice(5);
  }
  if (/^Numpad[0-9]$/.test(code)) {
    const d = code.slice(6);
    return short ? `N${d}` : `Num ${d}`;
  }
  return code;
}

// ---------- Startup Validation of Default Actions ----------

/**
 * Verify that every entry in `actionList` has a unique id, valid default key,
 * and NO two actions share the same default key.
 */
export function validateActionDefaults(actionList = ACTIONS) {
  const errors = [];
  const seenIds = new Set();
  const seenKeys = new Map(); // code -> first action

  for (const action of actionList) {
    if (!action || typeof action.id !== 'string' || !action.id.trim()) {
      errors.push('Found an action entry with a missing or empty "id".');
      continue;
    }
    if (seenIds.has(action.id)) {
      errors.push(`Duplicate action id "${action.id}".`);
    } else {
      seenIds.add(action.id);
    }

    if (action.defaultKey === null) continue;
    if (isForbiddenKeyCode(action.defaultKey)) {
      errors.push(
        `Action "${action.name}" (${action.id}) uses disallowed default key "${action.defaultKey}".`,
      );
      continue;
    }

    const existing = seenKeys.get(action.defaultKey);
    if (existing) {
      errors.push(
        `Duplicate default key ${formatKeyCode(action.defaultKey)} (${action.defaultKey}) shared by "${existing.name}" (${existing.id}) and "${action.name}" (${action.id}).`,
      );
    } else {
      seenKeys.set(action.defaultKey, action);
    }
  }

  return { ok: errors.length === 0, errors };
}

// ---------- Pure Binding & Action State Engine (DOM-independent for easy testing) ----------

export function isTypingTarget(el) {
  if (!el || typeof el !== 'object') return false;
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || Boolean(el.isContentEditable);
}

/**
 * Create the pure keyboard action engine shared by the live controller and unit tests.
 */
export function createActionEngine(actionList = ACTIONS, { logger = console } = {}) {
  const validation = validateActionDefaults(actionList);
  if (!validation.ok && logger && typeof logger.error === 'function') {
    for (const err of validation.errors) {
      logger.error(`[input] ERROR: ${err}`);
    }
  }

  const actionsById = new Map(actionList.map((a) => [a.id, a]));
  const bindings = new Map(); // actionId -> KeyboardEvent.code | null
  const codeToAction = new Map(); // KeyboardEvent.code -> actionId
  const heldActions = new Set(); // Set<actionId>
  const pressHandlers = new Map(); // actionId -> Set<Function>
  const escapeHandlers = new Set(); // Set<Function>
  const bindingListeners = new Set(); // Set<Function>

  let enabled = false;
  let jumpLatched = false;

  function rebuildReverseMap() {
    codeToAction.clear();
    for (const [actionId, code] of bindings.entries()) {
      if (code) {
        codeToAction.set(code, actionId);
      }
    }
  }

  function applyDefaults() {
    bindings.clear();
    const used = new Set();
    for (const action of actionList) {
      const code = action.defaultKey;
      if (code && !isForbiddenKeyCode(code) && !used.has(code)) {
        bindings.set(action.id, code);
        used.add(code);
      } else {
        bindings.set(action.id, null);
      }
    }
    rebuildReverseMap();
  }

  function clearHeldKeys() {
    heldActions.clear();
    jumpLatched = false;
  }

  function notifyBindingChange() {
    const snapshot = getAllBindings();
    for (const fn of bindingListeners) {
      fn(snapshot);
    }
  }

  function getAllBindings() {
    const out = {};
    for (const action of actionList) {
      out[action.id] = bindings.get(action.id) ?? null;
    }
    return out;
  }

  function getBinding(actionId) {
    return bindings.has(actionId) ? bindings.get(actionId) : null;
  }

  function getKeyLabel(actionId, opts) {
    return formatKeyCode(getBinding(actionId), opts);
  }

  /** Compact label for the 4 directional keys ("WASD" when on defaults, else "↑/←/↓/→"). */
  function getMoveSummaryLabel() {
    const f = getBinding('move_forward');
    const l = getBinding('turn_left');
    const b = getBinding('move_back');
    const r = getBinding('turn_right');
    if (f === 'KeyW' && l === 'KeyA' && b === 'KeyS' && r === 'KeyD') return 'WASD';
    return [
      getKeyLabel('move_forward', { short: true }),
      getKeyLabel('turn_left', { short: true }),
      getKeyLabel('move_back', { short: true }),
      getKeyLabel('turn_right', { short: true }),
    ].join('/');
  }

  /** Compact label for the lateral strafe keys ("Q/E" when on defaults). */
  function getStrafeSummaryLabel() {
    return `${getKeyLabel('strafe_left', { short: true })}/${getKeyLabel('strafe_right', { short: true })}`;
  }

  /** Compact display descriptor for the class ability keys (range "1–6" on defaults, else list). */
  function getAbilitySummary() {
    const labels = ABILITY_ACTION_IDS.map((id) => getKeyLabel(id, { short: true }));
    const isDefaultRange = ABILITY_ACTION_IDS.every(
      (id, idx) => getBinding(id) === `Digit${idx + 1}`,
    );
    return { isRange: isDefaultRange, first: labels[0], last: labels[labels.length - 1], labels };
  }

  function setBinding(actionId, code) {
    if (!actionsById.has(actionId)) {
      return { ok: false, error: `Unknown action "${actionId}".` };
    }
    if (code !== null && isForbiddenKeyCode(code)) {
      return { ok: false, error: "That key can't be used" };
    }

    // Move key away from any other action currently holding it (marking it Unbound)
    let unboundAction = null;
    if (code !== null) {
      const previousOwnerId = codeToAction.get(code);
      if (previousOwnerId && previousOwnerId !== actionId) {
        bindings.set(previousOwnerId, null);
        unboundAction = actionsById.get(previousOwnerId) || null;
      }
    }

    bindings.set(actionId, code);
    rebuildReverseMap();
    clearHeldKeys();
    notifyBindingChange();

    return { ok: true, actionId, code, unboundAction };
  }

  function resetBindings() {
    applyDefaults();
    clearHeldKeys();
    notifyBindingChange();
  }

  function setEnabled(value) {
    enabled = Boolean(value);
    if (!enabled) {
      clearHeldKeys();
    }
  }

  function isActionHeld(actionId) {
    return heldActions.has(actionId);
  }

  function onActionPress(actionId, handler) {
    if (typeof handler !== 'function') return () => {};
    let set = pressHandlers.get(actionId);
    if (!set) {
      set = new Set();
      pressHandlers.set(actionId, set);
    }
    set.add(handler);
    return () => set.delete(handler);
  }

  function onEscape(handler) {
    if (typeof handler !== 'function') return () => {};
    escapeHandlers.add(handler);
    return () => escapeHandlers.delete(handler);
  }

  function onBindingsChange(handler) {
    if (typeof handler !== 'function') return () => {};
    bindingListeners.add(handler);
    return () => bindingListeners.delete(handler);
  }

  function handleKeyDown(e) {
    if (!enabled) return false;
    // Never capture game keys while typing in a text box
    if (isTypingTarget(e.target)) return false;
    // Never capture game keys while Ctrl, Alt, or Command/Meta is held (keeps browser shortcuts working)
    if (e.ctrlKey || e.altKey || e.metaKey) return false;

    const code = e.code;

    // Fixed Escape key (cannot be rebound)
    if (code === 'Escape') {
      if (!e.repeat) {
        for (const fn of escapeHandlers) fn();
      }
      return true;
    }

    const actionId = codeToAction.get(code);
    if (!actionId) return false;

    // Block the browser's default behavior for any key bound to a game action (e.g. Tab, Space)
    if (typeof e.preventDefault === 'function') {
      e.preventDefault();
    }

    heldActions.add(actionId);

    if (!e.repeat) {
      if (actionId === 'jump') {
        jumpLatched = true;
      }
      const handlers = pressHandlers.get(actionId);
      if (handlers) {
        for (const fn of handlers) fn(actionId);
      }
    }
    return true;
  }

  function handleKeyUp(e) {
    // Always release held actions on keyup even if a modifier key or input focus changed mid-hold
    const actionId = codeToAction.get(e.code);
    if (actionId) {
      heldActions.delete(actionId);
    }
  }

  function handleFocusIn(e) {
    if (isTypingTarget(e.target)) {
      clearHeldKeys();
    }
  }

  function consumeJumpLatched() {
    const val = jumpLatched;
    jumpLatched = false;
    return val;
  }

  applyDefaults();

  return {
    actions: actionList,
    actionGroups: ACTION_GROUPS,
    fixedControls: FIXED_CONTROLS,
    validation,
    setEnabled,
    clearHeldKeys,
    isActionHeld,
    onActionPress,
    onEscape,
    onBindingsChange,
    getBinding,
    getKeyLabel,
    getMoveSummaryLabel,
    getStrafeSummaryLabel,
    getAbilitySummary,
    getAllBindings,
    setBinding,
    resetBindings,
    handleKeyDown,
    handleKeyUp,
    handleFocusIn,
    consumeJumpLatched,
  };
}

// ---------- Camera Orbit & Zoom Constants ----------

const MIN_PITCH_GROUND = -0.26; // Gentle upward look in grounded 3rd-person (clamped above grass)
const MAX_PITCH_GROUND = 1.44; // ~82.5 deg wide top-down tactical overview
const MIN_PITCH_FREE = -1.18; // ~-68 deg look skyward in 1st-person or airborne flight
const MAX_PITCH_FREE = 1.32; // ~+76 deg look down / steep dive in 1st-person or flight
const MIN_DIST = FLIGHT.CAMERA_MIN_DIST; // 0 = immersive First-Person view
const FP_THRESHOLD = FLIGHT.CAMERA_FP_THRESHOLD; // 1.35u snap-in threshold
const FP_EXIT_DIST = 2.8; // Crisp step out when scrolling back from First-Person
const MAX_DIST = FLIGHT.CAMERA_MAX_DIST; // 38u wide top-down tactical overview
const ORBIT_SENSITIVITY = 0.0058;
const CLICK_DRAG_THRESHOLD_PX = 6;

/**
 * Create the full browser input controller combining the centralized keyboard
 * action engine with classic MMO dual-button mouse camera controls:
 * - Left-Click Drag: Free Look (orbits camera without turning character)
 * - Right-Click Drag: Character Steering (locks camera behind character & A/D become strafe)
 * - Left + Right Click Drag: Hybrid Auto-Run forward while mouse-steering
 * - Scroll Wheel: Smooth zoom from First-Person (0) to wide top-down tactical view (38)
 */
export function createInputController(targetElement, callbacks = {}) {
  const engine = createActionEngine(ACTIONS);

  // Wire optional shortcut callbacks through the action engine (no key checks here!)
  if (callbacks.onTabTarget) engine.onActionPress('target_next', callbacks.onTabTarget);
  if (callbacks.onToggleQuestLog) engine.onActionPress('quest_log', callbacks.onToggleQuestLog);
  if (callbacks.onToggleFlight) engine.onActionPress('toggle_flight', callbacks.onToggleFlight);
  if (callbacks.onToggleFlightMode) {
    engine.onActionPress('toggle_flight_mode', callbacks.onToggleFlightMode);
  }
  if (callbacks.onClearTarget) engine.onEscape(callbacks.onClearTarget);
  if (callbacks.onAbilityKey) {
    ABILITY_ACTION_IDS.forEach((actionId, slotIdx) => {
      engine.onActionPress(actionId, () => callbacks.onAbilityKey(slotIdx));
    });
  }

  // Camera orbit angles (yaw=0 looks North toward -Z; pitch>0 looks down from above)
  let pointerEnabled = false;
  let cameraYaw = 0;
  let cameraPitch = 0.12;
  let targetDistance = FLIGHT.CAMERA_DEFAULT_DIST;
  let currentDistance = FLIGHT.CAMERA_DEFAULT_DIST;
  let isAirborneCamera = false;

  // Dual-button mouse state + single-finger touch orbit state
  let leftMouseDown = false;
  let rightMouseDown = false;
  let capturedPointerId = null;
  let touchPointerId = null;
  let leftDownX = 0;
  let leftDownY = 0;
  let leftDragDist = 0;
  let chordedDuringLeft = false;
  let lastX = 0;
  let lastY = 0;
  let hasLastPos = false;

  const getPitchBounds = () => {
    const freePitch = isAirborneCamera || currentDistance < FP_THRESHOLD || targetDistance < FP_THRESHOLD;
    return freePitch
      ? { min: MIN_PITCH_FREE, max: MAX_PITCH_FREE }
      : { min: MIN_PITCH_GROUND, max: MAX_PITCH_GROUND };
  };

  const clampPitch = (p) => {
    const { min, max } = getPitchBounds();
    return Math.max(min, Math.min(max, p));
  };

  const updateDragClasses = () => {
    const dragging = leftMouseDown || rightMouseDown || touchPointerId !== null;
    targetElement.classList.toggle('is-dragging', dragging);
    targetElement.classList.toggle('is-steering', rightMouseDown);
    targetElement.classList.toggle('is-autorun', leftMouseDown && rightMouseDown);
  };

  const releaseCaptureIfIdle = () => {
    if (!leftMouseDown && !rightMouseDown && touchPointerId === null && capturedPointerId !== null) {
      try {
        targetElement.releasePointerCapture(capturedPointerId);
      } catch {
        // Ignore if capture was already released
      }
      capturedPointerId = null;
      hasLastPos = false;
    }
    updateDragClasses();
  };

  const stopAllDrags = () => {
    leftMouseDown = false;
    rightMouseDown = false;
    touchPointerId = null;
    chordedDuringLeft = false;
    hasLastPos = false;
    releaseCaptureIfIdle();
  };

  const applyOrbitDelta = (dx, dy) => {
    cameraYaw = wrapAngle(cameraYaw - dx * ORBIT_SENSITIVITY);
    cameraPitch = clampPitch(cameraPitch + dy * ORBIT_SENSITIVITY);
  };

  const beginLeftMouse = (x, y) => {
    if (!leftMouseDown) {
      leftMouseDown = true;
      leftDownX = x;
      leftDownY = y;
      leftDragDist = 0;
      chordedDuringLeft = rightMouseDown;
    }
    if (rightMouseDown) chordedDuringLeft = true;
  };

  const beginRightMouse = () => {
    rightMouseDown = true;
    if (leftMouseDown) chordedDuringLeft = true;
  };

  const finishLeftMouse = (x, y, allowTap) => {
    if (!leftMouseDown) return;
    leftMouseDown = false;
    const moved = Math.max(leftDragDist, Math.hypot(x - leftDownX, y - leftDownY));
    const wasTap = allowTap && !chordedDuringLeft && moved < CLICK_DRAG_THRESHOLD_PX;
    chordedDuringLeft = false;
    releaseCaptureIfIdle();
    if (wasTap) {
      callbacks.onCanvasClick?.(x, y);
    }
  };

  const finishRightMouse = () => {
    if (!rightMouseDown) return;
    rightMouseDown = false;
    releaseCaptureIfIdle();
  };

  const onKeyDown = (e) => engine.handleKeyDown(e);
  const onKeyUp = (e) => engine.handleKeyUp(e);
  const onFocusIn = (e) => engine.handleFocusIn(e);

  const onPointerDown = (e) => {
    if (!pointerEnabled) return;
    const isMouse = e.pointerType === 'mouse' || e.pointerType === undefined;
    if (isMouse) {
      if (e.button !== 0 && e.button !== 2) return;
      if (e.button === 0) beginLeftMouse(e.clientX, e.clientY);
      if (e.button === 2) beginRightMouse();
      // Sync chorded bitmask in case the other button is already held
      if (typeof e.buttons === 'number') {
        if ((e.buttons & 1) !== 0 && !leftMouseDown) beginLeftMouse(e.clientX, e.clientY);
        if ((e.buttons & 2) !== 0 && !rightMouseDown) beginRightMouse();
      }
      if (!hasLastPos) {
        lastX = e.clientX;
        lastY = e.clientY;
        hasLastPos = true;
      }
      if (capturedPointerId === null && e.pointerId !== undefined) {
        capturedPointerId = e.pointerId;
        try {
          targetElement.setPointerCapture(e.pointerId);
        } catch {
          // Synthetic environments may omit pointer capture
        }
      }
      updateDragClasses();
      return;
    }

    // Touch / pen drag behaves as single-finger Free Look orbit + tap to target
    if (touchPointerId !== null) return;
    touchPointerId = e.pointerId;
    leftDownX = e.clientX;
    leftDownY = e.clientY;
    leftDragDist = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    hasLastPos = true;
    capturedPointerId = e.pointerId;
    try {
      targetElement.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    updateDragClasses();
  };

  const onMouseDown = (e) => {
    // Pointer Events spec suppresses a second `pointerdown` when pressing RMB while LMB is
    // already held on the same mouse; `mousedown` still fires cleanly across all browsers!
    if (!pointerEnabled) return;
    if (e.button === 0) {
      beginLeftMouse(e.clientX, e.clientY);
      if (!hasLastPos) {
        lastX = e.clientX;
        lastY = e.clientY;
        hasLastPos = true;
      }
      updateDragClasses();
    } else if (e.button === 2) {
      beginRightMouse();
      if (!hasLastPos) {
        lastX = e.clientX;
        lastY = e.clientY;
        hasLastPos = true;
      }
      updateDragClasses();
    }
  };

  const onPointerMove = (e) => {
    if (!pointerEnabled) return;
    const isMouse = e.pointerType === 'mouse' || e.pointerType === undefined;
    if (isMouse) {
      // Reconcile LMB/RMB state against real-time `e.buttons` bitmask (handles simultaneous chords!)
      if (typeof e.buttons === 'number' && (leftMouseDown || rightMouseDown)) {
        const bitL = (e.buttons & 1) !== 0;
        const bitR = (e.buttons & 2) !== 0;
        if (bitL && !leftMouseDown) beginLeftMouse(e.clientX, e.clientY);
        if (bitR && !rightMouseDown) beginRightMouse();
        if (!bitL && leftMouseDown) finishLeftMouse(e.clientX, e.clientY, true);
        if (!bitR && rightMouseDown) finishRightMouse();
      }
      if (!leftMouseDown && !rightMouseDown) return;
      if (!hasLastPos) {
        lastX = e.clientX;
        lastY = e.clientY;
        hasLastPos = true;
        return;
      }
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      if (leftMouseDown) leftDragDist += Math.hypot(dx, dy);
      if (dx !== 0 || dy !== 0) applyOrbitDelta(dx, dy);
      updateDragClasses();
      return;
    }

    if (e.pointerId !== touchPointerId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    leftDragDist += Math.hypot(dx, dy);
    applyOrbitDelta(dx, dy);
  };

  const onPointerUp = (e) => {
    const isMouse = e.pointerType === 'mouse' || e.pointerType === undefined;
    const allowTap = e.type !== 'pointercancel';
    if (isMouse) {
      if (e.button === 0) finishLeftMouse(e.clientX, e.clientY, allowTap);
      else if (e.button === 2) finishRightMouse();
      else if (typeof e.buttons === 'number') {
        if ((e.buttons & 1) === 0 && leftMouseDown) finishLeftMouse(e.clientX, e.clientY, allowTap);
        if ((e.buttons & 2) === 0 && rightMouseDown) finishRightMouse();
      }
      return;
    }

    if (e.pointerId === touchPointerId) {
      const moved = Math.max(leftDragDist, Math.hypot(e.clientX - leftDownX, e.clientY - leftDownY));
      const wasTap = allowTap && moved < CLICK_DRAG_THRESHOLD_PX;
      const tapX = e.clientX;
      const tapY = e.clientY;
      touchPointerId = null;
      releaseCaptureIfIdle();
      if (wasTap) callbacks.onCanvasClick?.(tapX, tapY);
    }
  };

  const onWindowMouseUp = (e) => {
    if (e.button === 0 && leftMouseDown) finishLeftMouse(e.clientX, e.clientY, true);
    if (e.button === 2 && rightMouseDown) finishRightMouse();
  };

  const onContextMenu = (e) => {
    // Prevent browser context menu when right-dragging or LMB+RMB steering on the canvas
    e.preventDefault();
  };

  const onWheel = (e) => {
    if (!pointerEnabled) return;
    e.preventDefault();
    if (!Number.isFinite(e.deltaY) || e.deltaY === 0) return;

    const dir = Math.sign(e.deltaY);
    const scale = Math.min(2.5, Math.max(0.25, Math.abs(e.deltaY) / 100));
    if (dir < 0) {
      // Zooming in -> snap cleanly into First-Person once crossing threshold
      const step = Math.max(0.95, (targetDistance + 1.8) * 0.19) * scale;
      const next = targetDistance - step;
      targetDistance = next < FP_THRESHOLD ? MIN_DIST : next;
    } else {
      // Zooming out -> pop cleanly out of First-Person, expand smoothly up to 38u tactical overview
      if (targetDistance < FP_THRESHOLD) {
        targetDistance = FP_EXIT_DIST;
      } else {
        const step = Math.max(1.1, (targetDistance + 2.2) * 0.21) * scale;
        targetDistance = Math.min(MAX_DIST, targetDistance + step);
      }
    }
    cameraPitch = clampPitch(cameraPitch);
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      engine.clearHeldKeys();
      stopAllDrags();
    }
  };

  const onBlur = () => {
    engine.clearHeldKeys();
    stopAllDrags();
  };

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('mouseup', onWindowMouseUp);
  window.addEventListener('blur', onBlur);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('visibilitychange', onVisibilityChange);

  targetElement.addEventListener('pointerdown', onPointerDown);
  targetElement.addEventListener('mousedown', onMouseDown);
  targetElement.addEventListener('pointermove', onPointerMove);
  targetElement.addEventListener('pointerup', onPointerUp);
  targetElement.addEventListener('pointercancel', onPointerUp);
  targetElement.addEventListener('contextmenu', onContextMenu);
  targetElement.addEventListener('wheel', onWheel, { passive: false });

  return {
    actions: engine.actions,
    actionGroups: engine.actionGroups,
    fixedControls: engine.fixedControls,

    setEnabled(value) {
      pointerEnabled = Boolean(value);
      engine.setEnabled(pointerEnabled);
      if (!pointerEnabled) {
        stopAllDrags();
      }
    },

    clearHeldKeys: engine.clearHeldKeys,
    isActionHeld: engine.isActionHeld,
    onActionPress: engine.onActionPress,
    onEscape: engine.onEscape,
    onBindingsChange: engine.onBindingsChange,
    getBinding: engine.getBinding,
    getKeyLabel: engine.getKeyLabel,
    getMoveSummaryLabel: engine.getMoveSummaryLabel,
    getStrafeSummaryLabel: engine.getStrafeSummaryLabel,
    getAbilitySummary: engine.getAbilitySummary,
    getAllBindings: engine.getAllBindings,
    setBinding: engine.setBinding,
    resetBindings: engine.resetBindings,

    setCameraYaw(yaw) {
      cameraYaw = wrapAngle(yaw);
    },

    setCameraPitch(pitch) {
      cameraPitch = clampPitch(pitch);
    },

    setCameraDistance(dist) {
      const clamped = Math.max(MIN_DIST, Math.min(MAX_DIST, Number(dist) || 0));
      targetDistance = clamped;
      currentDistance = clamped;
      cameraPitch = clampPitch(cameraPitch);
    },

    setCameraContext({ isAirborne = false } = {}) {
      isAirborneCamera = Boolean(isAirborne);
      cameraPitch = clampPitch(cameraPitch);
    },

    /**
     * Keep camera aligned during keyboard turns (A/D) and gently drift back behind the
     * character when running without holding Left-Click Free Look.
     * Uses frame-rate-independent exponential smoothing: 1 - Math.exp(-speed * dt)
     */
    syncCameraFollow(charYaw, isMoving, keyTurnDelta, dt) {
      if (leftMouseDown || rightMouseDown || touchPointerId !== null) return;
      if (Math.abs(keyTurnDelta) > 1e-6) {
        // Smooth character turning with exponential smoothing instead of instant snap
        const turnSmooth = 1 - Math.exp(-10 * dt);
        cameraYaw = wrapAngle(lerpAngle(cameraYaw, wrapAngle(cameraYaw + keyTurnDelta), turnSmooth));
      } else if (isMoving && Number.isFinite(charYaw)) {
        // Smooth camera follow with exponential smoothing (1 - Math.exp(-speed * dt))
        cameraYaw = wrapAngle(lerpAngle(cameraYaw, charYaw, 1 - Math.exp(-3.8 * dt)));
      }
    },

    getMouseState() {
      return {
        leftDown: leftMouseDown,
        rightDown: rightMouseDown,
        isFreeLook: leftMouseDown && !rightMouseDown,
        isSteering: rightMouseDown,
        isMouseAutoRun: leftMouseDown && rightMouseDown,
      };
    },

    /**
     * Sample movement actions & dual-button mouse state for one fixed simulation tick.
     * - LMB drag: Free Look (`steer: false`) — orbits camera without rotating character
     * - RMB drag: Character Steering (`steer: true`) — snaps yaw to camera & converts A/D to strafe
     * - LMB + RMB drag: Hybrid Auto-Run forward while mouse-steering
     */
    sampleTickInput() {
      const steer = rightMouseDown;
      const mouseAutoRun = leftMouseDown && rightMouseDown;

      let forward = 0;
      if (engine.isActionHeld('move_forward') || mouseAutoRun) forward += 1;
      if (engine.isActionHeld('move_back')) forward -= 1;

      let right = 0;
      if (engine.isActionHeld('strafe_right')) right += 1;
      if (engine.isActionHeld('strafe_left')) right -= 1;

      let turn = 0;
      const turnL = engine.isActionHeld('turn_left');
      const turnR = engine.isActionHeld('turn_right');
      if (steer) {
        // Classic MMO: holding Right-Click turns A/D turn keys into full-speed lateral strafe!
        if (turnR) right += 1;
        if (turnL) right -= 1;
      } else {
        if (turnL) turn += 1;
        if (turnR) turn -= 1;
      }
      right = Math.max(-1, Math.min(1, right));

      const jump = engine.consumeJumpLatched() || engine.isActionHeld('jump');
      const descend = engine.isActionHeld('descend');

      return { forward, right, turn, cameraYaw, cameraPitch, steer, jump, descend };
    },

    /**
     * Smoothly advance camera zoom distance and return orbit parameters.
     */
    getCameraOrbit(dt) {
      currentDistance += (targetDistance - currentDistance) * (1 - Math.exp(-13 * dt));
      if (targetDistance === 0 && currentDistance < 0.04) currentDistance = 0;
      cameraPitch = clampPitch(cameraPitch);
      return {
        yaw: cameraYaw,
        pitch: cameraPitch,
        distance: currentDistance,
        targetDistance,
        isFirstPerson: currentDistance < FP_THRESHOLD,
        isSteering: rightMouseDown,
        isFreeLook: leftMouseDown && !rightMouseDown,
        isMouseAutoRun: leftMouseDown && rightMouseDown,
      };
    },

    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mouseup', onWindowMouseUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      targetElement.removeEventListener('pointerdown', onPointerDown);
      targetElement.removeEventListener('mousedown', onMouseDown);
      targetElement.removeEventListener('pointermove', onPointerMove);
      targetElement.removeEventListener('pointerup', onPointerUp);
      targetElement.removeEventListener('pointercancel', onPointerUp);
      targetElement.removeEventListener('contextmenu', onContextMenu);
      targetElement.removeEventListener('wheel', onWheel);
    },
  };
}
