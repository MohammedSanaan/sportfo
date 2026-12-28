"use client";

import { useRef, useState } from "react";
import { LoaderCircle } from "lucide-react";
import { FieldShell } from "@/components/ui/FieldShell";
import { Select } from "@/components/ui/Select";
import { ActionForm, SubmitButton } from "@/components/workspace/ActionForm";
import { Panel } from "@/components/workspace/Panel";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatDate, todayInIndia } from "@/lib/format-date";
import { checkRosterAction, importRosterAction } from "../actions";
import { decodeRoster, MAX_ROSTER_BYTES, parseRoster, type RosterRow } from "../roster";

interface RosterImportProps { orgId: string; orgSlug: string; cohorts: Array<{ value: string; label: string }>; defaultCohort?: string }
type Preview = { rows: RosterRow[]; importedBefore: string | null };

const SHOWN = 25;

export function RosterImport({ orgId, orgSlug, cohorts, defaultCohort }: RosterImportProps) {
  const { t, locale } = useTranslation();
  const [cohortId, setCohortId] = useState(defaultCohort ?? (cohorts.length === 1 ? cohorts[0].value : ""));
  const [file, setFile] = useState<File>();
  const [preview, setPreview] = useState<Preview>();
  const [problem, setProblem] = useState<string>();
  const [isChecking, setChecking] = useState(false);
  const latest = useRef(0);

  // Parsed here first so obvious mistakes show at once and never leave the
  // device; the server then parses the same file again and adds duplicates.
  const check = async (nextFile: File | undefined, nextCohort: string) => {
    const run = ++latest.current;
    setPreview(undefined);
    setProblem(undefined);
    if (!nextFile) return;
    const fail = (key: string, columns: string[] = []) => setProblem(t(`institutionModule.fileProblems.${key}`, { columns: columns.join(", ") }));
    if (!/\.csv$/i.test(nextFile.name)) return fail("type");
    if (nextFile.size > MAX_ROSTER_BYTES) return fail("size");
    const content = decodeRoster(await nextFile.arrayBuffer());
    if (content === null) return fail("encoding");
    const parsed = parseRoster(content, todayInIndia());
    if (!parsed.ok) return fail(parsed.error, parsed.columns);
    if (!nextCohort) return;
    setChecking(true);
    try {
      const data = new FormData();
      data.set("file", nextFile);
      data.set("orgId", orgId);
      data.set("cohortId", nextCohort);
      const result = await checkRosterAction(data);
      if (run !== latest.current) return;
      if (!result.ok) return setProblem(result.message);
      const existing = new Set(result.existingRows);
      setPreview({ importedBefore: result.importedBefore, rows: parsed.rows.map((row) => (existing.has(row.row) ? { ...row, problems: [...row.problems, "duplicate_existing"] } : row)) });
    } catch (error) {
      console.error("Roster check failed:", error);
      if (run === latest.current) setProblem(t("institutionModule.loadError"));
    } finally {
      if (run === latest.current) setChecking(false);
    }
  };

  const ready = preview?.rows.filter((row) => row.problems.length === 0) ?? [];
  const skipped = preview?.rows.filter((row) => row.problems.length > 0) ?? [];

  return (
    <ActionForm action={importRosterAction} className="flex flex-col gap-6">
      <input type="hidden" name="orgId" value={orgId} />
      <input type="hidden" name="orgSlug" value={orgSlug} />
      <Panel>
        <div className="grid gap-5 sm:grid-cols-2">
          <Select id="import-cohort" name="cohortId" required value={cohortId} label={t("institutionModule.import.cohort")} placeholder={t("institutionModule.import.chooseCohort")} options={cohorts}
            onChange={(event) => { setCohortId(event.target.value); void check(file, event.target.value); }} />
          <FieldShell label={t("institutionModule.import.file")} htmlFor="import-file" error={problem}>
            <input id="import-file" name="file" type="file" accept=".csv,text/csv" required aria-describedby="import-file-hint"
              onChange={(event) => { const next = event.target.files?.[0]; setFile(next); void check(next, cohortId); }}
              className="block w-full rounded-xl border border-border-default bg-surface text-sm text-ink-600 file:mr-4 file:min-h-12 file:cursor-pointer file:border-0 file:bg-surface-muted file:px-4 file:text-sm file:font-semibold file:text-ink-800" />
            <p id="import-file-hint" className="text-xs text-ink-500">{t("institutionModule.import.fileHint")}</p>
          </FieldShell>
        </div>
        <p role="status" className="mt-4 flex min-h-5 items-center gap-2 text-sm text-ink-700">
          {isChecking && <><LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />{t("institutionModule.import.checking")}</>}
          {preview && <span className="font-medium">{t("institutionModule.import.ready", { count: ready.length })}{skipped.length > 0 && `, ${t("institutionModule.import.skipped", { count: skipped.length })}`}</span>}
          {file && !cohortId && !problem && t("institutionModule.import.chooseCohort")}
        </p>
        {preview?.importedBefore && <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t("institutionModule.import.sameFile", { date: formatDate(preview.importedBefore, locale) })}</p>}
      </Panel>
      {skipped.length > 0 && (
        <Panel title={t("institutionModule.import.problemsTitle")} description={t("institutionModule.import.problemsDescription")}>
          <ul className="max-h-112 divide-y divide-border-default overflow-y-auto" tabIndex={0} aria-label={t("institutionModule.import.problemsTitle")}>
            {skipped.map((row) => (
              <li key={row.row} className="grid gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[5rem_12rem_1fr]">
                <span className="text-ink-500 tabular-nums">{t("institutionModule.import.row", { row: row.row })}</span>
                <span className="font-medium break-words text-ink-900">{row.record.full_name || t("institutionModule.import.noName")}</span>
                <span className="text-red-700">{row.problems.map((code) => t(`institutionModule.problems.${code}`)).join(". ")}</span>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {ready.length > 0 && (
        <Panel title={t("institutionModule.import.readyTitle")}>
          <ul className="divide-y divide-border-default">
            {ready.slice(0, SHOWN).map((row) => (
              <li key={row.row} className="grid gap-x-4 gap-y-1 py-3 text-sm sm:grid-cols-[5rem_12rem_1fr]">
                <span className="text-ink-500 tabular-nums">{t("institutionModule.import.row", { row: row.row })}</span>
                <span className="font-medium break-words text-ink-900">{row.record.full_name}</span>
                <span className="text-ink-600">{[formatDate(row.record.date_of_birth, locale), row.record.sport, row.record.roll_number && t("institutionModule.members.roll", { number: row.record.roll_number })].filter(Boolean).join(", ")}</span>
              </li>
            ))}
          </ul>
          {ready.length > SHOWN && <p className="mt-3 text-sm text-ink-500">{t("institutionModule.import.more", { count: ready.length - SHOWN })}</p>}
        </Panel>
      )}
      {preview && (ready.length > 0
        ? <SubmitButton className="self-start">{ready.length === 1 ? t("institutionModule.import.confirmOne") : t("institutionModule.import.confirm", { count: ready.length })}</SubmitButton>
        : <p className="text-sm font-medium text-ink-700">{t("institutionModule.import.nothing")}</p>)}
    </ActionForm>
  );
}
