import { PageSkeleton } from "@/components/skeletons";

export default function RootLoading() {
  return (
    <div className="container" aria-busy="true" aria-label="Loading page">
      <PageSkeleton />
    </div>
  );
}
