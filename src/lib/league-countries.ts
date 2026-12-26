/** Countries of the featured leagues, whose labels are written in Portuguese. */
const COUNTRIES: Record<"en" | "es", Record<string, string>> = {
  en: {
    Brasil: "Brazil",
    Inglaterra: "England",
    Espanha: "Spain",
    Itália: "Italy",
    Alemanha: "Germany",
    França: "France",
    Holanda: "Netherlands",
    "Estados Unidos": "United States",
    México: "Mexico",
  },
  es: {
    Espanha: "España",
    Itália: "Italia",
    Alemanha: "Alemania",
    França: "Francia",
    Holanda: "Países Bajos",
  },
};

/** A name that is the same in the other language has no entry. */
export const countryIn = (country: string, language: "pt" | "en" | "es") =>
  language === "pt" ? country : (COUNTRIES[language][country] ?? country);
