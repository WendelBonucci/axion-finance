import { description, site } from "@/config/site";
import Access from "@/features/auth/Access";

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "WebSite", name: "Axion Finance", alternateName: "Axion", url: site.href, inLanguage: "pt-BR" },
    {
      "@type": "WebApplication",
      name: "Axion Finance",
      url: site.href,
      description,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      inLanguage: ["pt-BR", "en", "es"],
      author: { "@type": "Person", name: "Wendell Bonucci" },
      image: new URL("/axion-social", site).href,
    },
  ],
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json">{JSON.stringify(schema).replace(/</g, "\\u003c")}</script>
      <Access />
    </>
  );
}
