
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';

import { db } from '../db';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import dayjs, { Dayjs } from 'dayjs';

import {
  useIonViewDidEnter,
  useIonViewWillLeave,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonToolbar,
  useIonRouter,
} from '@ionic/react';

import {
  NativeAdFeed,
  NativeAdTemplate,
} from '@capacitor-community/admob';

// Custom hooks
import useScrollToTop from '../hooks/useScrollToTop';
import { useUser } from '../context/UserContext';
import { useTrip } from '../context/TripContext';
import { useCurrency } from '../context/CurrencyContext';
import { useExpense } from '../context/ExpenseContext';

// Services
import { initializeAdMob } from '../services/Admob';

// Utilities
import { getDateRangeForInterval } from '../utils/getDateRangeForInterval';

// App components
import DashboardMainCard from '../components/DashboardMainCard';
import DashboardMainTrip from '../components/DashboardMainTrip';
import TransactionList from '../components/TransactionList';
import Footer from '../components/Footer';
import { SubscribeSlider } from '../components/SubscribeSlider';
import NativeAdSlot from '../components/NativeAdSlot';

// Icons
import {
  add,
  calendarOutline,
  cashOutline,
  home,
  layersOutline,
  syncOutline,
} from 'ionicons/icons';

// Styles
import '../Main.css';
import './Dashboard.css';

// --------------------------------------------------
// Configuration
// --------------------------------------------------

const FEED_ID = 'dashboard-feed';
const AD_SLOT_KEY = 'dashboard-main-ad';

type IntervalOption = 'weekly' | 'monthly' | 'yearly';

interface AppPage {
  url: string;
  icon: string;
  title: string;
}

const appPages: AppPage[] = [
  { title: 'dashboard', url: '/app/dashboard', icon: home },
  { title: 'accounts', url: '/app/accounts', icon: layersOutline },
  { title: 'Add', url: '/app/newexpense/0', icon: add },
  { title: 'activity', url: '/app/activity', icon: cashOutline },
];

