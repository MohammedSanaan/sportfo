"use client";

import { useState } from "react";
import { ExternalLink, Play } from "lucide-react";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { buttonClass } from "@/components/workspace/button-class";
import { addObservationAction, deleteObservationAction } from "../actions";
import { useTalentStrings } from "../use-talent-strings";
import { embedUrl, formatTimestamp, parseVideoUrl } from "../video-url";

export interface VideoObservation { id: string; atSeconds: number; note: string; author: string; mine: boolean }

// Nothing is requested from the video host until the viewer presses play,
// so opening the page never reveals them to it.
export function VideoPlayer({ videoId, url, title, observations }: { videoId: string; url: string; title: string; observations: VideoObservation[] }) {
  const { m } = useTalentStrings();
  const [start, setStart] = useState<number | null>(null);
  const video = parseVideoUrl(url);
  if (!video) return <p className="text-sm text-ink-500">{m("video.unsupported")}</p>;
  const host = m(`video.hosts.${video.provider}`);
  const player = embedUrl(video, start ?? 0);
  return (
    <div className="flex flex-col gap-7">
      <div>
        {player && (
        <div className="aspect-video w-full overflow-hidden rounded-2xl bg-navy-900">
          {start === null ? (
            <button type="button" onClick={() => setStart(0)} className="flex h-full w-full flex-col items-center justify-center gap-3 px-6 text-center text-white focus-visible:ring-4 focus-visible:ring-brand-400 focus-visible:outline-none focus-visible:ring-inset">
              <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white text-ink-900"><Play aria-hidden className="ml-0.5 h-6 w-6 fill-current" /></span>
              <span className="text-base font-semibold">{m("video.play", { host })}</span>
              <span className="max-w-sm text-sm text-slate-300">{m("video.playHint", { host })}</span>
            </button>
          ) : (
            <iframe key={start} src={player} title={title} className="h-full w-full" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation allow-popups" />
          )}
        </div>
        )}
        <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClass(player ? "quiet" : "secondary", player ? "mt-2 -ml-3 px-3" : undefined)}><ExternalLink aria-hidden className="h-4 w-4" />{m("video.openOn", { host })}</a>
      </div>

      <section>
        <h2 className="text-lg font-semibold tracking-tight text-ink-900">{m("video.observations")}</h2>
        <p className="mt-1 text-sm leading-relaxed text-ink-500">{m("video.observationsHint")}</p>
        {observations.length > 0 && (
          <ul className="mt-4 divide-y divide-border-default border-y border-border-default">
            {observations.map((item) => (
              <li key={item.id} className="flex items-start gap-3 py-3">
                {player ? (
                  <button type="button" onClick={() => setStart(item.atSeconds)} aria-label={m("video.playFrom", { time: formatTimestamp(item.atSeconds) })} className={buttonClass("quiet", "-ml-3 shrink-0 px-3 tabular-nums")}>{formatTimestamp(item.atSeconds)}</button>
                ) : <span className="flex min-h-11 shrink-0 items-center text-sm font-semibold text-ink-700 tabular-nums">{formatTimestamp(item.atSeconds)}</span>}
                <div className="min-w-0 flex-1 py-2.5">
                  <p className="text-[15px] leading-relaxed break-words text-ink-800">{item.note}</p>
                  <p className="mt-0.5 text-sm text-ink-500">{item.author}</p>
                </div>
                {item.mine && (
                  <ActionForm action={deleteObservationAction} confirm={m("video.deleteObservationConfirm")}>
                    <input type="hidden" name="observationId" value={item.id} />
                    <SubmitButton variant="quiet" className="px-3">{m("video.remove")}</SubmitButton>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
        <ActionForm action={addObservationAction} resetOnSuccess className="mt-6 flex flex-col gap-4">
          {(errors) => (
            <>
              <input type="hidden" name="videoId" value={videoId} />
              <div className="grid items-start gap-4 sm:grid-cols-[9rem_1fr]">
                <Input id="observation-at" name="at" required placeholder="1:15" label={m("video.at")} error={errors.at} />
                <Textarea id="observation-note" name="note" required minLength={3} maxLength={1000} rows={2} label={m("video.note")} error={errors.note} />
              </div>
              <SubmitButton variant="secondary" className="self-start">{m("video.addObservation")}</SubmitButton>
            </>
          )}
        </ActionForm>
      </section>
    </div>
  );
}
