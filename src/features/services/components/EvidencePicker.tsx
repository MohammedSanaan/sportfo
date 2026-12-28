"use client";

import { useRef, useState } from "react";
import { FileText, LoaderCircle, Upload } from "lucide-react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { buttonClass } from "@/components/workspace/button-class";
import { checkVaultFile, titleFromFilename, VAULT_TYPES } from "@/features/member-profile/vault-file";
import { createClient } from "@/lib/supabase/client";

export interface EvidenceDocument { id: string; title: string }

interface EvidencePickerProps {
  legend: string;
  helperText: string;
  documents: EvidenceDocument[];
  /** Vault category for new uploads. */
  category: "certificate" | "other";
  error?: string;
}

/**
 * Attach documents from the member's own vault, or add a new one to it.
 * Files go straight to private storage: Server Actions cap the request body
 * well below the 10 MB the vault allows.
 */
export function EvidencePicker({ legend, helperText, documents, category, error }: EvidencePickerProps) {
  const { t } = useTranslation();
  const fileInput = useRef<HTMLInputElement>(null);
  const [added, setAdded] = useState<EvidenceDocument[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const all = [...added, ...documents.filter((document) => !added.some((item) => item.id === document.id))];

  async function upload(file: File) {
    const invalid = checkVaultFile(file);
    if (invalid) return setProblem(t(`servicesModule.evidence.${invalid}`));
    setProblem(null);
    setIsUploading(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not signed in");
      const extension = file.type === "application/pdf" ? "pdf" : file.type.split("/")[1];
      const path = `${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: storageError } = await supabase.storage.from("member-documents").upload(path, file, { contentType: file.type });
      if (storageError) throw storageError;
      const { data, error: rowError } = await supabase
        .from("member_documents")
        .insert({ user_id: user.id, title: titleFromFilename(file.name), category, path, mime_type: file.type, size_bytes: file.size })
        .select("id, title")
        .single();
      if (rowError) {
        await supabase.storage.from("member-documents").remove([path]);
        throw rowError;
      }
      setAdded((current) => [data, ...current]);
    } catch (cause) {
      console.error("Evidence upload failed:", cause);
      setProblem(t("servicesModule.evidence.failed"));
    } finally {
      setIsUploading(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-ink-800">{legend}</legend>
      <p className="mt-1 text-xs leading-relaxed text-ink-500">{helperText}</p>
      {all.length > 0 && (
        <ul className="mt-2.5 max-h-56 divide-y divide-border-default overflow-y-auto rounded-xl border border-border-default">
          {all.map((document) => (
            <li key={document.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3.5 py-2 text-sm text-ink-800 hover:bg-surface-muted">
                <input type="checkbox" name="documents" value={document.id} defaultChecked={added.some((item) => item.id === document.id)} className="h-4 w-4 shrink-0 accent-brand-600" />
                <FileText aria-hidden className="h-4 w-4 shrink-0 text-ink-500" />
                <span className="min-w-0 break-words">{document.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <input ref={fileInput} type="file" accept={VAULT_TYPES.join(",")} aria-label={t("servicesModule.evidence.upload")} className="sr-only" tabIndex={-1}
        onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
      <button type="button" disabled={isUploading} onClick={() => fileInput.current?.click()} className={buttonClass("secondary", "mt-2.5")}>
        {isUploading ? <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" /> : <Upload aria-hidden className="h-4 w-4" />}
        {t(isUploading ? "servicesModule.evidence.uploading" : "servicesModule.evidence.upload")}
      </button>
      {(problem ?? error) && <p role="alert" className="mt-1.5 text-xs text-red-600">{problem ?? error}</p>}
    </fieldset>
  );
}
