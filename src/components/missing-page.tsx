import { EmptyState } from "@/components/empty-state";
import { SubHeader } from "@/components/page-header";

export function MissingPage({ title, body, back }: { title: string; body: string; back: string }) {
  return (
    <main id="main">
      <SubHeader title="" back={back} />
      <EmptyState title={title} body={body} href={back} action="返回" />
    </main>
  );
}
