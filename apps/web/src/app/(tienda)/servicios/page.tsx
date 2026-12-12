import type { Metadata } from "next";

import { ServicesScreen } from "@/features/services";

export const metadata: Metadata = {
  title: "Servicios especiales",
  description:
    "Diseño de espacios, personalización, garantía y equipamiento para jardines y colegios.",
  alternates: { canonical: "/servicios" },
};

export default function Page() {
  return <ServicesScreen />;
}
