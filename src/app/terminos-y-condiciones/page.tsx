import type { Metadata } from "next";
import TermsAndConditions from "../../../legacy-pages/TermsAndConditions";

export const metadata: Metadata = {
  title: "Términos y Condiciones de Compra | Nerdybles",
  description:
    "Conoce las condiciones de compra, pagos, envíos, devoluciones y garantías de Nerdybles.",
  alternates: {
    canonical: "/terminos-y-condiciones",
  },
};

export default function TermsAndConditionsPage() {
  return <TermsAndConditions />;
}
