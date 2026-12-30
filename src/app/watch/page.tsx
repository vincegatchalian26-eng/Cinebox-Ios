import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeletons";
import { WatchRoute } from "@/components/watch-route";

export const metadata = {
  title: "Watch — CineBox Gallery",
  description: "The CineBox white-and-red HLS player.",
};

export default function WatchPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <WatchRoute />
    </Suspense>
  );
}
