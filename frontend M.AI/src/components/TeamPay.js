import React, { useState } from "react";
import { Btn, Field, Input, Modal, Select } from "@/components/kit";

export const payLabels = {
  en: {
    title: "Pay summary", currency: "Currency", salary: "Monthly salary", hasSalary: "Has a monthly salary",
    earned: "Salary earned", paid: "Amount paid", periodPaid: "Taken this stay", due: "Balance due",
    over: "Overpaid", add: "Record payment", editPayment: "Edit payment", deletePayment: "Delete payment",
    confirmDelete: "Delete this payment and recalculate the totals?", edit: "Edit salary", view: "Show monthly salary",
    date: "Date", amount: "Amount", method: "Method", cash: "Cash", bank: "Bank", note: "Note", none: "No payments yet.",
  },
  ur: {
    title: "تمام ادوار کا حساب", currency: "کرنسی", salary: "ماہانہ تنخواہ", hasSalary: "ماہانہ تنخواہ ہے",
    earned: "بنی تنخواہ", paid: "دی گئی رقم", periodPaid: "اس بار لی گئی رقم", due: "بقایا",
    over: "زائد لی گئی رقم", add: "رقم درج کریں", editPayment: "ادائیگی بدلیں", deletePayment: "ادائیگی حذف کریں",
    confirmDelete: "یہ ادائیگی حذف کر کے ٹوٹل دوبارہ نکالیں؟", edit: "تنخواہ بدلیں", view: "ماہانہ تنخواہ دکھائیں",
    date: "تاریخ", amount: "رقم", method: "طریقہ", cash: "نقد", bank: "بینک", note: "نوٹ", none: "ابھی کوئی ادائیگی نہیں۔",
  },
};

const numeric = new Intl.NumberFormat("en", { maximumFractionDigits: 2 });
export const formatPay = (amount, currency) => `${numeric.format(amount / 100)} ${currency}`;
export const lastStay = (dates) => 2 * Math.floor((dates.length - 1) / 2);

export function calculateTeamPay(member, today, getDuration) {
  const earned = member.dates.map((start, index) => {
    if (index % 2) return 0;
    const rate = member.pay?.rates?.[index] || 0;
    const { months, days } = getDuration(start, member.dates[index + 1] ?? today);
    return rate * months + Math.round(rate * days / 30);
  });
  const paid = member.dates.map(() => 0);
  for (const payment of member.pay?.payments || []) {
    const departure = member.dates.findIndex((date, index) => index % 2 === 1 && date === payment.date);
    const period = departure >= 0 ? departure - 1 : member.dates.findLastIndex((date) => date <= payment.date);
    if (period >= 0) paid[period] += payment.amount;
  }
  return { earned, paid, hasSalary: member.dates.some((_, index) => index % 2 === 0 && member.pay?.rates?.[index] > 0),
    totalEarned: earned.reduce((a, b) => a + b, 0),
    totalPaid: (member.pay?.payments || []).reduce((sum, payment) => sum + payment.amount, 0) };
}

export function SalaryFields({ value, onChange, text, fixedCurrency }) {
  return <>
    {!fixedCurrency && <Field label={text.currency}>
      <Select value={value.currency} onChange={(event) => onChange({ ...value, currency: event.target.value })}>
        <option value="JPY">JPY · Japanese Yen</option><option value="PKR">PKR · Pakistani Rupee</option>
      </Select>
    </Field>}
    <div className="mb-3">
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={value.enabled} onChange={(event) => onChange({ ...value, enabled: event.target.checked })} />
        {text.hasSalary}
      </label>
    </div>
    {value.enabled && <Field label={`${text.salary} (${value.currency})`}>
      <Input type="number" min="0.01" max="999999999" step="0.01" required value={value.amount}
        onChange={(event) => onChange({ ...value, amount: event.target.value })} />
    </Field>}
  </>;
}

