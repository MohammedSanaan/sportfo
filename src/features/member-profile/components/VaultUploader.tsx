"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, LoaderCircle, Upload, X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/workspace/Toaster";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { cn } from "@/lib/cn";
import { sanitizeFilename } from "@/lib/storage/achievement-documents";
import { createClient } from "@/lib/supabase/client";
import { checkVaultFile, formatBytes, titleFromFilename, VAULT_CATEGORIES, VAULT_TYPES } from "../vault-file";
import { addDocument } from "../vault-actions";

interface Pending { key: string; file: File; title: string; category: string }

// Files go straight from the browser to storage; storage rules, not this
// component, decide whose folder they may land in.
export function VaultUploader({ userId }: { userId: string }) {
  const { t } = useTranslation();
  const v = (key: string, vars?: Record<string, string | number>) => t(`profileModule.vault.${key}`, vars);
  const router = useRouter();
  const toast = useToast();
  const picker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const [current, setCurrent] = useState(0);
  const busy = current > 0;

  const choose = (files: FileList | null) => {
    const accepted: Pending[] = [];
    const rejected: string[] = [];
    for (const file of Array.from(files ?? [])) {
      const problem = checkVaultFile(file);
      if (problem) rejected.push(v(`fileErrors.${problem}`, { name: file.name }));
      else accepted.push({ key: crypto.randomUUID(), file, title: titleFromFilename(file.name), category: "certificate" });
    }
    setProblems(rejected);
    setPending((items) => [...items, ...accepted].slice(0, 20));
  };
  const edit = (key: string, change: Partial<Pending>) => setPending((items) => items.map((item) => (item.key === key ? { ...item, ...change } : item)));

  const upload = async () => {
    const supabase = createClient();
    const failed: Pending[] = [];
    const messages: string[] = [];
    for (const [index, item] of pending.entries()) {
      setCurrent(index + 1);
      const path = `${userId}/${crypto.randomUUID()}-${sanitizeFilename(item.file.name)}`;
      try {
        const { error } = await supabase.storage.from("member-documents").upload(path, item.file, { contentType: item.file.type });
        if (error) throw error;
        const saved = await addDocument({ title: item.title || titleFromFilename(item.file.name), category: item.category, path, mimeType: item.file.type, size: item.file.size });
        if (!saved.ok) {
          failed.push(item);
          messages.push(saved.message ?? v("fileErrors.failed", { name: item.file.name }));
        }
      } catch (error) {
        console.error("Document upload failed:", error);
        failed.push(item);
        messages.push(v("fileErrors.failed", { name: item.file.name }));
      }
    }
    const done = pending.length - failed.length;
    setCurrent(0);
    setPending(failed);
    setProblems([...new Set(messages)]);
    if (done > 0) {
      toast(done === 1 ? v("uploadedOne") : v("uploadedMany", { count: done }));
      router.refresh();
    }
  };

  const input = "sr-only";
  return (
    <div className="flex flex-col gap-4">
      <div
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); if (!busy) choose(event.dataTransfer.files); }}
        className={cn("flex flex-col items-center gap-4 rounded-2xl border border-dashed px-5 py-8 text-center transition-colors", dragging ? "border-brand-500 bg-brand-50" : "border-border-strong bg-surface")}
      >
        <div>
          <p className="font-semibold text-ink-900">{v("drop")}</p>
          <p className="mt-1 text-sm text-ink-500">{v("limits")}</p>
        </div>
        <div className="flex flex-wrap justify-center gap-2.5">
          <button type="button" disabled={busy} onClick={() => picker.current?.click()} className={buttonClass(pending.length ? "secondary" : "primary")}>
            <Upload aria-hidden className="h-4 w-4" />{v("chooseFiles")}
          </button>
          <button type="button" disabled={busy} onClick={() => camera.current?.click()} className={buttonClass("secondary", "pointer-fine:hidden")}>
            <Camera aria-hidden className="h-4 w-4" />{v("takePhoto")}
          </button>
        </div>
        <input ref={picker} type="file" multiple accept={VAULT_TYPES.join(",")} tabIndex={-1} aria-label={v("chooseFiles")} className={input} onChange={(event) => { choose(event.target.files); event.target.value = ""; }} />
        <input ref={camera} type="file" accept="image/jpeg,image/png" capture="environment" tabIndex={-1} aria-label={v("takePhoto")} className={input} onChange={(event) => { choose(event.target.files); event.target.value = ""; }} />
      </div>
      {problems.length > 0 && (
        <ul role="alert" className="flex flex-col gap-1 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {problems.map((problem) => <li key={problem} className="break-words">{problem}</li>)}
        </ul>
      )}
      {pending.length > 0 && (
        <div className="rounded-2xl border border-border-default bg-surface p-5 sm:p-6">
          <ul className="flex flex-col divide-y divide-border-default">
            {pending.map((item) => (
              <li key={item.key} className="grid items-start gap-4 py-4 first:pt-0 sm:grid-cols-[1fr_12rem_auto]">
                <Input id={`file-title-${item.key}`} label={v("fileTitle")} value={item.title} maxLength={160} disabled={busy} onChange={(event) => edit(item.key, { title: event.target.value })} helperText={formatBytes(item.file.size)} />
                <Select id={`file-category-${item.key}`} label={v("category")} value={item.category} disabled={busy} onChange={(event) => edit(item.key, { category: event.target.value })}
                  options={VAULT_CATEGORIES.map((value) => ({ value, label: v(`categories.${value}`) }))} />
                <button type="button" disabled={busy} aria-label={v("removeFile", { name: item.title })} onClick={() => setPending((items) => items.filter((other) => other.key !== item.key))} className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted sm:mt-6.5">
                  <X aria-hidden className="h-5 w-5" />
                </button>
              </li>
            ))}
          </ul>
          <button type="button" disabled={busy} onClick={upload} className={buttonClass("primary", "mt-2 w-full sm:w-fit")}>
            {busy && <LoaderCircle aria-hidden className="h-4 w-4 animate-spin motion-reduce:animate-none" />}
            <span aria-live="polite">{busy ? v("uploading", { current, total: pending.length }) : pending.length === 1 ? v("uploadOne") : v("uploadMany", { count: pending.length })}</span>
          </button>
        </div>
      )}
    </div>
  );
}
