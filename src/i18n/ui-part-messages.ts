import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

/** Names of the building blocks in `components/ui`, mostly for screen readers. */
const pt = {
  breadcrumb: "Caminho da página",
  more: "Mais",
  pagination: "Páginas",
  previous: "Anterior",
  previousPage: "Ir para a página anterior",
  next: "Próxima",
  nextPage: "Ir para a próxima página",
  morePages: "Mais páginas",
  previousSlide: "Item anterior",
  nextSlide: "Próximo item",
};

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    breadcrumb: "Breadcrumb",
    more: "More",
    pagination: "Pagination",
    previous: "Previous",
    previousPage: "Go to the previous page",
    next: "Next",
    nextPage: "Go to the next page",
    morePages: "More pages",
    previousSlide: "Previous slide",
    nextSlide: "Next slide",
  },
  es: {
    breadcrumb: "Ruta de la página",
    more: "Más",
    pagination: "Páginas",
    previous: "Anterior",
    previousPage: "Ir a la página anterior",
    next: "Siguiente",
    nextPage: "Ir a la página siguiente",
    morePages: "Más páginas",
    previousSlide: "Elemento anterior",
    nextSlide: "Elemento siguiente",
  },
};

export const uiPartMessages = (lang: Lang) => featureMessages(lang, messages);
