// StreamPixel and Unreal Engine Pixel Streaming communication utility

export interface ReceivedUnrealMessage {
  timestamp: string;
  origin: string;
  source: MessageEventSource | null;
  raw: unknown;
  parsed: unknown;
}

export interface ActiveStreamTransport {
  send: (payload: Record<string, unknown> | string) => boolean;
  setHoverMouse?: (enabled: boolean) => void;
}

type StreamListener = (data: unknown, meta?: ReceivedUnrealMessage) => void;
const listeners: Set<StreamListener> = new Set();
const receivedStreamMessages: ReceivedUnrealMessage[] = [];
const MAX_STORED_MESSAGES = 200;

let activeStreamTransport: ActiveStreamTransport | null = null;
const pendingSdkMessages: Array<Record<string, unknown> | string> = [];
const MAX_PENDING_SDK_MESSAGES = 20;

export function extractStreamPixelAppId(url: string): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('streampixel.io')) return null;
    const segments = parsed.pathname.split('/').filter(Boolean);
    const candidate = segments[segments.length - 1];
    if (candidate && /^[a-f0-9]{16,64}$/i.test(candidate)) {
      return candidate;
    }
    return null;
  } catch {
    return null;
  }
}

export function setActiveStreamTransport(transport: ActiveStreamTransport | null): void {
  activeStreamTransport = transport;
  if (!transport) {
    pendingSdkMessages.length = 0;
  }
}

export function clearActiveStreamTransport(transport?: ActiveStreamTransport): void {
  if (!transport || activeStreamTransport === transport) {
    activeStreamTransport = null;
    pendingSdkMessages.length = 0;
  }
}

export function flushPendingSdkMessages(): void {
  if (!activeStreamTransport || pendingSdkMessages.length === 0) return;
  while (pendingSdkMessages.length > 0) {
    const next = pendingSdkMessages[0];
    const sent = activeStreamTransport.send(next);
    if (!sent) break;
    pendingSdkMessages.shift();
  }
}

const IGNORED_MESSAGE_SOURCES = ['react-devtools', 'vue-devtools', 'metamask'];

const isNoiseMessage = (data: unknown): boolean => {
  if (!data || typeof data !== 'object') return false;
  const record = data as Record<string, unknown>;
  const source = typeof record.source === 'string' ? record.source.toLowerCase() : '';
  const type = typeof record.type === 'string' ? record.type.toLowerCase() : '';
  if (IGNORED_MESSAGE_SOURCES.some((s) => source.includes(s))) return true;
  if (type.startsWith('vite:') || type.startsWith('webpack')) return true;
  if (record.target === 'metamask-inpage') return true;
  return false;
};

export function dispatchIncomingStreamMessage(
  rawData: unknown,
  origin = 'streampixel-sdk',
  source: MessageEventSource | null = null
): void {
  if (rawData === undefined || rawData === null || isNoiseMessage(rawData)) {
    return;
  }

  let parsedData: unknown = rawData;
  if (typeof rawData === 'string') {
    const trimmed = rawData.trim();
    if (!trimmed) return;
    try {
      parsedData = JSON.parse(trimmed);
    } catch {
      parsedData = trimmed;
    }
  }

  if (parsedData === undefined || parsedData === null || isNoiseMessage(parsedData)) {
    return;
  }

  const entry: ReceivedUnrealMessage = {
    timestamp: new Date().toISOString(),
    origin,
    source,
    raw: rawData,
    parsed: parsedData,
  };

  receivedStreamMessages.push(entry);
  if (receivedStreamMessages.length > MAX_STORED_MESSAGES) {
    receivedStreamMessages.shift();
  }

  console.log('[StreamPixel] ← Received from Unreal:', parsedData, {
    origin: entry.origin,
    raw: entry.raw,
  });

  listeners.forEach((cb) => {
    try {
      cb(parsedData, entry);
    } catch (e) {
      console.error('Error in stream listener:', e);
    }
  });
}

