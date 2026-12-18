
import React, { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db';
import { Dayjs } from 'dayjs';

// App components
import TransactionItem from './TransactionItem';
import { NativeAdTemplate } from '@capacitor-community/admob';
import AdSlotController from './AdSlotController';
import SmallHouseAd from './SmallHouseAd';
import { useUser } from '../context/UserContext';

// Styles
import '../Main.css';
import './TransactionItem.css';

interface Props {
  selectedInterval: "weekly" | "monthly" | "yearly";
  start: Dayjs;
  end: Dayjs;
  reverse?: boolean;
  accountId?: string;
  fixedLimit?: number;
  nativeAdFeedId?: string;
  nativeAdSlotKey?: string;
}

const TransactionList: React.FC<Props> = ({
  selectedInterval,
  start,
  end,
  reverse = false,
  accountId,
  fixedLimit,
  nativeAdFeedId,
  nativeAdSlotKey,
}) => {
  const { t } = useTranslation();
  const { user } = useUser();
  const isPremium = user?.isPremium ?? false;

  const limit = fixedLimit || null;

  const expenses = useLiveQuery(async () => {
    const allResults = await db.expenses
      .where("expenseDate")
      .between(start.toISOString(), end.toISOString(), true, false)
      .and(exp => exp.isActive === 1)
      .sortBy("expenseDate");

    const filtered = accountId
      ? allResults.filter(exp => exp.accountId === accountId)
      : allResults;

    const ordered = reverse ? filtered.reverse() : filtered;

    const limitedResults = limit
      ? ordered.slice(0, limit)
      : ordered;

    return limitedResults.map(exp => ({
      ...exp,
      expenseDate: new Date(exp.expenseDate),
    }));
  }, [
    start.valueOf(),
    end.valueOf(),
    accountId,
    reverse,
    limit,
  ]);

  const categories = useLiveQuery(() => db.categories.toArray());
  const subcategories = useLiveQuery(() => db.subcategories.toArray());
  const accounts = useLiveQuery(() => db.accounts.toArray());

  // Keep the last successfully loaded expense list.
  const previousExpenses = useRef<typeof expenses>(undefined);

  if (expenses !== undefined) {
    previousExpenses.current = expenses;
  }

  const displayedExpenses = expenses ?? previousExpenses.current;

  const getCategory = (categoryId: string) =>
    categories?.find(c => c.categoryId === categoryId);

  const getSubcategory = (subcategoryId: string) =>
    subcategories?.find(sc => sc.subcategoryId === subcategoryId);

  const getAccountName = (accountId: string) =>
    accounts?.find(ac => ac.accountId === accountId);

  return (
    <div>
      {displayedExpenses !== undefined && (
        displayedExpenses.length > 0 ? (
          displayedExpenses.map((exp, index) => {
            const category = getCategory(exp.categoryId);
            const subcategory = getSubcategory(exp.subcategoryId);
            const accountName =
              getAccountName(exp.accountId)?.accountName || '';

            const amount =
              exp.expenseAmountAlt > 0 ? exp.expenseAmountAlt :
              exp.expenseAmountTrip > 0 ? exp.expenseAmountTrip :
              exp.expenseAmountDefault;

            const categoryDisplayName = category
              ? category.systemCategory
                ? t(`categories.${category.categoryName}`)
                : category.categoryName
              : "";

            return (
              <React.Fragment key={exp.expenseId}>
                <TransactionItem
                  isActive={exp.isActive}
                  categoryIcon={
                    subcategory?.subcategoryIcon ||
                    category?.categoryIcon || ""
                  }
                  categoryColor={
                    subcategory?.subcategoryColor ||
                    category?.categoryColor || ""
                  }
                  categoryName={
                    subcategory?.subcategoryName ||
                    categoryDisplayName ||
                    "Unknown"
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
                  owner={exp.owner}
                  {...(exp.seriesId
                    ? { autoLogged: exp.autoLogged }
                    : {})}
                />

                {(index + 1) % 8 === 0 &&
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
          })
        ) : (
          <div>{t('expenses.no_exp_found')}</div>
        )
      )}
    </div>
  );
};

export default TransactionList;
