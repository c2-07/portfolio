export const SITE_URL = "https://goruavv.tech";
export const SITE_NAME = "Gourav (c2-07)";
export const DEFAULT_OG_IMAGE = "/og-image.png";

export const AUTHOR = {
  name: "Gourav",
  handle: "c2-07",
  alternateNames: ["c2-07", "GouraV", "gourav_cc"],
  email: "gouravjareda6006@gmail.com",
  location: "Jaipur, India",
  locality: "Jaipur",
  region: "Rajasthan",
  country: "IN",
  jobTitle: "Systems Programmer & Open Source Contributor",
  bio: "Systems programmer and open source contributor based in Jaipur, India, writing C, C++, Go, Python, and TypeScript with a focus on systems programming, CPU architecture, Linux, and networking.",
  github: "https://github.com/c2-07",
  twitter: "https://x.com/gourav_cc",
  twitterHandle: "@gourav_cc",
  linkedin: "https://www.linkedin.com/in/gouravjareda",
  discord: "https://discord.com/users/785844138859298827",
  resumePath: "/pdfs/resume.pdf",
  avatarUrl: "https://github.com/c2-07.png?size=256",
  knowsAbout: [
    "Systems Programming",
    "Computer Networking",
    "Operating Systems",
    "CPU Architecture",
    "Linux",
    "C",
    "C++",
    "Go",
    "Python",
    "TypeScript",
    "JavaScript",
    "Swift",
    "Astro",
    "React",
    "FastAPI",
    "Docker",
    "Nix",
    "Open Source Software",
  ],
} as const;

export function getBaseUrl(site?: URL): string {
  return (site?.toString() || SITE_URL).replace(/\/+$/, "");
}

export function buildCanonicalUrl(pathname: string, site?: URL): string {
  const base = getBaseUrl(site);
  const cleanPath = pathname === "/" ? "/" : pathname.replace(/\/+$/, "");
  return `${base}${cleanPath}`;
}

export function resolveAbsoluteUrl(pathOrUrl: string, site?: URL): string {
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  const base = getBaseUrl(site);
  const normalized = pathOrUrl.startsWith("/") ? pathOrUrl : `/${pathOrUrl}`;
  return `${base}${normalized}`;
}

export function buildPersonJsonLd(baseUrl = SITE_URL): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Person",
    "@id": `${baseUrl}/#person`,
    name: AUTHOR.name,
    alternateName: [...AUTHOR.alternateNames],
    url: baseUrl,
    image: AUTHOR.avatarUrl,
    email: `mailto:${AUTHOR.email}`,
    jobTitle: AUTHOR.jobTitle,
    description: AUTHOR.bio,
    homeLocation: {
      "@type": "Place",
      name: AUTHOR.location,
      address: {
        "@type": "PostalAddress",
        addressLocality: AUTHOR.locality,
        addressRegion: AUTHOR.region,
        addressCountry: AUTHOR.country,
      },
    },
    knowsAbout: [...AUTHOR.knowsAbout],
    sameAs: [
      AUTHOR.github,
      AUTHOR.twitter,
      AUTHOR.linkedin,
      AUTHOR.discord,
    ],
  };
}

export function buildWebSiteJsonLd(baseUrl = SITE_URL): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${baseUrl}/#website`,
    name: SITE_NAME,
    url: baseUrl,
    description: AUTHOR.bio,
    inLanguage: "en-US",
    author: { "@id": `${baseUrl}/#person` },
  };
}

export function buildBreadcrumbJsonLd(
  items: { label: string; href?: string }[],
  currentUrl: string,
  baseUrl = SITE_URL,
): Record<string, unknown> {
  const listItems = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Home",
      item: `${baseUrl}/`,
    },
    ...items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 2,
      name: item.label,
      item: item.href ? resolveAbsoluteUrl(item.href, new URL(baseUrl)) : currentUrl,
    })),
  ];

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: listItems,
  };
}
