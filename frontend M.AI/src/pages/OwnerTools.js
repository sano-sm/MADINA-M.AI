import { Restore } from "@/components/TradingDocuments";
import React, { useCallback, useEffect, useState } from "react";
import { api, apiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useSettings } from "@/context/SettingsContext";
import { PageHeader, Btn, Modal, Badge } from "@/components/kit";
import { toast } from "sonner";
import { Archive, ChevronLeft, Download, Eye, FolderOpen, LockKeyhole, UnlockKeyhole, CalendarDays, BarChart3, Info, FileText, Package, TrendingUp, Settings2, Printer, CheckCircle2, FolderArchive, FilePenLine, DatabaseBackup } from "lucide-react";

export default function OwnerTools() {
  const [unlocked,setUnlocked] = useState(false);
  const [pin,setPin] = useState("");
  const [checking,setChecking] = useState(false);
  const unlock = async () => {
    setChecking(true);
    try { await api.post("/owner/pin/verify",{pin},{__noRetry:true}); setUnlocked(true); }
    catch(e) { toast.error(apiError(e)); }
    finally { setPin(""); setChecking(false); }
  };
  if (!unlocked) return <div className="mx-auto max-w-sm rounded-xl border border-border p-5">
    <PageHeader title="OWNER TOOLS"/>
    <p className="mb-3">Owner PIN · اونر پن کوڈ</p>
    <form onSubmit={e=>{e.preventDefault();unlock();}} className="space-y-3">
      <input type="password" inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={e=>setPin(e.target.value)} className="w-full rounded border border-border bg-transparent p-3"/>
      <Btn disabled={checking || !/^\d{4}$/.test(pin)}><LockKeyhole size={16}/> Unlock</Btn>
    </form>
    <p className="mt-3 text-xs text-muted-foreground">Configure the independent Owner PIN in Settings first.</p>
  </div>;
  return <OwnerToolsContent/>;
}

