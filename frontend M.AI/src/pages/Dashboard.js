import React from "react";
import { Link } from "react-router-dom";
import { Users } from "lucide-react";
import { useI18n } from "@/context/I18nContext";
import { PageHeader } from "@/components/kit";

export default function Dashboard() {
  const { t, lang } = useI18n();
  return (
    <div>
      <PageHeader title={t("dashboard")} />
      <Link to="/dashboard/company-team"
        className="card-surface inline-flex items-center gap-2 rounded-sm border border-border px-4 py-3 font-semibold hover:border-[var(--gold)]">
        <Users size={18} aria-hidden="true" className="text-[var(--gold)]" />
        {lang === "ur" ? "کمپنی کی ٹیم" : "Company Team"}
      </Link>
    </div>
  );
}