// Listen for messages from StreamPixel / Unreal iframe (both JSON objects and plain strings)
if (typeof window !== 'undefined') {
  window.addEventListener('message', (event: MessageEvent) => {
    try {
      dispatchIncomingStreamMessage(event.data, event.origin || 'unknown', event.source);
    } catch {
      // ignore malformed messages
    }
  });
}

const STREAM_READY_TOKENS = new Set([
  'ready',
  'streamready',
  'stream ready',
  'stream is ready',
  'unreal ready',
  'videoinitialized',
  'video initialized',
  'playing',
  'streaming',
  'videostreamstarted',
  'video stream started',
  'stream started',
  'webrtc connected',
  'connected',
  'loadingcomplete',
  'loading complete',
]);

const STREAM_NOT_READY_TOKENS = ['not ready', 'unready', 'loading', 'connecting', 'error', 'fail', 'disconnect'];

const normalizeToken = (val: string): string =>
  val.toLowerCase().trim().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');

/**
 * Checks whether an incoming postMessage payload from StreamPixel / Unreal Engine
 * indicates the 3D stream is initialized and ready for interaction commands.
 */
export function isStreamReadyMessage(data: unknown): boolean {
  if (!data || isNoiseMessage(data)) return false;

  if (typeof data === 'string') {
    const normalized = normalizeToken(data);
    if (!normalized) return false;
    if (
      STREAM_READY_TOKENS.has(normalized) ||
      normalized.includes('loadingcomplete') ||
      normalized.includes('loading complete') ||
      normalized.includes('stream is ready') ||
      normalized.includes('stream ready')
    ) {
      return true;
    }
    if (STREAM_NOT_READY_TOKENS.some((bad) => normalized.includes(bad))) {
      return false;
    }
    return false;
  }

  if (typeof data === 'object') {
    const obj = data as Record<string, unknown>;
    if (obj.ready === true || obj.isReady === true || obj.streamReady === true || obj.stream_is_ready === true) {
      return true;
    }
    const candidateKeys = [
      'stage',
      'state',
      'status',
      'type',
      'event',
      'message',
      'action',
      'command',
      'descriptor',
      'cart',
      'data',
      'value',
    ];
    for (const key of candidateKeys) {
      const v = obj[key];
      if (typeof v === 'string' && isStreamReadyMessage(v)) {
        return true;
      }
    }
  }

  return false;
}

export function addStreamMessageListener(callback: StreamListener): () => void {
  listeners.add(callback);
  return () => {
    listeners.delete(callback);
  };
}

export function emitUIInteraction(descriptor: Record<string, unknown> | string): void {
  try {
    console.log('[StreamPixel] →', descriptor);

    // 1. Direct @streampixel/web-sdk DataChannel transport (same-origin, no iframe)
    if (activeStreamTransport) {
      const sent = activeStreamTransport.send(descriptor);
      if (!sent) {
        if (pendingSdkMessages.length >= MAX_PENDING_SDK_MESSAGES) {
          pendingSdkMessages.shift();
        }
        pendingSdkMessages.push(descriptor);
      }
      return;
    }

    // 2. If running with Unreal Engine client wrapper
    if (window.unrealClient?.emitUIInteraction) {
      window.unrealClient.emitUIInteraction(
        typeof descriptor === 'string' ? { command: descriptor } : descriptor
      );
    }

    // 3. Fallback: PostMessage to any iframe on the page
    const iframes = document.querySelectorAll('iframe');
    iframes.forEach((iframe) => {
      try {
        iframe.contentWindow?.postMessage(descriptor, '*');
        if (typeof descriptor === 'object') {
          iframe.contentWindow?.postMessage(JSON.stringify(descriptor), '*');
        }
      } catch {
        // ignore cross-origin restrictions
      }
    });
  } catch (err) {
    console.warn('PixelStreaming emitUIInteraction error:', err);
  }
}