export function PaySummary({ pay, totals, text, formatDate, onAdd, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  const currency = pay?.currency || "JPY";
  const balance = totals.hasSalary ? totals.totalEarned - totals.totalPaid : 0;
  const payments = [...(pay?.payments || [])].sort((a, b) => b.date.localeCompare(a.date));
  const metric = (label, value, color = "gold-text") => <>
    <span className="block text-[11px] text-muted-foreground">{label}</span>
    <b dir="ltr" className={`block break-all text-xs sm:text-sm ${color}`}>{formatPay(value, currency)}</b>
  </>;
  return (
    <section className="card-surface min-w-0 self-start rounded-sm p-2 sm:p-3">
      <h2 className="mb-1 text-xs font-semibold sm:text-sm">{text.title}</h2>
      <div className="grid grid-cols-3 items-start gap-1.5 text-start sm:gap-3">
        <div>{metric(text.earned, totals.totalEarned)}</div>
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="min-w-0 text-start underline underline-offset-2">
          {metric(text.paid, totals.totalPaid)}
        </button>
        <div>{metric(balance < 0 ? text.over : text.due, Math.abs(balance),
          balance < 0 ? "text-red-400" : balance > 0 ? "text-emerald-400" : "gold-text")}</div>
      </div>
      {expanded && <div className="mt-2 divide-y divide-border border-t border-border text-xs">
        {payments.length ? payments.map((payment) => (
          <div className="py-1.5" key={payment.id}>
            <div className="flex flex-wrap justify-between gap-x-2">
              <span>{formatDate(payment.date)} · {text[payment.method]}</span><b dir="ltr">{formatPay(payment.amount, currency)}</b>
            </div>
            {payment.note && <p className="break-words text-muted-foreground">{payment.note}</p>}
            <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1">
              <button type="button" className="underline underline-offset-2" onClick={() => onEdit(payment.id)}>{text.editPayment}</button>
              <button type="button" className="text-red-400 underline underline-offset-2" onClick={() => onDelete(payment.id)}>{text.deletePayment}</button>
            </div>
          </div>
        )) : <p className="py-1.5 text-muted-foreground">{text.none}</p>}
      </div>}
      <Btn type="button" className="mt-2 !px-2 !py-1.5 !text-xs" onClick={onAdd}>＋ {text.add}</Btn>
    </section>
  );
}

export function SalaryDialog({ pay, index, text, labels, onClose, onSave }) {
  const amount = pay?.rates?.[index] || 0;
  const [value, setValue] = useState({ currency: pay?.currency || "JPY", enabled: amount > 0, amount: amount ? String(amount / 100) : "" });
  return <Modal open title={text.edit} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      onSave(value.currency, value.enabled ? Math.round(Number(value.amount) * 100) : 0);
    }}>
      <SalaryFields value={value} onChange={setValue} text={text} fixedCurrency={Boolean(pay?.currency)} />
      <Btn type="submit">{labels.save}</Btn>
    </form>
  </Modal>;
}

export function PaymentDialog({ payment, currency, today, minDate, text, labels, onClose, onSave }) {
  return <Modal open title={payment ? text.editPayment : text.add} onClose={onClose}>
    <form onSubmit={(event) => {
      event.preventDefault();
      const values = new FormData(event.currentTarget);
      onSave({ id: payment?.id ?? crypto.randomUUID(), date: values.get("date"), amount: Math.round(Number(values.get("amount")) * 100),
        method: values.get("method"), note: values.get("note").trim() });
    }}>
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field label={text.date}><Input name="date" type="date" defaultValue={payment?.date ?? today} min={minDate} max={today} required /></Field>
        <Field label={`${text.amount} (${currency})`}><Input name="amount" type="number" defaultValue={payment ? payment.amount / 100 : ""} min="0.01" max="999999999" step="0.01" required /></Field>
        <Field label={text.method}><Select name="method" defaultValue={payment?.method ?? "cash"}><option value="cash">{text.cash}</option><option value="bank">{text.bank}</option></Select></Field>
        <Field label={text.note}><Input name="note" defaultValue={payment?.note ?? ""} maxLength={160} /></Field>
      </div>
      <Btn type="submit">{labels.save}</Btn>
    </form>
  </Modal>;
}
