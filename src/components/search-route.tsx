"use client";

import { useSearchParams } from "next/navigation";
import { SearchView } from "./search-view";

export function SearchRoute() {
  const searchParams = useSearchParams();
  const initialQuery = (searchParams.get("q") || "").trim().slice(0, 100);
  return <SearchView initialQuery={initialQuery} />;
}