let activeStartupTimer: ReturnType<typeof setTimeout> | null = null;
let activeSubTimers: ReturnType<typeof setTimeout>[] = [];
let lastScheduledCart: string | null = null;
let lastDeviceSent: 'Desktop' | 'Mobile' | null = null;
let resizeDebounceTimer: ReturnType<typeof setTimeout> | null = null;
const activeWheelByCart: Record<string, string> = {};
const activeCartCoverByCart: Record<string, 'Cover' | null> = {};
const activeUncoveredCoverByCart: Record<string, 'Uncover' | null> = {};
const activeTireCoverByCart: Record<string, 'StandardTireCover' | 'AddonTireCover' | null> = {};

/** Resets wheel, rim group, cart cover, and tire cover tracking back to defaults for the specified cart. */
export function resetRimGroupState(cartName?: string | null): void {
  if (!cartName) return;
  const prefix = resolveCartPrefix(cartName);
  activeWheelByCart[prefix] = 'Standard';
  activeCartCoverByCart[prefix] = null;
  activeUncoveredCoverByCart[prefix] = null;
  activeTireCoverByCart[prefix] = null;
}

export function getDeviceType(deviceOverride?: 'Desktop' | 'Mobile'): 'Desktop' | 'Mobile' {
  if (deviceOverride) return deviceOverride;
  if (typeof window === 'undefined') return 'Desktop';
  // Match Tailwind's md breakpoint (< 768px = Mobile, >= 768px = Desktop)
  return window.innerWidth < 768 ? 'Mobile' : 'Desktop';
}

const hasActiveStreamTarget = (): boolean => {
  if (activeStreamTransport) return true;
  if (typeof document !== 'undefined' && document.querySelector('iframe')) return true;
  return false;
};

// Global listener: whenever screen size/width changes while stream is active,
// send 'Desktop' (>= 768px) or 'Mobile' (< 768px) postMessage
if (typeof window !== 'undefined') {
  const handleWindowResize = () => {
    if (!hasActiveStreamTarget()) return;

    const currentDevice = getDeviceType();
    let emittedImmediately = false;
    // If Desktop <-> Mobile breakpoint crossed, emit immediately
    if (lastDeviceSent !== currentDevice) {
      lastDeviceSent = currentDevice;
      emitUIInteraction({ cart: currentDevice });
      emittedImmediately = true;
    }

    // After resize settles, emit current Desktop/Mobile mode once (without duplicating an immediate crossing)
    if (resizeDebounceTimer) clearTimeout(resizeDebounceTimer);
    resizeDebounceTimer = setTimeout(() => {
      resizeDebounceTimer = null;
      if (!hasActiveStreamTarget()) return;
      const settledDevice = getDeviceType();
      if (!emittedImmediately || lastDeviceSent !== settledDevice) {
        lastDeviceSent = settledDevice;
        emitUIInteraction({ cart: settledDevice });
      }
    }, 200);
  };

  window.addEventListener('resize', handleWindowResize);
  window.addEventListener('orientationchange', handleWindowResize);
  window.visualViewport?.addEventListener('resize', handleWindowResize);

  if (typeof window.matchMedia === 'function') {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const handleBreakpointChange = () => handleWindowResize();
    if (typeof mobileQuery.addEventListener === 'function') {
      mobileQuery.addEventListener('change', handleBreakpointChange);
    }
  }
}

/** Cancels any pending scheduled startup/sub timers cleanly (used when switching carts or receiving early stream-ready). */
export function cancelStartupSequence(): void {
  if (activeStartupTimer) {
    clearTimeout(activeStartupTimer);
    activeStartupTimer = null;
  }
  activeSubTimers.forEach((t) => clearTimeout(t));
  activeSubTimers = [];
  pendingSdkMessages.length = 0;
  lastScheduledCart = null;
  lastDeviceSent = null;
}

