/** Paragraphs separated by blank lines; lines starting with "- " become a list. */
export function RichText({ text }: { text: string }) {
  return (
    <div className="flex flex-col gap-4 text-base leading-relaxed text-pretty text-ink-600">
      {text.split("\n\n").map((block) =>
        block.startsWith("- ") ? (
          <ul key={block} className="flex list-disc flex-col gap-2 pl-5 marker:text-ink-400">
            {block.split("\n").map((line) => <li key={line} className="pl-1">{line.slice(2)}</li>)}
          </ul>
        ) : (
          <p key={block}>{block}</p>
        ),
      )}
    </div>
  );
}
