import React, {useState,useEffect} from "react";
import {Wallet, ShoppingCart, Recycle, ShoppingBag, TrendingUp, Receipt, Warehouse, Banknote, Landmark, Car, CalendarDays, Wrench, Clock, Cog, Package, Users, Eye, EyeOff, X, Search, ArrowUpRight, ArrowDownLeft, CheckCircle, Store} from "lucide-react";

import {Link} from "react-router-dom";
import {api} from "@/lib/api";
const gold="var(--summary-accent, var(--gold))";
const months=Array.from({length:12},(_,i)=>new Date(2026,i,1).toLocaleString("en",{month:"long"}));
const now=new Date();
const annual=[["Total Received",Wallet],["Total Purchasing",ShoppingCart],["Scrap & Shokubai Sales",Recycle],["Total Goods Sales",ShoppingBag],["Net Profit",TrendingUp],["Total Expenses",Receipt]];
const monthly=[["Monthly Received",Wallet],["Monthly Purchasing",ShoppingCart],["Cash Received",Banknote],["Bank / TT Received",Landmark],["Scrap & Shokubai Received",Recycle],["Monthly Goods Sales",ShoppingBag],["Net Profit / Loss",TrendingUp],["Monthly Expenses",Receipt]];
const stock=[["Opening Vehicles",CalendarDays],["Purchased Vehicles",Car],["Complete Cars Sold",CheckCircle],["Dismantled Vehicles",Wrench],["Pending Vehicles",Clock],["Vehicle Stock",Warehouse],["Engine Stock",Cog],["Spare Parts Stock",Package]];
const sales=[["Complete Car Sales",Car],["Engine Sales",Cog],["Spare Parts Sales",Package],["Shokubai Sales",Cog],["Scrap Sales",Recycle],["Other Local Sales",Store]];
const analysis=[["Total Sales",ShoppingBag],["Original Cost of Sold Goods",ShoppingCart],["Gross Profit",TrendingUp],["Total Expenses",Receipt]];
const panel={border:"1px solid var(--gold)",borderRadius:14,padding:12,background:"var(--surface)",color:gold};
const tile={border:"1px solid var(--gold)",borderRadius:12,padding:12,background:"linear-gradient(145deg,var(--tile-top,var(--surface-2)),var(--tile-bottom,var(--surface)))",color:gold,minWidth:0};
function Card({item, hidden, onClick, count = false, value, secondary}) {
  const [label, Icon] = item;
  const title = <span className="text-xs sm:text-sm text-white break-words">{label}</span>;
  return <button type="button" disabled={!onClick} onClick={onClick}
    style={{...tile, textAlign: "left", minHeight: 105, cursor: onClick ? "pointer" : "default"}}
    className={secondary ? "flex flex-col gap-1" : "flex flex-col gap-2"}>
    {secondary
      ? <span className="flex items-center gap-2"><Icon size={20} className="shrink-0"/>{title}</span>
      : <><Icon size={25}/>{title}</>}
    <strong className="text-lg break-all">{hidden ? "****" : value == null ? "—" : (count ? "" : "¥") + Number(value).toLocaleString("en-US")}</strong>
    {secondary && <span className={"text-xs " + (secondary.red ? "text-red-400" : "text-white")}>
      <span className="block">{secondary.label}</span>
      <b className="block">{hidden ? "****" : annualMoney(secondary.value)}</b>
    </span>}
  </button>;
}
function Line({label,hidden=false,icon:Icon=Warehouse,value,onClick,expanded}){const Tag=onClick?"button":"div";return <Tag type={onClick?"button":undefined} onClick={onClick} aria-expanded={onClick?expanded:undefined} style={tile} className="flex w-full items-center gap-2 mt-2 text-left"><Icon size={20}/><span className="flex-1 text-sm text-white">{label}</span><strong>{hidden?"****":value==null?"—":"¥"+Number(value).toLocaleString("en-US")}</strong></Tag>}
function Section({title,items,children,hidden=false,count=false,line,action,onCard,details,secondary={},onLine,expanded,lineDetails,columns=true,values={}}){return <section style={panel}><div className="flex items-center justify-between gap-2 mb-3"><h2 className="font-bold text-base">{title}</h2>{action}</div>{children}<div className={"grid grid-cols-2 gap-2 "+(columns?"lg:grid-cols-4":"")}>{items.map(item=><Card key={item[0]} item={item} value={values[item[0]]} secondary={secondary[item[0]]} hidden={hidden} count={count} onClick={onCard?.(item[0])}/>)}</div>{details}{line&&<Line label={line} value={values[line]} hidden={hidden} onClick={onLine} expanded={expanded}/>}{lineDetails}</section>}
function Period({allowYear=false,onPeriod}){const [period,setPeriod]=useState("month");const [month,setMonth]=useState(now.getMonth());return <div className="flex gap-2 mb-3">{allowYear&&<select aria-label="Period" value={period} onChange={e=>{setPeriod(e.target.value);onPeriod?.(e.target.value==="year"?"year":month)}} style={tile}><option value="month">Month</option><option value="year">Year</option></select>}{period==="month"?<select aria-label="Month" className="flex-1 min-w-0" style={tile} value={month} onChange={e=>{setMonth(Number(e.target.value));onPeriod?.(Number(e.target.value))}}>{months.map((m,i)=><option key={m} value={i}>{m} {now.getFullYear()}</option>)}</select>:<span className="p-2">{now.getFullYear()}</span>}</div>}
function Ledger({account,close,entries,summary}){const [filter,setFilter]=useState("All");const [search,setSearch]=useState("");const [period,setPeriod]=useState(now.getMonth());const method=account==="Cash Balance"?"cash":"bank";const all=(entries||[]).filter(e=>e.method===method);const prefix=String(now.getFullYear())+(period==="year"?"":"-"+String(period+1).padStart(2,"0"));const selected=all.filter(e=>String(e.date||"").startsWith(prefix));const sum=(rows,dir)=>rows.filter(e=>e.direction===dir).reduce((a,e)=>a+Number(e.amount||0),0);const visible=selected.filter(e=>(filter==="All"||e.direction===(filter==="Received"?"in":"out"))&&JSON.stringify([e.description,e.category,e.date]).toLowerCase().includes(search.toLowerCase()));return <section style={panel} className="mt-3"><div className="flex justify-between items-center"><h2 className="font-bold">{account} Ledger</h2><button aria-label="Close ledger" onClick={close}><X/></button></div><div className="mt-3"><Period allowYear onPeriod={setPeriod}/></div><div className="grid grid-cols-2 gap-2 mb-3"><Card item={["Total Received",ArrowDownLeft]} value={entries?sum(selected,"in"):null}/><Card item={["Total Paid",ArrowUpRight]} value={entries?sum(selected,"out"):null}/></div><Line label="Available Balance" icon={Wallet} value={summary?.[method]}/><div className="flex items-center gap-2 mt-3" style={tile}><Search size={17}/><input className="bg-transparent min-w-0 flex-1 text-white outline-none" placeholder="Search name or chassis number..." value={search} onChange={e=>setSearch(e.target.value)}/></div><div className="grid grid-cols-3 gap-2 mt-3">{["All","Received","Paid"].map(f=><button key={f} onClick={()=>setFilter(f)} style={{...tile,padding:8,outline:filter===f?"2px solid var(--gold)":"none",background:filter===f?"var(--surface-2)":"var(--surface)"}}>{f}</button>)}</div><div className="mt-3 space-y-2">{visible.map(e=><div key={e.id} style={tile}><div className="flex justify-between gap-2"><span>{e.date} · {e.category}</span><strong>{e.direction==="in"?"+":"−"}¥{Number(e.amount).toLocaleString("en-US")}</strong></div><div className="text-sm text-white">{e.description}</div></div>)}{!visible.length&&<p className="text-sm py-4">{entries?"No matching transactions":"Transactions unavailable"}</p>}</div></section>}
const pendingReports = new Map();

