import { FileText } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { disclosedValue } from "@/features/opportunities/labels";
import { getServerTranslations } from "@/i18n/server";
import type { Json } from "@/types/supabase";
import { PROFILE_FIELDS, type DisclosedDocument, type DisclosedFields } from "../status";

interface DisclosureProps {
  applicationId: string;
  disclosure: { fields: Json; documents: Json; cover_note: string | null };
  /** Ids the viewer can still open. */
  readableDocuments: Set<string>;
}

/** Exactly what was shared, shown the same way to both sides. */
export async function Disclosure({ applicationId, disclosure, readableDocuments }: DisclosureProps) {
  const { t } = await getServerTranslations();
  const fields = disclosure.fields as DisclosedFields;
  const documents = (disclosure.documents ?? []) as unknown as DisclosedDocument[];
  return (
    <div className="flex flex-col gap-6">
      <dl className="grid gap-x-8 gap-y-4 text-sm sm:grid-cols-2">
        {PROFILE_FIELDS.filter((key) => fields[key]).map((key) => {
          const value = disclosedValue(t, key, fields[key]);
          return (
            <div key={key} className={key === "about" || key === "achievements" ? "min-w-0 sm:col-span-2" : "min-w-0"}>
              <dt className="text-ink-500">{t(`jobsModule.fields.${key}`)}</dt>
              <dd className="mt-0.5 font-medium break-words text-ink-900">
                {Array.isArray(value) ? <ul className="flex flex-col gap-1">{value.map((item, index) => <li key={index}>{item}</li>)}</ul> : value}
              </dd>
            </div>
          );
        })}
      </dl>
      {disclosure.cover_note && (
        <div className="text-sm">
          <h3 className="text-ink-500">{t("jobsModule.applications.note")}</h3>
          <p className="mt-1 max-w-prose leading-relaxed break-words whitespace-pre-line text-ink-800">{disclosure.cover_note}</p>
        </div>
      )}
      {documents.length > 0 && (
        <div className="text-sm">
          <h3 className="text-ink-500">{t("jobsModule.applications.documents")}</h3>
          <ul className="mt-1 divide-y divide-border-default">
            {documents.map((document) => (
              <li key={document.id} className="flex min-h-14 items-center gap-3 py-1.5">
                <FileText aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words text-ink-900">{document.title}</span>
                  <span className="text-ink-500">{t(`opportunitiesModule.documentCategories.${document.category}`)}</span>
                </span>
                {readableDocuments.has(document.id) ? (
                  <a href={`/workspace/applications/${applicationId}/documents/${document.id}`} target="_blank" rel="noopener" className={buttonClass("quiet")}>
                    {t("jobsModule.applications.openDocument")}<span className="sr-only">{document.title}</span>
                  </a>
                ) : <span className="text-ink-500">{t("jobsModule.applications.documentGone")}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
