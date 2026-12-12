
import React, { createElement } from 'react';
import './NativeAdSlot.css';

interface NativeAdSlotProps {
  feedId: string;
  slotKey: string;
}

const NativeAdSlot: React.FC<NativeAdSlotProps> = ({
  feedId,
  slotKey,
}) => {
  return createElement('capacitor-admob-native', {
    'feed-id': feedId,
    'slot-key': slotKey,
    class: 'native-ad-slot',
  });
};

export default NativeAdSlot;
