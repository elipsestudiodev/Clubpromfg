export interface CapturedBuildSnapshot {
  label: string;
  dataUrl: string;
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
 * via an offscreen canvas (capped at maxWidth for fast postMessage + localStorage).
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
    // Reject empty/corrupt captures
    if (!dataUrl || dataUrl.length < 1500) return null;
    return dataUrl;
  } catch (err) {
    console.warn('[SnapshotCapture] Failed to capture video frame:', err);
    return null;
  }
}

/**
 * Smoothly orbits the Unreal camera horizontally by dispatching a synthetic
 * left-mouse drag directly on the StreamPixel <video> element (matching
 * StreamPixelPlayer's capture-phase drag guard).
 */
async function orbitStreamCamera(
  video: HTMLVideoElement,
  deltaX: number,
  steps = 12,
  stepDelayMs = 24
): Promise<void> {
  const rect = video.getBoundingClientRect();
  if (rect.width < 20 || rect.height < 20) return;

  const startX = rect.left + rect.width * 0.5;
  const startY = rect.top + rect.height * 0.5;

  const makeMouseInit = (x: number, y: number, buttons: number, movementX = 0): MouseEventInit => ({
    bubbles: true,
    cancelable: true,
    view: window,
    button: 0,
    buttons,
    clientX: x,
    clientY: y,
    movementX,
    movementY: 0,
  });

  try {
    // 1. Press down inside container/video so StreamPixelPlayer marks isContainerDragRef = true
    video.dispatchEvent(new MouseEvent('mousedown', makeMouseInit(startX, startY, 1, 0)));
    await wait(20);

    // 2. Smooth incremental drag
    const stepX = deltaX / steps;
    let currentX = startX;
    for (let i = 1; i <= steps; i++) {
      currentX = startX + stepX * i;
      video.dispatchEvent(new MouseEvent('mousemove', makeMouseInit(currentX, startY, 1, stepX)));
      await wait(stepDelayMs);
    }

    // 3. Release cleanly so Unreal stops orbiting
    video.dispatchEvent(new MouseEvent('mouseup', makeMouseInit(currentX, startY, 0, 0)));
    window.dispatchEvent(new MouseEvent('mouseup', makeMouseInit(currentX, startY, 0, 0)));
  } catch (err) {
    console.warn('[SnapshotCapture] Camera orbit dispatch warning:', err);
  }
}

/**
 * Captures 2 crisp angle snapshots (Right / Front-Right View + Left / Opposite View)
 * of the live 3D configured golf cart before adding to GreenGrass Checkout.
 * Falls back cleanly to a static preview image if the 3D stream is not active.
 */
export async function captureLeftRightSnapshots(
  fallbackImageUrl?: string | null
): Promise<CapturedBuildSnapshot[]> {
  const video = findActiveStreamVideo();

  if (!video) {
    return fallbackImageUrl
      ? [{ label: 'Configured Build Preview', dataUrl: fallbackImageUrl }]
      : [];
  }

  const snapshots: CapturedBuildSnapshot[] = [];

  // 1. Capture View 1 (Current / Right-Side Angle)
  const firstShot = captureVideoFrame(video);
  if (firstShot) {
    snapshots.push({
      label: 'Right View',
      dataUrl: firstShot,
    });
  }

  // 2. Smoothly orbit horizontally to the opposite side (Left Angle), wait for Unreal/WebRTC frame settle, and capture View 2
  const rect = video.getBoundingClientRect();
  const orbitDeltaX = Math.max(180, Math.round(rect.width * 0.34));

  await orbitStreamCamera(video, orbitDeltaX, 12, 22);
  await wait(450);

  const secondShot = captureVideoFrame(video);
  if (secondShot && secondShot !== firstShot) {
    snapshots.push({
      label: 'Left View',
      dataUrl: secondShot,
    });
  }

  // 3. Gently restore camera back to original angle in background
  void orbitStreamCamera(video, -orbitDeltaX, 10, 18);

  if (snapshots.length === 0 && fallbackImageUrl) {
    return [{ label: 'Configured Build Preview', dataUrl: fallbackImageUrl }];
  }

  return snapshots;
}
