import { useEffect, useRef, type RefObject } from 'react';

/**
 * Attaches ultra-smooth 60fps mouse grab-to-drag scrolling (with momentum/inertia glide)
 * and smooth RAF-interpolated mousewheel scrolling to any horizontal overflow container ref.
 * Also suppresses accidental click events when dragging.
 */
export function useDraggableScroll<T extends HTMLElement>(
  ref: RefObject<T | null>,
  dependencyKey?: unknown,
  onInteract?: () => void
) {
  const isDownRef = useRef(false);
  const startXRef = useRef(0);
  const lastXRef = useRef(0);
  const lastMoveTimeRef = useRef(0);
  const draggedDistanceRef = useRef(0);

  const velocityRef = useRef(0);
  const targetScrollRef = useRef<number | null>(null);
  const currentScrollRef = useRef(0);
  const rafIdRef = useRef<number | null>(null);
  const modeRef = useRef<'idle' | 'drag' | 'inertia' | 'wheel'>('idle');
  const onInteractRef = useRef(onInteract);
  onInteractRef.current = onInteract;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    el.style.cursor = 'grab';

    const stopAnimation = () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      modeRef.current = 'idle';
      targetScrollRef.current = null;
    };

    const clampScroll = (val: number) => {
      const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
      return Math.max(0, Math.min(maxScroll, val));
    };

    let lastFrameTime = performance.now();

    const stepAnimation = (now: number) => {
      const dt = Math.min(32, Math.max(8, now - lastFrameTime));
      const frameScale = dt / 16.667;
      lastFrameTime = now;

      if (modeRef.current === 'drag') {
        if (targetScrollRef.current !== null) {
          const diff = targetScrollRef.current - currentScrollRef.current;
          // Smoothly interpolate toward pointer target during drag (eliminates mouse step jitter)
          const alpha = 1 - Math.pow(1 - 0.42, frameScale);
          currentScrollRef.current += diff * alpha;
          el.scrollLeft = currentScrollRef.current;
        }
        rafIdRef.current = requestAnimationFrame(stepAnimation);
        return;
      }

      if (modeRef.current === 'inertia') {
        currentScrollRef.current = clampScroll(
          currentScrollRef.current + velocityRef.current * frameScale
        );
        el.scrollLeft = currentScrollRef.current;

        // Smooth exponential friction decay
        velocityRef.current *= Math.pow(0.93, frameScale);

        const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
        const hitEdge =
          currentScrollRef.current <= 0.5 || currentScrollRef.current >= maxScroll - 0.5;

        if (Math.abs(velocityRef.current) > 0.25 && !hitEdge) {
          rafIdRef.current = requestAnimationFrame(stepAnimation);
        } else {
          velocityRef.current = 0;
          stopAnimation();
        }
        return;
      }

      if (modeRef.current === 'wheel') {
        if (targetScrollRef.current !== null) {
          const diff = targetScrollRef.current - currentScrollRef.current;
          if (Math.abs(diff) > 0.4) {
            const alpha = 1 - Math.pow(1 - 0.22, frameScale);
            currentScrollRef.current = clampScroll(currentScrollRef.current + diff * alpha);
            el.scrollLeft = currentScrollRef.current;
            rafIdRef.current = requestAnimationFrame(stepAnimation);
          } else {
            el.scrollLeft = targetScrollRef.current;
            stopAnimation();
          }
        } else {
          stopAnimation();
        }
        return;
      }

      stopAnimation();
    };

    const ensureLoopRunning = () => {
      if (rafIdRef.current === null) {
        lastFrameTime = performance.now();
        rafIdRef.current = requestAnimationFrame(stepAnimation);
      }
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button !== 0) return;
      onInteractRef.current?.();
      stopAnimation();

      isDownRef.current = true;
      draggedDistanceRef.current = 0;
      startXRef.current = e.clientX;
      lastXRef.current = e.clientX;
      lastMoveTimeRef.current = performance.now();
      velocityRef.current = 0;
      currentScrollRef.current = el.scrollLeft;
      targetScrollRef.current = el.scrollLeft;
      modeRef.current = 'drag';

      el.style.cursor = 'grabbing';
      el.style.userSelect = 'none';
      el.style.scrollBehavior = 'auto';
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!isDownRef.current) return;
      const now = performance.now();
      const dt = Math.max(4, now - lastMoveTimeRef.current);
      const dx = e.clientX - lastXRef.current;
      const totalWalk = Math.abs(e.clientX - startXRef.current);

      draggedDistanceRef.current = Math.max(draggedDistanceRef.current, totalWalk);
      lastXRef.current = e.clientX;
      lastMoveTimeRef.current = now;

      if (draggedDistanceRef.current > 3) {
        e.preventDefault();
        const deltaScroll = -dx * 1.15;
        const nextTarget = clampScroll((targetScrollRef.current ?? el.scrollLeft) + deltaScroll);
        targetScrollRef.current = nextTarget;

        // Instantaneous velocity normalized to 16.67ms (60fps frame)
        const instVel = (deltaScroll / dt) * 16.667;
        velocityRef.current = velocityRef.current * 0.55 + instVel * 0.45;

        modeRef.current = 'drag';
        ensureLoopRunning();
      }
    };

    const endDrag = () => {
      if (!isDownRef.current) return;
      isDownRef.current = false;
      el.style.cursor = 'grab';
      el.style.removeProperty('user-select');
      el.style.removeProperty('scroll-behavior');

      // If pointer stayed still for > 90ms before release, don't fling
      const timeSinceLastMove = performance.now() - lastMoveTimeRef.current;
      if (timeSinceLastMove > 90 || draggedDistanceRef.current <= 4) {
        velocityRef.current = 0;
        stopAnimation();
        return;
      }

      // Clamp max fling velocity so it feels controlled and buttery
      velocityRef.current = Math.max(-42, Math.min(42, velocityRef.current));
      if (Math.abs(velocityRef.current) > 0.5) {
        modeRef.current = 'inertia';
        ensureLoopRunning();
      } else {
        stopAnimation();
      }
    };

    const onClickCapture = (e: MouseEvent) => {
      if (draggedDistanceRef.current > 5) {
        e.stopPropagation();
        e.preventDefault();
        draggedDistanceRef.current = 0;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth) return;
      const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
      if (delta !== 0) {
        e.preventDefault();
        onInteractRef.current?.();
        if (modeRef.current !== 'wheel' || targetScrollRef.current === null) {
          currentScrollRef.current = el.scrollLeft;
          targetScrollRef.current = el.scrollLeft;
        }
        targetScrollRef.current = clampScroll(targetScrollRef.current + delta * 1.1);
        modeRef.current = 'wheel';
        ensureLoopRunning();
      }
    };

    el.addEventListener('dragstart', onDragStart);
    el.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mousemove', onMouseMove, { passive: false });
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    el.addEventListener('click', onClickCapture, true);
    el.addEventListener('wheel', onWheel, { passive: false });

    return () => {
      stopAnimation();
      el.removeEventListener('dragstart', onDragStart);
      el.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', endDrag);
      window.removeEventListener('blur', endDrag);
      el.removeEventListener('click', onClickCapture, true);
      el.removeEventListener('wheel', onWheel);
    };
  }, [ref, dependencyKey]);
}
