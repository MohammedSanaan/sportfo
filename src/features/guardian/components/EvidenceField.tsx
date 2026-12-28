"use client";

import { useState } from "react";
import { FileCheck2, LoaderCircle, X } from "lucide-react";
import { FieldShell } from "@/components/ui/FieldShell";
import { addDocument } from "@/features/member-profile/vault-actions";
import { checkVaultFile, titleFromFilename } from "@/features/member-profile/vault-file";
import { useTranslation } from "@/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";

const EXTENSIONS: Record<string, string> = { "application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Uploads to the member's own document vault, then submits the path as `evidence`. */
export function EvidenceField({ id, label }: { id: string; label: string }) {
  const { t } = useTranslation();
  const [documents, setDocuments] = useState<Array<{ path: string; name: string }>>([]);
  const [isUploading, setUploading] = useState(false);
  const [problem, setProblem] = useState<string>();

  const upload = async (file: File | undefined) => {
    if (!file) return;
    const invalid = checkVaultFile(file);
    setProblem(invalid ? t(`guardianModule.file.${invalid}`) : undefined);
    if (invalid) return;
    setUploading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return setProblem(t("guardianModule.sessionEnded"));
      const path = `${user.id}/${crypto.randomUUID()}.${EXTENSIONS[file.type]}`;
      const { error } = await supabase.storage.from("member-documents").upload(path, file, { contentType: file.type });
      if (error) throw error;
      const saved = await addDocument({ title: titleFromFilename(file.name), category: "identity", path, mimeType: file.type, size: file.size });
      if (!saved.ok) return setProblem(saved.message);
      setDocuments((current) => [...current, { path, name: file.name }]);
    } catch (error) {
      console.error("Evidence upload failed:", error);
      setProblem(t("guardianModule.file.failed"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {documents.length > 0 && (
        <ul className="flex flex-col gap-2">
          {documents.map(({ path, name }) => (
            <li key={path} className="flex items-center gap-3 rounded-xl bg-surface-muted py-1.5 pr-1.5 pl-4 text-sm text-ink-800">
              <input type="hidden" name="evidence" value={path} />
              <FileCheck2 aria-hidden className="h-4 w-4 shrink-0 text-emerald-700" />
              <span className="min-w-0 flex-1 truncate">{name}</span>
              <button type="button" aria-label={`${t("workspace.close")}: ${name}`} onClick={() => setDocuments((current) => current.filter((item) => item.path !== path))}
                className="flex h-11 w-11 items-center justify-center rounded-lg text-ink-500 hover:bg-surface">
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {documents.length < 5 && (
        <FieldShell label={label} htmlFor={id} error={problem}>
          <input id={id} type="file" accept={Object.keys(EXTENSIONS).join(",")} required={documents.length === 0} aria-describedby={`${id}-hint`}
            onChange={(event) => {
              const input = event.currentTarget;
              // Holds the form back until the file has finished uploading.
              input.setCustomValidity(t("guardianModule.file.uploading"));
              void upload(input.files?.[0]).finally(() => { input.setCustomValidity(""); input.value = ""; });
            }}
            className="block w-full rounded-xl border border-border-default bg-surface text-sm text-ink-600 file:mr-4 file:min-h-12 file:cursor-pointer file:border-0 file:bg-surface-muted file:px-4 file:text-sm file:font-semibold file:text-ink-800" />
          <p id={`${id}-hint`} role="status" className="flex items-center gap-2 text-xs text-ink-500">
            {isUploading && <LoaderCircle aria-hidden className="h-3.5 w-3.5 animate-spin" />}
            {isUploading ? t("guardianModule.file.uploading") : t("guardianModule.file.choose")}
          </p>
        </FieldShell>
      )}
    </div>
  );
}
