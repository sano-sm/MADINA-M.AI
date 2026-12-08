import MonthlyRecordBar, { currentRecordMonth, monthlyRecords } from "@/components/MonthlyRecordBar";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { api, apiError } from "@/lib/api";
import { useI18n } from "@/context/I18nContext";
import { useSettings } from "@/context/SettingsContext";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, Btn, Modal, Field, Input, Select, Badge, DataTable } from "@/components/kit";
import { toast } from "sonner";
import { Calculator, ChevronDown, Users, Plus, Trash2, Wallet, Ship } from "lucide-react";

const today = () => new Date().toISOString().slice(0, 10);
const thisMonth = () => new Date().toISOString().slice(0, 7);

export default function ExpensesSalary() {
  const { t, lang } = useI18n();
  const { money } = useSettings();
  const { can } = useAuth();
  const editable = can("finance.edit");
  const [tab, setTab] = useState("expenses");
  const [expenses, setExpenses] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [salaries, setSalaries] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [shippingRows, setShippingRows] = useState([]);
  const [shippingSaving, setShippingSaving] = useState(false);
  const [expenseForm, setExpenseForm] = useState(null);
  const [shippingForm, setShippingForm] = useState(null);
  const [employeeForm, setEmployeeForm] = useState(null);
  const [salaryForm, setSalaryForm] = useState(null);
  const [salaryMonth, setSalaryMonth] = useState(thisMonth());
  const [expenseMonth, setExpenseMonth] = useState("");
  const [openSalaryHistory, setOpenSalaryHistory] = useState(null);

  const load = useCallback(async () => {
    try {
      const [er, emr, sr, cr, shr] = await Promise.all([api.get("/expenses"), api.get("/employees"), api.get("/salaries"), api.get("/customers"), api.get("/customer-shipping")]);
      setExpenses(er.data || []); setEmployees(emr.data || []); setSalaries(sr.data || []); setCustomers(cr.data || []); setShippingRows(shr.data || []);
    } catch (_) {}
  }, []);
  useEffect(() => { load(); }, [load]);

  const generalExpenses = useMemo(() => expenses.filter((e) => e.category !== "shipping"), [expenses]);
  const shippingExpenses = useMemo(() => expenses.filter((e) => e.category === "shipping"), [expenses]);
  const currentExpenseMonth = currentRecordMonth();
  const selectedExpenseMonth = expenseMonth || currentExpenseMonth;
  const expenseHistory = monthlyRecords(generalExpenses, selectedExpenseMonth, selectedExpenseMonth === currentExpenseMonth);


  const saveExpense = async () => {
    if (!expenseForm.category || (+expenseForm.amount || 0) <= 0) { toast.error(t("required_fields")); return; }
    try {
      await api.post("/expenses", { ...expenseForm, amount: +expenseForm.amount || 0 });
      toast.success(t("save")); setExpenseForm(null); load();
    } catch (e) { toast.error(apiError(e)); }
  };

  const saveShipping = async () => {
    if (shippingSaving || !shippingForm?.customer_id || !shippingForm.date || !shippingForm.container_number?.trim() ||
        (+shippingForm.amount || 0) <= 0 || !["cash", "bank"].includes(shippingForm.method)) {
      toast.error(t("required_fields")); return;
    }
    setShippingSaving(true);
    try {
      const payload = { ...shippingForm, amount: +shippingForm.amount, container_number: shippingForm.container_number.trim() };
      if (shippingForm.id) await api.put(`/customer-shipping/${shippingForm.id}`, payload);
      else await api.post("/customer-shipping", payload);
      toast.success(t("save")); setShippingForm(null); load();
    } catch (e) { toast.error(apiError(e)); }
    finally { setShippingSaving(false); }
  };

  const removeShipping = async (id) => {
    if (!window.confirm("Delete customer shipping record?")) return;
    try { await api.delete(`/customer-shipping/${id}`); load(); } catch (e) { toast.error(apiError(e)); }
  };

  const saveEmployee = async () => {
    if (!employeeForm.name) { toast.error(t("required_fields")); return; }
    try {
      await api.post("/employees", { ...employeeForm, monthly_salary: +employeeForm.monthly_salary || 0 });
      toast.success(t("save")); setEmployeeForm(null); load();
    } catch (e) { toast.error(apiError(e)); }
  };
  const saveSalary = async () => {
    if (!salaryForm.employee_id || (+salaryForm.amount || 0) <= 0 || !salaryForm.month) { toast.error(t("required_fields")); return; }
    try {
      await api.post("/salaries", { ...salaryForm, amount: +salaryForm.amount || 0 });
      toast.success(t("save")); setSalaryForm(null); load();
    } catch (e) { toast.error(apiError(e)); }
  };

  const removeExpense = async (id) => {
    if (!window.confirm("Delete?")) return;
    try { await api.delete(`/expenses/${id}`); load(); } catch (e) { toast.error(apiError(e)); }
  };

  const expenseCols = [
    { label: t("date"), render: (r) => (r.date || r.created_at || "").slice(0, 10) },
    { label: t("category"), render: (r) => t(`exp_${r.category}`) !== `exp_${r.category}` ? t(`exp_${r.category}`) : r.category },
    { label: t("description"), render: (r) => r.description || "—" },
    { label: t("payment_method"), render: (r) => t(r.method || "cash") },
    { label: t("amount"), align: "end", render: (r) => money(r.amount || 0) },
    { label: t("action"), action: true, render: (r) => editable && <Btn variant="ghost" onClick={() => removeExpense(r.id)}><Trash2 size={16} className="text-red-400" /></Btn> },
  ];

  const shippingCols = [
    { label: t("date"), render: (r) => r.date },
    { label: "Customer", render: (r) => customers.find((c) => c.id === r.customer_id)?.name || "—" },
    { label: "Container No.", render: (r) => r.container_number },
    { label: t("invoice_no"), render: (r) => r.invoice_number || "—" },
    { label: t("amount"), align: "end", render: (r) => money(r.amount || 0) },
    { label: t("payment_method"), render: (r) => t(r.method) },
    { label: t("notes"), render: (r) => r.note || "—" },
    { label: t("action"), action: true, render: (r) => editable && <div className="flex gap-1"><Btn variant="ghost" onClick={() => setShippingForm({ ...r })}>Edit</Btn><Btn variant="ghost" onClick={() => removeShipping(r.id)}><Trash2 size={16} className="text-red-400" /></Btn></div> },
  ];

  const paidByEmployee = useMemo(() => {
    const m = {};
    for (const s of salaries) if (s.month === salaryMonth) m[s.employee_id] = (m[s.employee_id] || 0) + (+s.amount || 0);
    return m;
  }, [salaries, salaryMonth]);

  const salaryHistoryByEmployee = useMemo(() => {
    const histories = new Map();
    for (const salary of salaries) {
      const id = salary.employee_id;
      if (!histories.has(id)) histories.set(id, { payments: [], total: 0, months: new Set() });
      const history = histories.get(id);
      history.payments.push(salary);
      const amount = Number(salary.amount) || 0;
      history.total += amount;
      if (amount > 0 && salary.month) history.months.add(salary.month);
    }
    return histories;
  }, [salaries]);
  const activeIds = new Set(employees.map((employee) => employee.id));
  const salaryEmployees = [
    ...employees,
    ...[...salaryHistoryByEmployee].filter(([id]) => !activeIds.has(id)).map(([id, history]) => ({
      id, name: history.payments[0].employee_name || "—", former: true,
    })),
  ];
  const salaryHistoryLabel = lang === "ur" ? "تنخواہ کی ہسٹری" : "Salary History";
  const salaryHistoryCols = [
    { label: t("date"), render: (s) => (s.date || s.created_at || "").slice(0, 10) },
    { label: t("month"), render: (s) => s.month },
    { label: t("payment_method"), render: (s) => t(s.method || "cash") },
    { label: t("amount"), align: "end", render: (s) => money(s.amount || 0) },
  ];

  return <div>
    <PageHeader title={t("expenses")} />
    <div className="mb-5" style={{display:"grid",gridTemplateColumns:"repeat(3,minmax(0,1fr))",gap:8,maxWidth:768}}>
      {[
        ["expenses", Calculator, "expenses"],
        ["salary", Users, "salary"],
        ["shipping", Ship, "shipping_cost"],
      ].map(([key, Icon, label]) => {
        const selected = tab === key;
        return <button key={key} type="button" onClick={() => setTab(key)} aria-pressed={selected}
          style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:6,minWidth:0,width:"100%",minHeight:88,padding:"10px 4px",boxSizing:"border-box",borderRadius:4,border:selected?"2px solid #e9c75a":"1px solid var(--border)",background:selected?"#e4c45c":"var(--surface)",color:selected?"#151515":"inherit",textAlign:"center",overflow:"hidden"}}>
          <Icon size={21} style={{flexShrink:0,color:selected?"#151515":"var(--gold)"}} />
          <span style={{display:"block",width:"100%",minWidth:0,whiteSpace:"normal",overflowWrap:"anywhere",fontSize:"clamp(11px, 3.4vw, 16px)",lineHeight:1.25,fontWeight:700}}>{t(label)}</span>
        </button>;
      })}
    </div>

    {tab === "expenses" && <>
      <MonthlyRecordBar month={selectedExpenseMonth} onMonthChange={setExpenseMonth}
        months={generalExpenses.map((row) => (row.date || row.created_at || "").slice(0, 7))}
        total={money(expenseHistory.total)}
        action={editable && <Btn className="!gap-1 !px-1.5 !text-xs sm:!px-3 sm:!text-sm" onClick={() => setExpenseForm({ date: today(), category: "diesel", amount: "", method: "cash", description: "" })}>
          <Plus size={14} className="shrink-0" />{t("add_expense")}
        </Btn>} />
      <DataTable columns={expenseCols} rows={expenseHistory.rows} rowKey={(r) => r.id} empty={t("no_data")} />
    </>}

    {tab === "shipping" && <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs text-muted-foreground">{t("shipping_cost_hint")}</div>
        {editable && <Btn onClick={() => setShippingForm({ date: today(), customer_id: "", container_number: "", invoice_number: "", amount: "", method: "bank", note: "" })}><Plus size={16} />{t("add_shipping_payment")}</Btn>}
      </div>
      <DataTable columns={shippingCols} rows={shippingRows} rowKey={(r) => r.id} empty={t("no_data")} />
        {shippingExpenses.length > 0 && <div className="mt-6"><h3 className="mb-2 font-semibold text-white">Previous Shipping Expenses (unchanged)</h3><p className="mb-2 text-xs text-muted-foreground">These older expense records are not customer-recoverable shipping. Their original accounting is preserved.</p><DataTable columns={expenseCols} rows={shippingExpenses} rowKey={(r) => r.id} empty={t("no_data")} /></div>}
    </>}

    {tab === "salary" && <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3 rounded-sm border border-border bg-[var(--surface-2)] p-3">
        <Field label={t("month")}><Input type="month" value={salaryMonth} onChange={(e) => setSalaryMonth(e.target.value)} /></Field>
        {editable && <Btn variant="dark" onClick={() => setEmployeeForm({ name: "", position: "", monthly_salary: "" })}><Plus size={16} />{t("add_employee")}</Btn>}
      </div>
      <div className="grid items-start gap-3 md:grid-cols-2">
        {salaryEmployees.map((e) => {
          const paid = paidByEmployee[e.id] || 0;
          const expected = +e.monthly_salary || 0;
          const balance = Math.max(0, expected - paid);
          const expanded = openSalaryHistory === e.id;
          const historyId = `salary-history-${e.id}`;
          const history = salaryHistoryByEmployee.get(e.id);
          return <div key={e.id} className="card-surface rounded-sm p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <button type="button" className="inline-flex items-center gap-1.5 text-start font-semibold text-white hover:underline"
                  aria-expanded={expanded} aria-controls={historyId} aria-label={`${e.name} · ${salaryHistoryLabel}`}
                  onClick={() => setOpenSalaryHistory((current) => current === e.id ? null : e.id)}>
                  <span className="break-words">{e.name}</span>
                  <ChevronDown size={16} aria-hidden="true" className={`shrink-0 ${expanded ? "rotate-180" : ""}`} />
                </button>
                <div className="text-xs text-muted-foreground">{e.former ? (lang === "ur" ? "سابق ملازم" : "Former employee") : e.position || "—"}</div>
              </div>
              {!e.former && <Badge tone={balance <= 0 && expected > 0 ? "green" : "gold"}>{balance <= 0 && expected > 0 ? t("paid_status") : t("unpaid")}</Badge>}
            </div>
            {!e.former && <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
              <Info label={t("monthly_salary")} value={money(expected)} />
              <Info label={t("paid")} value={money(paid)} />
              <Info label={t("balance_due")} value={money(balance)} />
            </div>}
            {editable && !e.former && <div className="mt-3 flex gap-2">
              <Btn onClick={() => setSalaryForm({ employee_id: e.id, employee_name: e.name, month: salaryMonth, date: today(), amount: balance || expected || "", method: "bank", note: "" })}><Wallet size={15} />{t("pay_salary")}</Btn>
              <Btn variant="ghost" onClick={async () => {
                if (!window.confirm("Delete employee?")) return;
                try { await api.delete(`/employees/${e.id}`); load(); } catch (err) { toast.error(apiError(err)); }
              }}><Trash2 size={15} className="text-red-400" /></Btn>
            </div>}
            <section id={historyId} hidden={!expanded} className="mt-4 border-t border-border pt-3">
              {expanded && <>
                <h3 className="mb-2 font-head font-bold gold-text">{salaryHistoryLabel}</h3>
                <div className="mb-3 grid grid-cols-2 gap-2 rounded-sm bg-[var(--surface-2)] p-3 text-sm">
                  <Info label={lang === "ur" ? "کل ادا شدہ تنخواہ" : "Total Salary Paid"} value={money(history?.total || 0)} />
                  <Info label={lang === "ur" ? "ادائیگی والے مہینے" : "Months With Payments"} value={history?.months.size || 0} />
                </div>
                <DataTable columns={salaryHistoryCols} rows={history?.payments || []} rowKey={(s) => s.id} empty={t("no_data")} />
              </>}
            </section>
          </div>;
        })}
      </div>
      {!salaryEmployees.length && <div className="py-8 text-center text-muted-foreground">{t("no_data")}</div>}
    </>}

    <Modal open={!!expenseForm} onClose={() => setExpenseForm(null)} title={t("add_expense")}>
      {expenseForm && <div>
        <Field label={t("date")}><Input type="date" value={expenseForm.date} onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })} /></Field>
        <Field label={t("category")}><Select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}>
          <option value="diesel">{t("exp_diesel")}</option><option value="transport">{t("exp_transport")}</option><option value="repairs">{t("exp_repairs")}</option><option value="rent">{t("rent")}</option><option value="other">{t("exp_other")}</option>
        </Select></Field>
        <Field label={t("amount")}><Input type="number" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} /></Field>
        <Field label={t("payment_method")}><Select value={expenseForm.method} onChange={(e) => setExpenseForm({ ...expenseForm, method: e.target.value })}><option value="cash">{t("cash")}</option><option value="bank">{t("bank")}</option></Select></Field>
        <Field label={t("description")}><Input value={expenseForm.description} onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn variant="dark" onClick={() => setExpenseForm(null)}>{t("cancel")}</Btn><Btn onClick={saveExpense}>{t("save")}</Btn></div>
      </div>}
    </Modal>

    <Modal open={!!shippingForm} onClose={() => setShippingForm(null)} title="Customer Shipping Cost">
      {shippingForm && <div>
        <Field label="Customer / Company"><Select value={shippingForm.customer_id} onChange={(e) => setShippingForm({ ...shippingForm, customer_id: e.target.value })}>
          <option value="">Select customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select></Field>
        <Field label={t("payment_date")}><Input type="date" value={shippingForm.date} onChange={(e) => setShippingForm({ ...shippingForm, date: e.target.value })} /></Field>
        <Field label="Container No."><Input value={shippingForm.container_number} onChange={(e) => setShippingForm({ ...shippingForm, container_number: e.target.value })} /></Field>
        <Field label={t("invoice_no")}><Input value={shippingForm.invoice_number || ""} onChange={(e) => setShippingForm({ ...shippingForm, invoice_number: e.target.value })} /></Field>
        <Field label={t("amount")}><Input type="number" value={shippingForm.amount} onChange={(e) => setShippingForm({ ...shippingForm, amount: e.target.value })} /></Field>
        <Field label={t("payment_method")}><Select value={shippingForm.method} onChange={(e) => setShippingForm({ ...shippingForm, method: e.target.value })}><option value="cash">{t("cash")}</option><option value="bank">{t("bank")}</option></Select></Field>
        <Field label={t("notes")}><Input value={shippingForm.note || ""} onChange={(e) => setShippingForm({ ...shippingForm, note: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn variant="dark" onClick={() => setShippingForm(null)}>{t("cancel")}</Btn><Btn disabled={shippingSaving} onClick={saveShipping}>{t("save")}</Btn></div>
      </div>}
    </Modal>

    <Modal open={!!employeeForm} onClose={() => setEmployeeForm(null)} title={t("add_employee")}>
      {employeeForm && <div>
        <Field label={t("name")}><Input value={employeeForm.name} onChange={(e) => setEmployeeForm({ ...employeeForm, name: e.target.value })} /></Field>
        <Field label={t("position")}><Input value={employeeForm.position} onChange={(e) => setEmployeeForm({ ...employeeForm, position: e.target.value })} /></Field>
        <Field label={t("monthly_salary")}><Input type="number" value={employeeForm.monthly_salary} onChange={(e) => setEmployeeForm({ ...employeeForm, monthly_salary: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn variant="dark" onClick={() => setEmployeeForm(null)}>{t("cancel")}</Btn><Btn onClick={saveEmployee}>{t("save")}</Btn></div>
      </div>}
    </Modal>

    <Modal open={!!salaryForm} onClose={() => setSalaryForm(null)} title={t("pay_salary")}>
      {salaryForm && <div>
        <div className="mb-3 font-semibold gold-text">{salaryForm.employee_name}</div>
        <Field label={t("month")}><Input type="month" value={salaryForm.month} onChange={(e) => setSalaryForm({ ...salaryForm, month: e.target.value })} /></Field>
        <Field label={t("payment_date")}><Input type="date" value={salaryForm.date} onChange={(e) => setSalaryForm({ ...salaryForm, date: e.target.value })} /></Field>
        <Field label={t("amount")}><Input type="number" value={salaryForm.amount} onChange={(e) => setSalaryForm({ ...salaryForm, amount: e.target.value })} /></Field>
        <Field label={t("payment_method")}><Select value={salaryForm.method} onChange={(e) => setSalaryForm({ ...salaryForm, method: e.target.value })}><option value="cash">{t("cash")}</option><option value="bank">{t("bank")}</option></Select></Field>
        <Field label={t("notes")}><Input value={salaryForm.note} onChange={(e) => setSalaryForm({ ...salaryForm, note: e.target.value })} /></Field>
        <div className="flex justify-end gap-2"><Btn variant="dark" onClick={() => setSalaryForm(null)}>{t("cancel")}</Btn><Btn onClick={saveSalary}>{t("save")}</Btn></div>
      </div>}
    </Modal>
  </div>;
}

function Info({ label, value }) { return <div><div className="text-muted-foreground">{label}</div><div className="mt-1 font-semibold text-white">{value}</div></div>; }