function OwnerToolsContent() {
  const { t } = useI18n();
  const { money } = useSettings();
  const [years, setYears] = useState([]);
  const [snapshot, setSnapshot] = useState(null);
  const [both, setBoth] = useState(false);
  const [ownerPassword, setOwnerPassword] = useState("");
  const [openFolder, setOpenFolder] = useState(null);
  const [busy, setBusy] = useState(false);
  const [selectedYear, setSelectedYear] = useState(2026);
  const [yearReport, setYearReport] = useState(null);
  const [reportBusy, setReportBusy] = useState(false);

  async function exportFile(fmt) {
    if (!both) return api.get("/owner/backup." + fmt, { responseType: "blob" });
    return api.post("/owner/combined/" + fmt, { password: ownerPassword }, { responseType: "blob", __noRetry: true });
  }
  const load = useCallback(() => api.get("/owner/fiscal-years").then((r) => setYears(r.data?.years || [])).catch((e) => toast.error(apiError(e))), []);
  useEffect(() => { load(); }, [load]);

  const closeYear = async (y) => {
    if (!window.confirm("Close " + y.fiscal_year_start + "? This saves the profit and remaining-stock snapshot, carries stock into the next year, and starts a new profit period. Existing inventory, customers, brokers and balances will NOT be deleted. Download a Full Backup ZIP before proceeding.")) return;
    try { await api.post(`/owner/fiscal-years/${y.fiscal_year_start}/close`); toast.success(t("year_closed")); await load(); setSelectedYear(y.fiscal_year_start + 1); loadYearReport(y.fiscal_year_start + 1); }
    catch (e) { toast.error(apiError(e)); }
  };
  const reopenYear = async (y) => {
    if (!window.confirm(`${t("reopen_year")} ${y.label}?`)) return;
    try { await api.post(`/owner/fiscal-years/${y.fiscal_year_start}/reopen`); toast.success(t("year_open")); load(); }
    catch (e) { toast.error(apiError(e)); }
  };
  const viewSnapshot = async (y) => {
    try { const { data } = await api.get(`/owner/fiscal-years/${y.fiscal_year_start}/snapshot`); setSnapshot(data); }
    catch (e) { toast.error(apiError(e)); }
  };
  const openYear = (y) => { setSelectedYear(y.fiscal_year_start); };
  const loadYearReport = useCallback(async (year) => {
    setReportBusy(true);
    try { const r = await api.get(`/owner/fiscal-years/${year}/summary`); setYearReport(r.data); }
    catch (e) { setYearReport(null); toast.error(apiError(e)); }
    finally { setReportBusy(false); }
  }, []);
  useEffect(() => { if (openFolder === "years") loadYearReport(selectedYear); }, [openFolder, selectedYear, loadYearReport]);
  const backup = async () => {
    setBusy(true);
    try {
      const r = await exportFile("zip");
      const cd = r.headers?.["content-disposition"] || "";
      const m = /filename="?([^";]+)"?/i.exec(cd);
      const filename = m?.[1] || `${both ? "MTC-TSK" : localStorage.getItem("mtc_company") || "MTC"}-FULL-BACKUP-${new Date().toISOString().slice(0, 10)}.zip`;
      const url = URL.createObjectURL(r.data); const a = document.createElement("a"); a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(t("backup_ready"));
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const r = await exportFile("pdf");
      const cd = r.headers?.["content-disposition"] || "";
      const m = /filename="?([^";]+)"?/i.exec(cd);
      const filename = m?.[1] || `${both ? "MTC-TSK" : localStorage.getItem("mtc_company") || "MTC"}-BUSINESS-REPORT-${new Date().toISOString().slice(0, 10)}.pdf`;
      const url = URL.createObjectURL(r.data); const a = document.createElement("a");
      a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success("PDF ready");
    } catch (e) { toast.error(apiError(e)); }
    finally { setBusy(false); }
  };

  return <div>
    <PageHeader title="OWNER TOOLS" />

    {!openFolder && <div className="mb-6 grid w-full max-w-3xl grid-cols-3 gap-2 sm:gap-4">
      <OwnerDesktopFolder icon={FolderArchive} title="YEAR ARCHIVES" detail={`${years.length} years`} onClick={() => setOpenFolder("years")} />
      <OwnerDesktopFolder icon={DatabaseBackup} title="FULL BACKUP ZIP" detail="Backup files" onClick={() => setOpenFolder("backup")} small />
      <OwnerDesktopFolder icon={DatabaseBackup} title="DATABASE STORAGE" detail="Usage & capacity" onClick={() => setOpenFolder("storage")} small />
    </div>}

    {openFolder === "storage" && <DatabaseStorage onBack={()=>setOpenFolder(null)}/>}

    {openFolder === "years" && <section className="mb-5 rounded-xl border border-[#3a5066] bg-[#06111f] p-3 text-white shadow-xl sm:p-5">
      <button type="button" className="mb-4 flex items-center gap-1 text-sm text-slate-300" onClick={() => setOpenFolder(null)}><ChevronLeft size={16}/> Back</button>
      <div className="mb-5 flex items-start gap-3">
        <FolderOpen className="mt-1 shrink-0 text-[#e9b947]" size={38}/>
        <div><h2 className="text-2xl font-bold">Year Archives</h2><p className="text-sm text-slate-400">Yearly business records, closing, and summary reports.</p></div>
      </div>
      <div className="mb-5 grid grid-cols-4 gap-2 lg:grid-cols-8">
        {Array.from({length:8}, (_,i)=>2026+i).map(y=>{
          const data=years.find(x=>x.fiscal_year_start===y);
          const current=years.find(x=>!x.closed) || years[0];
          const active=data && !data.closed && current?.fiscal_year_start===y;
          return <button key={y} type="button" onClick={()=>setSelectedYear(y)} className={`rounded-xl border px-1 py-3 text-center transition ${selectedYear===y?"border-[#f2c44c] shadow-[0_0_12px_#d6a43a]":"border-[#53677d] hover:border-[#d4ae52]"} bg-gradient-to-b from-[#142235] to-[#07111e]`}>
            <div className="text-lg font-bold sm:text-xl">{y}</div>
            <span className={`mt-2 inline-block rounded-md px-1.5 py-1 text-[10px] font-semibold sm:text-xs ${active?"bg-[#08683c] text-[#b5fbd4]":data?.closed?"bg-[#715328] text-[#ffe4a4]":"bg-[#34465b] text-slate-200"}`}>{active?"Open":data?.closed?"Closed":"Future"}</span>
          </button>;
        })}
      </div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#52677b] bg-[#07111e] p-3">
        <div className="flex items-center gap-2 font-bold"><CalendarDays size={21}/> Year: {selectedYear} <span className="text-sm text-emerald-400">({years.find(y=>y.fiscal_year_start===selectedYear)?.closed?"Closed":years.some(y=>y.fiscal_year_start===selectedYear)?"Open":"Future"})</span></div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={()=>loadYearReport(selectedYear)} className="flex items-center gap-2 rounded-lg border border-emerald-500 px-3 py-2 text-sm font-semibold text-emerald-200"><BarChart3 size={16}/> View Summary</button>
          {years.some(y=>y.fiscal_year_start===selectedYear&&!y.closed&&!y.snapshot_at) && <button type="button" onClick={()=>closeYear(years.find(y=>y.fiscal_year_start===selectedYear))} className="flex items-center gap-2 rounded-lg bg-gradient-to-r from-[#f4d76b] to-[#c39224] px-3 py-2 text-sm font-bold text-black"><LockKeyhole size={16}/> Close Year</button>}
          {years.some(y=>y.fiscal_year_start===selectedYear&&y.closed) && <button type="button" onClick={()=>reopenYear(years.find(y=>y.fiscal_year_start===selectedYear))} className="flex items-center gap-2 rounded-lg border border-[#c9a34b] px-3 py-2 text-sm"><UnlockKeyhole size={16}/> Reopen</button>}
          <button type="button" onClick={()=>toast.info("Year settings are managed by the automatic closing and opening process.")} className="flex items-center gap-2 rounded-lg border border-indigo-400 px-3 py-2 text-sm"><Settings2 size={16}/> Year Settings</button>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.65fr)_minmax(260px,1fr)]">
        <div className="overflow-hidden rounded-xl border border-[#53718f] bg-gradient-to-b from-[#102c4e] via-[#081827] to-[#06111c]">
          <div className="border-b border-[#34506c] p-4"><div className="flex items-center gap-2 text-xl font-bold"><TrendingUp className="text-[#e9b947]"/> {selectedYear} – Year Summary</div><p className="mt-1 text-xs text-slate-300">Annual Business Report {yearReport?.summary ? `(${yearReport.summary.period_start} – ${yearReport.summary.period_end})` : ""}</p></div>
          <div className="p-3">
            {reportBusy && <p className="py-5 text-center text-slate-300">Loading year summary…</p>}
            {!reportBusy && !yearReport?.summary && <p className="py-5 text-center text-slate-300">No report available for this year.</p>}
            {!reportBusy && yearReport?.summary && <>
              <div className="overflow-x-auto rounded-lg border border-[#284057]">
                <table className="w-full table-fixed text-left text-sm">
                  <thead className="bg-[#101f31] text-slate-200"><tr><th className="p-3">Item</th><th className="w-[36%] p-3 text-right">Total</th></tr></thead>
                  <tbody className="divide-y divide-[#304358]">
                    {[
                      ["Opening Stock — Previous Year","opening_stock"],
                      ["Opening Stock Vehicles — Previous Year","opening_vehicles_count","count"],
                      ["Total Purchasing — Cars, Parts & Others","purchasing_total"],
                      ["This Year's Vehicle Purchasing","vehicles_purchased_count","count"],
                      ["Dismantled Cars (Total)","dismantled_count","count"],
                      ["Dismantled Cars Purchase Value","dismantled_purchase_value"],
                      ["Complete Cars Sold","complete_sold_count","count"],
                      ["Complete Cars Sales Amount","complete_sales_amount"],
                      ["Engine Sales (Total)","engine_sales"],
                      ["Spare Parts Sales (Total)","spare_parts_sales"],
                      ["Shokubai (Catalyst) Sales","shokubai_sales"],
                      ["Scrap Sales","scrap_sales"],
                      ["Local Sales (Other)","local_other_sales"],
                      ["Invoice Sales","invoice_sales"],
                      ["Total Expenses","expenses_total"],
                    ].map(([label,key,type])=><tr key={key} className="odd:bg-[#071320] even:bg-[#0b1c2d]"><td className="px-3 py-2.5">{label}</td><td className="break-words px-2 py-2.5 text-right font-semibold">{type==="count"?(yearReport.summary[key] == null ? "—" : `${yearReport.summary[key]} Cars`):money(yearReport.summary[key]??0)}</td></tr>)}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-emerald-500 bg-gradient-to-br from-[#073d2d] to-[#071b1d] p-3"><div className="flex items-center gap-1 text-xs font-bold sm:text-sm"><TrendingUp size={16}/> Net Profit*</div><div className="mt-2 break-words text-lg font-bold text-emerald-300 sm:text-xl">{money(yearReport.summary.net_profit??0)}</div></div>
                <div className="rounded-xl border border-sky-400 bg-gradient-to-br from-[#083051] to-[#071b2d] p-3"><div className="flex items-center gap-1 text-xs font-bold sm:text-sm"><Package size={16}/> Closing Stock</div><div className="mt-2 break-words text-lg font-bold text-sky-200 sm:text-xl">{yearReport.closing_stock?money(yearReport.closing_stock.total_value??0):"—"}</div></div>
              </div>
              <div className="mt-2 rounded-xl border border-sky-400 bg-gradient-to-br from-[#083051] to-[#071b2d] p-3">
                <div className="flex items-center gap-1 text-xs font-bold sm:text-sm"><Package size={16}/> Closing Stock Vehicles</div>
                <div className="mt-2 break-words text-xl font-bold text-sky-200">{yearReport.summary.closing_vehicles_count == null ? "—" : `${yearReport.summary.closing_vehicles_count} Cars`}</div>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">*Profit currently uses invoice-based P&amp;L. Scrap, Shokubai and other recovery totals are listed separately; they are not yet included in this profit figure.</p>
            </>}
          </div>
        </div>
        <div className="space-y-4">
          <div className="overflow-hidden rounded-xl border border-[#53718f] bg-[#081827]"><h3 className="flex items-center gap-2 border-b border-[#34506c] bg-[#102c4e] p-3 font-bold"><Info className="text-sky-400"/> Year Status</h3><div className="space-y-0 text-sm">{[["Year",selectedYear],["Status",years.find(y=>y.fiscal_year_start===selectedYear)?.closed?"Closed":years.some(y=>y.fiscal_year_start===selectedYear)?"Open":"Future"],["Period",yearReport?.summary?`${yearReport.summary.period_start} – ${yearReport.summary.period_end}`:"Not started"],["Next Year",selectedYear+1]].map(([label,val])=><div key={label} className="flex justify-between gap-3 border-b border-[#283d53] px-3 py-2"><span>{label}</span><span className="text-right font-semibold">{val}</span></div>)}</div></div>
          <div className="overflow-hidden rounded-xl border border-[#53718f] bg-[#081827]"><h3 className="flex items-center gap-2 border-b border-[#34506c] bg-[#102c4e] p-3 font-bold"><FileText className="text-[#e9b947]"/> What Happens on Close?</h3><div className="space-y-3 p-3 text-sm">{["Saves annual totals, final profit and stock snapshot.","Carries remaining stock into the next year's opening balance.","Keeps customers, brokers and outstanding balances active.","Starts a new profit period without deleting existing records."].map(x=><div key={x} className="flex gap-2"><CheckCircle2 className="shrink-0 text-emerald-400" size={18}/>{x}</div>)}</div></div>
          <div className="overflow-hidden rounded-xl border border-[#53718f] bg-[#081827]"><h3 className="flex items-center gap-2 border-b border-[#34506c] bg-[#102c4e] p-3 font-bold"><TrendingUp className="text-[#e9b947]"/> Quick Actions</h3><div className="space-y-2 p-3">
            <button type="button" onClick={()=>window.print()} className="flex w-full items-center gap-2 rounded-lg border border-[#667f99] bg-[#1b2e45] p-3 text-left text-sm"><Printer size={18}/> Print Year Summary</button>
            <button type="button" onClick={()=>{if(!yearReport?.summary)return toast.error("Load a report first");const rows=Object.entries(yearReport.summary).map(([k,v])=>[k,v].join(",")).join("\n");const blob=new Blob([rows],{type:"text/csv"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`Year-${selectedYear}-Summary.csv`;a.click();URL.revokeObjectURL(url);}} className="flex w-full items-center gap-2 rounded-lg border border-[#667f99] bg-[#1b2e45] p-3 text-left text-sm"><Download size={18}/> Download Report (CSV)</button>
            <button type="button" onClick={()=>{const closed=years.filter(y=>y.closed);if(closed.length)setSelectedYear(closed[0].fiscal_year_start);else toast.info("No closed years yet");}} className="flex w-full items-center gap-2 rounded-lg border border-[#667f99] bg-[#1b2e45] p-3 text-left text-sm"><FolderOpen size={18}/> View Closed Years</button>
          </div></div>
        </div>
      </div>
    </section>}

    {openFolder === "backup" && <section className="card-surface mb-5 max-w-3xl rounded-sm p-5">
      <div className="mb-3"><Btn variant="ghost" onClick={() => setOpenFolder(null)}><ChevronLeft size={15} />Back</Btn></div>
      <div className="mb-4 flex items-center gap-2"><Archive className="gold-text" /><h2 className="font-head text-lg font-bold text-white">Full Backup ZIP</h2></div>
      <p className="mb-4 text-sm text-muted-foreground">{t("full_backup_zip_hint")}</p>
      <div className="flex flex-wrap gap-2">
        <label className="w-full"><input type="checkbox" checked={both} onChange={e => { setBoth(e.target.checked); setOwnerPassword(""); }} /> Both companies · MTC + TSK</label>
        {both && <input type="password" autoComplete="current-password" className="rounded p-2 text-black" placeholder="Owner password" value={ownerPassword} onChange={e => setOwnerPassword(e.target.value)} />}
        <Btn disabled={busy} onClick={backup}><Download size={16} />{busy ? t("preparing") : t("full_backup_zip")}</Btn>
        <Btn disabled={busy} variant="dark" onClick={downloadPdf}><Download size={16} />{busy ? t("preparing") : "Download PDF Report"}</Btn>
      </div><Restore /><TestReset />
    </section>}

    <Modal open={!!snapshot} onClose={() => setSnapshot(null)} title={snapshot?.label || t("view_snapshot")} wide>
      {snapshot && <div>
        {snapshot.profit_summary && snapshot.closing_stock && <div className="mb-4 grid grid-cols-2 gap-3">
          <Snap label="Closed Year · Net Profit" value={money(snapshot.profit_summary.net_profit || 0)} />
          <Snap label="Closed Year · Remaining Stock" value={money(snapshot.closing_stock.total_value || 0)} />
        </div>}
        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Snap label={t("total_available")} value={money(snapshot.funds?.available || 0)} />
          <Snap label={t("receivable")} value={money(snapshot.funds?.receivable || 0)} />
          <Snap label={t("payable")} value={money(snapshot.funds?.payable || 0)} />
          <Snap label={t("active_vehicles")} value={snapshot.active_vehicles?.length || 0} />
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <List title={t("customers")} rows={(snapshot.customers || []).map((x) => `${x.name} · ${money(x.balance?.outstanding || 0)}`)} />
          <List title={t("brokers")} rows={(snapshot.brokers || []).map((x) => `${x.name} · ${money(x.account?.payment_due || 0)}`)} />
          <List title={t("loans")} rows={(snapshot.loans || []).map((x) => `${x.name} · ${money(x.balance?.net || 0)}`)} />
        </div>
      </div>}
    </Modal>
  </div>;
}

function Snap({ label, value }) { return <div className="rounded-sm bg-white/5 p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-bold gold-text">{value}</div></div>; }
function List({ title, rows }) { return <div><h3 className="mb-2 font-semibold text-white">{title}</h3><div className="max-h-56 space-y-1 overflow-auto text-xs text-muted-foreground">{rows.length ? rows.map((x, i) => <div key={i} className="border-b border-border py-1">{x}</div>) : <div>—</div>}</div></div>; }
function OwnerDesktopFolder({ title, detail, onClick, icon: Icon }) {
  return <button type="button" onClick={onClick} aria-label={title} title={detail}
    className="group relative flex min-h-[148px] w-full flex-col items-center justify-center overflow-hidden rounded-[19px] border border-[#d5aa4e] bg-gradient-to-b from-[#211d18] via-[#101114] to-[#090a0d] px-1.5 py-4 text-center shadow-[0_5px_15px_rgba(0,0,0,0.55),inset_0_1px_0_rgba(255,224,141,0.2)] transition-all duration-200 hover:-translate-y-1 hover:border-[#ffe2a0] hover:shadow-[0_7px_22px_rgba(205,156,56,0.3)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd978] sm:min-h-[185px] sm:rounded-[23px] sm:px-3">
    <span aria-hidden="true" className="pointer-events-none absolute inset-x-3 bottom-0 h-[2px] bg-gradient-to-r from-transparent via-[#ffdc74] to-transparent shadow-[0_0_12px_#e8af39]" />
    <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-1/4 h-6 w-1/2 rounded-full bg-[#d9a22d]/15 blur-lg" />
    <span className="relative mb-3 flex h-[65px] w-[65px] items-center justify-center rounded-full border border-[#d8ae56] bg-gradient-to-br from-[#3d2e15] via-[#141313] to-[#0a0b0e] shadow-[inset_0_1px_5px_rgba(246,200,98,0.3),0_0_12px_rgba(216,164,50,0.15)] sm:h-[88px] sm:w-[88px]">
      <Icon className="h-9 w-9 text-[#f1c45d] drop-shadow-[0_0_5px_rgba(246,193,68,0.45)] sm:h-12 sm:w-12" strokeWidth={1.65} />
    </span>
    <span className="relative z-10 font-head text-[10px] font-extrabold leading-tight tracking-[0.02em] text-[#f7d996] sm:text-[15px]">{title}</span>
  </button>;
}

function TestReset() {
  const [visible,setVisible]=useState(false);
  const [status,setStatus]=useState(null);
  const [step,setStep]=useState(0);
  const [screen,setScreen]=useState("");
  const [owner,setOwner]=useState("");
  const [busy,setBusy]=useState(false);
  const clear=()=>{setStep(0);setScreen("");setOwner("");};
  useEffect(()=>{api.get("/owner/test-reset/status").then(r=>setStatus(r.data)).catch(()=>setStatus(null));},[]);
  const run=async(fn)=>{setBusy(true);try{await fn();}catch(e){toast.error(apiError(e));}finally{setBusy(false);}};
  const verifyScreen=()=>run(async()=>{await api.post("/auth/pin/verify",{pin:screen},{__noRetry:true});setStep(3);});
  const backup=()=>run(async()=>{
    const r=await api.get("/owner/backup.zip",{responseType:"blob"});
    const url=URL.createObjectURL(r.data);const a=document.createElement("a");a.href=url;a.download=status.company+"-before-reset.zip";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    toast.success("Backup download started. Check the file before continuing.");setStep(4);
  });
  const verifyOwner=()=>run(async()=>{if(screen===owner)throw Error("PINs must differ");await api.post("/owner/pin/verify",{pin:owner},{__noRetry:true});setStep(5);});
  const finish=()=>run(async()=>{if(!status?.enabled)throw Error("Test reset disabled");await api.post("/owner/test-reset",{company:status.company,screen_pin:screen,owner_pin:owner,confirmation:"DELETE "+status.company},{__noRetry:true});clear();setVisible(false);toast.success("Test business data deleted");window.location.reload();});
  
  return <div className="mt-4 border-t border-border pt-2">
    <div className="flex justify-end"><button type="button" aria-label="Show or hide test reset" disabled={busy} onClick={()=>{clear();setVisible(v=>!v);}} className="p-2 text-muted-foreground"><Eye size={15}/></button></div>
    {visible&&<div className="space-y-3 rounded-xl border border-red-700 p-3">
      <h3 className="font-bold text-red-400">Test Data Reset · {status?.company || '—'}</h3>
      {!status?.enabled && <p className="text-sm text-muted-foreground">Reset is locked. Available only on an authorized test database. · ڈیلیٹ صرف مجاز ٹیسٹ ڈیٹابیس پر فعال ہوگا۔</p>}
      {step===0&&<Btn variant="dark" disabled={!status?.enabled} onClick={()=>{if(status?.enabled)setStep(1);}}>Delete Test Business Data</Btn>}
      {step===1&&<><p>All business records for {status.company} will be deleted. منتخب کمپنی کا کاروباری ڈیٹا ختم ہوگا۔</p><Btn onClick={()=>setStep(2)}>Confirm</Btn></>}
      {step===2&&<><label>Screen PIN</label><input type="password" inputMode="numeric" autoComplete="off" value={screen} onChange={e=>setScreen(e.target.value)} className="w-full rounded border border-border bg-transparent p-2"/><Btn disabled={busy||!screen} onClick={verifyScreen}>OK</Btn></>}
      {step===3&&<><p>Optional Backup · بیک اپ اختیاری ہے</p><div className="flex flex-wrap gap-2"><Btn disabled={busy} onClick={backup}><Download size={16}/> Download Backup</Btn><Btn disabled={busy} variant="dark" onClick={()=>setStep(4)}>Skip Backup</Btn></div></>}
      {step===4&&<><label>Owner PIN</label><input type="password" inputMode="numeric" autoComplete="off" value={owner} onChange={e=>setOwner(e.target.value)} className="w-full rounded border border-border bg-transparent p-2"/><Btn disabled={busy||!owner} onClick={verifyOwner}>OK</Btn></>}
      {step===5&&<><p className="font-bold text-red-400">WARNING: Permanent deletion of {status.company} test business records.</p><p dir="rtl">خبردار! آخری ڈیلیٹ دبانے سے منتخب کمپنی کا کاروباری ریکارڈ مستقل ختم ہو جائے گا۔</p><button type="button" disabled={busy} onClick={finish} className="rounded bg-red-800 px-4 py-3 font-bold text-white">Final Delete · {status.company}</button></>}
      {step>0&&<button type="button" disabled={busy} onClick={clear} className="ml-2 p-2 underline">Cancel</button>}
    </div>}
  </div>;
}

function DatabaseStorage({onBack}) {
  const [data,setData]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  const load=useCallback(async()=>{
    setBusy(true);setError("");
    try {const r=await api.get("/owner/database-storage");setData(r.data);}
    catch(e){setData(null);setError(apiError(e));}
    finally{setBusy(false);}
  },[]);
  useEffect(()=>{load();},[load]);
  const size=n=>n==null?"Not configured":n>=1073741824?(n/1073741824).toFixed(2)+" GiB":(n/1048576).toFixed(2)+" MiB";
  const p=data?.percent;
  return <section className="rounded-xl border border-border p-4 max-w-xl">
    <button type="button" onClick={onBack} className="flex items-center gap-1 mb-4"><ChevronLeft size={16}/> Back</button>
    <h2 className="text-xl font-bold flex items-center gap-2"><DatabaseBackup/> Database Storage</h2>
    <p className="text-xs text-muted-foreground mb-4">Entire database, including both companies. Read-only allocated storage estimate.</p>
    {busy&&<p>Loading storage…</p>}
    {error&&<p role="alert" className="text-red-500">{error}</p>}
    {data&&<div className="space-y-3">
      {[[ "Used Storage",data.used_bytes],["Total Limit",data.limit_bytes],["Free Storage",data.free_bytes],["Data Size",data.data_bytes],["Index Size",data.index_bytes]].map(([label,n])=><div key={label} className="flex justify-between gap-2 border-b border-border pb-2"><span>{label}</span><strong>{size(n)}</strong></div>)}
      {p!=null?<><div className="flex justify-between"><strong>Usage</strong><strong>{p}%</strong></div><div className="h-3 rounded-full bg-slate-500/30 overflow-hidden"><div className={p>=90?"h-full bg-red-500":p>=80?"h-full bg-amber-500":"h-full bg-emerald-500"} style={{width:Math.max(0,Math.min(100,p))+"%"}}/></div>{p>=80&&<p role="alert" className={p>=90?"text-red-500":"text-amber-500"}>{p>=90?"Critical: increase storage capacity.":"Warning: storage usage above 80%."}</p>}</>:<p className="text-amber-500 text-sm">Limit not configured. Set the verified provider capacity before relying on percentage warnings.</p>}
    </div>}
    <button type="button" disabled={busy} onClick={load} className="mt-4 rounded-lg border border-border px-4 py-2">Refresh</button>
  </section>;
}
