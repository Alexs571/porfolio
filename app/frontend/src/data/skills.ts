export interface SkillGroup {
  readonly id: string;
  /** Código visible en la tarjeta ("A.01"…). */
  readonly code: string;
  readonly title: string;
  readonly items: readonly string[];
}

export const skillGroups: readonly SkillGroup[] = [
  { id: "backend", code: "A.01", title: "Backend", items: ["Java 21", "Spring Boot", "JPA / Hibernate", "APIs REST"] },
  { id: "frontend", code: "A.02", title: "Frontend", items: ["TypeScript", "JavaScript", "HTML / CSS", "Vite"] },
  { id: "datos", code: "A.03", title: "Datos", items: ["PostgreSQL", "H2", "MongoDB", "Modelado SQL"] },
  { id: "herramientas", code: "A.04", title: "Herramientas", items: ["Git / GitHub", "Gradle", "Postman", "IntelliJ / VS Code"] },
];

/** "Mi forma de trabajar": pasos mostrados en la barra oscura bajo las habilidades. */
export const workMethod: readonly string[] = ["Entender", "Diseñar", "Implementar", "Verificar"];
