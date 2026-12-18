
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  db,
  Expense,
  Category,
  Subcategory,
  ParsedExpense,
  RecurringSeries,
} from '../db';
import dayjs, { Dayjs } from 'dayjs';
import FormattedDate from './FormattedDate';
import { getAllExpenses } from '../utils/getAllExpenses';

import { IonItemDivider } from '@ionic/react';
import { NativeAdTemplate } from '@capacitor-community/admob';

// App components
import TransactionItem from './TransactionItem';
import AdSlotController from './AdSlotController';
import SmallHouseAd from './SmallHouseAd';

// Context
import { useExpense } from '../context/ExpenseContext';
import { useUser } from '../context/UserContext';

// Utility functions
import { getDateRangeForInterval } from '../utils/getDateRangeForInterval';

// Styles
import '../Main.css';
import '../pages/Calendar.css';

interface Props {
  selectedInterval: "weekly" | "monthly" | "yearly";
  currentDate: Dayjs;
  targetRef: React.MutableRefObject<HTMLDivElement | null>;
  onTodayRendered?: () => void;
  scroll: boolean;
  highlightActive: boolean;
  onEstimatedTotalChange?: (total: number) => void;

  // Native ads
  nativeAdFeedId?: string;
  nativeAdSlotKey?: string;
}

