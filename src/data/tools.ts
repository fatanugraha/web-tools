export type Tool = {
  slug: string;
  title: string;
  navLabel: string;
  path: string;
  category: string;
  section: string;
  accent: "teal" | "amber" | "blue";
  metaDescription: string;
};

export const tools: Tool[] = [
  {
    slug: "json",
    title: "JSON Formatter",
    navLabel: "formatter",
    path: "/web-tools/json/",
    category: "Text",
    section: "JSON",
    accent: "teal",
    metaDescription: "Format, minify, and validate JSON locally in the browser."
  }
];

export function getTool(slug: string) {
  return tools.find((tool) => tool.slug === slug);
}
