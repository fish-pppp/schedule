import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <main id="main" className="grid min-h-dvh place-items-center">
      <EmptyState title="页面不存在" body="这个地址没有对应的搭子组或页面。" href="/" action="回到首页" />
    </main>
  );
}
