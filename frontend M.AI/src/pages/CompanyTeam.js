import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { UserRound } from "lucide-react";
import { toast } from "sonner";
import { Btn, Empty, Field, Input, PageHeader } from "@/components/kit";
import { calculateTeamPay, formatPay, lastStay, payLabels, PaySummary, PaymentDialog, SalaryDialog, SalaryFields } from "@/components/TeamPay";
import { useAuth } from "@/context/AuthContext";
import { useI18n } from "@/context/I18nContext";

const teamPath = "/dashboard/company-team";
const copy = {
  en: {
    title: "Company Team", dashboard: "Dashboard", add: "Add team member", back: "Back to Company Team",
    name: "Name", role: "Role", arrival: "First arrival in Japan", returned: "Last return to Japan",
    departure: "Departure date", returnDate: "Return to Japan", inJapan: "In Japan", leave: "On leave",
    history: "Stay and leave history", stay: "Stay in Japan", vacation: "Leave", ongoing: "Ongoing",
    save: "Save", cancel: "Cancel", edit: "Edit name and dates", empty: "No team members yet.",
    remove: "Delete team member", undo: "Remove last date",
    confirmRemove: "Delete this team member and their entire history?",
    confirmUndo: "Remove the last recorded date and restore the previous status?",
    missing: "Team member not found.", order: "Enter the dates in order, up to today.",
    required: "Enter a name and role.", failed: "Could not save the record on this device.",
    unavailable: "Could not read the records on this device.", local: "Team records are saved in this browser.",
    card: "Residence Card", expiry: "Expiry Date", cardPhoto: "Card photo",
    viewCard: "Enlarge card photo", closeCard: "Close photo",
    editCard: "Add or edit card", removePhoto: "Remove photo",
    photoError: "Choose a JPEG, PNG or WebP image up to 12 MB.",
    cardLocal: "Saved in this browser. A separate card password has not been added.",
  },
  ur: {
    title: "کمپنی کی ٹیم", dashboard: "ڈیش بورڈ", add: "نیا رکن شامل کریں", back: "کمپنی کی ٹیم پر واپس",
    name: "نام", role: "عہدہ", arrival: "جاپان میں پہلی آمد", returned: "جاپان میں آخری واپسی",
    departure: "چھٹی پر روانگی کی تاریخ", returnDate: "جاپان واپسی کی تاریخ", inJapan: "جاپان میں", leave: "چھٹی پر",
    history: "قیام اور چھٹی کی ہسٹری", stay: "جاپان میں قیام", vacation: "چھٹی", ongoing: "جاری ہے",
    save: "محفوظ کریں", cancel: "منسوخ کریں", edit: "نام اور تاریخیں بدلیں", empty: "ابھی ٹیم میں کوئی رکن نہیں۔",
    remove: "رکن حذف کریں", undo: "آخری تاریخ ہٹائیں",
    confirmRemove: "اس رکن اور اس کی پوری ہسٹری کو حذف کریں؟",
    confirmUndo: "آخری درج شدہ تاریخ ہٹا کر پچھلی حالت بحال کریں؟",
    missing: "ٹیم کا رکن نہیں ملا۔", order: "آج تک کی تاریخیں درست ترتیب میں درج کریں۔",
    required: "نام اور عہدہ درج کریں۔", failed: "اس ڈیوائس پر ریکارڈ محفوظ نہیں ہو سکا۔",
    unavailable: "اس ڈیوائس پر ریکارڈ پڑھا نہیں جا سکا۔", local: "ٹیم کا ریکارڈ اسی براؤزر میں محفوظ ہوتا ہے۔",
    card: "ریزیڈنس کارڈ", expiry: "میعاد ختم ہونے کی تاریخ", cardPhoto: "کارڈ کی تصویر",
    viewCard: "کارڈ کی تصویر بڑی کریں", closeCard: "تصویر بند کریں",
    editCard: "کارڈ شامل کریں یا بدلیں", removePhoto: "تصویر ہٹائیں",
    photoError: "۱۲ ایم بی تک کی JPEG، PNG یا WebP تصویر منتخب کریں۔",
    cardLocal: "اسی براؤزر میں محفوظ ہوتا ہے۔ کارڈ کا الگ پاس ورڈ ابھی شامل نہیں ہے۔",
  },
};

const tokyoDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit",
});

