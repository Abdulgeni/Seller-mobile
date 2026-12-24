// Pure helpers for the dashboard, kept out of the route file so they can be tested.

export interface RevenuePointInput {
  date: string;
  label: string;
  revenue: number;
}

export interface RevenueBar {
  key: string;
  label: string;
  valueLabel: string;
  height: number;
  isPeak: boolean;
  isToday: boolean;
}

/**
 * Bars scaled against the week's real peak (not a fixed ceiling), so a busy week does not
 * flatten every bar to the same height. The peak day is the highest revenue; "today" is the
 * last point of the series.
 */
export function buildRevenueBars(series: RevenuePointInput[], maxBarHeight = 104, minBarHeight = 8): RevenueBar[] {
  if (series.length === 0) return [];
  const peak = Math.max(...series.map((p) => p.revenue));
  const peakIndex = series.findIndex((p) => p.revenue === peak);
  return series.map((point, index) => ({
    key: point.date,
    label: point.label,
    valueLabel: `${Math.round(point.revenue / 1000)}k`,
    height: peak > 0 ? Math.max(minBarHeight, Math.round((point.revenue / peak) * maxBarHeight)) : minBarHeight,
    isPeak: peak > 0 && index === peakIndex,
    isToday: index === series.length - 1,
  }));
}

export interface TrendLabel {
  text: string;
  isUp: boolean;
}

/** "+23.2%" for growth, "-4.1%" for a drop, "0%" when flat. */
export function formatTrend(changePercent: number): TrendLabel {
  const rounded = Math.round(changePercent * 10) / 10;
  if (rounded > 0) return { text: `+${rounded}%`, isUp: true };
  if (rounded < 0) return { text: `${rounded}%`, isUp: false };
  return { text: "0%", isUp: true };
}

/** "ETB 215,400" */
export function formatMoney(currency: string, amount: number): string {
  return `${currency} ${Math.round(amount).toLocaleString("en-US")}`;
}
