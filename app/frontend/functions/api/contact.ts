/**
 * Cloudflare Pages Function: POST /api/contact
 * Toda la lógica vive en src/server/contact.ts (probada con `npm test`).
 */
import { handleContact, type Env } from "../../src/server/contact";

export const onRequest = ({ request, env }: { request: Request; env: Env }): Promise<Response> =>
  handleContact(request, env);
