import Link from "next/link";

export default function NotFound() {
  return (
    <main id="main" className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-5">
      <div className="surface px-5 py-6">
        <p className="text-[13px] font-semibold text-accent">搭子日程</p>
        <h1 className="page-title mt-2">页面不存在</h1>
        <p className="mt-2 text-[15px] leading-6 text-muted">这个地址没有对应的搭子组或页面。</p>
        <Link href="/" className="back-link mt-5">
          回到首页
        </Link>
      </div>
    </main>
  );
}
