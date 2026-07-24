import { notFound } from "next/navigation";
import { RsvpReader } from "@/components/rsvp-reader";
import { getArticle } from "@/lib/articles";

export default async function ReadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const row = await getArticle(id);

  if (!row) notFound();

  return (
    <RsvpReader
      articleId={row.article.id}
      title={row.article.title}
      content={row.article.content}
      initialWordIndex={row.progress?.wordIndex ?? 0}
      initialWpm={row.progress?.wpm ?? 400}
      initialChunkSize={row.progress?.chunkSize ?? 1}
    />
  );
}
