import type { Metadata } from "next";
import HomePageClient from "./HomePageClient";

export const metadata: Metadata = {
  title: "Nerdybles | Figuras y coleccionables",
  description:
    "Descubre figuras, personajes y objetos coleccionables en Nerdybles. Explora novedades, categorías y productos destacados.",
  alternates: {
    canonical: "/",
  },
};

export default function HomePage() {
  return <HomePageClient />;
}
