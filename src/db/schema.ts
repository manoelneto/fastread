import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const articles = pgTable(
  "articles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    title: text("title").notNull(),
    source: text("source"),
    url: text("url"),
    content: text("content").notNull(),
    wordCount: integer("word_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("articles_created_at_idx").on(t.createdAt)],
);

export const readingProgress = pgTable("reading_progress", {
  articleId: uuid("article_id")
    .primaryKey()
    .references(() => articles.id, { onDelete: "cascade" }),
  wordIndex: integer("word_index").notNull().default(0),
  wpm: integer("wpm").notNull().default(400),
  chunkSize: integer("chunk_size").notNull().default(1),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type Article = typeof articles.$inferSelect;
export type ReadingProgress = typeof readingProgress.$inferSelect;