const PlannerList: React.FC<Props> = ({
  selectedInterval,
  currentDate,
  targetRef,
  onTodayRendered,
  scroll,
  highlightActive,
  onEstimatedTotalChange,
  nativeAdFeedId,
  nativeAdSlotKey,
}) => {
  const { t } = useTranslation();

  const { checkExpense } = useExpense();
  const { user } = useUser();

  const isPremium = user?.isPremium ?? false;

  const todayStart = dayjs().startOf('day');

  const { start, end } = getDateRangeForInterval(
    selectedInterval,
    currentDate
  );

  const accounts = useLiveQuery(() => db.accounts.toArray());

  const getCategory = (categoryId: string) =>
    categories?.find(c => c.categoryId === categoryId);

  const getSubcategory = (subcategoryId: string) =>
    subcategories?.find(sc => sc.subcategoryId === subcategoryId);

  const getAccountName = (accountId: string) =>
    accounts?.find(ac => ac.accountId === accountId);

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);

  const [recurringSeriesMap, setRecurringSeriesMap] = useState<
    Record<string, RecurringSeries>
  >({});

  const [showFallback, setShowFallback] = useState(false);

  // --------------------------------------------------
  // Load categories and subcategories
  // --------------------------------------------------

  useEffect(() => {
    const loadCats = async () => {
      const [cats, subs] = await Promise.all([
        db.categories.toArray(),
        db.subcategories.toArray(),
      ]);

      setCategories(cats);
      setSubcategories(subs);
    };

    loadCats();
  }, []);

  // --------------------------------------------------
  // Load expenses and recurring series
  // --------------------------------------------------

  useEffect(() => {
    const loadData = async () => {
      const loadedExpenses = await getAllExpenses(
        start.toISOString(),
        end.toISOString()
      );

      setExpenses(loadedExpenses);

      const estimatedTotal = loadedExpenses
        .filter(exp => exp.isActive !== 2)
        .reduce((sum, exp) => {
          const amount = exp.expenseAmountDefault ?? 0;
          return sum + amount;
        }, 0);

      onEstimatedTotalChange?.(estimatedTotal);

      const seriesIds = Array.from(
        new Set(
          loadedExpenses
            .map(exp => exp.seriesId)
            .filter(
              id => id !== undefined && id !== null
            ) as string[]
        )
      );

      if (seriesIds.length > 0) {
        const seriesData = await db.recurringSeries
          .where('seriesId')
          .anyOf(seriesIds)
          .toArray();

        const seriesMap = seriesData.reduce((acc, series) => {
          acc[series.seriesId] = series;
          return acc;
        }, {} as Record<string, RecurringSeries>);

        setRecurringSeriesMap(seriesMap);
      } else {
        setRecurringSeriesMap({});
      }
    };

    loadData();
  }, [currentDate, checkExpense]);

  // --------------------------------------------------
  // Delayed empty-state fallback
  // --------------------------------------------------

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;

    const DELAY_MS = 300;

    if (expenses.length === 0) {
      setShowFallback(false);

      timer = setTimeout(() => {
        setShowFallback(true);
      }, DELAY_MS);
    } else {
      setShowFallback(false);
    }

    return () => {
      clearTimeout(timer);
    };
  }, [expenses]);

  // --------------------------------------------------
  // Render
  // --------------------------------------------------

  return (
    <div className="mt-0">
      {expenses.length > 0 ? (
        (() => {
          let expenseIndex = 0;

          return Object.entries(
            expenses
              .filter(exp => exp.isActive !== 2)
              .reduce((acc, exp) => {
                const dateKey = dayjs(exp.expenseDate)
                  .startOf('day')
                  .format('YYYY-MM-DD');

                acc[dateKey] = acc[dateKey] || [];

                acc[dateKey].push({
                  ...exp,
                  expenseDate: new Date(exp.expenseDate),
                });

                return acc;
              }, {} as Record<string, ParsedExpense[]>)
          ).map(([dateStr, group]) => {
            const isSelectedDate = dayjs(dateStr).isSame(
              currentDate,
              'day'
            );

            const finalHighlightClass =
              isSelectedDate && highlightActive
                ? 'selectedDay-divider'
                : '';

            return (
              <React.Fragment key={dateStr}>
                <IonItemDivider
                  className={`planner-divider ${finalHighlightClass}`}
                  ref={el => {
                    if (isSelectedDate && scroll && el) {
                      targetRef.current =
                        el as unknown as HTMLDivElement;

                      onTodayRendered?.();
                    }
                  }}
                >
                  <FormattedDate
                    date={dayjs(dateStr, 'YYYY-MM-DD').toDate()}
                    format="fullNoYear"
                  />
                </IonItemDivider>

                {group.map(exp => {
                  const currentIndex = expenseIndex++;

                  const category = getCategory(exp.categoryId);
                  const subcategory = getSubcategory(
                    exp.subcategoryId
                  );

                  const accountName =
                    getAccountName(exp.accountId)?.accountName || '';

                  const amount =
                    exp.expenseAmountAlt > 0
                      ? exp.expenseAmountAlt
                      : exp.expenseAmountTrip > 0
                        ? exp.expenseAmountTrip
                        : exp.expenseAmountDefault;

                  const isProjected = dayjs(exp.expenseDate)
                    .startOf('day')
                    .isSameOrAfter(todayStart);

                  let estimatedAmount: number | undefined;
                  let autoLogged: boolean | undefined;

                  if (
                    isProjected &&
                    exp.seriesId &&
                    recurringSeriesMap[exp.seriesId]
                  ) {
                    const series = recurringSeriesMap[exp.seriesId];

                    estimatedAmount = series.estimatedAmount;
                    autoLogged = series.logAutomatically;
                  }

                  const categoryDisplayName = category
                    ? category.systemCategory
                      ? t(`categories.${category.categoryName}`)
                      : category.categoryName
                    : '';

                  return (
                    <React.Fragment key={exp.expenseId}>
                      <TransactionItem
                        categoryIcon={
                          subcategory?.subcategoryIcon ||
                          category?.categoryIcon ||
                          ''
                        }
                        categoryColor={
                          subcategory?.subcategoryColor ||
                          category?.categoryColor ||
                          ''
                        }
                        categoryName={
                          subcategory?.subcategoryName ||
                          categoryDisplayName ||
                          'Unknown'
                        }
                        accountName={accountName}
                        expenseNote={exp.expenseNote}
                        expenseId={exp.expenseId}
                        expenseAmount={amount}
                        expenseDate={exp.expenseDate}
                        expenseCurrencyCode={exp.expenseCurrencyCode}
                        tripId={exp.tripId}
                        installmentIndex={exp.installmentIndex}
                        totalInstallments={exp.totalInstallments}
                        planner={true}
                        isActive={exp.isActive}
                        seriesId={exp.seriesId}
                        {...(estimatedAmount !== undefined
                          ? { estimatedAmount }
                          : {})}
                        {...(autoLogged !== undefined
                          ? { autoLogged }
                          : {})}
                      />

                      {/* Small native ad every 8 expenses */}
                      {(currentIndex + 1) % 8 === 0 &&
                        nativeAdFeedId &&
                        nativeAdSlotKey && (
                          <AdSlotController
                            feedId={nativeAdFeedId}
                            slotKey={`${nativeAdSlotKey}-${exp.expenseId}`}
                            template={NativeAdTemplate.Small}
                            size="small"
                            isPremium={isPremium}
                            timeoutMs={12000}
                            fallback={<SmallHouseAd />}
                          />
                        )}
                    </React.Fragment>
                  );
                })}
              </React.Fragment>
            );
          });
        })()
      ) : (
        showFallback && (
          <div>{t('expenses.no_exp_found')}</div>
        )
      )}
    </div>
  );
};

export default PlannerList;