function dateLabel(index, labels) {
  if (index === 0) return labels.arrival;
  return index % 2 ? labels.departure : labels.returnDate;
}

function durationParts(start, end) {
  const [year, month, day] = start.split("-").map(Number);
  const [endYear, endMonth] = end.split("-").map(Number);
  const target = Date.parse(end);
  const anniversary = (offset) => {
    const lastDay = new Date(Date.UTC(year, month + offset, 0)).getUTCDate();
    return Date.UTC(year, month + offset - 1, Math.min(day, lastDay));
  };
  let months = (endYear - year) * 12 + endMonth - month;
  if (anniversary(months) > target) months--;
  const days = (target - anniversary(months)) / 86400000;
  return { months, days };
}

function duration(start, end, lang) {
  const { months, days } = durationParts(start, end);
  const parts = [];
  if (months) parts.push(lang === "ur" ? `${months} ماہ` : `${months} ${months === 1 ? "month" : "months"}`);
  if (days || !months) parts.push(lang === "ur" ? `${days} دن` : `${days} ${days === 1 ? "day" : "days"}`);
  return parts.join(" ");
}

function readTeam(key) {
  try {
    const members = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(members) ? members : null;
  } catch {
    return null;
  }
}

function MemberForm({ member, labels, today, onSave, onCancel, payText }) {
  const [salary, setSalary] = useState({ currency: "JPY", enabled: false, amount: "" });
  const [name, setName] = useState(member?.name ?? "");
  const [role, setRole] = useState(member?.role ?? "");
  const [dates, setDates] = useState(member?.dates ?? [""]);
  const [error, setError] = useState("");

  function submit(event) {
    event.preventDefault();
    if (!name.trim() || !role.trim()) return setError(labels.required);
    if (dates.some((date, index) => !date || date > today || date < (dates[index - 1] ?? date))) {
      return setError(labels.order);
    }
    const details = { name: name.trim(), role: role.trim(), dates };
    if (!member) {
      details.pay = { currency: salary.currency, rates: { 0: salary.enabled ? Math.round(Number(salary.amount) * 100) : 0 }, payments: [] };
    }
    onSave(details);
  }

  return (
    <form onSubmit={submit} className="card-surface mb-4 rounded-sm p-4">
      <div className="grid gap-x-3 sm:grid-cols-2">
        <Field label={labels.name}><Input required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} /></Field>
        <Field label={labels.role}><Input required maxLength={80} value={role} onChange={(event) => setRole(event.target.value)} /></Field>
        {dates.map((date, index) => (
          <Field key={index} label={dateLabel(index, labels)}>
            <Input type="date" required max={today} value={date}
              onChange={(event) => setDates(dates.map((value, i) => i === index ? event.target.value : value))} />
          </Field>
        ))}
      </div>
      {!member && <SalaryFields value={salary} onChange={setSalary} text={payText} />}
      {error && <p className="mb-2 text-destructive" role="alert">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Btn type="submit">{labels.save}</Btn>
        <Btn type="button" variant="dark" onClick={onCancel}>{labels.cancel}</Btn>
      </div>
    </form>
  );
}

