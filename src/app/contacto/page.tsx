import type { Metadata } from "next";
import Contact from "../../legacy-pages/Contact";

export const metadata: Metadata = {
  title: "Contacto | Nerdybles",
  description:
    "Comunícate con Nerdybles para resolver dudas sobre coleccionables, disponibilidad, compras y pedidos.",
  alternates: {
    canonical: "/contacto",
  },
};

export default function ContactPage() {
  return <Contact />;
}
