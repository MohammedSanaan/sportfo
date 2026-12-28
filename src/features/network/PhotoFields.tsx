"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { buttonClass } from "@/components/workspace/button-class";
import { useTranslation } from "@/i18n/LocaleProvider";
import { createClient } from "@/lib/supabase/client";
import { preparePhoto } from "./prepare-photo";

const MAX_PHOTOS = 4;
const BUCKET = "post-media";

interface Photo { path: string; preview: string }

/** Uploads as photos are chosen and submits their paths, descriptions and the agreement. */
export function PhotoFields({ meId, agreedError, onBusy }: { meId: string; agreedError?: string; onBusy: (busy: boolean) => void }) {
  const { t } = useTranslation();
  const id = useId();
  const picker = useRef<HTMLInputElement>(null);
  const [supabase] = useState(createClient);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const add = async (files: File[]) => {
    if (photos.length + files.length > MAX_PHOTOS) return setError(t("networkModule.form.tooMany"));
    setError(null);
    setIsUploading(true);
    onBusy(true);
    for (const file of files) {
      const blob = await preparePhoto(file);
      const path = `${meId}/${crypto.randomUUID()}.jpg`;
      const upload = blob && (await supabase.storage.from(BUCKET).upload(path, blob, { contentType: "image/jpeg" }));
      if (upload?.error) console.error("photo upload failed:", upload.error);
      if (!blob || !upload || upload.error) setError(t("networkModule.form.uploadFailed", { name: file.name }));
      else setPhotos((current) => [...current, { path, preview: URL.createObjectURL(blob) }]);
    }
    setIsUploading(false);
    onBusy(false);
  };

  const remove = async (photo: Photo) => {
    setPhotos((current) => current.filter((p) => p.path !== photo.path));
    URL.revokeObjectURL(photo.preview);
    const { error: removeError } = await supabase.storage.from(BUCKET).remove([photo.path]);
    if (removeError) console.error("removing a photo failed:", removeError);
  };

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-1.5 text-sm font-medium text-ink-800">{t("networkModule.form.photos")}</legend>
      <p className="-mt-2 text-sm text-ink-500">{t("networkModule.form.photosHint")}</p>
      {photos.length > 0 && (
        <ul className="flex flex-col gap-4">
          {photos.map((photo, index) => (
            <li key={photo.path} className="flex items-start gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- a local preview */}
              <img src={photo.preview} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              <input type="hidden" name="photo" value={photo.path} />
              <div className="min-w-0 flex-1">
                <Input id={`${id}-alt-${photo.path}`} name="photoAlt" maxLength={300} optional label={t("networkModule.form.alt", { number: index + 1 })} helperText={t("networkModule.form.altHint")} />
              </div>
              <button type="button" aria-label={t("networkModule.form.removePhoto", { number: index + 1 })} onClick={() => void remove(photo)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:bg-surface-muted">
                <X aria-hidden className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={picker}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        aria-label={t("networkModule.form.addPhotos")}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])];
          event.target.value = "";
          if (files.length > 0) void add(files);
        }}
      />
      {photos.length < MAX_PHOTOS && (
        <button type="button" disabled={isUploading} onClick={() => picker.current?.click()} className={buttonClass("secondary", "self-start")}>
          <ImagePlus aria-hidden className="h-4 w-4" />
          {t(`networkModule.form.${isUploading ? "uploading" : "addPhotos"}`)}
        </button>
      )}
      {error && <p role="alert" className="text-sm font-medium text-red-700">{error}</p>}
      {photos.length > 0 && (
        <div>
          <label className="flex cursor-pointer items-start gap-3 py-2 text-sm leading-relaxed text-ink-700">
            <input type="checkbox" name="agreed" aria-invalid={agreedError ? true : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />
            {t("networkModule.form.agreed")}
          </label>
          {agreedError && <p role="alert" className="text-sm font-medium text-red-700">{agreedError}</p>}
        </div>
      )}
    </fieldset>
  );
}
