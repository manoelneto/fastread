"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { articles, readingProgress } from "@/db/schema";
import { countWords } from "@/lib/rsvp";

export async function createArticle(formData: FormData) {
  const content = String(formData.get("content") ?? "").trim();
  const url = String(formData.get("url") ?? "").trim();
  const source = String(formData.get("source") ?? "").trim();
  let title = String(formData.get("title") ?? "").trim();

  if (!content) {
    throw new Error("Content is required");
  }

  if (!title) {
    title = content.split("\n")[0].slice(0, 120) || "Untitled";
  }

  const [row] = await db
    .insert(articles)
    .values({
      title,
      content,
      source: source || null,
      url: url || null,
      wordCount: countWords(content),
    })
    .returning({ id: articles.id });

  revalidatePath("/");
  redirect(`/read/${row.id}`);
}

export async function deleteArticle(id: string) {
  await db.delete(articles).where(eq(articles.id, id));
  revalidatePath("/");
}

export async function saveProgress(input: {
  articleId: string;
  wordIndex: number;
  wpm: number;
  chunkSize: number;
  completed: boolean;
}) {
  const completedAt = input.completed ? new Date() : null;

  await db
    .insert(readingProgress)
    .values({
      articleId: input.articleId,
      wordIndex: input.wordIndex,
      wpm: input.wpm,
      chunkSize: input.chunkSize,
      completedAt,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: readingProgress.articleId,
      set: {
        wordIndex: input.wordIndex,
        wpm: input.wpm,
        chunkSize: input.chunkSize,
        completedAt,
        updatedAt: new Date(),
      },
    });
}
