export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function formatDateBR(isoDate) {
  if (!isoDate || !isoDate.includes("-")) return isoDate || "—";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function getStatusBadgeClass(status) {
  const map = {
    Agendada: "badge-teal",
    "Em atendimento": "badge-amber",
    "Concluída": "badge-green",
    Cancelada: "badge-red"
  };
  return map[status] || "badge-neutral";
}

export function showToast(message, isError = false) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast${isError ? " is-error" : ""}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3400);
}

export function openModal(title, bodyHtml) {
  const backdrop = document.getElementById("modal-backdrop");
  const titleEl = document.getElementById("modal-title");
  const bodyEl = document.getElementById("modal-body");

  titleEl.textContent = title;
  bodyEl.innerHTML = bodyHtml;
  backdrop.hidden = false;

  const firstInput = bodyEl.querySelector("input, select, textarea");
  if (firstInput) {
    firstInput.focus();
  }
}

export function closeModal() {
  const backdrop = document.getElementById("modal-backdrop");
  const bodyEl = document.getElementById("modal-body");
  backdrop.hidden = true;
  bodyEl.innerHTML = "";
}

export function setModalError(message) {
  const errEl = document.getElementById("modal-error");
  if (!errEl) return;
  if (!message) {
    errEl.hidden = true;
    errEl.textContent = "";
    return;
  }
  errEl.hidden = false;
  errEl.textContent = message;
}

export function renderEmptyState(message, actionLabel = "", actionId = "") {
  const btn = actionLabel && actionId
    ? `<button type="button" id="${escapeHtml(actionId)}" class="btn btn-primary btn-sm" style="margin-top:12px;">${escapeHtml(actionLabel)}</button>`
    : "";
  return `
    <div class="empty-state">
      <p style="margin:0;">${escapeHtml(message)}</p>
      ${btn}
    </div>
  `;
}
