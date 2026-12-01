import { publicData } from "@/lib/data";
import { Feed } from "@/components/feed";
import { Suspense } from "react";
import { PageSkeleton } from "@/components/page-skeleton";
export default function Home() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <HomeFeed />
    </Suspense>
  );
}

async function HomeFeed() {
  const data = await publicData();
  return <Feed {...data} />;
}
