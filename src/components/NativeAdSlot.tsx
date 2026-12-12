
import React, { createElement } from 'react';
import './NativeAdSlot.css';

interface NativeAdSlotProps {
  feedId: string;
  slotKey: string;
  className?: string;
}

const NativeAdSlot: React.FC<NativeAdSlotProps> = ({
  feedId,
  slotKey,
  className = '',
}) => {
  return createElement('capacitor-admob-native', {
    'feed-id': feedId,
    'slot-key': slotKey,
    class: `native-ad-slot ${className}`.trim(),
  });
};

export default NativeAdSlot;
