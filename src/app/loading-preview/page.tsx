import type { Metadata } from "next";
import { LoadingPreview } from "./loading-preview";

export const metadata: Metadata = {
  title: "CineBox loading screen",
  description: "Preview of the CineBox loading screen.",
};

export default function LoadingPreviewPage() {
  return <LoadingPreview />;
}
