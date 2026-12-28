const EMPLOYMENT: Record<string, string> = {
  full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", internship: "INTERN", volunteer: "VOLUNTEER",
};
const UNIT: Record<string, string> = { month: "MONTH", year: "YEAR", day: "DAY" };

interface JobLike {
  title: string; description: string | null; requirements: string | null; published_at: string | null; deadline: string | null; employment_type: string | null;
  mode: string; venue: string | null; city: string | null; state: string | null; method: string;
  salary_min: number | null; salary_max: number | null; salary_period: string | null;
}

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** schema.org JobPosting, serialised so it is safe inside a <script> tag. */
export function jobPostingJsonLd(job: JobLike, org: { name: string; website: string | null }): string {
  const html = [job.description, job.requirements].filter((part): part is string => Boolean(part))
    .map((part) => `<p>${escapeHtml(part).replace(/\n/g, "<br>")}</p>`).join("");
  const unit = job.salary_period ? UNIT[job.salary_period] : undefined;
  const hasPay = unit && (job.salary_min !== null || job.salary_max !== null);
  const data = {
    "@context": "https://schema.org",
    "@type": "JobPosting",
    title: job.title,
    description: html,
    datePosted: job.published_at?.slice(0, 10),
    validThrough: job.deadline ? `${job.deadline}T23:59:59+05:30` : undefined,
    employmentType: job.employment_type ? EMPLOYMENT[job.employment_type] : undefined,
    hiringOrganization: { "@type": "Organization", name: org.name, sameAs: org.website ?? undefined },
    jobLocation: job.city ? {
      "@type": "Place",
      address: { "@type": "PostalAddress", streetAddress: job.venue ?? undefined, addressLocality: job.city, addressRegion: job.state ?? undefined, addressCountry: "IN" },
    } : undefined,
    ...(job.mode === "online" ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: { "@type": "Country", name: "India" } } : {}),
    baseSalary: hasPay ? {
      "@type": "MonetaryAmount", currency: "INR",
      value: { "@type": "QuantitativeValue", minValue: job.salary_min ?? undefined, maxValue: job.salary_max ?? undefined, unitText: unit },
    } : undefined,
    directApply: job.method === "in_app",
  };
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
