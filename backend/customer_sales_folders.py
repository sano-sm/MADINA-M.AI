"""Customer Sales History folders: display organization only, never accounting writes."""
from datetime import date, datetime, timezone
from uuid import uuid4
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

class FolderEntry(BaseModel):
    sale_type: str
    sale_id: str

class FolderInput(BaseModel):
    title: str = Field(default="", max_length=120)
    folder_date: str = ""
    container_number: str = Field(default="", max_length=100)
    notes: str = Field(default="", max_length=1000)
    items: List[FolderEntry] = Field(default_factory=list)
    saved: bool = False

def install_customer_sales_folders(api, sdb, require, current_company, audit):
    allowed = {
        "invoice": ("invoices", {}),
        "vehicle_sale": ("vehicles", {"status": "sold_complete", "invoice_id": {"$in": [None, ""]}}),
        "tracked_sale": ("tracked_parts", {"invoice_id": {"$in": [None, ""]}}),
        "part_sale": ("part_sales", {}),
        "shipping_cost": ("customer_shipping", {}),
    }

    async def customer_exists(cid):
        if not await sdb.customers.find_one({"id": cid}, {"_id": 0, "id": 1}):
            raise HTTPException(404, "Customer not found")

    async def validate_entries(cid, items, exclude_id=None):
        if len(items) > 500:
            raise HTTPException(400, "Too many items in folder")
        seen = set()
        for it in items:
            key = (it.sale_type, it.sale_id)
            if it.sale_type not in allowed or not it.sale_id or key in seen:
                raise HTTPException(400, "Invalid or repeated sale item")
            seen.add(key)
            collection, criteria = allowed[it.sale_type]
            coll = getattr(sdb, collection)
            if not await coll.find_one({"id": it.sale_id, "customer_id": cid, **criteria}, {"_id": 0, "id": 1}):
                raise HTTPException(400, "Sale item does not belong to this customer")
        if items:
            existing = await sdb.customer_sales_folders.find({"customer_id": cid, "id": {"$ne": exclude_id}}, {"_id": 0, "items": 1}).to_list(2000)
            occupied = {(x.get("sale_type"), x.get("sale_id")) for f in existing for x in f.get("items", [])}
            if seen & occupied:
                raise HTTPException(409, "Sale is already in another folder")

    @api.get("/customers/{cid}/sales-folders")
    async def list_folders(cid: str, user: dict = Depends(require("customers.view"))):
        await customer_exists(cid)
        return await sdb.customer_sales_folders.find({"customer_id": cid}, {"_id": 0}).sort("created_at", -1).to_list(2000)

    @api.post("/customers/{cid}/sales-folders")
    async def create_folder(cid: str, body: FolderInput, user: dict = Depends(require("customers.edit"))):
        await customer_exists(cid)
        await validate_entries(cid, body.items)
        today = date.today().isoformat()
        doc = {"id": str(uuid4()), "customer_id": cid, "title": body.title.strip() or body.folder_date or today,
               "folder_date": body.folder_date or today, "container_number": body.container_number.strip(),
               "notes": body.notes.strip(), "items": [x.model_dump() for x in body.items],
               "saved": body.saved, "created_at": datetime.now(timezone.utc).isoformat(),
               "updated_at": datetime.now(timezone.utc).isoformat()}
        await sdb.customer_sales_folders.insert_one(doc)
        doc.pop("_id", None)
        await audit(user, "create", "customer_sales_folder", f"Created folder for customer {cid}")
        return doc

    @api.put("/customers/{cid}/sales-folders/{fid}")
    async def update_folder(cid: str, fid: str, body: FolderInput, user: dict = Depends(require("customers.edit"))):
        await customer_exists(cid)
        old = await sdb.customer_sales_folders.find_one({"id": fid, "customer_id": cid})
        if old is None:
            raise HTTPException(404, "Folder not found")
        await validate_entries(cid, body.items, exclude_id=fid)
        update = {"title": body.title.strip() or body.folder_date or old.get("title", ""),
                  "folder_date": body.folder_date or old.get("folder_date", ""),
                  "container_number": body.container_number.strip(), "notes": body.notes.strip(),
                  "items": [x.model_dump() for x in body.items], "saved": body.saved,
                  "updated_at": datetime.now(timezone.utc).isoformat()}
        await sdb.customer_sales_folders.update_one({"id": fid, "customer_id": cid}, {"$set": update})
        await audit(user, "update", "customer_sales_folder", f"Updated folder {fid} for customer {cid}")
        return {**{k: v for k, v in old.items() if k != "_id"}, **update}

    @api.delete("/customers/{cid}/sales-folders/{fid}")
    async def delete_folder(cid: str, fid: str, user: dict = Depends(require("customers.edit"))):
        await customer_exists(cid)
        result = await sdb.customer_sales_folders.delete_one({"id": fid, "customer_id": cid})
        if not result.deleted_count:
            raise HTTPException(404, "Folder not found")
        await audit(user, "delete", "customer_sales_folder", f"Deleted folder {fid} for customer {cid}")
        return {"ok": True}

    @api.post("/customers/{cid}/sales-folders/save-all")
    async def save_all_folders(cid: str, user: dict = Depends(require("customers.edit"))):
        await customer_exists(cid)
        result = await sdb.customer_sales_folders.update_many({"customer_id": cid, "saved": False},
            {"$set": {"saved": True, "updated_at": datetime.now(timezone.utc).isoformat()}})
        await audit(user, "update", "customer_sales_folder", f"Saved folders for customer {cid}")
        return {"ok": True, "count": result.modified_count}
