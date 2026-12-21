import { Ideas } from "@/components/Ideas";
import { loadIdeas } from "@/lib/notion";

export const dynamic = "force-dynamic";

export default async function IdeasPage() {
  try {
    const ideas = await loadIdeas();
    return <Ideas initial={ideas} />;
  } catch (e) {
    return (
      <section className="card">
        <h2>Ideas</h2>
        <p className="sub">Couldn’t read the Notion Ideas database: {(e as Error).message}. Connect it to your Notion integration.</p>
      </section>
    );
  }
}
