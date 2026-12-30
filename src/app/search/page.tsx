import { Suspense } from "react";
import { PageIntro } from "@/components/page-intro";
import { SearchRoute } from "@/components/search-route";
import { PageSkeleton } from "@/components/skeletons";
import { SITE_COPY } from "@/lib/site-copy";

const copy = SITE_COPY.pages.search;

export const metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

export default function SearchPage() {
  return (
    <>
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} />
      <Suspense fallback={<PageSkeleton />}>
        <SearchRoute />
      </Suspense>
    </>
  );
}
