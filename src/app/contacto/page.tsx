import type { Metadata } from "next";
import ContactPage from "../../components/ContactPage";

export const metadata: Metadata = {
  title: "Contacto | Nerdybles",
  description:
    "Comunícate con Nerdybles para resolver dudas sobre coleccionables, disponibilidad, compras y pedidos.",
  alternates: { canonical: "/contacto" },
};

export default function ContactRoute() {
  return <ContactPage />;
}
