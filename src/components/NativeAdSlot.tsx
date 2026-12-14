import React, { createElement } from 'react';
import './NativeAdSlot.css';

interface NativeAdSlotProps {
  feedId: string;
  slotKey: string;
  size?: 'medium' | 'small';
}

const NativeAdSlot: React.FC<NativeAdSlotProps> = ({
  feedId,
  slotKey,
  size = 'medium',
}) => {
  return createElement('capacitor-admob-native', {
    'feed-id': feedId,
    'slot-key': slotKey,
    class: `native-ad-slot native-ad-slot--${size}`,
  });
};

export default NativeAdSlot;