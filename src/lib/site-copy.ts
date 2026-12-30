export interface PageCopy {
  metaTitle: string;
  metaDescription: string;
  eyebrow: string;
  title: string;
}

export interface SiteCopy {
  title: string;
  description: string;
  headline: [string, string];
  footer: string;
  pages: {
    movies: PageCopy;
    tv: PageCopy;
    animation: PageCopy;
    catalogue: PageCopy;
    search: PageCopy;
    myList: PageCopy;
  };
}

export const SITE_COPY: SiteCopy = {
  title: "CineBox Gallery — Watch what catches you.",
  description: "Films, series and animation in the CineBox gallery.",
  headline: ["Watch what", "catches you."],
  footer: "Films, series and animation in one gallery.",
  pages: {
    movies: {
      metaTitle: "Movies — CineBox Gallery",
      metaDescription: "Films in the CineBox gallery — watch what catches you.",
      eyebrow: "The film gallery",
      title: "Films worth stopping for.",
    },
    tv: {
      metaTitle: "TV — CineBox Gallery",
      metaDescription: "Browse television series, open a season and move straight into the next episode.",
      eyebrow: "The television gallery",
      title: "Long-form worlds worth settling into.",
    },
    animation: {
      metaTitle: "Animation — CineBox Gallery",
      metaDescription: "Animated films and series in the CineBox gallery.",
      eyebrow: "The animation gallery",
      title: "Animation, in full colour.",
    },
    catalogue: {
      metaTitle: "Catalog — CineBox Gallery",
      metaDescription: "Browse every film, series and animated title in the CineBox gallery.",
      eyebrow: "Just updated",
      title: "Everything new, on one wall.",
    },
    search: {
      metaTitle: "Search — CineBox Gallery",
      metaDescription: "Search films, series and animation across the CineBox gallery.",
      eyebrow: "Search the gallery",
      title: "Find it by name.",
    },
    myList: {
      metaTitle: "My List — CineBox Gallery",
      metaDescription: "Titles you have saved for later on this device.",
      eyebrow: "Your shelf",
      title: "Saved for the next movie night.",
    },
  },
};
