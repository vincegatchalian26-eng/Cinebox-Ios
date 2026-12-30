import { MyListView } from "@/components/my-list-view";
import { PageIntro } from "@/components/page-intro";
import { SITE_COPY } from "@/lib/site-copy";

const copy = SITE_COPY.pages.myList;

export const metadata = {
  title: copy.metaTitle,
  description: copy.metaDescription,
};

export default function MyListPage() {
  return (
    <>
      <PageIntro eyebrow={copy.eyebrow} title={copy.title} />
      <MyListView />
    </>
  );
}
