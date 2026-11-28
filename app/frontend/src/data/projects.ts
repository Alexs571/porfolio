export type ProjectStatus = "done" | "in-progress";

export interface Project {
  readonly id: string;
  /** Número visible en la tarjeta ("01", "02"…). */
  readonly number: string;
  readonly title: string;
  readonly statusLabel: string;
  readonly status: ProjectStatus;
  readonly description: string;
  readonly technologies: readonly string[];
  /** Repositorio público. Si falta, la tarjeta muestra `note` en su lugar. */
  readonly repository?: string;
  /** Texto breve que reemplaza al botón de repositorio (p. ej. "Relevamiento activo"). */
  readonly note?: string;
  /** Ocupa todo el ancho y muestra el diagrama. */
  readonly featured?: boolean;
  /** Etapas del diagrama de rombos (solo para destacados). */
  readonly diagram?: readonly string[];
}

export const projects: readonly Project[] = [
  {
    id: "foodstore",
    number: "01",
    title: "FoodStore",
    status: "done",
    statusLabel: "Universitario · Finalizado",
    description:
      "API de gestión de comidas y pedidos con autenticación, roles, catálogo, carrito y borrado lógico.",
    technologies: ["Java 21", "Spring Boot", "JPA", "PostgreSQL"],
    repository: "https://github.com/Alexs571/programacion-4",
    featured: true,
    diagram: ["CLIENT", "API", "DB"],
  },
  {
    id: "stock",
    number: "02",
    title: "Stock de herramientas",
    status: "in-progress",
    statusLabel: "Etapa de requerimientos",
    description:
      "Sistema local para una matricería: herramientas, medidas, movimientos de stock y acceso desde tres puestos en red.",
    technologies: ["Java", "Spring Boot", "PostgreSQL", "LAN"],
    note: "Relevamiento activo",
  },
  {
    id: "fitness-controller",
    number: "03",
    title: "The Fitness Controller",
    status: "done",
    statusLabel: "Universitario · En equipo · V1 finalizada",
    description:
      "Proyecto universitario desarrollado junto a un compañero para gestionar atletas, rutinas, progreso y nutrición mediante una arquitectura modular.",
    technologies: ["Domain Design", "SQL", "REST", "UX"],
    repository: "https://github.com/jdario9912/tp-integrador-final",
  },
];
