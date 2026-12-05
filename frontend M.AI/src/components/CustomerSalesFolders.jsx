import React, {useEffect, useMemo, useState} from "react";
import {createPortal} from "react-dom";
import {api, apiError} from "@/lib/api";
import {toast} from "sonner";
import {Folder, FolderOpen, ArrowLeft, X, Trash2} from "lucide-react";

const dateNow = () => { const d=new Date(); return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-"); };
const keyFor = (e) => e.sale_type + ":" + e.sale_id;
const unpack = (detail) => [
  ...(detail?.invoices || []).map(x => ({sale_type:"invoice",sale_id:x.id,date:x.sale_date||x.created_at||"",name:"Invoice "+(x.invoice_number||""),extra:(x.items||[]).map(i=>[i.item_name||i.description,i.chassis_number,i.engine_number].filter(Boolean).join(" · ")).join("; "),amount:x.total})),
  ...(detail?.vehicle_sales || []).map(x=>({sale_type:"vehicle_sale",sale_id:x.id,date:x.sale_date||"",name:x.vehicle_name||x.chassis_number||"Vehicle",extra:[x.chassis_number,x.engine_number].filter(Boolean).join(" · "),amount:x.sale_price})),
  ...(detail?.tracked_sales || []).map(x=>({sale_type:"tracked_sale",sale_id:x.id,date:x.sale_date||"",name:x.name||x.part_type||"Engine",extra:[x.engine_number,x.chassis_number].filter(Boolean).join(" · "),amount:x.sale_price})),
  ...(detail?.part_sales || []).map(x=>({sale_type:"part_sale",sale_id:x.id,date:x.date||"",name:x.part_name||"Parts",extra:[x.chassis_number,x.engine_number].filter(Boolean).join(" · "),amount:x.sale_price})),
  ...(detail?.shipping_costs || []).map(x=>({sale_type:"shipping_cost",sale_id:x.id,date:x.date||"",name:"Shipping Cost",extra:x.container_number||"",amount:x.amount}))
].sort((a,b)=>String(b.date).localeCompare(String(a.date)));

export default function CustomerSalesFolders({customer,editable,onHiddenChange,onViewChange,onSelectionChange,controlsTarget}) {
  const [folders,setFolders]=useState([]);
  const [view,setView]=useState("list");
  const [active,setActive]=useState(null);
  const [draft,setDraft]=useState(null);
  const [busy,setBusy]=useState(false);
  const [returnView,setReturnView]=useState("list");
  const [loaded,setLoaded]=useState(false);
  const entries=useMemo(()=>unpack(customer),[customer]);
  const entryMap=useMemo(()=>new Map(entries.map(x=>[keyFor(x),x])),[entries]);
  const occupied=useMemo(()=>new Set(folders.flatMap(f=>(f.items||[]).map(keyFor))),[folders]);
  useEffect(()=>{onHiddenChange?.(occupied);},[occupied,onHiddenChange]);
  useEffect(()=>{const back=()=>{if(view==="edit"||view==="select"){cancelEdit();return;}if(active){setActive(null);setView(active.saved?"saved":"list");return;}setView("list");};window.addEventListener("customer-sales-folder-back",back);return()=>window.removeEventListener("customer-sales-folder-back",back);});
  useEffect(()=>{onViewChange?.(view);},[view,onViewChange]);
  // Notify the parent only when selection data changes, not on every render.
  // An unconditional callback here causes a parent/child render loop.
  useEffect(()=>{onSelectionChange?.(view==="select" && draft ? {selected:draft.items||[],busy,onToggle:toggleFromHistory,onSave:store,onCancel:cancelEdit} : null);},[view,draft,busy,onSelectionChange]);
  useEffect(()=>{
    let live=true;
    setFolders([]);setLoaded(false);setView("list");setActive(null);setDraft(null);
    if(customer?.id) api.get("/customers/"+encodeURIComponent(customer.id)+"/sales-folders")
      .then(r=>{if(live){setFolders(r.data||[]);setLoaded(true);}}).catch(e=>{if(live){setLoaded(false);toast.error(apiError(e));}});
    return()=>{live=false;};
  },[customer?.id]);
  if(!customer)return null;
  const base="/customers/"+encodeURIComponent(customer.id)+"/sales-folders";
  const startNew=()=>{setActive(null);setReturnView("list");setDraft({title:dateNow(),folder_date:dateNow(),container_number:"",notes:"",items:[],saved:true});setView("edit");};
  const startEdit=f=>{setActive(f);setReturnView(f.saved?"saved":"folder");setDraft({...f,items:[...(f.items||[])]});setView("edit");};
  const startAdd=f=>{setActive(f);setReturnView(f.saved?"saved":"folder");setDraft({...f,items:[...(f.items||[])]});setView("select");};
  const cancelEdit=()=>{setDraft(null);setView(returnView);};
  const toggleFromHistory=(type,id)=>setDraft(f=>f?({...f,items:(f.items||[]).some(x=>x.sale_type===type&&x.sale_id===id)?f.items.filter(x=>!(x.sale_type===type&&x.sale_id===id)):[...f.items,{sale_type:type,sale_id:id}]}):f);
  const store=async()=>{
    if(!draft||busy||!loaded||!(draft.items||[]).length)return;setBusy(true);
    try{
      const payload={title:draft.title,folder_date:draft.folder_date,container_number:draft.container_number,notes:draft.notes,items:draft.items,saved:!!draft.saved};
      const r=draft.id?await api.put(base+"/"+encodeURIComponent(draft.id),payload):await api.post(base,payload);
      setFolders(prev=>[r.data,...prev.filter(x=>x.id!==r.data.id)].sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at))));
      setActive(r.data);setView("saved");setDraft(null);toast.success("Folder saved");
    }catch(e){toast.error(apiError(e));}finally{setBusy(false);}
  };
  const saveAll=async()=>{
    if(busy)return;setBusy(true);
    try{await api.post(base+"/save-all");setFolders(x=>x.map(f=>({...f,saved:true})));setActive(null);setView("saved");toast.success("Folders saved");}
    catch(e){toast.error(apiError(e));}finally{setBusy(false);}
  };
  const dropFolder=async(f)=>{
    if(!window.confirm("Delete this folder? Sales records will return to the main list."))return;
    try{await api.delete(base+"/"+encodeURIComponent(f.id));setFolders(x=>x.filter(a=>a.id!==f.id));setActive(null);toast.success("Folder deleted");}
    catch(e){toast.error(apiError(e));}
  };
  const removeFromFolder=async(f,item)=>{
    if(!editable)return;
    const items=(f.items||[]).filter(x=>keyFor(x)!==keyFor(item));
    try{const {data}=await api.put(base+"/"+encodeURIComponent(f.id),{title:f.title,folder_date:f.folder_date,container_number:f.container_number,notes:f.notes,items,saved:f.saved});setFolders(x=>x.map(a=>a.id===f.id?data:a));setActive(data);}
    catch(e){toast.error(apiError(e));}
  };
  const folderButtons="min-h-8 rounded-sm border border-[var(--gold)]/60 px-3 text-xs font-bold text-white hover:bg-white/10";
  const titleButtons="flex h-[19px] w-[51px] shrink-0 items-center justify-center rounded-[2px] border border-[var(--gold)]/60 px-1 text-[11px] font-semibold leading-none text-white hover:bg-white/10 disabled:opacity-50";
  const foldersToShow=folders.filter(f=>f.saved);

  const controls=<div data-testid="customer-sales-folder-controls" className="flex shrink-0 items-center gap-1.5">
    {editable&&<button type="button" aria-label="Create sales folder" data-testid="create-sales-folder" className={titleButtons} disabled={busy||!loaded} onClick={startNew}>+</button>}
    <button type="button" aria-label="Save and open sales folders" data-testid="open-saved-folders" className={titleButtons} disabled={busy||!loaded} onClick={()=>{setActive(null);if(editable&&folders.some(f=>!f.saved))saveAll();else setView("saved");}}>Save</button>
  </div>;
  return <>{controlsTarget&&createPortal(controls,controlsTarget)}<section data-testid="customer-sales-folders" className="mb-3">
    {view!=="list"&&<div className="mb-3 flex items-center justify-between gap-2"><button type="button" className={folderButtons} onClick={()=>{if(view==="edit"||view==="select"){cancelEdit();return;}if(active){setActive(null);setView(active.saved?"saved":"list");return;}setView("list");}}><ArrowLeft size={14} className="mr-1 inline"/> Back</button><strong className="text-sm text-[var(--gold)]">{view==="saved"?(active?"Folder Details":"Saved Folders"):view==="select"?"Select Sales History":view==="edit"?"New / Edit Folder":"Folder Details"}</strong><button type="button" aria-label="Close folder view" className={folderButtons} onClick={()=>{if(view==="edit"||view==="select"){cancelEdit();return;}if(active){setActive(null);setView(active.saved?"saved":"list");return;}setView("list");}}><X size={14}/></button></div>}
    {view==="list"&&folders.filter(f=>!f.saved).map(f=><button key={f.id} className="my-2 flex w-full items-center gap-3 rounded-sm border border-border p-3 text-left text-sm" onClick={()=>{setActive(f);setView("folder");}}><Folder size={21}/><span className="flex-1">{f.title} {f.container_number&&" · "+f.container_number}</span><span>{f.items?.length||0}</span></button>)}
    {view==="saved"&&!active&&<div className="space-y-2 rounded-sm border border-border p-3">
      {foldersToShow.length?foldersToShow.map(f=><button key={f.id} data-testid={"saved-sales-folder-"+f.id} className="flex w-full items-center gap-3 rounded-sm border border-border p-3 text-left text-sm" onClick={()=>setActive(f)}><Folder size={22}/><span className="flex-1">{f.title} {f.container_number&&" · "+f.container_number}</span><span>{f.items?.length||0} items</span></button>):<p className="text-sm text-muted-foreground">No saved folders</p>}
    </div>}
    {(view==="folder"||(view==="saved"&&active))&&active&&<div className="rounded-sm border border-border p-3" data-testid="opened-sales-folder">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2"><div className="flex items-center gap-2"><FolderOpen size={22}/><div><b>{active.title}</b><div className="text-xs text-muted-foreground">{active.folder_date} {active.container_number&&" · "+active.container_number}</div></div></div>
        <div className="flex gap-2">{editable && <>
          <button className={folderButtons} onClick={()=>startAdd(active)}>+</button>
          <button className={folderButtons} onClick={()=>startEdit(active)}>Edit</button>
        </>}{editable&&<button className={folderButtons} onClick={()=>dropFolder(active)}><Trash2 size={14} className="inline"/></button>}<button className={folderButtons} onClick={()=>{setActive(null);setView(active.saved?"saved":"list");}}><X size={14} className="inline"/> Close</button></div>
      </div>
      {active.notes&&<p className="mb-3 text-xs text-muted-foreground">{active.notes}</p>}
      {(active.items||[]).map(x=>{const e=entryMap.get(keyFor(x));return <div key={keyFor(x)} className="mb-2 flex items-center gap-2 rounded-sm border border-border p-2 text-sm"><span className="min-w-0 flex-1"><b>{e?.name||"Sale no longer available"}</b><span className="block text-xs text-muted-foreground">{e?.date} · {e?.extra}</span></span>{e?.amount!=null&&<span className="shrink-0 font-semibold">{Number(e.amount).toLocaleString("ja-JP",{style:"currency",currency:"JPY",maximumFractionDigits:0})}</span>}{editable&&<button className="shrink-0 rounded-sm border border-border px-2 py-1 text-xs" onClick={()=>removeFromFolder(active,x)}>Remove</button>}</div>})}
      {!active.items?.length&&<p className="text-xs text-muted-foreground">Empty folder</p>}
    </div>}
    {view==="edit"&&draft&&<div className="space-y-3 rounded-sm border border-border p-3 text-sm">
      <label className="block">Folder date<input className="mt-1 block w-full rounded-sm border border-border bg-transparent p-2" type="date" value={draft.folder_date} onChange={e=>setDraft(x=>({...x,folder_date:e.target.value}))}/></label>
      <label className="block">Folder title<input className="mt-1 block w-full rounded-sm border border-border bg-transparent p-2" value={draft.title} maxLength={120} onChange={e=>setDraft(x=>({...x,title:e.target.value}))}/></label>
      <label className="block">Container number (optional)<input className="mt-1 block w-full rounded-sm border border-border bg-transparent p-2" value={draft.container_number} maxLength={100} onChange={e=>setDraft(x=>({...x,container_number:e.target.value}))}/></label>
      <label className="block">Notes (optional)<textarea className="mt-1 block w-full rounded-sm border border-border bg-transparent p-2" value={draft.notes} maxLength={1000} onChange={e=>setDraft(x=>({...x,notes:e.target.value}))}/></label>
      <div className="text-xs text-muted-foreground">Next, select vehicles, engines or parts using the existing Sales History tick marks. Invoice and payment records will not change.</div>
      <div className="flex flex-wrap justify-end gap-2"><button className={folderButtons} onClick={cancelEdit}>Cancel</button><button data-testid="next-sales-folder" className={folderButtons} disabled={!draft.folder_date} onClick={()=>setView("select")}>Next: Select Items</button></div>
    </div>}
    {view==="select"&&draft&&<div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-sm border border-[var(--gold)]/50 p-3 text-sm"><span>Tick items in the Sales History below ({draft.items.length} selected).</span><div className="flex gap-2"><button className={folderButtons} onClick={cancelEdit}>Cancel</button><button data-testid="confirm-sales-folder" disabled={busy||!draft.items.length} className={folderButtons} onClick={store}>{busy?"Saving...":`Save Folder (${draft.items.length})`}</button></div></div>}
  </section></>;
}
