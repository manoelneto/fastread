import Link from "next/link";
import { Trash2 } from "lucide-react";
import { createArticle, deleteArticle } from "@/app/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardAction,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { listArticles } from "@/lib/articles";

export const dynamic = "force-dynamic";

export default async function Home() {
  const items = await listArticles();

  return (
    <main className="mx-auto w-full max-w-3xl space-y-10 px-4 py-10">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">fastread</h1>
        <p className="text-sm text-muted-foreground">
          Paste news, read it one word at a time at the speed you choose.
        </p>
      </div>

      <form action={createArticle} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              name="title"
              placeholder="Optional — first line is used"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="source">Source</Label>
            <Input id="source" name="source" placeholder="e.g. Reuters" />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="url">URL</Label>
          <Input id="url" name="url" type="url" placeholder="https://…" />
        </div>
        <div className="space-y-2">
          <Label htmlFor="content">Article text</Label>
          <Textarea
            id="content"
            name="content"
            required
            rows={10}
            placeholder="Paste the article here. Blank lines separate paragraphs."
          />
        </div>
        <Button type="submit">Add &amp; read</Button>
      </form>

      <section className="space-y-3">
        <h2 className="text-sm font-medium text-muted-foreground">
          Library ({items.length})
        </h2>

        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing here yet — paste something above.
          </p>
        ) : (
          <ul className="space-y-3">
            {items.map((item) => {
              const pct = item.wordCount
                ? Math.round((item.wordIndex / item.wordCount) * 100)
                : 0;
              return (
                <li key={item.id}>
                  <Card>
                    <CardHeader>
                      <CardTitle className="truncate">
                        <Link
                          href={`/read/${item.id}`}
                          className="hover:underline"
                        >
                          {item.title}
                        </Link>
                      </CardTitle>
                      <CardDescription className="flex flex-wrap items-center gap-2">
                        {item.source && <span>{item.source}</span>}
                        <span>{item.wordCount} words</span>
                        {item.completedAt ? (
                          <Badge variant="secondary">read</Badge>
                        ) : item.wordIndex > 0 ? (
                          <Badge variant="outline">{pct}%</Badge>
                        ) : null}
                      </CardDescription>
                      <CardAction>
                        <form
                          action={async () => {
                            "use server";
                            await deleteArticle(item.id);
                          }}
                        >
                          <Button
                            type="submit"
                            variant="ghost"
                            size="icon"
                            aria-label="Delete article"
                          >
                            <Trash2 />
                          </Button>
                        </form>
                      </CardAction>
                    </CardHeader>
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