// --------------------------------------------------
// Dashboard
// --------------------------------------------------

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const router = useIonRouter();

  const contentRef = useScrollToTop();

  const { travelMode, checkTrip, selectedTripId } = useTrip();
  const { overallSeverity } = useExpense();
  const { allSelectedCurrencies } = useCurrency();

  const { user } = useUser();

  const { lastName, avatar, interval } = user;
  const weekStartDay = user.weekStartDay;

  const name = user.name || t('common.default_user_name');

  const currentDate = dayjs();

  // --------------------------------------------------
  // General dashboard state
  // --------------------------------------------------

  const [selectedInterval, setSelectedInterval] =
    useState<IntervalOption>('monthly');

  // --------------------------------------------------
  // Trip state
  // --------------------------------------------------

  const trip = useLiveQuery(async () => {
    if (!selectedTripId) return undefined;

    return await db.trips.get(selectedTripId);
  }, [selectedTripId]);

  const [tripId, setTripId] = useState<string>('');
  const [tripIcon, setTripIcon] = useState<string>(
    'fa-plane-departure'
  );
  const [tripName, setTripName] = useState<string>('');
  const [fromDate, setFromDate] = useState(new Date());
  const [toDate, setToDate] = useState(new Date());
  const [tripCurrencyCode, setTripCurrencyCode] =
    useState<string>('USD');
  const [tripTotal, setTripTotal] = useState<number | null>(null);

  // --------------------------------------------------
  // Native Ad state
  // --------------------------------------------------

  const [adFeedReady, setAdFeedReady] = useState(false);

  const adFeedRef = useRef<
    Awaited<ReturnType<typeof NativeAdFeed.create>> | null
  >(null);

  // Prevent outdated asynchronous feed creation.
  const feedGenerationRef = useRef(0);

  // Keep the latest premium status available to async functions.
  const isPremiumRef = useRef(Boolean(user?.isPremium));
  isPremiumRef.current = Boolean(user?.isPremium);

  // --------------------------------------------------
  // Initialize interval
  // --------------------------------------------------

  useEffect(() => {
    if (interval) {
      setSelectedInterval(interval);
    }
  }, [interval]);

  // --------------------------------------------------
  // Calculate date range
  // --------------------------------------------------

  const { start, end } = useMemo(() => {
    const { start: dateStart, end: dateEnd } =
      getDateRangeForInterval(
        selectedInterval,
        currentDate,
        true,
        weekStartDay
      );

    return {
      start: dayjs(dateStart) as Dayjs,
      end: dayjs(dateEnd) as Dayjs,
    };
  }, [selectedInterval, currentDate, weekStartDay]);

  // --------------------------------------------------
  // Android back button
  // --------------------------------------------------

  useEffect(() => {
    let cancelled = false;
    let removeListener: (() => void) | undefined;

    const registerBackButton = async () => {
      const listener = await App.addListener(
        'backButton',
        ({ canGoBack }) => {
          if (!canGoBack) {
            void App.exitApp();
          }
        }
      );

      if (cancelled) {
        void listener.remove();
      } else {
        removeListener = () => {
          void listener.remove();
        };
      }
    };

    void registerBackButton();

    return () => {
      cancelled = true;
      removeListener?.();
    };
  }, []);

  // --------------------------------------------------
  // Calculate trip expenses
  // --------------------------------------------------

  const calculateTotal = async () => {
    if (!selectedTripId) return 0;

    const allExpenses = await db.expenses
      .where('tripId')
      .equals(selectedTripId)
      .toArray();

    return allExpenses.reduce((total, expense) => {
      return Math.round(
        total + (expense.expenseAmountTrip || 0)
      );
    }, 0);
  };

  // --------------------------------------------------
  // Get trip data
  // --------------------------------------------------

  useEffect(() => {
    if (selectedTripId && trip) {
      setTripId(trip.tripId);
      setTripIcon(trip.tripIcon);
      setTripName(trip.tripName);
      setFromDate(new Date(trip.fromDate));
      setToDate(new Date(trip.toDate));

      const fetchTotal = async () => {
        const total = await calculateTotal();
        setTripTotal(total);
      };

      void fetchTotal();
    }
  }, [selectedTripId, trip, checkTrip]);

  // --------------------------------------------------
  // Get trip currency
  // --------------------------------------------------

  useEffect(() => {
    if (trip && allSelectedCurrencies.length > 0) {
      const matchedCurrency = allSelectedCurrencies.find(
        currency => currency.code === trip.currencyCode
      );

      if (matchedCurrency) {
        setTripCurrencyCode(matchedCurrency.code);
      }
    }
  }, [trip, allSelectedCurrencies]);

  // --------------------------------------------------
  // Native Ad: create feed
  // --------------------------------------------------

  useIonViewDidEnter(() => {
    // Do not load ads for premium users or web browsers.
    if (
      isPremiumRef.current ||
      !Capacitor.isNativePlatform()
    ) {
      return;
    }

    // Avoid creating a duplicate feed.
    if (adFeedRef.current) {
      return;
    }

    const generation = ++feedGenerationRef.current;

    setAdFeedReady(false);

    const createFeed = async () => {
      try {
        console.log('[AdMob] Initializing Dashboard feed...');

        // Step 1: Initialize Google Mobile Ads.
        await initializeAdMob();

        // Step 2: Stop if Dashboard was left or user became premium.
        if (
          generation !== feedGenerationRef.current ||
          isPremiumRef.current
        ) {
          return;
        }

        // Step 3: Get the native scroll element on iOS.
        /*
        let scrollElement: HTMLElement | undefined;

        if (Capacitor.getPlatform() === 'ios') {
          const ionContent = contentRef.current;

          if (!ionContent) {
            throw new Error(
              'Dashboard IonContent is not available.'
            );
          }

          scrollElement = await ionContent.getScrollElement();
        }
        */

        // Step 3: Create the native feed.
        const feed = await NativeAdFeed.create({
          feedId: FEED_ID,
          template: NativeAdTemplate.Medium,
          isTesting: true,
        });

        // Step 4: Create the native feed.
        /*
        const feed = await NativeAdFeed.create({
          feedId: FEED_ID,
          template: NativeAdTemplate.Medium,
          isTesting: true,
          ...(scrollElement ? { scrollElement } : {}),
        });
        */
       
        // Step 5: Check again after asynchronous creation.
        if (
          generation !== feedGenerationRef.current ||
          isPremiumRef.current
        ) {
          await feed.destroy();
          return;
        }

        // Step 6: Save feed reference and render the slot.
        adFeedRef.current = feed;

        setAdFeedReady(true);

        console.log('[AdMob] Dashboard feed created successfully');

      } catch (error) {
        console.error(
          '[AdMob] Dashboard feed creation failed:',
          error
        );

        setAdFeedReady(false);
      }
    };

    void createFeed();
  });

  // --------------------------------------------------
  // Native Ad: destroy feed when leaving Dashboard
  // --------------------------------------------------

  useIonViewWillLeave(() => {
    // Invalidate pending asynchronous operations.
    feedGenerationRef.current += 1;

    setAdFeedReady(false);

    const feed = adFeedRef.current;

    adFeedRef.current = null;

    if (feed) {
      const destroyFeed = async () => {
        try {
          await feed.destroy();

          console.log('[AdMob] Dashboard feed destroyed');

        } catch (error) {
          console.error(
            '[AdMob] Dashboard feed destruction failed:',
            error
          );
        }
      };

      void destroyFeed();
    }
  });

  // --------------------------------------------------
  // Native Ad: remove feed for premium users
  // --------------------------------------------------

  useEffect(() => {
    if (!user?.isPremium) {
      return;
    }

    // Invalidate any pending feed creation.
    feedGenerationRef.current += 1;

    setAdFeedReady(false);

    const feed = adFeedRef.current;

    adFeedRef.current = null;

    if (feed) {
      const destroyFeed = async () => {
        try {
          await feed.destroy();

          console.log(
            '[AdMob] Dashboard feed removed for premium user'
          );

        } catch (error) {
          console.error(
            '[AdMob] Premium feed destruction failed:',
            error
          );
        }
      };

      void destroyFeed();
    }
  }, [user?.isPremium]);

  // --------------------------------------------------
  // Footer menu
  // --------------------------------------------------

  const translatedMenuItems = appPages.map(item => ({
    ...item,
    title: t(`common.${item.title}`, {
      defaultValue: item.title,
    }),
  }));

  // --------------------------------------------------
  // Navigation
  // --------------------------------------------------

  const handleNavigation = () => {
    router.push('/app/profile');
  };

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <IonPage>
      <IonHeader className="page-header ion-no-border">
        <IonToolbar>
          <div className="dashboard-top-bar">
            <div
              className="dashboard-avatar-bar"
              onClick={handleNavigation}
            >
              {avatar ? (
                <img
                  src={avatar}
                  alt={`${name}'s Avatar`}
                  className="avatar-dashboard-image"
                />
              ) : (
                <div className="avatar-dashboard">
                  {name.charAt(0)}
                  {lastName.charAt(0)}
                </div>
              )}

              <div className="dashboard-greeting">
                <h5>{t('common.hello')},</h5>
                <h2>{name}</h2>
              </div>
            </div>
          </div>

          <IonButtons slot="end">
            <IonButton
              routerLink="/app/reccurrences"
              routerDirection="forward"
            >
              <div className="status-button-wrapper">
                <IonIcon
                  icon={syncOutline}
                  className="top-toolbar-icon-btn"
                />
                <span
                  className={`status-dot ${overallSeverity}-dot`}
                />
              </div>
            </IonButton>

            <IonButton
              routerLink="/app/calendar"
              routerDirection="forward"
            >
              <IonIcon
                icon={calendarOutline}
                className="top-toolbar-icon-btn mr-15"
              />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent
        className="ion-padding-horizontal"
        ref={contentRef}
      >
        <div className="page-container">

          {/* Main dashboard card */}

          <div className="mt-30">
            {selectedInterval && (
              <DashboardMainCard
                selectedInterval={selectedInterval}
                setSelectedInterval={setSelectedInterval}
                currentDate={currentDate}
                start={start}
                end={end}
              />
            )}
          </div>

          {/* Travel mode card */}

          {travelMode && (
            <DashboardMainTrip
              tripId={tripId}
              tripIcon={tripIcon}
              tripName={tripName}
              fromDate={fromDate}
              toDate={toDate}
              currencyCode={tripCurrencyCode}
              totalSpent={tripTotal ?? 0}
            />
          )}

          {/* Native medium ad */}

          {Capacitor.isNativePlatform() &&
            !user?.isPremium &&
            adFeedReady && (
              <NativeAdSlot
                feedId={FEED_ID}
                slotKey={AD_SLOT_KEY}
              />
            )}

          {/* Recent expenses */}

          <section>
            <div className="mb-20">
              <h6 className="section-title">
                {t('dashboard.recent_expenses')}
              </h6>
            </div>

            {selectedInterval && (
              <TransactionList
                selectedInterval={selectedInterval}
                start={start}
                end={end}
                reverse={true}
                fixedLimit={10}
              />
            )}
          </section>

          {/* Premium subscription slider */}

          {!user?.isPremium && (
            <SubscribeSlider />
          )}

        </div>
      </IonContent>

      <Footer appPages={translatedMenuItems} />
    </IonPage>
  );
};

export default Dashboard;
