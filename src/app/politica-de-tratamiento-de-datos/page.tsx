import type { Metadata } from "next";
import PrivacyPolicyPage from "../../components/PrivacyPolicyPage";

export const metadata: Metadata = {
  title: "Política de Tratamiento de Datos | Nerdybles",
  description:
    "Consulta cómo Nerdybles recopila, utiliza y protege los datos personales, y cómo ejercer tus derechos.",
  alternates: { canonical: "/politica-de-tratamiento-de-datos" },
};

export default function PrivacyPolicyRoute() {
  return <PrivacyPolicyPage />;
}
