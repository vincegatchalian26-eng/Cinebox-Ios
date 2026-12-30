import { CatalogueView } from "@/components/catalogue-view";
import { PageIntro } from "@/components/page-intro";
import { SITE_COPY } from "@/lib/site-copy";

const copy = SITE_COPY.pages.animation;

export const metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

export default function AnimationPage() {
  return (
    <>
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} />
      <CatalogueView kind="animation" />
    </>
  );
}
