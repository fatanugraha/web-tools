export type Tool = {
  slug: string;
  title: string;
  path: string;
  category: string;
  accent: "teal" | "amber" | "blue";
  metaDescription: string;
};

export const tools: Tool[] = [
  {
    slug: "json",
    title: "JSON Formatter",
    path: "/tools/json/",
    category: "Text",
    accent: "teal",
    metaDescription: "Format, minify, and validate JSON locally in the browser."
  },
  {
    slug: "stock-average",
    title: "Stock Average Price",
    path: "/tools/stock-average/",
    category: "Finance",
    accent: "blue",
    metaDescription: "Calculate weighted stock buy average price locally in the browser."
  }
];

export function getTool(slug: string) {
  return tools.find((tool) => tool.slug === slug);
}
