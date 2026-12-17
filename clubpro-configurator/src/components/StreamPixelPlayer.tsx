import React, { useEffect, useRef, useState } from 'react';
import {
  Streampixel,
  DisconnectCodes,
  type StreamState,
} from '@streampixel/web-sdk';
import {
  clearActiveStreamTransport,
  dispatchIncomingStreamMessage,
  flushPendingSdkMessages,
  setActiveStreamTransport,
  type ActiveStreamTransport,
} from '../utils/pixelStreaming';

export interface StreamPixelPlayerProps {
  appId: string;
  onFallbackToIframe?: (reason: string) => void;
}

export const StreamPixelPlayer: React.FC<StreamPixelPlayerProps> = ({
  appId,
  onFallbackToIframe,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<Streampixel | null>(null);
  const onFallbackRef = useRef(onFallbackToIframe);
  const isContainerDragRef = useRef(false);
  const [isAwaitingPlay, setIsAwaitingPlay] = useState(false);

  useEffect(() => {
    onFallbackRef.current = onFallbackToIframe;
  }, [onFallbackToIframe]);

  // Bulletproof mouseover suppressor registered synchronously BEFORE Streampixel.create():
  // 1. At `window` capture phase (top of DOM tree, before Epic's window/document/video listeners),
  //    every unpressed `mousemove` / mouse `pointermove` (`e.buttons === 0`) is stopped with
  //    `stopImmediatePropagation()`, so Unreal NEVER receives hover movement deltas.
  // 2. Only drags that genuinely started inside the 3D viewport (`isContainerDragRef.current`)
  //    AND currently have a mouse button pressed (`e.buttons !== 0`) reach `<video>`.
  // 3. If a user drags outside the browser window and releases outside (missing `mouseup`),
  //    the next `mousemove` with `e.buttons === 0` dispatches a clean `mouseup` to release
  //    Epic/Unreal's drag state and immediately blocks hover again.
  // 4. Blocks `mouseenter` / `mouseover` / `mouseleave` / `mouseout` on `container` when
  //    `e.buttons === 0` so Epic does not send hover enter/leave messages to Unreal either.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const releaseStuckDrag = (clientX = 0, clientY = 0) => {
      if (!isContainerDragRef.current) return;
      isContainerDragRef.current = false;

      const video = container.querySelector('video');
      const upInit: MouseEventInit = {
        bubbles: true,
        cancelable: true,
        view: window,
        button: 0,
        buttons: 0,
        clientX,
        clientY,
      };
      try {
        (video || container).dispatchEvent(new MouseEvent('mouseup', upInit));
      } catch {
        // ignore
      }
    };

    const handleContainerMouseDownCapture = (e: MouseEvent) => {
      if (e.buttons !== 0) {
        isContainerDragRef.current = true;
      }
    };

    const handleWindowMouseUpCapture = (e: MouseEvent) => {
      if (e.buttons === 0) {
        isContainerDragRef.current = false;
      }
    };

    const handleWindowBlurOrContext = () => {
      releaseStuckDrag();
    };

    const handleWindowMouseMoveCapture = (e: MouseEvent) => {
      if (e.buttons === 0) {
        if (isContainerDragRef.current) {
          // Mouse was released outside the browser window — release Epic/Unreal drag state
          releaseStuckDrag(e.clientX, e.clientY);
        }
        // Pure hover (no button pressed): stop before ANY SDK/Epic listener on window,
        // document, #videoElementParent, or <video> can ever see it.
        e.stopImmediatePropagation();
      }
    };

    const handleWindowPointerMoveCapture = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.buttons === 0) {
        e.stopImmediatePropagation();
      }
    };

    const handleContainerMouseMoveCapture = (e: MouseEvent) => {
      // Prevent drags started on UI drawers/sliders from bleeding into the 3D viewport
      if (e.buttons === 0 || !isContainerDragRef.current) {
        e.stopImmediatePropagation();
      }
    };

    const handleContainerPointerMoveCapture = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      if (e.buttons === 0 || !isContainerDragRef.current) {
        e.stopImmediatePropagation();
      }
    };

    const handleContainerHoverBoundaryCapture = (e: MouseEvent) => {
      if (e.buttons === 0 && !isContainerDragRef.current) {
        e.stopImmediatePropagation();
      }
    };

    window.addEventListener('mousemove', handleWindowMouseMoveCapture, true);
    window.addEventListener('pointermove', handleWindowPointerMoveCapture, true);
    window.addEventListener('mouseup', handleWindowMouseUpCapture, true);
    window.addEventListener('blur', handleWindowBlurOrContext);
    window.addEventListener('contextmenu', handleWindowBlurOrContext, true);

    container.addEventListener('mousedown', handleContainerMouseDownCapture, true);
    container.addEventListener('mousemove', handleContainerMouseMoveCapture, true);
    container.addEventListener('pointermove', handleContainerPointerMoveCapture, true);
    container.addEventListener('mouseenter', handleContainerHoverBoundaryCapture, true);
    container.addEventListener('mouseover', handleContainerHoverBoundaryCapture, true);
    container.addEventListener('mouseleave', handleContainerHoverBoundaryCapture, true);
    container.addEventListener('mouseout', handleContainerHoverBoundaryCapture, true);

    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMoveCapture, true);
      window.removeEventListener('pointermove', handleWindowPointerMoveCapture, true);
      window.removeEventListener('mouseup', handleWindowMouseUpCapture, true);
      window.removeEventListener('blur', handleWindowBlurOrContext);
      window.removeEventListener('contextmenu', handleWindowBlurOrContext, true);

      container.removeEventListener('mousedown', handleContainerMouseDownCapture, true);
      container.removeEventListener('mousemove', handleContainerMouseMoveCapture, true);
      container.removeEventListener('pointermove', handleContainerPointerMoveCapture, true);
      container.removeEventListener('mouseenter', handleContainerHoverBoundaryCapture, true);
      container.removeEventListener('mouseover', handleContainerHoverBoundaryCapture, true);
      container.removeEventListener('mouseleave', handleContainerHoverBoundaryCapture, true);
      container.removeEventListener('mouseout', handleContainerHoverBoundaryCapture, true);

      isContainerDragRef.current = false;
    };
  }, []);

  // Mount and manage the @streampixel/web-sdk session (StrictMode-safe via AbortController)
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !appId) return;

    const ac = new AbortController();
    let offState: (() => void) | undefined;
    let offUeMessage: (() => void) | undefined;
    let offEnded: (() => void) | undefined;
    let transport: ActiveStreamTransport | null = null;
    let hasAnnouncedReady = false;

    const handleStreamState = (s: StreamState) => {
      if (ac.signal.aborted) return;

      setIsAwaitingPlay(s.kind === 'awaitingPlay');

      if (s.kind === 'streaming') {
        flushPendingSdkMessages();

        if (!hasAnnouncedReady) {
          hasAnnouncedReady = true;
          console.log(
            '[StreamPixel SDK] Stream active (hover mousemove blocked at window capture)'
          );

          // Notify CustomizerPage using the standard stream-state: loadingComplete event
          dispatchIncomingStreamMessage(
            { type: 'stream-state', value: 'loadingComplete' },
            'streampixel-sdk'
          );
        }
      }
    };

    Streampixel.create({
      appId,
      container,
      input: {
        mouse: true,
        keyboard: true,
        touch: true,
        // Keep visible cursor (no Pointer Lock); unpressed hover mousemove is
        // blocked at window capture phase above so hover never rotates Unreal.
        hover: true,
      },
      signal: ac.signal,
    })
      .then((stream) => {
        if (ac.signal.aborted) {
          stream.destroy();
          return;
        }

        streamRef.current = stream;

        transport = {
          send: (payload) => stream.send(payload),
          setHoverMouse: (enabled) => stream.setHoverMouse(enabled),
        };
        setActiveStreamTransport(transport);

        offUeMessage = stream.on('ueMessage', (msg) => {
          dispatchIncomingStreamMessage(msg, 'streampixel-sdk');
        });

        offEnded = stream.on('ended', ({ code, endKind, reason }) => {
          if (ac.signal.aborted || endKind === 'user') return;
          if (
            !hasAnnouncedReady &&
            (code === DisconnectCodes.UNAUTHORIZED ||
              code === DisconnectCodes.CLIENT_SETUP_FAILED ||
              endKind === 'error' ||
              endKind === 'server')
          ) {
            console.warn(
              `[StreamPixel SDK] Session ended before streaming (code=${code}, reason=${reason}). Falling back to iframe.`
            );
            clearActiveStreamTransport(transport ?? undefined);
            onFallbackRef.current?.(`ended:${code}`);
          }
        });

        offState = stream.on('state', handleStreamState);
        handleStreamState(stream.state);
      })
      .catch((err: unknown) => {
        if (ac.signal.aborted || (err as Error)?.name === 'AbortError') {
          return;
        }
        console.warn('[StreamPixel SDK] Failed to initialize, falling back to iframe:', err);
        onFallbackRef.current?.((err as Error)?.message || 'sdk-init-failed');
      });

    return () => {
      offState?.();
      offUeMessage?.();
      offEnded?.();
      if (transport) {
        clearActiveStreamTransport(transport);
      }
      streamRef.current = null;
      ac.abort();
    };
  }, [appId]);

  return (
    <div className="relative w-full h-full bg-[#f4f5f7] overflow-hidden select-none">
      {/* Keep this container empty in JSX: @streampixel/web-sdk mounts its <video> inside */}
      <div
        ref={containerRef}
        className="w-full h-full bg-[#f4f5f7] cursor-grab active:cursor-grabbing"
      />

      {/* Shown ONLY if the browser blocks muted autoplay (e.g. strict Safari/Edge policy) */}
      {isAwaitingPlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55 backdrop-blur-xs">
          <button
            type="button"
            onClick={() => streamRef.current?.play()}
            className="px-6 py-3 rounded-full bg-[#FFD200] hover:bg-[#F2C400] active:bg-[#E0B400] text-[#111418] text-sm font-semibold uppercase tracking-wider shadow-2xl cursor-pointer transition-colors"
          >
            Click to Start 3D View
          </button>
        </div>
      )}
    </div>
  );
};

export default StreamPixelPlayer;