function loadReport(period) {
  const yearly = period === "year";
  const year = String(now.getFullYear());
  const month = year + "-" + String(period + 1).padStart(2, "0");
  const key = JSON.stringify([localStorage.getItem("mtc_company"), localStorage.getItem("mtc_token"), yearly ? year : month]);
  if (!pendingReports.has(key)) {
    const request = api.get(yearly ? "/reports/yearly" : "/reports/monthly", {
      params: yearly ? {year} : {month},
    }).finally(() => pendingReports.delete(key));
    pendingReports.set(key, request);
  }
  return pendingReports.get(key);
}

function useReport(period) {
  const [data, setData] = useState(null);
  useEffect(() => {
    let active = true;
    setData(null);
    const load = () => loadReport(period).then(({data}) => {
      if (active) setData(data);
    }).catch(() => {
      // Keep the last successful figures if a background refresh fails.
    });
    load();
    window.addEventListener("focus", load);
    return () => {
      active = false;
      window.removeEventListener("focus", load);
    };
  }, [period]);
  return data;
}
function OpeningEditor({data,hidden,onSaved}){const [editing,setEditing]=useState(false),[cash,setCash]=useState(""),[bank,setBank]=useState(""),[reason,setReason]=useState(""),[saved,setSaved]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);const current=saved||data;async function save(e){e.preventDefault();setBusy(true);setError("");try{await api.put("/owner/opening-balance/"+now.getFullYear(),{cash:Number(cash),bank:Number(bank),reason:reason.trim()});setSaved({opening_cash:Number(cash),opening_bank:Number(bank)});setEditing(false);onSaved?.()}catch(e){setError(e.response?.data?.detail||"Save failed")}finally{setBusy(false)}}return <div style={{...tile,padding:8}} className="flex flex-col gap-1"><div className="flex justify-between items-center"><span className="text-xs font-medium">Opening Balance</span>{data?.can_edit_opening&&<button type="button" aria-label="Edit opening balance" onClick={()=>{setCash(String(current?.opening_cash??0));setBank(String(current?.opening_bank??0));setReason("");setError("");setEditing(true)}} className="text-sm">✎</button>}</div>{[["Cash",current?.opening_cash],["Bank",current?.opening_bank]].map(([label,value])=><div key={label} className="flex justify-between flex-wrap gap-1 text-xs"><span>{label}</span><strong>{hidden?"****":value==null?"—":"¥"+Number(value).toLocaleString("en-US")}</strong></div>)}{editing&&<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"><form onSubmit={save} style={panel} className="w-full max-w-sm space-y-3"><h2 className="font-bold">Edit Opening Balance</h2><label className="block">Cash<input required type="number" step="0.01" value={cash} onChange={e=>setCash(e.target.value)} style={tile} className="block w-full"/></label><label className="block">Bank<input required type="number" step="0.01" value={bank} onChange={e=>setBank(e.target.value)} style={tile} className="block w-full"/></label><label className="block">Reason<input required maxLength={500} value={reason} onChange={e=>setReason(e.target.value)} style={tile} className="block w-full"/></label>{error&&<p role="alert">{String(error)}</p>}<div className="flex justify-end gap-4"><button type="button" disabled={busy} onClick={()=>setEditing(false)}>Cancel</button><button type="submit" disabled={busy||!reason.trim()}>Save</button></div></form></div>}</div>}
function figures(d){if(!d)return {};return {"Total Received":d.received,"Monthly Received":d.received,"Total Purchasing":d.total_purchases,"Monthly Purchasing":d.total_purchases,"Scrap & Shokubai Sales":d.other_sales,"Total Goods Sales":d.total_sales-d.other_sales,"Monthly Goods Sales":d.total_sales-d.other_sales,"Net Profit":d.net_profit,"Net Profit / Loss":d.net_profit,"Total Expenses":d.total_expenses,"Monthly Expenses":d.total_expenses,"Closing Stock Value":d.closing_stock,"Opening Vehicles":d.opening_vehicles,"Pending Vehicles":d.pending_vehicles,"Vehicle Stock":d.vehicle_stock,"Engine Stock":d.engine_stock,"Spare Parts Stock":d.spare_parts_stock,"Purchased Vehicles":d.vehicles_purchased,"Complete Cars Sold":d.complete_cars_sold,"Dismantled Vehicles":d.dismantled_vehicles,"Cash Received":d.cash_received,"Bank / TT Received":d.bank_received,"Complete Car Sales":d.complete_sales,"Engine Sales":d.engine_sales,"Spare Parts Sales":d.parts_sales+d.halfcut_sales,"Shokubai Sales":d.shokubai_sales,"Scrap Sales":d.scrap_sales,"Other Local Sales":d.small_sales,"Total Sales":d.total_sales,"Original Cost of Sold Goods":d.cogs,"Gross Profit":d.sales_profit_loss}}
function MonthlyOverview({data, period, onPeriod}) {
  const [opened, setOpened] = useState("");
  const receipt = data?.monthly_receipts;
  const labels = [["Cash Received", receipt?.cash], ["Bank / TT Received", receipt?.bank],
    ["Scrap & Shokubai Received", receipt?.scrap_shokubai]];
  const values = {
    ...figures(data), ...Object.fromEntries(labels), "Monthly Received": receipt?.total,
    "Remaining Stock from This Month’s Purchases": data?.purchase_month_remaining_stock,
  };
  const money = amount => amount == null ? "—" : "¥" + Number(amount).toLocaleString("en-US");
  const rows = opened === "Monthly Received"
    ? labels.map(([name, total]) => ({customer_id: name, name, total}))
    : data?.goods_sales_by_customer;
  const details = opened && <div className="mt-3 space-y-2" style={tile}>
    <h3 className="font-bold">{months[period]} {now.getFullYear()} · {opened}</h3>
    {rows?.length ? rows.map(row => <div key={row.customer_id} className="flex justify-between gap-3">
      <span>{row.name || "Customer not recorded"}</span><strong>{money(row.total)}</strong>
    </div>) : <p>{data ? "No records" : "Loading…"}</p>}
  </div>;
  return <Section title="Monthly Overview" items={monthly} values={values}
    line="Remaining Stock from This Month’s Purchases" columns={false} details={details}
    onCard={label => ["Monthly Received", "Monthly Goods Sales"].includes(label)
      ? () => setOpened(opened === label ? "" : label) : undefined}>
    <Period onPeriod={onPeriod}/>
  </Section>;
}

const annualMoney = value => value == null ? "—" : "¥" + Number(value).toLocaleString("en-US");

function StockBreakdown({data}) {
  if (!data?.stock_by_purchase_month) return <p className="mt-2 text-sm">Stock details unavailable</p>;
  const year = String(now.getFullYear());
  const entries = Object.entries(data.stock_by_purchase_month);
  const previous = entries.filter(([month]) => /^\d{4}-\d{2}$/.test(month) && month.slice(0, 4) < year)
    .reduce((sum, [, value]) => sum + value, 0);
  const rows = months.map((name, index) => [name + " " + year,
    data.stock_by_purchase_month[year + "-" + String(index + 1).padStart(2, "0")] ?? 0]);
  rows.push(["Previous years’ purchases", previous]);
  const other = data.total_value - rows.reduce((sum, [, value]) => sum + value, 0);
  if (Math.abs(other) >= 0.01) rows.push(["Other or undated purchases", other]);
  return <div className="mt-2 space-y-2" style={tile}>
    <h3 className="text-sm font-bold">Remaining stock by purchase month</h3>
    {rows.map(([label, amount]) => <div key={label} className="flex justify-between gap-2 text-sm">
      <span>{label}</span><strong>{annualMoney(amount)}</strong>
    </div>)}
  </div>;
}

export default function SummaryDashboard(){const [hidden,setHidden]=useState(false);const [stockOpen,setStockOpen]=useState(false);const [account,setAccount]=useState("");const [mp,sm]=useState(now.getMonth()),[vp,sv]=useState(now.getMonth()),[sp,ss]=useState(now.getMonth()),[ap,sa]=useState(now.getMonth());const a=useReport("year"),m=useReport(mp),v=useReport(vp),salesData=useReport(sp),analysisData=useReport(ap);const [dash,sd]=useState(null);const [funds,sf]=useState(null);useEffect(()=>{let active=true;const load=()=>api.get("/funds").then(r=>{if(active)sf(r.data)}).catch(()=>{if(active)sf(null)});load();window.addEventListener("focus",load);return()=>{active=false;window.removeEventListener("focus",load)}},[]);useEffect(()=>{let active=true;const load=()=>api.get("/reports/stock").then(r=>{if(active)sd(r.data)}).catch(()=>{if(active)sd(null)});load();window.addEventListener("focus",load);return()=>{active=false;window.removeEventListener("focus",load)}},[]);return <div className="summary-dashboard space-y-4 pb-8"><header className="flex items-center justify-between"><h1 className="font-head font-black text-3xl sm:text-4xl" style={{color:gold}}>Dashboard</h1><Link to="/summary" className="text-sm underline" style={{color:gold}}>Detailed Summary</Link><span style={{color:gold}}>{now.getFullYear()}</span></header><p className="text-xs text-muted-foreground">Live reports · — indicates that a figure is unavailable.</p><div className="grid grid-cols-2 gap-2"><div style={{...tile,padding:8}} className="flex flex-col justify-center gap-1"><span className="text-xs font-medium">{a?.prior_closed_stock == null ? "Previous Year Stock" : "Previous Year Closing Stock"}</span><strong className="text-base break-all">{hidden?"****":annualMoney(a?.prior_closed_stock ?? a?.previous_year_remaining_stock)}</strong></div><OpeningEditor data={a} hidden={hidden} onSaved={()=>api.get("/funds").then(r=>sf(r.data)).catch(()=>sf(null))}/></div><Section title="Annual Overview" items={annual} values={{...figures(a),"Total Received":a?.annual_sales_received,"Current Stock Value":dash?.total_value}} secondary={{"Total Goods Sales":{label:"Original Cost (All Sold Items)",value:a?.cogs},"Total Received":{label:"Customer Outstanding",value:a?.annual_customer_outstanding,red:true}}} hidden={hidden} line="Current Stock Value" onLine={hidden?undefined:()=>setStockOpen(!stockOpen)} expanded={stockOpen&&!hidden} lineDetails={stockOpen&&!hidden&&<StockBreakdown data={dash}/>} columns={false} action={<button aria-label={hidden?"Show annual figures":"Hide annual figures"} onClick={()=>setHidden(!hidden)}>{hidden?<EyeOff size={22}/>:<Eye size={22}/>}</button>}/><Section title="Cash & Bank Balance" items={[["Cash Balance",Banknote],["Bank / TT Balance",Landmark]]} values={{"Cash Balance":funds?.summary?.cash,"Bank / TT Balance":funds?.summary?.bank}} columns={false} onCard={label=>()=>setAccount(account===label?"":label)}/>{account&&<Ledger key={account} account={account} entries={funds?.entries} summary={funds?.summary} close={()=>setAccount("")}/>}<div className="grid grid-cols-1 xl:grid-cols-2 gap-4"><MonthlyOverview data={m} period={mp} onPeriod={sm}/><Section title="Broker & Customer Balance" values={{"Customer Receivable":funds?.summary?.customer_receivable,"Broker Payable":funds?.summary?.broker_payable}} items={[["Broker Payable",ArrowUpRight],["Customer Receivable",ArrowDownLeft]]} columns={false}/></div><Section title="Vehicle & Stock Overview" items={stock} values={figures(v)} count><Period allowYear onPeriod={sv}/></Section><Section title="Sales Overview" items={sales} values={figures(salesData)} line="Total Sales"><Period allowYear onPeriod={ss}/></Section><Section title="Sales & Profit Analysis" items={analysis} values={figures(analysisData)} line="Net Profit / Loss"><Period allowYear onPeriod={sa}/></Section></div>}
