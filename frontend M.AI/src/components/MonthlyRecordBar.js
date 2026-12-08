import React from "react";
import { useI18n } from "@/context/I18nContext";

const japanMonth = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
});

export function currentRecordMonth() {
  return japanMonth.format(new Date());
}

export function monthlyRecords(rows, month, fullHistory = false) {
  const monthRows = rows.filter((row) => (row.date || row.created_at || "").slice(0, 7) === month);
  return {
    rows: fullHistory ? rows : monthRows,
    total: monthRows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0),
  };
}

export default function MonthlyRecordBar({ action, month, onMonthChange, months, total }) {
  const { t, lang } = useI18n();
  const current = currentRecordMonth();
  const [year, monthNumber] = current.split("-").map(Number);
  const options = new Set([month, ...months.filter((value) => /^\d{4}-(?:0[1-9]|1[0-2])$/.test(value))]);
  for (let offset = 0; offset < 12; offset++) {
    options.add(japanMonth.format(new Date(Date.UTC(year, monthNumber - 1 - offset, 1))));
  }
  const monthLabel = new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en", {
    month: "short", year: "numeric", timeZone: "UTC",
  });

  return (
    <div className={`mb-3 grid w-full max-w-xl items-stretch gap-1.5 sm:gap-3 ${action ? "grid-cols-3" : "max-w-sm grid-cols-2"}`}>
      {action}
      <select aria-label={t("month")} value={month} onChange={(event) => onMonthChange(event.target.value)}
        className="min-w-0 rounded-sm border border-border bg-[var(--surface-2)] px-1 text-xs text-white focus:border-[var(--gold)] sm:px-2 sm:text-sm">
        {[...options].sort().reverse().map((value) => (
          <option value={value} key={value}>{monthLabel.format(new Date(`${value}-01T00:00:00Z`))}</option>
        ))}
      </select>
      <div className="flex min-w-0 flex-col justify-center rounded-sm border border-border bg-[var(--surface-2)] px-1.5 py-1 text-center sm:px-2" aria-live="polite">
        <span className="text-xs text-muted-foreground">{lang === "ur" ? "ماہانہ کل" : "Month Total"}</span>
        <strong className="break-all text-sm gold-text">{total}</strong>
      </div>
    </div>
  );
}
