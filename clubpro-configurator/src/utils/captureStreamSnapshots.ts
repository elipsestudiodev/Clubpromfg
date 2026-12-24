import { addStreamMessageListener, resolveCartPrefix, sendCamMessage } from './pixelStreaming';

export interface CapturedBuildSnapshot {
  label: string;
  dataUrl: string;
}

export function getUnrealCameraCommands(cartName?: string | null) {
  const prefix = resolveCartPrefix(cartName);
  return {
    LEFT: `${prefix}_LeftCamera`,
    RIGHT: `${prefix}_RightCamera`,
    DEFAULT: `${prefix}_DefaultCamera`,
  };
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function findActiveStreamVideo(): HTMLVideoElement | null {
  const videos = Array.from(document.querySelectorAll('video'));
  for (const video of videos) {
    if (video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0) {
      return video;
    }
  }
  return null;
}

/**
 * Captures a single crisp JPEG frame from the live WebRTC StreamPixel <video>
 * via an offscreen canvas.
 */
function captureVideoFrame(
  video: HTMLVideoElement,
  maxWidth = 1080,
  quality = 0.86
): string | null {
  try {
    const srcW = video.videoWidth;
    const srcH = video.videoHeight;
    if (!srcW || !srcH) return null;

    const scale = srcW > maxWidth ? maxWidth / srcW : 1;
    const outW = Math.round(srcW * scale);
    const outH = Math.round(srcH * scale);

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(video, 0, 0, outW, outH);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    if (!dataUrl || dataUrl.length < 1500) return null;
    return dataUrl;
  } catch (err) {
    console.warn('[SnapshotCapture] Failed to capture video frame:', err);
    return null;
  }
}

/**
 * Checks whether an incoming Unreal message acknowledges that the requested camera
 * position is ready (e.g. `{ type: "camera_ready", camera: "Left_Camera", status: "ok" }`,
 * `{ status: "ok", camera: "Left_Camera" }`, or string `"Left_Camera_OK"` / `"ok"`).
 */
function isMatchingCameraAck(data: unknown, expectedCommand: string): boolean {
  const expectedLower = expectedCommand.toLowerCase();
  const sideToken = expectedLower.includes('left') ? 'left' : 'right';

  if (typeof data === 'string') {
    const text = data.trim().toLowerCase();
    if (
      text === 'ok' ||
      text === `${expectedLower}_ok` ||
      text === `${expectedLower}_ready` ||
      text === `${sideToken}_camera_ok` ||
      text === `${sideToken}_ok` ||
      (text.includes(sideToken) && (text.includes('ok') || text.includes('ready') || text.includes('done')))
    ) {
      return true;
    }
    return false;
  }

  if (data && typeof data === 'object') {
    const rec = data as Record<string, unknown>;
    const typeVal = String(rec.type || rec.event || '').trim().toLowerCase();
    const statusVal = String(rec.status || rec.value || rec.result || '').trim().toLowerCase();
    const camVal = String(rec.camera || rec.cam || rec.cart || '').trim().toLowerCase();

    const isPositiveStatus =
      statusVal === 'ok' ||
      statusVal === 'ready' ||
      statusVal === 'done' ||
      statusVal === 'success' ||
      statusVal === 'true';

    // Exact camera match (preferred)
    if (camVal && (camVal === expectedLower || camVal.includes(sideToken))) {
      if (isPositiveStatus || typeVal.includes('camera') || typeVal.includes('ready') || typeVal.includes('ok')) {
        return true;
      }
    }

    // Generic camera_ready or simple { status: "ok" } response while waiting
    if ((typeVal === 'camera_ready' || typeVal === 'camera_ok') && (!camVal || camVal.includes(sideToken))) {
      return true;
    }
    if (!camVal && isPositiveStatus) {
      return true;
    }
  }

  return false;
}

/**
 * Sends a camera command to Unreal (`{ cart: "Left_Camera" }` / `{ cart: "Right_Camera" }`)
 * and resolves as soon as Unreal replies with OK (or falls back after timeoutMs so checkout never hangs).
 */
function sendCameraAndWaitForOk(
  cameraCommand: string,
  timeoutMs = 2500
): Promise<{ acknowledged: boolean }> {
  return new Promise((resolve) => {
    let settled = false;

    const finish = (acknowledged: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      unsubscribe();
      resolve({ acknowledged });
    };

    const unsubscribe = addStreamMessageListener((data) => {
      if (isMatchingCameraAck(data, cameraCommand)) {
        console.log(`[SnapshotCapture] ← Unreal confirmed ${cameraCommand} ready:`, data);
        finish(true);
      }
    });

    const timer = window.setTimeout(() => {
      console.warn(
        `[SnapshotCapture] Timed out waiting for Unreal OK on ${cameraCommand} (${timeoutMs}ms) — capturing current frame.`
      );
      finish(false);
    }, timeoutMs);

    console.log(`[SnapshotCapture] → Sending Unreal camera command: { cart: "${cameraCommand}" }`);
    sendCamMessage(cameraCommand);
  });
}

/**
 * Per-cart Unreal-driven Left & Right camera screenshot sequence (<CartPrefix>_<Action> format):
 *  1. Send `{ cart: "<Prefix>_LeftCamera" }` -> wait for Unreal `<Prefix>_LeftCamera_OK` -> capture Left View
 *  2. Send `{ cart: "<Prefix>_RightCamera" }` -> wait for Unreal `<Prefix>_RightCamera_OK` -> capture Right View
 *  3. Send `{ cart: "<Prefix>_DefaultCamera" }` (non-blocking) to restore default camera
 */
export async function captureLeftRightSnapshots(
  fallbackImageUrl?: string | null,
  cartName?: string | null
): Promise<CapturedBuildSnapshot[]> {
  const video = findActiveStreamVideo();

  if (!video) {
    return fallbackImageUrl
      ? [{ label: 'Configured Build Preview', dataUrl: fallbackImageUrl }]
      : [];
  }

  const cmds = getUnrealCameraCommands(cartName);
  const snapshots: CapturedBuildSnapshot[] = [];

  // 1. Move to Left Camera -> wait for Unreal OK -> brief WebRTC frame flush -> capture Left View
  await sendCameraAndWaitForOk(cmds.LEFT, 2500);
  await wait(220);
  const leftShot = captureVideoFrame(video);
  if (leftShot) {
    snapshots.push({
      label: 'Left View',
      dataUrl: leftShot,
    });
  }

  // 2. Move to Right Camera -> wait for Unreal OK -> brief WebRTC frame flush -> capture Right View
  await sendCameraAndWaitForOk(cmds.RIGHT, 2500);
  await wait(220);
  const rightShot = captureVideoFrame(video);
  if (rightShot) {
    snapshots.push({
      label: 'Right View',
      dataUrl: rightShot,
    });
  }

  // 3. Optionally restore default camera in background
  sendCamMessage(cmds.DEFAULT);

  if (snapshots.length === 0 && fallbackImageUrl) {
    return [{ label: 'Configured Build Preview', dataUrl: fallbackImageUrl }];
  }

  return snapshots;
}
