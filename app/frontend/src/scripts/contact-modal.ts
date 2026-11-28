/**
 * Modal de contacto accesible + formulario con validación en cliente.
 *  - role="dialog" + aria-modal, nombre accesible, foco atrapado y devuelto al cerrar.
 *  - Cierre con Escape, clic fuera y botón.
 *  - Honeypot y mensajes de estado con aria-live.
 *  - Envío a POST /api/contact (Cloudflare Pages Function + Resend). Si el endpoint no responde,
 *    se ofrece el email como alternativa.
 */

type FieldName = "name" | "email" | "message";

const modal = document.querySelector<HTMLElement>("[data-contact-modal]");
const panel = modal?.querySelector<HTMLElement>("[data-modal-panel]") ?? null;
const form = modal?.querySelector<HTMLFormElement>("[data-contact-form]") ?? null;

if (modal && panel && form) {
  init(modal, panel, form);
}

function init(modal: HTMLElement, panel: HTMLElement, form: HTMLFormElement): void {
  const app = document.querySelector<HTMLElement>("[data-app]");
  const status = form.querySelector<HTMLElement>("[data-form-status]");
  const submit = form.querySelector<HTMLButtonElement>("[data-form-submit]");
  const submitLabel = form.querySelector<HTMLElement>("[data-submit-label]");
  const recipient = form.dataset.recipient ?? "";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), textarea:not([disabled]), select:not([disabled]), [tabindex]';

  let opener: HTMLElement | null = null;
  let closeTimer: number | undefined;

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const controls: Record<FieldName, HTMLInputElement | HTMLTextAreaElement | null> = {
    name: form.querySelector<HTMLInputElement>("#cf-name"),
    email: form.querySelector<HTMLInputElement>("#cf-email"),
    message: form.querySelector<HTMLTextAreaElement>("#cf-message"),
  };
  const errorEls: Record<FieldName, HTMLElement | null> = {
    name: form.querySelector("#cf-name-error"),
    email: form.querySelector("#cf-email-error"),
    message: form.querySelector("#cf-message-error"),
  };
  const fieldNames: readonly FieldName[] = ["name", "email", "message"];

  /* ---------- Validación ---------- */

  function validate(field: FieldName): string {
    const value = (controls[field]?.value ?? "").trim();
    switch (field) {
      case "name":
        if (value.length === 0) return "Escribí tu nombre.";
        if (value.length < 2) return "El nombre debe tener al menos 2 caracteres.";
        return "";
      case "email":
        if (value.length === 0) return "Escribí tu email.";
        if (!EMAIL_RE.test(value)) return "Revisá el email: debe tener el formato nombre@dominio.com.";
        return "";
      case "message":
        if (value.length === 0) return "Escribí tu mensaje.";
        if (value.length < 10) return "El mensaje debe tener al menos 10 caracteres.";
        return "";
    }
  }

  function showError(field: FieldName, message: string): void {
    const control = controls[field];
    const el = errorEls[field];
    if (!control || !el) return;
    if (message) {
      el.textContent = message;
      el.hidden = false;
      control.setAttribute("aria-invalid", "true");
    } else {
      el.textContent = "";
      el.hidden = true;
      control.removeAttribute("aria-invalid");
    }
  }

  function setStatus(state: "error" | "success" | "idle", content: string | Node[] = ""): void {
    if (!status) return;
    status.replaceChildren();
    if (state === "idle") {
      status.removeAttribute("data-state");
      return;
    }
    status.setAttribute("data-state", state);
    if (typeof content === "string") {
      status.textContent = content;
    } else {
      status.append(...content);
    }
  }

  for (const field of fieldNames) {
    const control = controls[field];
    if (!control) continue;
    // Valida al salir del campo y corrige en vivo mientras el error esté visible.
    control.addEventListener("blur", () => {
      if (control.value.length > 0 || control.hasAttribute("aria-invalid")) {
        showError(field, validate(field));
      }
    });
    control.addEventListener("input", () => {
      if (control.hasAttribute("aria-invalid")) showError(field, validate(field));
    });
  }

  /* ---------- Envío (POST /api/contact) ---------- */

  const SUBMIT_IDLE = submitLabel?.textContent ?? "Enviar mensaje";
  // Un mismo id por intento: si el usuario reintenta tras un fallo de red, el servidor no duplica el correo.
  let submissionId = crypto.randomUUID();
  let sending = false;

  function setSending(value: boolean): void {
    sending = value;
    if (submit) {
      submit.disabled = value;
      if (value) submit.setAttribute("aria-disabled", "true");
      else submit.removeAttribute("aria-disabled");
    }
    if (submitLabel) submitLabel.textContent = value ? "Enviando…" : SUBMIT_IDLE;
  }

  function emailFallback(lead: string): Node[] {
    const link = document.createElement("a");
    link.href = `mailto:${recipient}`;
    link.textContent = recipient;
    return [document.createTextNode(`${lead} `), link, document.createTextNode(".")];
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (sending) return;
    setStatus("idle");

    const errors = fieldNames.filter((f) => validate(f) !== "");
    for (const field of fieldNames) showError(field, validate(field));

    const firstInvalid = errors[0];
    if (firstInvalid) {
      controls[firstInvalid]?.focus();
      setStatus(
        "error",
        errors.length === 1
          ? "Hay 1 campo para corregir antes de continuar."
          : `Hay ${errors.length} campos para corregir antes de continuar.`,
      );
      return;
    }

    const data = new FormData(form);
    const payload = {
      name: String(data.get("name") ?? "").trim(),
      email: String(data.get("email") ?? "").trim(),
      message: String(data.get("message") ?? "").trim(),
      website: String(data.get("website") ?? ""),
      submissionId,
    };

    setSending(true);
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15000),
      });
      const result: { ok?: boolean; error?: string; fields?: Partial<Record<FieldName, string>> } | null =
        await response.json().catch(() => null);

      if (response.ok && result?.ok) {
        setStatus("success", "Listo, recibí tu mensaje. Te respondo a la brevedad.");
        form.reset();
        submissionId = crypto.randomUUID();
        return;
      }

      if (response.status === 400 && result?.fields) {
        const invalid = fieldNames.filter((f) => result.fields?.[f]);
        for (const field of invalid) showError(field, validate(field) || "Revisá este campo.");
        invalid[0] && controls[invalid[0]]?.focus();
        setStatus("error", "Revisá los campos marcados antes de enviar.");
        return;
      }

      if (response.status === 429) {
        setStatus("error", "Enviaste varios mensajes seguidos. Probá de nuevo en unos minutos.");
        return;
      }

      setStatus("error", emailFallback("No pude enviar el mensaje. Probá de nuevo o escribime a"));
    } catch {
      setStatus("error", emailFallback("No pude enviar el mensaje (revisá tu conexión). Probá de nuevo o escribime a"));
    } finally {
      setSending(false);
    }
  });

  /* ---------- Apertura, cierre y foco ---------- */

  function focusables(): HTMLElement[] {
    return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (el) => el.tabIndex >= 0 && !el.closest("[hidden], [aria-hidden='true']") && el.offsetParent !== null,
    );
  }

  function isOpen(): boolean {
    return !modal.hidden;
  }

  function open(trigger: HTMLElement | null): void {
    if (isOpen()) return;
    window.clearTimeout(closeTimer);
    opener = trigger ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null);

    modal.hidden = false;
    document.documentElement.classList.add("has-modal");
    app?.setAttribute("inert", "");
    // Fuerza un frame con el estado inicial para que la transición se anime.
    void modal.offsetWidth;
    modal.classList.add("is-open");

    const firstField = controls.name;
    (firstField ?? panel).focus();
  }

  function close(): void {
    if (!isOpen()) return;
    modal.classList.remove("is-open");
    document.documentElement.classList.remove("has-modal");
    app?.removeAttribute("inert");

    const finish = (): void => {
      modal.hidden = true;
      setStatus("idle");
      for (const field of fieldNames) showError(field, "");
      const target = opener && document.contains(opener) ? opener : null;
      target?.focus();
      opener = null;
    };

    if (reducedMotion.matches) {
      finish();
    } else {
      closeTimer = window.setTimeout(finish, 280);
    }
  }

  // Disparadores: cualquier [data-open-contact]. Sin JS siguen siendo enlaces normales.
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const trigger = target.closest<HTMLElement>("[data-open-contact]");
    if (trigger) {
      event.preventDefault();
      open(trigger);
      return;
    }
    if (target.closest("[data-modal-close]")) {
      close();
    }
  });

  // Clic fuera del panel (sobre el fondo): se comprueba mousedown para no cerrar al soltar una selección de texto.
  let pressedOnBackdrop = false;
  modal.addEventListener("mousedown", (event) => {
    pressedOnBackdrop = event.target === modal;
  });
  modal.addEventListener("click", (event) => {
    if (pressedOnBackdrop && event.target === modal) close();
    pressedOnBackdrop = false;
  });

  document.addEventListener("keydown", (event) => {
    if (!isOpen()) return;

    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }

    if (event.key !== "Tab") return;
    const items = focusables();
    const first = items[0];
    const last = items[items.length - 1];
    if (!first || !last) {
      event.preventDefault();
      panel.focus();
      return;
    }
    const active = document.activeElement;
    if (event.shiftKey && (active === first || active === panel)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  });
}
