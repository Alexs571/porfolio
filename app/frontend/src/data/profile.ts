/**
 * Datos del perfil. Edita este archivo para actualizar nombre, enlaces y textos.
 */

export interface Profile {
  readonly name: string;
  readonly role: string;
  readonly location: string;
  readonly tagline: string;
  readonly intro: string;
  readonly availability: string;
  /** Retrato optimizado: public/alexis-da-silva-{96,192}.{avif,webp} (ver `npm run optimize:assets`). */
  readonly avatar: { readonly base: string; readonly alt: string };
  readonly cv: { readonly href: string; readonly fileName: string };
  readonly links: {
    readonly github: string;
    readonly linkedin: string;
    readonly email: string;
  };
  readonly about: readonly string[];
  readonly facts: readonly { readonly title: string; readonly text: string }[];
}

/** Perfil de GitHub (real). */
export const GITHUB_URL = "https://github.com/Alexs571";
/** Perfil de LinkedIn (real, sin parámetros de tracking). */
export const LINKEDIN_URL = "https://www.linkedin.com/in/alexis-da-silva-b63aa5430/";
/** Email de contacto (real). */
export const EMAIL = "alexisdswork@gmail.com";

/** Indica si un valor sigue siendo un placeholder (para no exponerlo en JSON-LD ni como dato real). */
export const isPlaceholder = (value: string): boolean => /TODO/i.test(value);

export const profile: Profile = {
  name: "Alexis Da Silva",
  role: "Full Stack Developer Jr.",
  location: "Buenos Aires, Argentina",
  tagline: "Del problema al producto, de punta a punta.",
  intro:
    "Desarrollo experiencias web y APIs con React, TypeScript, Java y Spring Boot, combinando criterio de producto con precisión técnica.",
  availability: "Disponible para oportunidades Full Stack Junior",
  avatar: { base: "/alexis-da-silva", alt: "" },
  // CV real: public/CV-Alexis-Da-Silva.pdf.
  cv: { href: "/CV-Alexis-Da-Silva.pdf", fileName: "CV-Alexis-Da-Silva.pdf" },
  links: {
    github: GITHUB_URL,
    linkedin: LINKEDIN_URL,
    email: EMAIL,
  },
  about: [
    "Soy estudiante de segundo año de la Tecnicatura Universitaria en Programación en la UTN. Busco mi primera oportunidad en IT para aportar una base técnica sólida y seguir creciendo en un equipo real.",
    "Mi trabajo en matricería me enseñó a programar CNC, modelar piezas en 3D, preparar máquinas y resolver problemas donde la precisión importa. Hoy traslado esa misma forma de pensar al código: entender, diseñar, probar y mejorar.",
  ],
  facts: [
    { title: "UTN", text: "Tecnicatura Universitaria en Programación" },
    { title: "Java", text: "Backend y APIs REST con Spring Boot" },
    { title: "Industria", text: "CNC, modelado 3D y puesta a punto" },
    { title: "Objetivo", text: "Primera experiencia como developer" },
  ],
};

export interface NavItem {
  readonly label: string;
  readonly href: string;
  /** Si es true, el enlace descarga el archivo. */
  readonly download?: boolean;
}

export const navItems: readonly NavItem[] = [
  { label: "Sobre mí", href: "/#sobre-mi" },
  { label: "Proyectos", href: "/#proyectos" },
  { label: "Habilidades", href: "/#habilidades" },
  { label: "Contacto", href: "/#contacto" },
  { label: "CV", href: profile.cv.href, download: true },
];

/** Chips de stack mostrados al pie de la tarjeta técnica. */
export const heroStack: readonly string[] = [
  "React",
  "TypeScript",
  "Java",
  "Spring Boot",
  "PostgreSQL",
];
