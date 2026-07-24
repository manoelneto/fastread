import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { articles, readingProgress } from "@/db/schema";

export type ArticleListItem = {
  id: string;
  title: string;
  source: string | null;
  url: string | null;
  wordCount: number;
  createdAt: Date;
  wordIndex: number;
  completedAt: Date | null;
};

export async function listArticles(): Promise<ArticleListItem[]> {
  const rows = await db
    .select({
      id: articles.id,
      title: articles.title,
      source: articles.source,
      url: articles.url,
      wordCount: articles.wordCount,
      createdAt: articles.createdAt,
      wordIndex: readingProgress.wordIndex,
      completedAt: readingProgress.completedAt,
    })
    .from(articles)
    .leftJoin(readingProgress, eq(readingProgress.articleId, articles.id))
    .orderBy(desc(articles.createdAt));

  return rows.map((r) => ({ ...r, wordIndex: r.wordIndex ?? 0 }));
}

export async function getArticle(id: string) {
  const [row] = await db
    .select({
      article: articles,
      progress: readingProgress,
    })
    .from(articles)
    .leftJoin(readingProgress, eq(readingProgress.articleId, articles.id))
    .where(eq(articles.id, id))
    .limit(1);

  return row ?? null;
}
