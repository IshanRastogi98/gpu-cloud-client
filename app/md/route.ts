import fs from "node:fs/promises";
import path from "node:path";

const LLMS_TXT_PATH = path.join(process.cwd(), "public", "llms.txt");

export async function GET(): Promise<Response> {
  // Reuse public/llms.txt as the single source of truth so Markdown output stays in sync
  const markdown = await fs.readFile(LLMS_TXT_PATH, "utf8");

  return new Response(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      Vary: "Accept",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
