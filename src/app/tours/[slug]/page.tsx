import { notFound } from "next/navigation";
import { getTours, getTourBySlug } from "@/data/tours";
import type { Metadata } from "next";
import TourDetailContent from "./TourDetailContent";

export const revalidate = 60;

const BASE_URL = "https://www.rainforestexperiencescr.com";

export async function generateStaticParams() {
  const tours = await getTours();
  return tours.map((tour) => ({ slug: tour.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tour = await getTourBySlug(slug);
  if (!tour) return { title: "Tour Not Found" };
  const url = `${BASE_URL}/tours/${tour.slug}`;
  return {
    title: `${tour.title} — Personalized Tour with Gabriel in La Fortuna`,
    description: `${tour.description} Led by Gabriel, certified naturalist guide in La Fortuna, Costa Rica.`,
    openGraph: {
      title: `${tour.title} — Personalized Tour with Gabriel in La Fortuna`,
      description: tour.description,
      url,
      images: [{ url: tour.image, alt: tour.title }],
      type: "website",
      siteName: "Rain Forest Experiences CR",
    },
    alternates: {
      canonical: url,
      languages: {
        "en-US": url,
        "es-CR": url,
        "x-default": url,
      },
    },
  };
}

function TourJsonLd({ tour }: { tour: { slug: string; title: string; description: string; price: number; duration: string; image: string; highlights: string[]; difficulty: string; startTimes: string[] } }) {
  const schema = {
    "@context": "https://schema.org",
    "@type": "TouristTrip",
    name: tour.title,
    description: tour.description,
    url: `${BASE_URL}/tours/${tour.slug}`,
    image: tour.image,
    touristType: "Nature lovers",
    offers: {
      "@type": "Offer",
      price: tour.price,
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    provider: {
      "@type": "TouristAttraction",
      name: "Rain Forest Experiences CR",
      address: {
        "@type": "PostalAddress",
        addressLocality: "La Fortuna de San Carlos",
        addressRegion: "Alajuela",
        addressCountry: "CR",
      },
    },
    itinerary: {
      "@type": "ItemList",
      name: "Tour Highlights",
      itemListElement: tour.highlights.map((h, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: h,
      })),
    },
    // No aggregateRating here: the business rating is already declared once,
    // site-wide, in JsonLd.tsx. Repeating it on the tour made Google report
    // "Review has multiple aggregate ratings" for these pages.
  };

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
    />
  );
}

export default async function TourPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tour = await getTourBySlug(slug);
  if (!tour) notFound();

  const allTours = await getTours();
  const otherTours = allTours.filter((t) => t.slug !== tour.slug).slice(0, 3);

  return (
    <>
      <TourJsonLd tour={tour} />
      <TourDetailContent tour={tour} otherTours={otherTours} />
    </>
  );
}
