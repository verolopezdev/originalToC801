
import React, {
  ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { NativeAdTemplate } from '@capacitor-community/admob';

import nativeAdManager from '../services/NativeAdManager';
import NativeAdSlot from './NativeAdSlot';

interface AdSlotControllerProps {
  feedId: string;
  slotKey: string;
  template: NativeAdTemplate;
  isPremium: boolean;
  size?: 'medium' | 'small';
  fallback: ReactNode;
  timeoutMs?: number;
}

type AdPhase =
  | 'preparing'
  | 'native-loading'
  | 'native'
  | 'house';

const AdSlotController: React.FC<AdSlotControllerProps> = ({
  feedId,
  slotKey,
  template,
  isPremium,
  size = 'medium',
  fallback,
  timeoutMs = 5000,
}) => {
  const [phase, setPhase] = useState<AdPhase>(
    isPremium ? 'house' : 'preparing'
  );

  const [isNearViewport, setIsNearViewport] = useState(false);

  const slotRef = useRef<HTMLDivElement | null>(null);
  const nativeElementMounted = useRef(false);
  const released = useRef(false);

  // --------------------------------------------------
  // Observe slot visibility
  // --------------------------------------------------

  useEffect(() => {
    if (isPremium || isNearViewport) return;

    const element = slotRef.current;

    if (!element) return;

    // Fallback for environments without IntersectionObserver.
    if (typeof IntersectionObserver === 'undefined') {
      setIsNearViewport(true);
      return;
    }

    const observer = new IntersectionObserver(
      entries => {
        const entry = entries[0];

        if (entry?.isIntersecting) {
          console.log(
            `[AdController] Near viewport: ${feedId}/${slotKey}`
          );

          setIsNearViewport(true);
          observer.disconnect();
        }
      },
      {
        // Start loading shortly before the slot becomes visible.
        rootMargin: '300px 0px',
        threshold: 0,
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [feedId, slotKey, isPremium, isNearViewport]);

  // --------------------------------------------------
  // Release native slot
  // --------------------------------------------------

  const releaseNativeSlot = () => {
    if (released.current) return;

    released.current = true;

    void nativeAdManager.releaseSlot(feedId, slotKey);
  };

  // --------------------------------------------------
  // Initialize feed only when near viewport
  // --------------------------------------------------

  useEffect(() => {
    if (isPremium || !isNearViewport) return;

    let active = true;

    released.current = false;

    // Subscribe before creating the feed.
    const unsubscribe = nativeAdManager.subscribeToSlot(
      feedId,
      slotKey,
      status => {
        if (!active) return;

        console.log(
          `[AdController] ${feedId}/${slotKey}: ${status}`
        );

        if (status === 'loaded') {
          setPhase('native');
        }

        if (status === 'failed') {
          setPhase('house');
        }
      }
    );

    nativeAdManager.setSlotLoading(feedId, slotKey);

    const initialize = async () => {
      try {
        const feed = await nativeAdManager.createFeed({
          feedId,
          template,
          isPremium,
        });

        if (!active) return;

        if (!feed) {
          console.warn(
            `[AdController] Feed unavailable: ${feedId}`
          );

          setPhase('house');
          return;
        }

        // Check whether an event arrived during initialization.
        const currentStatus =
          nativeAdManager.getSlotStatus(feedId, slotKey);

        if (currentStatus === 'loaded') {
          setPhase('native');
          return;
        }

        if (currentStatus === 'failed') {
          setPhase('house');
          return;
        }

        setPhase('native-loading');

      } catch (error) {
        console.error(
          `[AdController] Initialization failed: ${feedId}/${slotKey}`,
          error
        );

        if (active) {
          setPhase('house');
        }
      }
    };

    void initialize();

    return () => {
      active = false;
      unsubscribe();
    };
  }, [
    feedId,
    slotKey,
    template,
    isPremium,
    isNearViewport,
  ]);

  // --------------------------------------------------
  // Timeout fallback
  // --------------------------------------------------

  useEffect(() => {
    if (phase !== 'native-loading') return;

    const timeout = window.setTimeout(() => {
      console.warn(
        `[AdController] TIMEOUT: ${feedId}/${slotKey}`
      );

      setPhase(current =>
        current === 'native-loading' ? 'house' : current
      );
    }, timeoutMs);

    return () => {
      window.clearTimeout(timeout);
    };
  }, [phase, timeoutMs, feedId, slotKey]);

  // --------------------------------------------------
  // Release slot after native element is removed
  // --------------------------------------------------

  useLayoutEffect(() => {
    if (isPremium) {
      if (nativeElementMounted.current) {
        nativeElementMounted.current = false;
        releaseNativeSlot();
      }

      return;
    }

    if (
      phase === 'native-loading' ||
      phase === 'native'
    ) {
      nativeElementMounted.current = true;
      return;
    }

    if (
      phase === 'house' &&
      nativeElementMounted.current
    ) {
      nativeElementMounted.current = false;
      releaseNativeSlot();
    }
  }, [phase, isPremium]);

  // --------------------------------------------------
  // Cleanup on unmount
  // --------------------------------------------------

  useEffect(() => {
    return () => {
      if (nativeElementMounted.current) {
        nativeElementMounted.current = false;
        releaseNativeSlot();
      }
    };
  }, []);

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  if (isPremium) return null;

  if (phase === 'house') {
    return <>{fallback}</>;
  }

  if (phase === 'preparing') {
    return (
      <div
        ref={slotRef}
        className={`native-ad-slot native-ad-slot--${size}`}
        aria-hidden="true"
      />
    );
  }

  return (
    <NativeAdSlot
      feedId={feedId}
      slotKey={slotKey}
      size={size}
    />
  );
};

export default AdSlotController;