async function compressCardPhoto(file) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 12 * 1024 * 1024) {
    throw new Error("Unsupported image");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL("image/jpeg", 0.78);
    if (photo.length > 450000) throw new Error("Image is too large");
    return photo;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function ResidenceCard({ card, labels, format, onSave }) {
  const [draft, setDraft] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState("");
  const photo = draft ? draft.photo : card?.photo;
  const preview = useRef(null);

  async function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setError("");
    try {
      const image = await compressCardPhoto(file);
      setDraft((current) => ({ ...current, photo: image }));
    } catch {
      setError(labels.photoError);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <section className={`mb-3 ms-auto rounded-sm ${draft ? "card-surface w-full max-w-sm p-3" : "w-fit max-w-full text-end"}`}>
      <h2 className="mb-1 text-xs font-semibold">{labels.card}</h2>
      {photo && <>
        <button type="button" onClick={() => preview.current?.showModal()} aria-label={labels.viewCard}
          className="inline-flex h-14 w-24 items-center justify-center overflow-hidden rounded-sm border border-border">
          <img src={photo} alt="" className="h-full w-full object-contain" />
        </button>
        <dialog ref={preview} aria-label={labels.cardPhoto}
          onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
          className="m-auto max-h-[90dvh] w-fit max-w-[94vw] rounded-sm bg-[var(--surface-2)] p-2 text-foreground backdrop:bg-black/75">
          <div className="flex flex-col items-end gap-2">
            <Btn type="button" variant="dark" onClick={() => preview.current?.close()}>{labels.closeCard}</Btn>
            <img src={photo} alt={labels.cardPhoto} className="max-h-[72dvh] max-w-full object-contain" />
          </div>
        </dialog>
      </>}
      {draft ? (
        <form onSubmit={(event) => {
          event.preventDefault();
          if (!processing && draft.expiry && onSave(draft)) setDraft(null);
        }}>
          <Field label={labels.expiry}><Input type="date" required value={draft.expiry}
            onChange={(event) => setDraft({ ...draft, expiry: event.target.value })} /></Field>
          <Field label={labels.cardPhoto}><Input type="file" accept="image/jpeg,image/png,image/webp"
            disabled={processing} onChange={choosePhoto} /></Field>
          {error && <p role="alert" className="mb-2 text-sm text-destructive">{error}</p>}
          <div className="flex flex-wrap gap-2">
            <Btn type="submit" disabled={processing}>{labels.save}</Btn>
            <Btn type="button" variant="dark" disabled={processing} onClick={() => setDraft(null)}>{labels.cancel}</Btn>
            {photo && <Btn type="button" variant="ghost" disabled={processing}
              onClick={() => setDraft({ ...draft, photo: "" })}>{labels.removePhoto}</Btn>}
          </div>
        </form>
      ) : (
        <>
          <p className="mt-1">
            <span className="inline-block rounded-sm border border-border px-1.5 py-0.5 text-xs">
              {labels.expiry} · {card?.expiry ? <time dateTime={card.expiry}>{format(card.expiry)}</time> : "—"}
            </span>
          </p>
          <button type="button" className="mt-1 text-xs underline underline-offset-2" onClick={() => {
            setError("");
            setDraft({ expiry: card?.expiry || "", photo: card?.photo || "" });
          }}>{labels.editCard}</button>
        </>
      )}
      {draft && <p className="mt-2 text-xs text-muted-foreground">{labels.cardLocal}</p>}
    </section>
  );
}

export default function CompanyTeam() {
  const { user } = useAuth();
  const identity = user?.id ?? user?.username ?? user?.email;
  return <TeamWorkspace key={identity} storageKey={`madina.company-team.v1:${identity}`} />;
}

function TeamWorkspace({ storageKey }) {
  const { lang } = useI18n();
  const labels = copy[lang] ?? copy.en;
  const { memberId } = useParams();
  const navigate = useNavigate();
  const [members, setMembers] = useState(() => readTeam(storageKey));
  const [today, setToday] = useState(() => tokyoDate.format(new Date()));
  const [formFor, setFormFor] = useState(null);
  const [nextDate, setNextDate] = useState("");
  const [payDialog, setPayDialog] = useState(null);
  const payText = payLabels[lang] || payLabels.en;
  const member = members?.find(({ id }) => id === memberId);
  const dateFormat = new Intl.DateTimeFormat(lang === "ur" ? "ur-PK" : "en-GB", { dateStyle: "medium", timeZone: "UTC" });
  const format = (date) => dateFormat.format(new Date(date));

  useEffect(() => {
    const refresh = () => setToday(tokyoDate.format(new Date()));
    const timer = window.setInterval(refresh, 60000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    const sync = (event) => {
      if (event.key === storageKey || event.key === null) setMembers(readTeam(storageKey));
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, [storageKey]);

  useEffect(() => {
    setFormFor(null);
    setNextDate("");
    setPayDialog(null);
  }, [memberId]);

  function update(change) {
    try {
      const current = readTeam(storageKey);
      if (!current) throw new Error(labels.unavailable);
      const next = change(current);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMembers(next);
      return true;
    } catch {
      toast.error(labels.failed);
      return false;
    }
  }

  function addMember(details) {
    const id = crypto.randomUUID();
    if (update((current) => [...current, { ...details, id }])) navigate(`${teamPath}/${id}`);
  }

  function updateMember(change) {
    return update((current) => current.map((record) => record.id === memberId ? change(record) : record));
  }

  function recordEvent(event) {
    event.preventDefault();
    if (!nextDate || nextDate < member.dates.at(-1) || nextDate > today) return;
    if (updateMember((record) => {
      if (record.dates.length !== member.dates.length || record.dates.at(-1) > nextDate) {
        throw new Error(labels.order);
      }
      const dates = [...record.dates, nextDate];
      if (!record.pay || record.dates.length % 2) return { ...record, dates };
      const rates = { ...record.pay.rates, [record.dates.length]: record.pay.rates?.[lastStay(record.dates)] || 0 };
      return { ...record, dates, pay: { ...record.pay, rates } };
    })) setNextDate("");
  }

  function removeLastDate() {
    if (!window.confirm(labels.confirmUndo)) return;
    if (updateMember((record) => {
      if (record.dates.length !== member.dates.length || record.dates.at(-1) !== member.dates.at(-1)) {
        throw new Error(labels.order);
      }
      return { ...record, dates: record.dates.slice(0, -1) };
    })) setNextDate("");
  }

  function deleteMember() {
    if (!window.confirm(labels.confirmRemove + "\n" + member.name)) return;
    if (update((records) => records.filter(({ id }) => id !== memberId))) navigate(teamPath);
  }

  const back = <Link className="underline underline-offset-4" to={memberId ? teamPath : "/dashboard"}>{memberId ? labels.back : labels.dashboard}</Link>;
  if (!members) return <><PageHeader title={labels.title} actions={back} /><p role="alert">{labels.unavailable}</p></>;

  if (!memberId) return (
    <div>
      <PageHeader title={labels.title} actions={<div className="flex flex-wrap items-center gap-3">{back}
        <Btn type="button" onClick={() => setFormFor("new")}>+ {labels.add}</Btn>
      </div>} />
      <p className="mb-4 text-sm text-muted-foreground">{labels.local}</p>
      {formFor === "new" && <MemberForm labels={labels} payText={payText} today={today} onSave={addMember} onCancel={() => setFormFor(null)} />}
      {members.length === 0 ? <Empty text={labels.empty} /> : (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
          {members.map((record) => {
            const onLeave = record.dates.length % 2 === 0;
            const since = record.dates.at(-1);
            return (
              <Link key={record.id} to={`${teamPath}/${record.id}`}
                className="card-surface block min-w-0 rounded-sm border border-border p-2 hover:border-[var(--gold)]">
                <div className="flex items-start gap-1.5">
                  <UserRound size={15} aria-hidden="true" className="mt-0.5 shrink-0 text-[var(--gold)]" />
                  <h2 className="min-w-0 break-words text-sm font-bold">{record.name}</h2>
                </div>
                <p className="mt-0.5 text-xs font-semibold">{onLeave ? labels.leave : labels.inJapan}</p>
                <p className="text-xs text-muted-foreground">
                  <time dateTime={since} aria-label={`${onLeave ? labels.departure : record.dates.length === 1 ? labels.arrival : labels.returned}: ${format(since)}`}>{format(since)}</time>
                  {" · "}{duration(since, today, lang)}
                </p>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );

  if (!member) return <><PageHeader title={labels.title} actions={back} /><Empty text={labels.missing} /></>;
  const nextLabel = dateLabel(member.dates.length, labels);
  const stayIndex = lastStay(member.dates);
  const totals = calculateTeamPay(member, today, durationParts);
  const editingPayment = member.pay?.payments?.find(({ id }) => id === payDialog);
  return (
    <div>
      <PageHeader title={member.name} actions={back} />
      <p className="mb-4 break-words text-muted-foreground">{member.role} · {member.dates.length % 2 ? labels.inJapan : labels.leave}</p>
      <div className="mb-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 sm:gap-4">
        <PaySummary key={memberId} pay={member.pay} totals={totals} text={payText} formatDate={format}
          onAdd={() => setPayDialog(member.pay?.currency ? "payment" : "setup")}
          onEdit={setPayDialog}
          onDelete={(paymentId) => {
            if (window.confirm(payText.confirmDelete)) {
              updateMember((record) => ({ ...record, pay: { ...record.pay,
                payments: (record.pay?.payments || []).filter(({ id }) => id !== paymentId),
              } }));
            }
          }} />
        <ResidenceCard key={memberId} card={member.residenceCard} labels={labels} format={format}
          onSave={(residenceCard) => updateMember((record) => ({ ...record, residenceCard }))} />
      </div>
      {(payDialog === "rate" || payDialog === "setup") && <SalaryDialog pay={member.pay} index={stayIndex} text={payText} labels={labels}
        onClose={() => setPayDialog(null)} onSave={(currency, rate) => {
          if (updateMember((record) => {
            if (lastStay(record.dates) !== stayIndex || (record.pay?.currency && record.pay.currency !== currency)) throw new Error(labels.order);
            return { ...record, pay: { currency, ...record.pay, rates: { ...record.pay?.rates, [stayIndex]: rate } } };
          })) setPayDialog(payDialog === "setup" ? "payment" : null);
        }} />}
      {(payDialog === "payment" || editingPayment) && <PaymentDialog key={payDialog} payment={editingPayment} currency={member.pay?.currency} today={today} minDate={member.dates[0]} text={payText} labels={labels}
        onClose={() => setPayDialog(null)} onSave={(payment) => {
          if (updateMember((record) => {
            if (payment.date < record.dates[0] || payment.date > today || payment.amount <= 0
                || !record.pay?.currency || record.pay.currency !== member.pay?.currency) throw new Error(labels.order);
            const previous = record.pay.payments || [];
            if (editingPayment && !previous.some(({ id }) => id === payment.id)) throw new Error(labels.order);
            const payments = editingPayment ? previous.map((entry) => entry.id === payment.id ? payment : entry) : [...previous, payment];
            return { ...record, pay: { ...record.pay, payments } };
          })) setPayDialog(null);
        }} />}
      {formFor === memberId ? (
        <MemberForm key={memberId} member={member} labels={labels} today={today}
          onCancel={() => setFormFor(null)}
          onSave={(details) => {
            if (updateMember((record) => {
              if (record.dates.length !== details.dates.length) throw new Error(labels.order);
              return { ...record, ...details };
            })) setFormFor(null);
          }} />
      ) : (
        <div className="mb-4 flex flex-wrap items-end gap-3 [&_button]:min-h-10 [&_input]:min-h-10">
          <form onSubmit={recordEvent} className="flex flex-wrap items-end gap-2 [&_label]:mb-0">
            <Field label={nextLabel}>
              <Input type="date" required min={member.dates.at(-1)} max={today} value={nextDate}
                onChange={(event) => setNextDate(event.target.value)} />
            </Field>
            <Btn type="submit">{labels.save}</Btn>
          </form>
          <Btn type="button" variant="dark" onClick={() => setFormFor(memberId)}>{labels.edit}</Btn>
        </div>
      )}
      <section className="card-surface rounded-sm p-4">
        <div className="mb-1 flex items-start justify-between gap-2">
          <h2 className="font-bold">{labels.history}</h2>
          <button type="button" aria-label={payText.edit} title={payText.edit}
            className="shrink-0 rounded border border-border px-2 text-sm gold-text"
            onClick={() => setPayDialog("rate")}>＋</button>
        </div>
        <ol className="divide-y divide-border">
          {member.dates.map((start, index) => {
            const end = member.dates[index + 1];
            return (
              <li key={index} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-2 py-2">
                <div>
                  <p className="font-semibold">{index % 2 ? labels.vacation : labels.stay}</p>
                  <p className="text-xs text-muted-foreground">{format(start)} — {end ? format(end) : labels.ongoing}</p>
                </div>
                <div className="text-end">
                  {index % 2 === 0 && <>
                    {member.pay?.rates?.[index] > 0 && <p className="text-[11px] text-muted-foreground">
                      {payText.salary} <b dir="ltr" className="inline-block">{formatPay(member.pay.rates[index], member.pay.currency)}</b>
                    </p>}
                    <p className="text-xs">{payText.earned} <b dir="ltr" className="inline-block">{formatPay(totals.earned[index], member.pay?.currency || "JPY")}</b></p>
                    <p className="text-xs">{payText.periodPaid} <b dir="ltr" className="inline-block">{formatPay(totals.paid[index], member.pay?.currency || "JPY")}</b></p>
                  </>}
                  <span className="text-sm font-semibold">{duration(start, end ?? today, lang)}</span>
                </div>
              </li>
            );
          })}
        </ol>
      </section>
      <div className="mt-4 flex flex-wrap gap-2">
        {member.dates.length > 1 && <Btn type="button" variant="dark" onClick={removeLastDate}>{labels.undo}</Btn>}
        <Btn type="button" variant="danger" onClick={deleteMember}>{labels.remove}</Btn>
      </div>
    </div>
  );
}
