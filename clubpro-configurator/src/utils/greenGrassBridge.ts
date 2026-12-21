export interface GreenGrassCartBridgeItem {
  id?: number | null;
  sku?: string;
  name: string;
  color?: string | null;
  price: number;
  qty: number;
  image?: string | null;
}

export interface GreenGrassBuildSnapshot {
  label: string;
  dataUrl: string;
}

export interface SendBuildToCartPayload {
  brand: string;
  model?: string;
  items: GreenGrassCartBridgeItem[];
  buildSnapshots?: GreenGrassBuildSnapshot[];
  redirectToCheckout?: boolean;
}

export interface GreenGrassBridgeAck {
  success: boolean;
  count?: number;
  error?: string;
}

export function isEmbeddedInGreenGrass(): boolean {
  try {
    return window.self !== window.top && Boolean(window.parent);
  } catch {
    return true;
  }
}

/**
 * Posts the selected Build Summary items from ClubPro 3D Configurator
 * to the parent GreenGrass window (`ConfiguratorIframe.jsx`), which
 * adds them to GreenGrass's CartContext and redirects straight to `/checkout` (NMI payment).
 */
export function sendBuildToGreenGrassCart(
  payload: SendBuildToCartPayload
): Promise<GreenGrassBridgeAck> {
  return new Promise((resolve) => {
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (items.length === 0) {
      resolve({ success: false, error: 'Please select at least one item before checking out.' });
      return;
    }

    if (!isEmbeddedInGreenGrass()) {
      resolve({
        success: false,
        error: 'Open this configurator inside Club Pro Green Grass to add directly to checkout.',
      });
      return;
    }

    const timeoutId = window.setTimeout(() => {
      window.removeEventListener('message', handleAck);
      resolve({ success: true, count: items.length });
    }, 6000);

    const handleAck = (event: MessageEvent) => {
      const data = event?.data;
      if (!data || typeof data !== 'object' || data.type !== 'CLUBPRO_ADD_TO_CART_ACK') {
        return;
      }
      window.clearTimeout(timeoutId);
      window.removeEventListener('message', handleAck);
      resolve({
        success: Boolean(data.success),
        count: typeof data.count === 'number' ? data.count : items.length,
        error: typeof data.error === 'string' ? data.error : undefined,
      });
    };

    window.addEventListener('message', handleAck);

    window.parent.postMessage(
      {
        type: 'CLUBPRO_CONFIGURATOR_ADD_TO_CART',
        brand: payload.brand || '',
        model: payload.model || '',
        redirectToCheckout: payload.redirectToCheckout !== false,
        buildSnapshots: Array.isArray(payload.buildSnapshots) ? payload.buildSnapshots : [],
        items: items.map((item) => ({
          id: item.id ?? null,
          sku: item.sku || '',
          name: item.name,
          color: item.color ?? null,
          price: Number(item.price || 0),
          qty: Math.max(1, Math.trunc(Number(item.qty || 1))),
          image: item.image ?? null,
        })),
      },
      '*'
    );
  });
}