/** Immediately emits the ordered Unreal/StreamPixel startup sequence for the active cart prefix. */
export function dispatchStartupSequenceNow(
  cartName: string,
  initialColorId?: string,
  deviceOverride?: 'Desktop' | 'Mobile'
): void {
  cancelStartupSequence();
  lastScheduledCart = cartName;
  const cartPrefix = resolveCartPrefix(cartName);
  activeWheelByCart[cartPrefix] = 'Standard';
  activeCartCoverByCart[cartPrefix] = null;
  activeUncoveredCoverByCart[cartPrefix] = null;
  activeTireCoverByCart[cartPrefix] = null;

  // 1. Startup postMessage
  emitUIInteraction({ cart: 'Startup' });

  // 2. Desktop ya Mobile postMessage (+250ms after Startup) computed from live viewport width
  activeSubTimers.push(
    setTimeout(() => {
      const currentDevice = getDeviceType(deviceOverride);
      lastDeviceSent = currentDevice;
      emitUIInteraction({ cart: currentDevice });
    }, 250)
  );

  // 3. GolfCourse environment postMessage (+500ms, default environment)
  activeSubTimers.push(
    setTimeout(() => {
      emitUIInteraction({ cart: 'GolfCourse' });
    }, 500)
  );

  // 4. Selected cart ka name postMessage (+750ms)
  activeSubTimers.push(
    setTimeout(() => {
      emitUIInteraction({ cart: cartName });
    }, 750)
  );

  // 5. Initial selected color postMessage (+1000ms)
  if (initialColorId) {
    activeSubTimers.push(
      setTimeout(() => {
        emitUIInteraction({ cart: applyActiveCartPrefix(initialColorId, cartName) });
      }, 1000)
    );
  }
}

export function sendStartupSequence(
  cartName: string,
  initialColorId?: string,
  deviceOverride?: 'Desktop' | 'Mobile',
  delayMs = 2500,
  forceRestart = false
): () => void {
  // If already pending for this cartName and not forced, don't restart or cancel it (avoids React StrictMode cancellation)
  if (!forceRestart && lastScheduledCart === cartName && activeStartupTimer !== null) {
    return () => {};
  }
  cancelStartupSequence();
  lastScheduledCart = cartName;
  const cartPrefix = resolveCartPrefix(cartName);
  activeWheelByCart[cartPrefix] = 'Standard';
  activeCartCoverByCart[cartPrefix] = null;
  activeUncoveredCoverByCart[cartPrefix] = null;
  activeTireCoverByCart[cartPrefix] = null;

  console.log(
    `[StreamPixel] Waiting ${delayMs}ms after loadingComplete before sending startup postMessages for ${cartName}...`
  );

  activeStartupTimer = setTimeout(() => {
    activeStartupTimer = null;
    dispatchStartupSequenceNow(cartName, initialColorId, deviceOverride);
  }, delayMs);

  return () => {
    // Intentionally kept safe so StrictMode doesn't kill in-flight startup delay
  };
}

export function resolveCartPrefix(rawCart?: string | null): string {
  if (!rawCart) return 'ClubCar';
  const lower = rawCart.trim().toLowerCase();
  if (lower.includes('carryall')) return 'Carryall';
  if (lower.includes('umax')) return 'Umax';
  if (lower.includes('liberty')) return 'Liberty';
  if (lower.includes('yamaha')) return 'Yamaha';
  if (lower.includes('ezgo') || lower.includes('e-z-go')) return 'EZGO';
  if (lower.includes('club')) return 'ClubCar';
  return rawCart.replace(/\s+/g, '');
}

export function applyActiveCartPrefix(messageId: string, cartName?: string | null): string {
  const effectiveCart = cartName ?? lastScheduledCart;
  if (!effectiveCart) return messageId;
  const activePrefix = resolveCartPrefix(effectiveCart);
  if (/^(ClubCar|Yamaha|EZGO|Carryall|Umax|Liberty)_/i.test(messageId)) {
    return messageId.replace(/^(ClubCar|Yamaha|EZGO|Carryall|Umax|Liberty)_/i, `${activePrefix}_`);
  }
  return messageId;
}

export function sendStartupMessage(): void {
  emitUIInteraction({ cart: 'Startup' });
}

