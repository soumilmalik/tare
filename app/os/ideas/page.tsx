import { Ideas } from "@/components/lifeos/Ideas";
import { loadIdeas, type Idea } from "@/lib/lifeos/notion";

export const dynamic = "force-dynamic";

export default async function IdeasPage() {
  let ideas: Idea[] | null = null;
  let error = "";
  try {
    ideas = await loadIdeas();
  } catch (e) {
    error = (e as Error).message;
  }
  if (!ideas) {
    return (
      <section className="card">
        <h2>Ideas</h2>
        <p className="sub">Couldn’t read the Notion Ideas database: {error}. Connect it to your Notion integration.</p>
      </section>
    );
  }
  return <Ideas initial={ideas} />;
}
