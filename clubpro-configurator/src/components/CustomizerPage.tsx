import React, { useState, useRef, useEffect, useMemo } from 'react';
import { useParams, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import type { BrandOption, CartModelItem } from './BrandSelector';
import { useClubProData } from '../context/ClubProDataContext';
import {
  fetchProductsForCartModel,
  hydrateAccessoriesWithApiMetadata,
  hydrateEnclosuresWithApiMetadata,
  type ApiModelProduct,
} from '../services/clubProApi';
// import Header from './Header';
import IframeSettingsModal from './IframeSettingsModal';
import CartDrawer, { type ConfigurationSummaryItem } from './CartDrawer';
import ExperienceLoadingScreen from './ExperienceLoadingScreen';
import CustomizerViewport from './CustomizerViewport';
import CustomizerSidebar from './CustomizerSidebar';
import MobileCustomizerBar from './MobileCustomizerBar';
import {
  getModelConfig,
  type CartColorConfig,
  type EnclosureColorConfig,
  DEFAULT_ENCLOSURE_COLORS,
  EZGO_ENCLOSURE_COLORS,
  type CartEnclosureConfig,
  type CartSeatConfig,
  type CartWheelConfig,
  enclosuresData,
} from '../data';
import {
  ACCESSORY_OPTIONS,
  BILLING_QUANTITY_PER_ITEM,
  DEFAULT_ENCLOSURE_IMG,
  ENABLED_TAB_IDS,
  ENCLOSURE_IMAGE_MAP,
  getAccessoriesForBrand,
  PREVIEW_IMAGE_MAP,
  WHEEL_IMAGE_MAP,
  type TabType,
} from '../data/customizerConfig';

import {
  sendBuildToGreenGrassCart,
  type GreenGrassCartBridgeItem,
} from '../utils/greenGrassBridge';
import { captureLeftRightSnapshots } from '../utils/captureStreamSnapshots';
import {
  addStreamMessageListener,
  cancelStartupSequence,
  resolveCartPrefix,
  sendStartupSequence,
  sendRimMessage,
  resetRimGroupState,
  sendInteriorMessage,
  sendEnclosureMessage,
  sendEnclosureColorMessage,
  sendCoverMessage,
  sendCoverVisibilityMessage,
  sendFoldMessage,
  sendMapMessage,
} from '../utils/pixelStreaming';

declare global {
  interface Window {
    unrealClient?: {
      emitUIInteraction?: (data: Record<string, unknown>) => void;
    };
  }
}

interface CustomizerPageProps {
  brand?: BrandOption;
  modelParam?: string;
  onBack?: () => void;
  onSaveBuild?: () => void;
  onContactUs?: () => void;
  saveFeedback?: boolean;
}

export type { TabType };
export type ColorOption = CartColorConfig;
export type EnclosureColorOption = EnclosureColorConfig;
export type EnclosureOption = CartEnclosureConfig;
export type SeatOption = CartSeatConfig;
export type WheelOption = CartWheelConfig;

const CART_COVER_ACCESSORY_ID = 'cart-cover';
const TIRE_COVER_ACCESSORY_ID = 'tyre-cover';

// Enclosures that support the Fold / Unfold toggle in Unreal Engine
const FOLDABLE_ENCLOSURE_IDS: ReadonlySet<string> = new Set([
  'clubcar_precedent_rail_enclosure',
  'ezgo_rxv_3sided_enclosure',
  '3_sided_enclosure_rxv',
  'yamaha_rail_enclosure',
]);

const getUnrealEnclosureId = (enc?: CartEnclosureConfig | null): string =>
  (enc?.unrealId || enc?.id || '').trim();

const isFoldableEnclosure = (encOrId?: CartEnclosureConfig | string | null): boolean => {
  if (!encOrId) return false;
  const rawId = typeof encOrId === 'string' ? encOrId : getUnrealEnclosureId(encOrId);
  return Boolean(rawId && FOLDABLE_ENCLOSURE_IDS.has(rawId.trim().toLowerCase()));
};

function applyEnclosureVariantForColor(
  enc: EnclosureOption,
  colorName?: string
): EnclosureOption {
  if (!enc.apiVariants || enc.apiVariants.length === 0) return enc;
  const normalizedTarget = (colorName || '').trim().toLowerCase();
  const matched =
    (normalizedTarget
      ? enc.apiVariants.find((v) => v.colorName.trim().toLowerCase() === normalizedTarget)
      : undefined) || enc.apiVariants[0];

  return {
    ...enc,
    apiProductId: matched.apiProductId,
    sku: matched.sku,
    stock: matched.stock,
    moqEnabled: matched.moqEnabled,
    moqQuantity: matched.moqQuantity,
    price: matched.price > 0 ? matched.price : enc.price,
    msrp: matched.regularPrice > 0 ? matched.regularPrice : enc.msrp,
  };
}

const BRAND_DISPLAY_TITLES: Record<string, string> = {
  'club-car': 'Club Car Precedent',
  clubcar: 'Club Car Precedent',
  carryall: 'Club Car Carryall',
  ezgo: 'EZGO Express RXV',
  liberty: 'EZGO Liberty',
  yamaha: 'Yamaha Drive2',
  umax: 'Yamaha Umax',
};

export const CustomizerPage: React.FC<CustomizerPageProps> = ({
  brand: propBrand,
  modelParam,
  onBack: propOnBack,
  onSaveBuild: propOnSaveBuild,
  // onContactUs,
  // saveFeedback = false,
}) => {
  const { model, name } = useParams<{ model?: string; name?: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const {
    brandGroups,
    resolveBrandByParam,
    resolveBrandGroupByModelId,
  } = useClubProData();

  const [showExperienceLoading, setShowExperienceLoading] = useState<boolean>(() => {
    return searchParams.get('loading') !== 'false';
  });

  // Resolve cart brand/model from props or URL route/search parameters
  const pathnameMatch = location.pathname.match(/^\/(?:product|customizer)\/([^/?#]+)/i);
  const pathnameModel = pathnameMatch?.[1] ? decodeURIComponent(pathnameMatch[1]) : undefined;
  const paramValue =
    modelParam ||
    model ||
    name ||
    pathnameModel ||
    searchParams.get('model') ||
    searchParams.get('name') ||
    searchParams.get('brand');

  const brand = propBrand || resolveBrandByParam(paramValue);
  const activeBrandGroup = useMemo(
    () => resolveBrandGroupByModelId(paramValue || brand.id),
    [resolveBrandGroupByModelId, paramValue, brand.id]
  );
  const modelConfig = getModelConfig(brand.name);
  const colorOptions = modelConfig.colors;

  // Fetch live product IDs, SKUs, prices, stock, and MOQ quantities via `POST /api/products/search`
  const searchModelKey = `${activeBrandGroup.apiSlug}:${brand.id.toLowerCase()}`;
  const [apiProducts, setApiProducts] = useState<ApiModelProduct[]>([]);
  const [loadedSearchKey, setLoadedSearchKey] = useState<string>('');
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(true);

  useEffect(() => {
    let cancelled = false;

    setIsLoadingCatalog(true);
    fetchProductsForCartModel(brand.id, activeBrandGroup.apiSlug)
      .then((products) => {
        if (cancelled) return;
        setApiProducts(products);
        setLoadedSearchKey(searchModelKey);
        setIsLoadingCatalog(false);
      })
      .catch((err) => {
        console.warn(`[ClubPro API] Product search failed (${searchModelKey}):`, err);
        if (cancelled) return;
        setApiProducts([]);
        setLoadedSearchKey(searchModelKey);
        setIsLoadingCatalog(false);
      });

    return () => {
      cancelled = true;
    };
  }, [brand.id, activeBrandGroup.apiSlug, searchModelKey]);

  const isEzgoBrand =
    brand.id.toLowerCase().includes('ezgo') || brand.name.toLowerCase().includes('ezgo');

  const enclosureColorOptions: EnclosureColorOption[] = isEzgoBrand
    ? EZGO_ENCLOSURE_COLORS
    : modelConfig.enclosureColors || DEFAULT_ENCLOSURE_COLORS;

  const isCatalogPending = isLoadingCatalog || loadedSearchKey !== searchModelKey;

  const baseEnclosures: EnclosureOption[] = useMemo(
    () =>
      modelConfig.enclosures && modelConfig.enclosures.length > 0
        ? (modelConfig.enclosures as EnclosureOption[])
        : (enclosuresData as unknown as EnclosureOption[]),
    [modelConfig.enclosures]
  );

  const seatOptions = modelConfig.seats;
  const wheelOptions = modelConfig.wheels;

  const baseAccessories = useMemo(() => getAccessoriesForBrand(brand.id), [brand.id]);

  const brandAccessories = useMemo(() => {
    if (isCatalogPending) return [];
    return hydrateAccessoriesWithApiMetadata(baseAccessories, apiProducts);
  }, [isCatalogPending, baseAccessories, apiProducts]);

  const brandDisplayTitle =
    brand.modelTitle ||
    BRAND_DISPLAY_TITLES[brand.id.toLowerCase()] ||
    modelConfig.brand.modelName ||
    brand.name;

  const onBack = propOnBack || (() => navigate('/brands'));

  useEffect(() => {
    document.title = `Build Your ${activeBrandGroup.displayName} | Club Pro Configurator`;
  }, [activeBrandGroup.displayName]);

  const [selectedColor, setSelectedColor] = useState<ColorOption>(() => {
    return colorOptions.find((c) => c.id === modelConfig.defaults.colorId) || colorOptions[0];
  });
  const [selectedEnclosureColor, setSelectedEnclosureColor] = useState<EnclosureColorOption>(
    () => {
      const beige = enclosureColorOptions.find(
        (c) =>
          c.id === modelConfig.defaults.enclosureColorId ||
          c.name.toLowerCase() === 'beige' ||
          c.id === '_Beige'
      );
      return beige || enclosureColorOptions[0];
    }
  );
  const [selectedEnclosure, setSelectedEnclosure] = useState<EnclosureOption | null>(null);

  const enclosureOptions: EnclosureOption[] = useMemo(() => {
    if (isCatalogPending) return [];
    const hydrated = hydrateEnclosuresWithApiMetadata(baseEnclosures, apiProducts);
    return hydrated.map((enc) => applyEnclosureVariantForColor(enc, selectedEnclosureColor?.name));
  }, [isCatalogPending, baseEnclosures, apiProducts, selectedEnclosureColor?.name]);
  const [selectedSeats, setSelectedSeats] = useState<SeatOption>(() => {
    return seatOptions.find((s) => s.id === modelConfig.defaults.seatId) || seatOptions[0];
  });
  const [selectedWheel, setSelectedWheel] = useState<WheelOption>(() => {
    return wheelOptions.find((w) => w.id === modelConfig.defaults.wheelId) || wheelOptions[0];
  });
  const [selectedAccessories, setSelectedAccessories] = useState<string[]>([]);

  const hasSelectedEnclosureColorRef = useRef<boolean>(false);
  const isEnclosureHiddenByCoverRef = useRef<boolean>(false);

  const activeTargetIdsRef = useRef({
    enclosure: '',
    color: modelConfig.defaults.colorId,
    enclosureColor:
      DEFAULT_ENCLOSURE_COLORS.find(
        (c) =>
          c.id === modelConfig.defaults.enclosureColorId ||
          c.name.toLowerCase() === 'beige' ||
          c.id === '_Beige'
      )?.id || '_Beige',
    seats: modelConfig.defaults.seatId,
    wheels: modelConfig.defaults.wheelId,
    accessories: modelConfig.defaults.accessoryIds[0] || 'rear-seat',
  });

  useEffect(() => {
    const config = getModelConfig(brand.name);
    const defColor =
      config.colors.find((c) => c.id === config.defaults.colorId) || config.colors[0];
    const isEzgo =
      brand.id.toLowerCase().includes('ezgo') || brand.name.toLowerCase().includes('ezgo');
    const encColors = isEzgo
      ? EZGO_ENCLOSURE_COLORS
      : config.enclosureColors || DEFAULT_ENCLOSURE_COLORS;
    const defEncColor =
      encColors.find(
        (c) =>
          c.id === config.defaults.enclosureColorId ||
          c.name.toLowerCase() === 'beige' ||
          c.id === '_Beige'
      ) || encColors[0];
    const defSeats =
      config.seats.find((s) => s.id === config.defaults.seatId) || config.seats[0];
    const defWheel =
      config.wheels.find((w) => w.id === config.defaults.wheelId) || config.wheels[0];

    activeTargetIdsRef.current = {
      enclosure: '',
      color: defColor.id,
      enclosureColor: defEncColor.unrealColorId || defEncColor.id,
      seats: defSeats.id,
      wheels: defWheel.id,
      accessories: config.defaults.accessoryIds[0] || 'rear-seat',
    };

    hasSelectedEnclosureColorRef.current = false;
    isEnclosureHiddenByCoverRef.current = false;

    setSelectedColor(defColor);
    setSelectedEnclosureColor(defEncColor);
    setSelectedEnclosure(null);
    setSelectedSeats(defSeats);
    setSelectedWheel(defWheel);
    resetRimGroupState(brand.name);
    setSelectedAccessories([]);
    setIsCartCoverVisible(true);
    setFoldStateByEnclosure({});
  }, [brand.id, brand.name]);

  // Empty cart localStorage on refresh/mount
  useEffect(() => {
    try {
      localStorage.removeItem('cart_build');
      localStorage.removeItem('customizer_cart');
    } catch {
      // ignore storage errors
    }
  }, []);

  // StreamPixel Web SDK App ID & Share URL (matches CartCovers / Customizer)
  const DEFAULT_STREAM_APP_ID = '6ac7661e2b047825b6d0526e';
  const DEFAULT_STREAM_URL = `https://share.streampixel.io/${DEFAULT_STREAM_APP_ID}`;
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [useIframe, setUseIframe] = useState<boolean>(() => {
    const streamParam = searchParams.get('stream');
    if (streamParam === 'false' || streamParam === '0') return false;
    if (streamParam === 'true' || streamParam === '1') return true;
    const stored = localStorage.getItem('customizer_use_iframe');
    return stored !== null ? stored === 'true' : true;
  });
  const [iframeUrl, setIframeUrl] = useState<string>(() => {
    const queryAppId = searchParams.get('appId')?.trim();
    if (queryAppId) {
      return queryAppId.startsWith('http')
        ? queryAppId
        : `https://share.streampixel.io/${queryAppId}`;
    }
    if (brand.shareId?.trim()) {
      return brand.shareId.startsWith('http')
        ? brand.shareId
        : `https://share.streampixel.io/${brand.shareId.trim()}`;
    }
    return localStorage.getItem('customizer_iframe_url') || DEFAULT_STREAM_URL;
  });
  const [iframeReloadKey, setIframeReloadKey] = useState<number>(0);
  const [isIframeModalOpen, setIsIframeModalOpen] = useState(false);

  const [isStreamReady, setIsStreamReady] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<{ message: string; code?: string } | null>(null);
  const [isSwitchingCart, setIsSwitchingCart] = useState<boolean>(false);
  const [switchingTargetTitle, setSwitchingTargetTitle] = useState<string>('');
  const latestBrandRef = useRef({ id: brand.id, name: brand.name });
  const latestIframeKeyRef = useRef<number>(0);
  const handledLoadingCompleteKeyRef = useRef<number>(-1);
  const iframeReloadSafetyTimerRef = useRef<number | null>(null);
  const streamConnectTimeoutRef = useRef<number | null>(null);

  useEffect(() => {
    latestBrandRef.current = { id: brand.id, name: brand.name };
  }, [brand.id, brand.name]);

  useEffect(() => {
    return () => {
      if (iframeReloadSafetyTimerRef.current) {
        clearTimeout(iframeReloadSafetyTimerRef.current);
      }
      if (streamConnectTimeoutRef.current) {
        clearTimeout(streamConnectTimeoutRef.current);
      }
    };
  }, []);

  // Guard against endless 92% loading if the embedded stream never answers.
  useEffect(() => {
    if (!useIframe || isStreamReady || streamError) {
      if (streamConnectTimeoutRef.current) {
        clearTimeout(streamConnectTimeoutRef.current);
        streamConnectTimeoutRef.current = null;
      }
      return;
    }
    streamConnectTimeoutRef.current = window.setTimeout(() => {
      setStreamError({
        code: 'STREAM_TIMEOUT',
        message: 'Timed out waiting for the 3D streaming session to initialize. Please retry.',
      });
      setIsSwitchingCart(false);
    }, 90_000);
    return () => {
      if (streamConnectTimeoutRef.current) {
        clearTimeout(streamConnectTimeoutRef.current);
        streamConnectTimeoutRef.current = null;
      }
    };
  }, [useIframe, isStreamReady, streamError, iframeReloadKey]);

  const [selectedOption, setSelectedOption] = useState<'studio' | 'environment'>('environment');
  const [foldStateByEnclosure, setFoldStateByEnclosure] = useState<Record<string, boolean>>({});
  const [isCartCoverVisible, setIsCartCoverVisible] = useState<boolean>(true);
  const isStudioLightingOn = true;
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);

  // Switch between cart models: clear customizations; reload 3D stream only when the 3D Unreal cart changes
  const handleSwitchCartModel = (nextModel: CartModelItem) => {
    if (nextModel.id.toLowerCase() === brand.id.toLowerCase()) {
      return;
    }

    const sameUnrealCart =
      resolveCartPrefix(nextModel.name) === resolveCartPrefix(brand.name) &&
      (nextModel.shareId || '') === (brand.shareId || '');

    if (sameUnrealCart) {
      // Hide any active 3D meshes in the running stream while swapping the API product catalog
      if (selectedAccessories.includes(CART_COVER_ACCESSORY_ID)) {
        sendCoverMessage(CART_COVER_ACCESSORY_ID, brand.name, selectedWheel?.id);
      }
      if (selectedAccessories.includes(TIRE_COVER_ACCESSORY_ID)) {
        sendCoverMessage(TIRE_COVER_ACCESSORY_ID, brand.name, selectedWheel?.id);
      }
      if (selectedEnclosure && !isEnclosureHiddenByCoverRef.current) {
        hideActiveEnclosureMesh(selectedEnclosure);
      }
    } else {
      cancelStartupSequence();
      resetRimGroupState(nextModel.name);
    }

    latestBrandRef.current = { id: nextModel.id, name: nextModel.name };

    setSelectedEnclosure(null);
    setSelectedAccessories([]);
    setIsCartCoverVisible(true);
    setFoldStateByEnclosure({});
    hasSelectedEnclosureColorRef.current = false;
    isEnclosureHiddenByCoverRef.current = false;
    setIsCartDrawerOpen(false);
    setSelectedOption('environment');
    setShowExperienceLoading(false);

    try {
      localStorage.removeItem('cart_build');
      localStorage.removeItem('customizer_cart');
    } catch {
      // ignore storage errors
    }

    if (!sameUnrealCart) {
      if (iframeReloadSafetyTimerRef.current) {
        clearTimeout(iframeReloadSafetyTimerRef.current);
        iframeReloadSafetyTimerRef.current = null;
      }

      if (useIframe) {
        setSwitchingTargetTitle(nextModel.modelTitle);
        setIsSwitchingCart(true);
      }

      const nextUrl = nextModel.shareId?.trim()
        ? nextModel.shareId.startsWith('http')
          ? nextModel.shareId
          : `https://share.streampixel.io/${nextModel.shareId.trim()}`
        : localStorage.getItem('customizer_iframe_url') || DEFAULT_STREAM_URL;
      setIframeUrl(nextUrl);
      setIframeReloadKey((prev) => {
        const nextKey = prev + 1;
        latestIframeKeyRef.current = nextKey;
        return nextKey;
      });
    }

    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete('model');
    nextParams.delete('name');
    nextParams.delete('brand');
    const queryString = nextParams.toString();
    navigate(`/product/${nextModel.id}${queryString ? `?${queryString}` : ''}`, { replace: true });
  };

  // Subscribe to incoming postMessages / SDK events from Unreal / StreamPixel / StreamInn
  useEffect(() => {
    const unsubscribe = addStreamMessageListener((data) => {
      if (data && typeof data === 'object') {
        const rec = data as Record<string, unknown>;
        const msgType = typeof rec.type === 'string' ? rec.type.trim().toLowerCase() : '';
        const msgEvent = typeof rec.event === 'string' ? rec.event.trim().toLowerCase() : '';

        if (
          msgType === 'streaminn:session-error' ||
          msgEvent === 'session-error' ||
          msgType === 'streaminn:session-ended' ||
          msgEvent === 'session-ended'
        ) {
          const reason = typeof rec.reason === 'string' ? rec.reason : undefined;
          const code = typeof rec.code === 'string' ? rec.code : reason;
          const message =
            typeof rec.message === 'string' && rec.message.trim()
              ? rec.message
              : 'The 3D streaming session failed or ended.';
          if (msgType === 'streaminn:session-error' || msgEvent === 'session-error' || reason !== 'viewer_ended') {
            setStreamError({ message, ...(code ? { code } : {}) });
            setIsStreamReady(false);
            setIsSwitchingCart(false);
            setShowExperienceLoading(true);
            return;
          }
        }
      }

      const isConnectionReady = (() => {
        if (!data || typeof data !== 'object') return false;
        const rec = data as Record<string, unknown>;
        const msgType = typeof rec.type === 'string' ? rec.type.trim().toLowerCase() : '';
        const msgEvent = typeof rec.event === 'string' ? rec.event.trim().toLowerCase() : '';
        return msgEvent === 'connection-ready' || msgType === 'streaminn:connection-ready';
      })();

      const isLoadingComplete = (() => {
        if (!data) return false;
        if (typeof data === 'object') {
          const rec = data as Record<string, unknown>;
          const msgType = typeof rec.type === 'string' ? rec.type.trim().toLowerCase() : '';
          const msgVal = typeof rec.value === 'string' ? rec.value.trim().toLowerCase() : '';
          const msgEvent = typeof rec.event === 'string' ? rec.event.trim().toLowerCase() : '';
          return (
            (msgType === 'stream-state' && msgVal === 'loadingcomplete') ||
            msgEvent === 'stream-ready' ||
            msgType === 'streaminn:stream-ready'
          );
        }
        if (typeof data === 'string') {
          return data.toLowerCase().includes('loadingcomplete');
        }
        return false;
      })();

      if (isConnectionReady || isLoadingComplete) {
        setStreamError(null);
        const currentKey = latestIframeKeyRef.current;
        if (handledLoadingCompleteKeyRef.current !== currentKey) {
          handledLoadingCompleteKeyRef.current = currentKey;
          const currentBrand = latestBrandRef.current;
          const cfg = getModelConfig(currentBrand.name);
          sendStartupSequence(currentBrand.name, cfg.defaults.colorId, undefined, 300, true);
        }

        if (isLoadingComplete) {
          setIsStreamReady(true);
          if (iframeReloadSafetyTimerRef.current) {
            clearTimeout(iframeReloadSafetyTimerRef.current);
            iframeReloadSafetyTimerRef.current = null;
          }
          iframeReloadSafetyTimerRef.current = window.setTimeout(() => {
            setIsSwitchingCart(false);
            setSwitchingTargetTitle('');
          }, 850);
        }
      }
    });
    return unsubscribe;
  }, []);

  const handleRetryStream = () => {
    setStreamError(null);
    setIsStreamReady(false);
    handledLoadingCompleteKeyRef.current = -1;
    setShowExperienceLoading(true);
    setIframeReloadKey((prev) => {
      const nextKey = prev + 1;
      latestIframeKeyRef.current = nextKey;
      return nextKey;
    });
  };

  const emitEnclosureWithActiveColor = (enc: EnclosureOption) => {
    const unrealEncId = getUnrealEnclosureId(enc);
    sendEnclosureMessage(unrealEncId, enc.name, brand.name);

    if (hasSelectedEnclosureColorRef.current && activeTargetIdsRef.current.enclosureColor) {
      sendEnclosureColorMessage(
        activeTargetIdsRef.current.enclosureColor,
        'metallic',
        selectedEnclosureColor.name,
        unrealEncId,
        brand.name
      );
    }
  };

  const showActiveEnclosureMesh = (enc: EnclosureOption) => {
    const unrealEncId = getUnrealEnclosureId(enc);
    const isEncFolded = isFoldableEnclosure(enc) && Boolean(foldStateByEnclosure[enc.id]);
    if (isEncFolded) {
      sendFoldMessage(true, unrealEncId, brand.name);
    } else {
      emitEnclosureWithActiveColor(enc);
    }
  };

  const hideActiveEnclosureMesh = (enc: EnclosureOption) => {
    const unrealEncId = getUnrealEnclosureId(enc);
    const isEncFolded = isFoldableEnclosure(enc) && Boolean(foldStateByEnclosure[enc.id]);
    if (isEncFolded) {
      sendFoldMessage(true, unrealEncId, brand.name);
    } else {
      sendEnclosureMessage(unrealEncId, enc.name, brand.name);
    }
  };

  const handleEnvToggle = (isEnvironment: boolean) => {
    const newEnv = isEnvironment ? 'environment' : 'studio';
    setSelectedOption(newEnv);
    sendMapMessage(isEnvironment ? 'GolfCourse' : 'Studio');
  };

  const isCartCoverSelected = selectedAccessories.includes(CART_COVER_ACCESSORY_ID);
  const isCartCoverDisplayed = isCartCoverSelected && isCartCoverVisible;

  const canShowFoldToggle = Boolean(
    selectedEnclosure &&
      isFoldableEnclosure(selectedEnclosure) &&
      !isCartCoverDisplayed
  );
  const isFolded = selectedEnclosure
    ? Boolean(foldStateByEnclosure[selectedEnclosure.id])
    : false;

  const handleCartCoverVisibilityToggle = (shouldCover: boolean) => {
    if (!isCartCoverSelected || isCartCoverVisible === shouldCover) return;

    setIsCartCoverVisible(shouldCover);

    if (shouldCover) {
      // Covered: hide active enclosure mesh (if any), turn OFF Uncovered, turn ON Covered
      if (selectedEnclosure && !isEnclosureHiddenByCoverRef.current) {
        hideActiveEnclosureMesh(selectedEnclosure);
        isEnclosureHiddenByCoverRef.current = true;
      }
      sendCoverVisibilityMessage(true, brand.name, selectedWheel?.id);
    } else {
      // Uncovered: turn OFF Covered, restore active enclosure mesh (and its color/fold), then emit Uncovered last
      sendCoverVisibilityMessage(false, brand.name, selectedWheel?.id, () => {
        if (isEnclosureHiddenByCoverRef.current && selectedEnclosure) {
          showActiveEnclosureMesh(selectedEnclosure);
          isEnclosureHiddenByCoverRef.current = false;
        }
      });
    }
  };

  const handleFoldToggle = (shouldFold: boolean) => {
    if (!selectedEnclosure || !isFoldableEnclosure(selectedEnclosure)) return;
    const currentFolded = Boolean(foldStateByEnclosure[selectedEnclosure.id]);
    if (currentFolded === shouldFold) return;
    setFoldStateByEnclosure((prev) => ({
      ...prev,
      [selectedEnclosure.id]: shouldFold,
    }));

    const unrealEncId = getUnrealEnclosureId(selectedEnclosure);
    if (shouldFold) {
      sendEnclosureMessage(unrealEncId, selectedEnclosure.name, brand.name);
      sendFoldMessage(true, unrealEncId, brand.name);
    } else {
      sendFoldMessage(true, unrealEncId, brand.name);
      emitEnclosureWithActiveColor(selectedEnclosure);
    }
  };

  const toggleAccessory = (id: string) => {
    const accObj =
      brandAccessories.find((a) => a.id === id) || ACCESSORY_OPTIONS.find((a) => a.id === id);
    if (accObj?.disabled) return;

    const isCurrentlySelected = selectedAccessories.includes(id);
    activeTargetIdsRef.current.accessories = id;
    setSelectedAccessories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );

    if (id === CART_COVER_ACCESSORY_ID) {
      if (!isCurrentlySelected) {
        setIsCartCoverVisible(true);
        if (selectedEnclosure && !isEnclosureHiddenByCoverRef.current) {
          hideActiveEnclosureMesh(selectedEnclosure);
          isEnclosureHiddenByCoverRef.current = true;
        }
        sendCoverMessage(id, brand.name, selectedWheel?.id);
      } else {
        // Cart Cover deselected: turns OFF whichever state is active (Covered or Uncovered)
        sendCoverMessage(id, brand.name, selectedWheel?.id);
        setIsCartCoverVisible(true);
        if (isEnclosureHiddenByCoverRef.current && selectedEnclosure) {
          showActiveEnclosureMesh(selectedEnclosure);
          isEnclosureHiddenByCoverRef.current = false;
        }
      }
    } else if (id === TIRE_COVER_ACCESSORY_ID) {
      sendCoverMessage(id, brand.name, selectedWheel?.id);
    }
  };

  const handleEnclosureColorSwatchClick = (_trackIndex: number, color: EnclosureColorOption) => {
    hasSelectedEnclosureColorRef.current = true;
    const unrealColorKey = color.unrealColorId || color.id;
    activeTargetIdsRef.current.enclosureColor = unrealColorKey;
    setSelectedEnclosureColor(color);

    if (selectedEnclosure) {
      setSelectedEnclosure((prev) =>
        prev ? applyEnclosureVariantForColor(prev, color.name) : prev
      );

      sendEnclosureColorMessage(
        unrealColorKey,
        'metallic',
        color.name,
        getUnrealEnclosureId(selectedEnclosure),
        brand.name
      );
    }
  };

  const handleToggleEnclosure = (enc: EnclosureOption, isSelected: boolean) => {
    if (isSelected) {
      handleRemoveEnclosure();
    } else {
      if (
        selectedEnclosure &&
        selectedEnclosure.id !== enc.id &&
        !isEnclosureHiddenByCoverRef.current
      ) {
        hideActiveEnclosureMesh(selectedEnclosure);
      }

      const nextEnc = applyEnclosureVariantForColor(enc, selectedEnclosureColor?.name);
      activeTargetIdsRef.current.enclosure = getUnrealEnclosureId(nextEnc);
      setSelectedEnclosure(nextEnc);
      if (isCartCoverDisplayed) {
        isEnclosureHiddenByCoverRef.current = true;
      } else {
        isEnclosureHiddenByCoverRef.current = false;
        showActiveEnclosureMesh(nextEnc);
      }
    }
  };

  const unitTotalPrice =
    (ENABLED_TAB_IDS.has('enclosure') && selectedEnclosure ? selectedEnclosure.price : 0) +
    (ENABLED_TAB_IDS.has('seats') ? selectedSeats.price : 0) +
    (ENABLED_TAB_IDS.has('wheels') ? selectedWheel.price : 0) +
    (ENABLED_TAB_IDS.has('accessories')
      ? selectedAccessories.reduce((acc, curr) => {
          const found =
            brandAccessories.find((a) => a.id === curr) ||
            ACCESSORY_OPTIONS.find((a) => a.id === curr);
          return acc + (found?.price || 0);
        }, 0)
      : 0);

  // Every billed item purchased from Club Pro Configurator is ordered at quantity 12
  const totalPrice = unitTotalPrice * BILLING_QUANTITY_PER_ITEM;

  const formatLineTotal = (unitPrice: number): string =>
    `$${(unitPrice * BILLING_QUANTITY_PER_ITEM).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const enclosureImg = selectedEnclosure
    ? selectedEnclosure.imageUrl ||
      ENCLOSURE_IMAGE_MAP[selectedEnclosure.imageKey || ''] ||
      ENCLOSURE_IMAGE_MAP[getUnrealEnclosureId(selectedEnclosure)] ||
      DEFAULT_ENCLOSURE_IMG
    : DEFAULT_ENCLOSURE_IMG;

  const handleRemoveEnclosure = () => {
    if (!selectedEnclosure) return;
    const enclosureToRemove = selectedEnclosure;

    if (!isEnclosureHiddenByCoverRef.current) {
      hideActiveEnclosureMesh(enclosureToRemove);
    }
    isEnclosureHiddenByCoverRef.current = false;
    setSelectedEnclosure(null);
    activeTargetIdsRef.current.enclosure = '';
  };

  const handleSaveBuild = () => {
    try {
      const savedBuild = {
        brand: brand.name,
        modelTitle: brandDisplayTitle,
        enclosure: selectedEnclosure ? selectedEnclosure.name : 'None',
        enclosureId: selectedEnclosure ? selectedEnclosure.id : null,
        enclosureColor: selectedEnclosure ? selectedEnclosureColor.name : 'None',
        enclosureColorId: selectedEnclosure ? selectedEnclosureColor.id : null,
        accessories: selectedAccessories,
        totalPrice,
        timestamp: Date.now(),
      };
      localStorage.setItem('cart_build', JSON.stringify(savedBuild));
    } catch {
      // ignore storage errors
    }
    if (propOnSaveBuild) propOnSaveBuild();
  };

  const cartItemCount =
    (ENABLED_TAB_IDS.has('enclosure') && selectedEnclosure ? 1 : 0) +
    (ENABLED_TAB_IDS.has('wheels') && selectedWheel.price > 0 ? 1 : 0) +
    (ENABLED_TAB_IDS.has('seats') && selectedSeats.price > 0 ? 1 : 0) +
    (ENABLED_TAB_IDS.has('accessories') ? selectedAccessories.length : 0);

  const configurationItems: ConfigurationSummaryItem[] = [];

  if (ENABLED_TAB_IDS.has('enclosure') && selectedEnclosure) {
    configurationItems.push({
      id: 'enclosure',
      label: 'Enclosure',
      value: selectedEnclosure.name,
      image: enclosureImg,
      quantity: selectedEnclosure.price > 0 ? BILLING_QUANTITY_PER_ITEM : undefined,
      unitPrice: selectedEnclosure.price > 0 ? selectedEnclosure.price : undefined,
      priceLabel:
        selectedEnclosure.price > 0 ? formatLineTotal(selectedEnclosure.price) : 'Included',
      onRemove: handleRemoveEnclosure,
    });
  }

  if (ENABLED_TAB_IDS.has('enclosureColors') && selectedEnclosure && selectedEnclosureColor) {
    configurationItems.push({
      id: 'enclosureColor',
      label: 'Color / Fabric',
      value: selectedEnclosureColor.name,
      image: selectedEnclosureColor.imageSrc,
      colorHex: selectedEnclosureColor.hex,
    });
  }

  if (ENABLED_TAB_IDS.has('seats') && selectedSeats) {
    configurationItems.push({
      id: 'seats',
      label: 'Seats',
      value: selectedSeats.displayName || selectedSeats.name,
      image: PREVIEW_IMAGE_MAP.seats,
      colorHex: selectedSeats.swatchHex,
      quantity: selectedSeats.price > 0 ? BILLING_QUANTITY_PER_ITEM : undefined,
      unitPrice: selectedSeats.price > 0 ? selectedSeats.price : undefined,
      priceLabel: selectedSeats.price > 0 ? formatLineTotal(selectedSeats.price) : 'Included',
      onRemove: () => {
        setSelectedSeats(seatOptions[0]);
        activeTargetIdsRef.current.seats = seatOptions[0].id;
        sendInteriorMessage(seatOptions[0].id, seatOptions[0].name, brand.name);
      },
    });
  }

  if (ENABLED_TAB_IDS.has('wheels') && selectedWheel) {
    configurationItems.push({
      id: 'wheels',
      label: 'Wheels',
      value: selectedWheel.displayName || selectedWheel.name,
      image: WHEEL_IMAGE_MAP[selectedWheel.id] || PREVIEW_IMAGE_MAP.wheelAndTires,
      quantity: selectedWheel.price > 0 ? BILLING_QUANTITY_PER_ITEM : undefined,
      unitPrice: selectedWheel.price > 0 ? selectedWheel.price : undefined,
      priceLabel: selectedWheel.price > 0 ? formatLineTotal(selectedWheel.price) : 'Included',
      onRemove:
        selectedWheel.id !== wheelOptions[0]?.id
          ? () => {
              setSelectedWheel(wheelOptions[0]);
              activeTargetIdsRef.current.wheels = wheelOptions[0].id;
              sendRimMessage(wheelOptions[0].id, wheelOptions[0].name, brand.name);
            }
          : undefined,
    });
  }

  if (ENABLED_TAB_IDS.has('accessories') && selectedAccessories.length > 0) {
    selectedAccessories.forEach((accId) => {
      const accItem =
        brandAccessories.find((a) => a.id === accId) ||
        ACCESSORY_OPTIONS.find((a) => a.id === accId);
      if (accItem) {
        configurationItems.push({
          id: `acc-${accId}`,
          label: 'Accessory',
          value: accItem.name,
          image: accItem.image,
          quantity: accItem.price > 0 ? BILLING_QUANTITY_PER_ITEM : undefined,
          unitPrice: accItem.price > 0 ? accItem.price : undefined,
          priceLabel: accItem.price > 0 ? formatLineTotal(accItem.price) : undefined,
          onRemove: () => toggleAccessory(accId),
        });
      }
    });
  }

  const [isSendingToCart, setIsSendingToCart] = useState(false);
  const [cartBridgeError, setCartBridgeError] = useState<string | null>(null);

  const handleProceedToCheckout = async () => {
    setCartBridgeError(null);
    const itemsToSend: GreenGrassCartBridgeItem[] = [];

    if (ENABLED_TAB_IDS.has('enclosure') && selectedEnclosure && selectedEnclosure.price > 0) {
      itemsToSend.push({
        id: selectedEnclosure.apiProductId ?? null,
        sku: selectedEnclosure.sku || '',
        name: selectedEnclosure.name,
        color: selectedEnclosureColor?.name || null,
        price: selectedEnclosure.price,
        qty: BILLING_QUANTITY_PER_ITEM,
        image: enclosureImg,
      });
    }

    if (ENABLED_TAB_IDS.has('accessories') && selectedAccessories.length > 0) {
      selectedAccessories.forEach((accId) => {
        const accItem =
          brandAccessories.find((a) => a.id === accId) ||
          ACCESSORY_OPTIONS.find((a) => a.id === accId);
        if (accItem && accItem.price > 0) {
          const accMeta = accItem as typeof accItem & {
            apiProductId?: number;
            sku?: string;
          };
          itemsToSend.push({
            id: accMeta.apiProductId ?? null,
            sku: accMeta.sku || '',
            name: accItem.name,
            price: accItem.price,
            qty: BILLING_QUANTITY_PER_ITEM,
            image: accItem.image || null,
          });
        }
      });
    }

    if (itemsToSend.length === 0) {
      setCartBridgeError('Please select an enclosure or accessory first.');
      return;
    }

    setIsSendingToCart(true);
    try {
      // Capture live 3D Left & Right angle snapshots from the StreamPixel WebRTC video
      const buildSnapshots = await captureLeftRightSnapshots(
        enclosureImg || brand.cartImage || null,
        brand.name
      );

      const ack = await sendBuildToGreenGrassCart({
        brand: activeBrandGroup?.name || brand.name,
        model: brandDisplayTitle || brand.name,
        items: itemsToSend,
        buildSnapshots,
        redirectToCheckout: true,
      });

      if (!ack.success) {
        setCartBridgeError(ack.error || 'Could not send build to Green Grass cart.');
      } else {
        setIsCartDrawerOpen(false);
      }
    } catch {
      setCartBridgeError('Failed to connect with Green Grass checkout. Please try again.');
    } finally {
      setIsSendingToCart(false);
    }
  };

  const handleClearCart = () => {
    if (selectedAccessories.includes(CART_COVER_ACCESSORY_ID)) {
      sendCoverMessage(CART_COVER_ACCESSORY_ID, brand.name, selectedWheel?.id);
    }
    if (selectedAccessories.includes(TIRE_COVER_ACCESSORY_ID)) {
      sendCoverMessage(TIRE_COVER_ACCESSORY_ID, brand.name, selectedWheel?.id);
    }
    if (selectedEnclosure) {
      handleRemoveEnclosure();
    }
    setSelectedAccessories([]);
    setIsCartCoverVisible(true);
  };

  return (
    <div className="flex flex-col flex-1 min-h-0 h-full w-full overflow-hidden select-none bg-[#eceef1]">
      {/* <Header
        onSaveBuild={handleSaveBuild}
        onContactUs={onContactUs}
        cartTotalPrice={totalPrice}
        cartItemCount={cartItemCount}
        isCartDrawerOpen={isCartDrawerOpen}
        onToggleCartDrawer={() => setIsCartDrawerOpen((prev) => !prev)}
        saveFeedback={saveFeedback}
      /> */}

      {/* Split Layout: Desktop (Left Studio 3D Viewport + Right White Panel) | Mobile (Viewport + Bottom Configurator) */}
      <div className="relative flex-1 min-h-0 flex flex-col md:flex-row w-full overflow-hidden">
        <CustomizerViewport
          iframeRef={iframeRef}
          useIframe={useIframe}
          iframeUrl={iframeUrl}
          iframeReloadKey={iframeReloadKey}
          cartImage={brand.cartImage}
          brandName={brand.name}
          selectedOption={selectedOption}
          onEnvToggle={handleEnvToggle}
          showFoldToggle={canShowFoldToggle}
          isFolded={isFolded}
          onFoldToggle={handleFoldToggle}
          showCoverToggle={isCartCoverSelected}
          isCartCoverVisible={isCartCoverVisible}
          onCoverVisibilityToggle={handleCartCoverVisibilityToggle}
          selectedColor={selectedColor}
          selectedEnclosure={selectedEnclosure}
          isStudioLightingOn={isStudioLightingOn}
          isSwitchingCart={isSwitchingCart}
          switchingToTitle={switchingTargetTitle || brandDisplayTitle}
          onBackToBrands={onBack}
        />

        <CustomizerSidebar
          activeBrandGroup={activeBrandGroup}
          brandGroups={brandGroups}
          currentModelId={brand.id}
          onSwitchModel={handleSwitchCartModel}
          isSwitchingCart={isSwitchingCart}
          isLoadingCatalog={isCatalogPending}
          enclosureOptions={enclosureOptions}
          selectedEnclosure={selectedEnclosure}
          onToggleEnclosure={handleToggleEnclosure}
          enclosureColorOptions={enclosureColorOptions}
          selectedEnclosureColor={selectedEnclosureColor}
          onSelectEnclosureColor={handleEnclosureColorSwatchClick}
          accessoryOptions={brandAccessories}
          selectedAccessories={selectedAccessories}
          onToggleAccessory={toggleAccessory}
          cartTotalPrice={totalPrice}
          cartItemCount={cartItemCount}
          onOpenBuildSummary={() => setIsCartDrawerOpen(true)}
        />

        <MobileCustomizerBar
          activeBrandGroup={activeBrandGroup}
          brandGroups={brandGroups}
          currentModelId={brand.id}
          onSwitchModel={handleSwitchCartModel}
          isSwitchingCart={isSwitchingCart}
          isLoadingCatalog={isCatalogPending}
          enclosureOptions={enclosureOptions}
          selectedEnclosure={selectedEnclosure}
          onToggleEnclosure={handleToggleEnclosure}
          enclosureColorOptions={enclosureColorOptions}
          selectedEnclosureColor={selectedEnclosureColor}
          onSelectEnclosureColor={handleEnclosureColorSwatchClick}
          accessoryOptions={brandAccessories}
          selectedAccessories={selectedAccessories}
          onToggleAccessory={toggleAccessory}
          cartTotalPrice={totalPrice}
          cartItemCount={cartItemCount}
          onOpenBuildSummary={() => setIsCartDrawerOpen(true)}
        />
      </div>

      <IframeSettingsModal
        isOpen={isIframeModalOpen}
        onClose={() => setIsIframeModalOpen(false)}
        useIframe={useIframe}
        setUseIframe={setUseIframe}
        iframeUrl={iframeUrl}
        setIframeUrl={setIframeUrl}
      />

      <CartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        brand={brand}
        modelTitle={brandDisplayTitle}
        totalPrice={totalPrice}
        configurationItems={configurationItems}
        onProceedToCheckout={handleProceedToCheckout}
        isCheckingOut={isSendingToCart}
        checkoutError={cartBridgeError}
        onSaveBuild={handleSaveBuild}
        onClearCart={handleClearCart}
      />

      {showExperienceLoading && (
        <ExperienceLoadingScreen
          key={`loading-${iframeReloadKey}`}
          duration={13}
          allowSkip={true}
          waitForStreamReady={useIframe}
          isStreamReady={isStreamReady}
          error={streamError}
          onRetry={handleRetryStream}
          onContinuePreview={() => {
            setStreamError(null);
            setUseIframe(false);
            setShowExperienceLoading(false);
          }}
          onComplete={() => setShowExperienceLoading(false)}
        />
      )}
    </div>
  );
};

export default CustomizerPage;
