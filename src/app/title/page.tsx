import { Suspense } from "react";
import { PageSkeleton } from "@/components/skeletons";
import { TitleRoute } from "@/components/title-route";

export const metadata = {
  title: "Title — CineBox Gallery",
  description: "Title details, cast, episodes and playback from the CineBox gallery.",
};

export default function TitlePage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <TitleRoute />
    </Suspense>
  );
}