export function sendDeviceMessage(device?: 'Desktop' | 'Mobile'): void {
  const currentDevice = getDeviceType(device);
  lastDeviceSent = currentDevice;
  emitUIInteraction({ cart: currentDevice });
}

export function sendCartMessage(cartName: string): void {
  emitUIInteraction({ cart: cartName });
}

export function sendColorMessage(
  colorId: string,
  _finish?: string,
  _colorName?: string,
  cartName?: string
): void {
  // Post message format: { cart: value }
  emitUIInteraction({ cart: applyActiveCartPrefix(colorId, cartName) });
}

const WHEEL_NAME_MAP: Record<string, string> = {
  standard: 'Standard',
  'standard-wheel': 'Standard',
  'standard-wheels': 'Standard',
  'machined-black': 'Standard',
  'x-comp-xt': 'XComp_XT',
  'x_comp_xt': 'XComp_XT',
  xcomp_xt: 'XComp_XT',
  'x-comp-at': 'XComp_AT',
  'x_comp_at': 'XComp_AT',
  xcomp_at: 'XComp_AT',
  'x-comp-ht': 'XComp_HT',
  'x_comp_ht': 'XComp_HT',
  xcomp_ht: 'XComp_HT',
  'gladiator-ap': 'Gladiator_AP',
  'gladiator_ap': 'Gladiator_AP',
  gladiatorap: 'Gladiator_AP',
};

const getRimGroup = (wheelName: string): 'Rims' | 'XRims' =>
  wheelName === 'Standard' ? 'Rims' : 'XRims';

const getTireCoverVariantForWheel = (wheelName: string): 'StandardTireCover' | 'AddonTireCover' =>
  wheelName === 'Standard' ? 'StandardTireCover' : 'AddonTireCover';

const isTireCoverKey = (coverId?: string | null): boolean => {
  if (!coverId) return false;
  const lower = coverId.trim().toLowerCase();
  return lower.includes('tire') || lower.includes('tyre');
};

const normalizeWheelName = (rimId: string): string => {
  const stripped = rimId
    .trim()
    .replace(/^(ClubCar|Yamaha|EZGO|Carryall|Umax|Liberty)_/i, '');
  return WHEEL_NAME_MAP[stripped.toLowerCase()] || stripped;
};

export function sendRimMessage(rimId: string, _rimName?: string, cartName?: string): void {
  const cartPrefix = resolveCartPrefix(cartName ?? lastScheduledCart ?? _rimName);
  const cleanWheelId = rimId.trim();
  const strippedWheelId = cleanWheelId.replace(
    /^(ClubCar|Yamaha|EZGO|Carryall|Umax|Liberty)_/i,
    ''
  );
  const nextWheel = WHEEL_NAME_MAP[strippedWheelId.toLowerCase()] || strippedWheelId;
  const prevWheel = activeWheelByCart[cartPrefix] || 'Standard';

  // Skip re-emitting the same wheel so Unreal toggle visibility does not hide the active tire
  if (prevWheel === nextWheel) {
    return;
  }

  const prevRimGroup = getRimGroup(prevWheel);
  const nextRimGroup = getRimGroup(nextWheel);

  // Unreal toggles both wheel and rim visibility: turn off previous wheel (and old rim group on Rims <-> XRims switches) first
  emitUIInteraction({ cart: `${cartPrefix}_${prevWheel}` });
  if (prevRimGroup !== nextRimGroup) {
    emitUIInteraction({ cart: `${cartPrefix}_${prevRimGroup}` });
    emitUIInteraction({ cart: `${cartPrefix}_${nextRimGroup}` });
  }
  emitUIInteraction({ cart: `${cartPrefix}_${nextWheel}` });

  activeWheelByCart[cartPrefix] = nextWheel;

  // If Tyre Cover is currently ON and tire type crossed Standard <-> Aftermarket, swap StandardTireCover <-> AddonTireCover automatically
  const activeTireCover = activeTireCoverByCart[cartPrefix];
  if (activeTireCover) {
    const nextTireCoverVariant = getTireCoverVariantForWheel(nextWheel);
    if (activeTireCover !== nextTireCoverVariant) {
      emitUIInteraction({ cart: `${cartPrefix}_${activeTireCover}` });
      emitUIInteraction({ cart: `${cartPrefix}_${nextTireCoverVariant}` });
      activeTireCoverByCart[cartPrefix] = nextTireCoverVariant;
    }
  }
}

