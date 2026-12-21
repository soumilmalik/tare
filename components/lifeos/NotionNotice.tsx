import { notionHealth } from "@/lib/lifeos/notion";

const TEXT = {
  "no-token": ["Notion isn’t connected yet.", "Tasks, Money and Ideas stay empty until NOTION_TOKEN is added in Vercel and the site is redeployed."],
  "bad-token": ["Notion turned the key down.", "The NOTION_TOKEN in Vercel isn’t valid. Copy the secret from the Life OS integration again and redeploy."],
  "not-shared": ["Notion can’t see your Life page.", "Open the Life page in Notion, then ••• → Connections → add Life OS."],
  error: ["Notion didn’t answer just now.", "Tasks, Money and Ideas will come back on the next refresh."],
} as const;

/** One line at the top of every Life OS page when Notion data can't load, saying why. */
export async function NotionNotice() {
  const h = await notionHealth();
  if (h === "ok") return null;
  const [title, body] = TEXT[h];
  return (
    <div className="notice" role="status">
      <b>{title}</b> {body}
    </div>
  );
}
