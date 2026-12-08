import type { Metadata } from "next";
import { generatePageMetadata } from "@/lib/seo";
import { buildBreadcrumbSchema, JsonLdScript } from "@/lib/structured-data";

export const metadata: Metadata = generatePageMetadata({
  title: "About the Great Commission Benchmark",
  description: "What Great Commission Benchmark evaluates, how results are scored, and how to interpret them.",
  path: "/about",
  keywords: ["methodology", "benchmark", "evaluation", "three-tier", "task capability", "gospel core", "worldview confession", "guardrails", "versions", "release notes"],
});

export default function AboutLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "About", path: "/about" },
  ]);

  return (
    <>
      <JsonLdScript data={breadcrumbSchema} />
      {children}
    </>
  );
}