export function sendInteriorMessage(
  interiorId: string,
  _interiorName?: string,
  cartName?: string
): void {
  emitUIInteraction({ cart: applyActiveCartPrefix(interiorId, cartName) });
}

export function sendEnclosureMessage(
  enclosureId?: string | null,
  _name?: string,
  cartName?: string
): void {
  if (!enclosureId || enclosureId.toLowerCase() === 'none') {
    return;
  }
  emitUIInteraction({ cart: applyActiveCartPrefix(enclosureId, cartName) });
}

export function sendEnclosureColorMessage(
  colorId: string,
  _finish?: string,
  _colorName?: string,
  enclosureIdOrBrand?: string | null,
  brandName?: string
): void {
  const cleanSuffix = colorId.startsWith('_') ? colorId.slice(1) : colorId;
  const activeCart = brandName ?? lastScheduledCart;

  // If an active enclosure ID is provided (e.g. 'ClubCar_Precedent_Rail_Enclosure' or 'Liberty_Fin_Enclosure')
  const isEnclosureId =
    Boolean(enclosureIdOrBrand) &&
    !['yamaha', 'club car', 'clubcar', 'ezgo', 'e-z-go', 'carryall', 'umax', 'liberty'].includes(
      enclosureIdOrBrand!.trim().toLowerCase()
    );

  if (isEnclosureId && enclosureIdOrBrand) {
    const prefixedEnclosure = applyActiveCartPrefix(enclosureIdOrBrand, activeCart);
    const prefixedColor = applyActiveCartPrefix(colorId, activeCart);
    if (prefixedColor.startsWith(`${prefixedEnclosure}_`)) {
      emitUIInteraction({ cart: prefixedColor });
      return;
    }
    emitUIInteraction({ cart: `${prefixedEnclosure}_${cleanSuffix}` });
    return;
  }

  // Fallback to brand-based format if specific enclosure ID is not provided
  const rawCart =
    activeCart ||
    enclosureIdOrBrand ||
    (_finish && !['metallic', 'gloss', 'matte', 'canvas', 'pattern'].includes(_finish.toLowerCase())
      ? _finish
      : undefined);

  const brandPrefix = resolveCartPrefix(rawCart);

  let finalId = applyActiveCartPrefix(colorId, rawCart);
  if (!finalId.includes('_Enclosure_')) {
    finalId = `${brandPrefix}_Enclosure_${cleanSuffix}`;
  }

  emitUIInteraction({ cart: finalId });
}

export function sendAccessoryMessage(accessories: string[]): void {
  emitUIInteraction({ cart: accessories.join(',') });
}

