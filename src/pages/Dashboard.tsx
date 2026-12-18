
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

import { NativeAdTemplate } from '@capacitor-community/admob';

// Custom hooks
import useScrollToTop from '../hooks/useScrollToTop';
import { useUser } from '../context/UserContext';
import { useTrip } from '../context/TripContext';
import { useCurrency } from '../context/CurrencyContext';
import { useExpense } from '../context/ExpenseContext';

// Services
import NativeAdManager from '../services/NativeAdManager';

// Utilities
import { getDateRangeForInterval } from '../utils/getDateRangeForInterval';

// App components
import DashboardMainCard from '../components/DashboardMainCard';
import DashboardMainTrip from '../components/DashboardMainTrip';
import TransactionList from '../components/TransactionList';
import Footer from '../components/Footer';
import { SubscribeSlider } from '../components/SubscribeSlider';
import AdSlotController from '../components/AdSlotController';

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

const TRANSACTIONS_FEED_ID = 'transactions-feed';
const TRANSACTIONS_AD_SLOT_KEY = 'transactions-inline-ad';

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

  const [adsActive, setAdsActive] = useState(false);
  const [transactionAdFeedReady, setTransactionAdFeedReady] = useState(false);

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
  // Native Ads: Dashboard lifecycle
  // --------------------------------------------------

  useIonViewDidEnter(() => {
    setAdsActive(true);
  });

  useIonViewWillLeave(() => {
    setAdsActive(false);
  });

  // Create the transactions feed.
  // The medium dashboard feed is managed by AdSlotController.
  useEffect(() => {
    if (
      !adsActive ||
      user?.isPremium ||
      !Capacitor.isNativePlatform()
    ) {
      setTransactionAdFeedReady(false);
      return;
    }

    let active = true;

    const createTransactionFeed = async () => {
      const feed = await NativeAdManager.createFeed({
        feedId: TRANSACTIONS_FEED_ID,
        template: NativeAdTemplate.Small,
        isPremium: Boolean(user?.isPremium),
        isTesting: true,
      });

      if (active) {
        setTransactionAdFeedReady(Boolean(feed));
      }
    };

    void createTransactionFeed();

    return () => {
      active = false;
      setTransactionAdFeedReady(false);

      // Destroy feeds after the ad components have been removed.
      void NativeAdManager.destroyFeed(TRANSACTIONS_FEED_ID);
    };
  }, [adsActive, user?.isPremium]);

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

          {/* Medium ad with house ad fallback */}

        {adsActive &&
          Capacitor.isNativePlatform() &&
          !user?.isPremium && (
            <AdSlotController
              feedId={FEED_ID}
              slotKey={AD_SLOT_KEY}
              template={NativeAdTemplate.Medium}
              size="medium"
              isPremium={Boolean(user?.isPremium)}
              timeoutMs={5000}
              fallback={
                <div className="house-ad house-ad--medium">
                  <div className="house-ad__content">
                    <strong>
                      Get more from Expense Tracker
                    </strong>

                    <p>
                      Unlock Premium features and enjoy a more powerful
                      expense tracking experience.
                    </p>
                  </div>

                  <IonButton
                    routerLink="/app/getpremium"
                    routerDirection="forward"
                    fill="outline"
                  >
                    Explore Premium
                  </IonButton>
                </div>
              }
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
                nativeAdFeedId={
                  transactionAdFeedReady ? TRANSACTIONS_FEED_ID : undefined
                }
                nativeAdSlotKey={TRANSACTIONS_AD_SLOT_KEY}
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
