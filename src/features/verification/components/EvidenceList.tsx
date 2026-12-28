import { FileText } from "lucide-react";
import { getServerTranslations } from "@/i18n/server";
import type { EvidenceFile } from "../evidence";

/** Attached documents. `preview` shows images in place for reviewers. */
export async function EvidenceList({ files, preview = false }: { files: EvidenceFile[]; preview?: boolean }) {
  const { t } = await getServerTranslations();
  if (files.length === 0) return <p className="text-sm text-ink-500">{t("verificationModule.evidence.noneAttached")}</p>;
  return (
    <ul className="divide-y divide-border-default">
      {files.map((file) => (
        <li key={file.path} className="py-3 first:pt-0 last:pb-0">
          <div className="flex min-h-11 items-center gap-3">
            <FileText aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-ink-900">{file.title ?? t("verificationModule.evidence.unavailable")}</p>
            {file.url && (
              <a href={file.url} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                {t("verificationModule.evidence.open")}
                <span className="sr-only"> {file.title} ({t("verificationModule.evidence.opensNew")})</span>
              </a>
            )}
          </div>
          {preview && file.url && file.mimeType?.startsWith("image/") && (
            // A private, short-lived link: the image optimiser must not cache it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={file.url} alt={file.title ?? ""} className="mt-2 max-h-[28rem] w-full rounded-xl border border-border-default bg-surface-muted object-contain" />
          )}
        </li>
      ))}
    </ul>
  );
}
