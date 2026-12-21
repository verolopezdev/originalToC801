
import React from 'react';
import { IonIcon } from '@ionic/react';
import {
  arrowForwardOutline,
  earthOutline,
  airplaneOutline,
} from 'ionicons/icons';
import { useIonRouter } from '@ionic/react';

import './SmallHouseAd.css';

const SmallHouseAd: React.FC = () => {
  const router = useIonRouter();

  return (
    <div className="small-house-ad">

      {/* App logo and name */}
      <div className="small-house-ad__visual">
        <img
          src="/assets/images/logo.png"
          alt="Expense Tracker"
          className="small-house-ad__logo"
        />

        <span className="small-house-ad__logo-label">
          Expense Tracker
        </span>
      </div>

      {/* Main content */}
      <div className="small-house-ad__main">

        <div className="small-house-ad__headline">
          Track Your Expenses
          <span>Anywhere</span>
        </div>

        <p className="small-house-ad__description">
          Keep your travel and daily expenses organized,
          even offline.
        </p>

        <button
          type="button"
          className="small-house-ad__button"
          onClick={() => router.push('/app/getpremium', 'forward')}
        >
          Explore Premium
          <IonIcon icon={arrowForwardOutline} />
        </button>

      </div>

      <div className="small-house-ad__destination">
        <img
          src="/assets/ads/santorini.jpeg"
          alt=""
          className="small-house-ad__destination-image"
        />
      </div>

      <div className="small-house-ad__sponsored">
        Sponsored
      </div>

    </div>
  );
};

export default SmallHouseAd;