export function sendCoverMessage(
  coverId: string,
  cartName?: string,
  wheelIdOrName?: string
): void {
  const cartPrefix = resolveCartPrefix(cartName ?? lastScheduledCart);
  const currentWheel = wheelIdOrName
    ? normalizeWheelName(wheelIdOrName)
    : activeWheelByCart[cartPrefix] || 'Standard';

  if (isTireCoverKey(coverId)) {
    const activeTireCover = activeTireCoverByCart[cartPrefix];
    if (activeTireCover) {
      // Toggle OFF active Tyre Cover independently of Cart Cover
      emitUIInteraction({ cart: `${cartPrefix}_${activeTireCover}` });
      activeTireCoverByCart[cartPrefix] = null;
      return;
    }

    // Toggle ON Tyre Cover: StandardTireCover for Standard wheels, AddonTireCover for aftermarket wheels
    const tireCoverVariant = getTireCoverVariantForWheel(currentWheel);
    emitUIInteraction({ cart: `${cartPrefix}_${tireCoverVariant}` });
    activeTireCoverByCart[cartPrefix] = tireCoverVariant;
    return;
  }

  const activeUncovered = activeUncoveredCoverByCart[cartPrefix];
  if (activeUncovered) {
    // Cart Cover was in Uncovered state -> turn OFF <CartPrefix>_Uncover on deselect
    emitUIInteraction({ cart: `${cartPrefix}_Uncover` });
    activeUncoveredCoverByCart[cartPrefix] = null;
    return;
  }

  const activeCartCover = activeCartCoverByCart[cartPrefix];
  if (activeCartCover) {
    // Toggle OFF Cart Cover
    emitUIInteraction({ cart: `${cartPrefix}_Cover` });
    activeCartCoverByCart[cartPrefix] = null;
    return;
  }

  // Toggle ON Cart Cover: unified <CartPrefix>_Cover (e.g. ClubCar_Cover)
  emitUIInteraction({ cart: `${cartPrefix}_Cover` });
  activeCartCoverByCart[cartPrefix] = 'Cover';
}

/**
 * Toggles Cart Cover between Covered (<CartPrefix>_Cover) and Uncovered (<CartPrefix>_Uncover),
 * turning OFF the previous mesh before turning ON the next one.
 */
export function sendCoverVisibilityMessage(
  isCovered: boolean,
  cartName?: string,
  _wheelIdOrName?: string,
  onBeforeShowUncovered?: () => void
): void {
  void _wheelIdOrName;
  const cartPrefix = resolveCartPrefix(cartName ?? lastScheduledCart);

  if (isCovered) {
    if (activeUncoveredCoverByCart[cartPrefix]) {
      emitUIInteraction({ cart: `${cartPrefix}_Uncover` });
      activeUncoveredCoverByCart[cartPrefix] = null;
    }
    if (!activeCartCoverByCart[cartPrefix]) {
      emitUIInteraction({ cart: `${cartPrefix}_Cover` });
      activeCartCoverByCart[cartPrefix] = 'Cover';
    }
  } else {
    if (activeCartCoverByCart[cartPrefix]) {
      emitUIInteraction({ cart: `${cartPrefix}_Cover` });
      activeCartCoverByCart[cartPrefix] = null;
    }
    onBeforeShowUncovered?.();
    if (!activeUncoveredCoverByCart[cartPrefix]) {
      emitUIInteraction({ cart: `${cartPrefix}_Uncover` });
      activeUncoveredCoverByCart[cartPrefix] = 'Uncover';
    }
  }
}

export function sendFoldMessage(
  isFolded: boolean,
  enclosureId?: string | null,
  cartName?: string
): void {
  if (!enclosureId || enclosureId.toLowerCase() === 'none') {
    return;
  }
  const cartPrefix = resolveCartPrefix(cartName ?? lastScheduledCart);
  let prefixedEnclosure = applyActiveCartPrefix(enclosureId, cartName);
  if (!prefixedEnclosure.toLowerCase().startsWith(`${cartPrefix.toLowerCase()}_`)) {
    prefixedEnclosure = `${cartPrefix}_${prefixedEnclosure}`;
  }
  emitUIInteraction({ cart: `${prefixedEnclosure}_${isFolded ? 'Fold' : 'Unfold'}` });
}

export function sendMapMessage(mapId: string): void {
  emitUIInteraction({ cart: mapId });
}

export function sendTabCineMessage(_cineId?: string): void {
  void _cineId;
  // Disabled per user request: Cine_ post messages removed
}

export function sendCamMessage(camMode: string): void {
  emitUIInteraction({ cart: camMode });
}

export function sendMuteAudioMessage(): void {
  emitUIInteraction({ cart: 'mute' });
}

export function sendUnmuteAudioMessage(): void {
  emitUIInteraction({ cart: 'unmute' });
}
