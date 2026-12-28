"use client";

import { useState } from "react";
import { FileText, LoaderCircle, Upload, X } from "lucide-react";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { validateAchievementDocument } from "@/lib/file-validation";
import { sanitizeFilename } from "@/lib/storage/achievement-documents";
import { createClient } from "@/lib/supabase/client";

export interface VaultDocument { title: string; path: string }

const MAX_DOCUMENTS = 10;

/** Choose evidence from the member's own documents, or upload new files into them. Posts one `evidence` path each. */
export function EvidenceField({ userId, documents }: { userId: string; documents: VaultDocument[] }) {
  const { t: translate } = useTranslation();
  const t = (key: string) => translate(`organisationsModule.evidence.${key}`);
  const [selected, setSelected] = useState<VaultDocument[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const available = documents.filter((document) => !selected.some((item) => item.path === document.path));

  async function upload(files: File[]) {
    setError("");
    setUploading(true);
    const supabase = createClient();
    for (const file of files.slice(0, MAX_DOCUMENTS - selected.length)) {
      const valid = validateAchievementDocument(file);
      if (valid !== true) { setError(`${file.name}: ${valid}`); continue; }
      const path = `${userId}/${crypto.randomUUID()}-${sanitizeFilename(file.name)}`;
      const stored = await supabase.storage.from("member-documents").upload(path, file, { contentType: file.type });
      const saved = stored.error ? stored : await supabase.from("member_documents").insert({
        user_id: userId, title: file.name.slice(0, 160), category: "other", path, mime_type: file.type, size_bytes: file.size,
      });
      if (saved.error) {
        console.error("Evidence upload failed:", saved.error);
        if (!stored.error) await supabase.storage.from("member-documents").remove([path]);
        setError(t("failed"));
        continue;
      }
      setSelected((current) => [...current, { title: file.name, path }]);
    }
    setUploading(false);
  }

  return (
    <div className="flex flex-col gap-3">
      {selected.length > 0 && (
        <ul className="divide-y divide-border-default rounded-xl border border-border-default">
          {selected.map((document) => (
            <li key={document.path} className="flex items-center gap-3 pl-4 text-sm text-ink-800">
              <input type="hidden" name="evidence" value={document.path} />
              <FileText aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
              <span className="min-w-0 flex-1 py-3 break-words">{document.title}</span>
              <button
                type="button"
                onClick={() => setSelected((current) => current.filter((item) => item.path !== document.path))}
                aria-label={`${t("remove")}: ${document.title}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {selected.length < MAX_DOCUMENTS && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className={cn(buttonClass("secondary"), "cursor-pointer focus-within:ring-2 focus-within:ring-brand-500", uploading && "pointer-events-none opacity-60")}>
            {uploading ? <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" /> : <Upload aria-hidden className="h-4 w-4" />}
            {t(uploading ? "uploading" : "upload")}
            <input
              type="file"
              multiple
              disabled={uploading}
              accept=".pdf,.jpg,.jpeg,.png"
              className="sr-only"
              onChange={(event) => {
                const files = [...(event.target.files ?? [])];
                event.target.value = "";
                if (files.length > 0) void upload(files);
              }}
            />
          </label>
          {available.length > 0 && (
            <select
              aria-label={t("chooseExisting")}
              value=""
              onChange={(event) => {
                const document = documents.find((item) => item.path === event.target.value);
                if (document) setSelected((current) => [...current, document]);
              }}
              className="h-11 min-w-0 rounded-xl border border-border-strong bg-surface px-3.5 text-sm text-ink-800 focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none sm:max-w-72"
            >
              <option value="">{t("chooseExisting")}</option>
              {available.map((document) => <option key={document.path} value={document.path}>{document.title}</option>)}
            </select>
          )}
        </div>
      )}
      <p className="text-xs text-ink-500">{t("hint")}</p>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
