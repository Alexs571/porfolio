# Portfolio · Alexis Da Silva

Sitio estático con **Astro + TypeScript (strict) + CSS nativo**. JavaScript solo para el modal de contacto, el menú móvil, el scroll reveal y la barra de progreso (~2,4 KB gzip). Especificación: `recursos/ARQUITECTURA-PORTFOLIO.md`.

## Ejecutar

```bash
npm install
npm run dev       # http://localhost:4321
npm run check     # astro check (tipos)
npm run build     # genera dist/
npm run preview   # sirve dist/ en http://localhost:4321
```

## Estructura

- `src/data/` contenido tipado: `profile.ts`, `projects.ts`, `skills.ts`.
- `src/components/` secciones y piezas (Header, Hero, TechnicalCard, ProjectCard, SkillsGrid, Contact, ContactModal, Footer).
- `src/styles/` `tokens.css` (variables), `global.css` (base y componentes), `responsive.css` (breakpoints 400/560/768/960/1280).
- `src/scripts/` JS nativo: `contact-modal.ts`, `scroll-effects.ts`, `mobile-menu.ts`.
- `public/` assets estáticos (SVG, CV, favicon, og-image, robots).

## Pendiente antes de publicar

| Qué | Dónde |
|---|---|
| Foto | `recursos/retrato.jpg` (carpeta local, no está en el repositorio) -> `npm run optimize:assets` genera `public/alexis-da-silva-{96,192}.{avif,webp}` (recorte editable en `scripts/optimize-assets.mjs`) |
| Dominio | `site` en `astro.config.mjs` y la línea `Sitemap:` de `public/robots.txt` |
| Imagen al compartir | `public/og-image.png` (1200×630, generado desde `scripts/og-image.svg`) |

## Notas

- Sin JS: contenido, navegación (fila de enlaces) y CV siguen disponibles; los botones "Hablemos" degradan a `/#contacto` o `mailto:`.
- El formulario envía por email con Resend a través de una Cloudflare Pages Function (ver "Formulario de contacto"). Incluye honeypot, validación en cliente y servidor, y límite de frecuencia.
- Solo modo claro (el lenguaje visual es papel milimetrado). `prefers-reduced-motion` desactiva animaciones y reveal.

## Formulario de contacto (Resend + Cloudflare Pages)

`POST /api/contact` lo atiende `functions/api/contact.ts` (lógica en `src/server/contact.ts`, probada con `npm test`).
Valida en servidor, acepta solo el origen del propio sitio, descarta bots (honeypot), limita a 5 envíos por IP cada 10 min
(por isolate) y manda un correo de solo texto con `reply_to` = email de quien escribe.

**Configurar una sola vez**

1. En Resend, crea una API key con permiso de envío (*API Keys > Create*). Guárdala: solo se muestra una vez.
2. En Cloudflare Pages conecta el repositorio con *Root directory* `app/frontend`, *Build command* `npm run build` y
   *Output directory* `dist`.
3. Agrega el secreto `RESEND_API_KEY` (*Settings > Variables and Secrets*, tipo Secret) o con
   `npx wrangler pages secret put RESEND_API_KEY --project-name portfolio-alexis-da-silva`.
   `CONTACT_TO` y `CONTACT_FROM` ya están en `wrangler.toml`.
4. Recomendado: una regla de *Rate limiting* en Cloudflare (WAF) sobre `/api/contact`; es el límite firme.

**Remitente.** Sin dominio verificado, Resend solo permite `onboarding@resend.dev` y entrega únicamente al email de la
cuenta de Resend. Para enviar desde tu dominio, verifícalo en Resend y cambia `CONTACT_FROM` en `wrangler.toml`.

**Probar en local:** copia `.dev.vars.example` a `.dev.vars`, pon tu clave y ejecuta `npm run pages:dev`.
`npm test` prueba el handler sin red. Si `/api/contact` no responde (por ejemplo con `npm run dev`), el formulario muestra
el email como alternativa.
