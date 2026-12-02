import { isFirebaseConfigured } from "./firebase-config.js";
import {
  APPOINTMENT_STATUSES,
  APPOINTMENT_TYPES,
  addDaysISO,
  getFollowupUrgency,
  getTodayISO,
  normalizeText,
  store,
  validateAppointment,
  validateFollowup,
  validatePatient,
  validateRecord
} from "./store.js";
import {
  closeModal,
  escapeHtml,
  formatDateBR,
  getStatusBadgeClass,
  openModal,
  renderEmptyState,
  setModalError,
  showToast
} from "./ui.js";

const VIEW_METADATA = {
  agenda: {
    title: "Agenda do Consultório",
    subtitle: "Controle de horários sem conflitos e acompanhamento em tempo real."
  },
  prontuarios: {
    title: "Prontuários Eletrônicos",
    subtitle: "Histórico clínico por paciente, queixas e evoluções organizadas."
  },
  retornos: {
    title: "Controle de Retornos",
    subtitle: "Acompanhamento de prazos para evitar perda de continuidade clínica."
  }
};

const uiState = {
  activeView: "agenda",
  agendaStatus: "todos",
  agendaDate: "",
  agendaSearch: "",
  patientSearch: "",
  selectedPatientId: null,
  followupFilter: "pendentes"
};

function getPatientById(patientId) {
  return store.state.patients.find((p) => p.id === patientId) || null;
}

function buildPatientOptionsHtml(selectedId = "") {
  const sorted = [...store.state.patients].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  if (sorted.length === 0) {
    return `<option value="">Nenhum paciente cadastrado</option>`;
  }
  return [
    `<option value="">Selecione um paciente...</option>`,
    ...sorted.map(
      (p) =>
        `<option value="${escapeHtml(p.id)}" ${p.id === selectedId ? "selected" : ""}>${escapeHtml(p.name)} (${escapeHtml(p.phone)})</option>`
    )
  ].join("");
}

function showAppShell(user) {
  document.getElementById("auth-screen").hidden = true;
  document.getElementById("app-shell").hidden = false;

  const isFirebase = store.mode === "firebase";
  const display = user?.email || "Operador";
  document.getElementById("user-display").textContent = display;
  document.getElementById("user-mode-label").textContent = isFirebase ? "Cloud Firestore" : "Sessão local";
  document.getElementById("storage-badge").textContent = isFirebase ? "Firebase Online" : "Modo Local";
  document.getElementById("user-avatar").textContent = display.slice(0, 2).toUpperCase();

  if (!uiState.selectedPatientId && store.state.patients.length > 0) {
    uiState.selectedPatientId = store.state.patients[0].id;
  }

  renderAll();
}

function showAuthScreen() {
  document.getElementById("app-shell").hidden = true;
  document.getElementById("auth-screen").hidden = false;
}

function switchView(viewName) {
  if (!VIEW_METADATA[viewName]) return;
  uiState.activeView = viewName;

  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.view === viewName);
  });

  document.querySelectorAll(".view-panel").forEach((panel) => {
    panel.hidden = panel.id !== `view-${viewName}`;
  });

  document.getElementById("page-title").textContent = VIEW_METADATA[viewName].title;
  document.getElementById("page-subtitle").textContent = VIEW_METADATA[viewName].subtitle;

  renderActiveView();
}

function renderKpis() {
  const today = getTodayISO();
  const todayAppointments = store.state.appointments.filter(
    (a) => a.date === today && a.status !== "Cancelada"
  );
  const inProgress = store.state.appointments.filter((a) => a.status === "Em atendimento");
  const pendingFollowups = store.state.followups.filter((f) => f.status === "pendente");
  const overdueFollowups = pendingFollowups.filter((f) => f.returnDate < today);

  document.getElementById("kpi-today").textContent = String(todayAppointments.length);
  document.getElementById("kpi-today-hint").textContent =
    todayAppointments.length > 0 ? `${todayAppointments.length} ativa(s) hoje` : "Nenhuma marcada hoje";

  document.getElementById("kpi-in-progress").textContent = String(inProgress.length);
  document.getElementById("kpi-patients").textContent = String(store.state.patients.length);
  document.getElementById("kpi-followups").textContent = String(pendingFollowups.length);
  document.getElementById("kpi-followups-hint").textContent =
    overdueFollowups.length > 0
      ? `${overdueFollowups.length} atrasado(s)`
      : "Sem retornos atrasados";

  const badge = document.getElementById("nav-followup-badge");
  if (pendingFollowups.length > 0) {
    badge.hidden = false;
    badge.textContent = String(pendingFollowups.length);
  } else {
    badge.hidden = true;
  }
}

function renderAgenda() {
  const container = document.getElementById("agenda-list");
  const query = normalizeText(uiState.agendaSearch);

  const filtered = store.state.appointments
    .filter((apt) => {
      if (uiState.agendaStatus !== "todos" && apt.status !== uiState.agendaStatus) return false;
      if (uiState.agendaDate && apt.date !== uiState.agendaDate) return false;
      if (query) {
        const patientName = normalizeText(getPatientById(apt.patientId)?.name || "");
        const profName = normalizeText(apt.professional);
        if (!patientName.includes(query) && !profName.includes(query)) return false;
      }
      return true;
    })
    .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

  if (filtered.length === 0) {
    container.innerHTML = renderEmptyState(
      "Nenhuma consulta encontrada com os filtros atuais.",
      "Agendar nova consulta",
      "btn-empty-new-appointment"
    );
    const emptyBtn = document.getElementById("btn-empty-new-appointment");
    if (emptyBtn) {
      emptyBtn.addEventListener("click", () => openAppointmentModal());
    }
    return;
  }

  container.innerHTML = filtered
    .map((apt) => {
      const patient = getPatientById(apt.patientId);
      const patientName = patient ? patient.name : "Paciente removido";
      const statusOptions = APPOINTMENT_STATUSES.map(
        (st) => `<option value="${escapeHtml(st)}" ${st === apt.status ? "selected" : ""}>${escapeHtml(st)}</option>`
      ).join("");

      return `
        <article class="item-card" data-apt-id="${escapeHtml(apt.id)}">
          <div class="item-main">
            <div class="time-chip">
              <strong>${escapeHtml(apt.time)}</strong>
              <small>${escapeHtml(formatDateBR(apt.date))}</small>
            </div>
            <div class="item-info">
              <div class="item-title-row">
                <h3 class="item-title">${escapeHtml(patientName)}</h3>
                <span class="badge ${getStatusBadgeClass(apt.status)}">${escapeHtml(apt.status)}</span>
                <span class="badge badge-neutral">${escapeHtml(apt.type)}</span>
              </div>
              <p class="item-meta">
                Profissional: ${escapeHtml(apt.professional)}
                ${apt.notes ? ` · Obs: ${escapeHtml(apt.notes)}` : ""}
              </p>
            </div>
          </div>
          <div class="item-actions">
            <select class="js-apt-status" data-id="${escapeHtml(apt.id)}" aria-label="Alterar status da consulta">
              ${statusOptions}
            </select>
            <button type="button" class="btn btn-secondary btn-sm js-open-patient-record" data-patient-id="${escapeHtml(apt.patientId)}">
              Prontuário
            </button>
            <button type="button" class="btn btn-ghost btn-sm js-edit-apt" data-id="${escapeHtml(apt.id)}">
              Editar
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

function renderPatientsSidebar() {
  const listEl = document.getElementById("patients-list");
  const query = normalizeText(uiState.patientSearch);

  const filtered = store.state.patients
    .filter((p) => {
      if (!query) return true;
      return (
        normalizeText(p.name).includes(query) ||
        normalizeText(p.phone).includes(query) ||
        normalizeText(p.cpf).includes(query)
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

  if (filtered.length === 0) {
    listEl.innerHTML = renderEmptyState("Nenhum paciente encontrado.", "+ Cadastrar paciente", "btn-empty-new-patient");
    const emptyBtn = document.getElementById("btn-empty-new-patient");
    if (emptyBtn) {
      emptyBtn.addEventListener("click", () => openPatientModal());
    }
    return;
  }

  listEl.innerHTML = filtered
    .map(
      (p) => `
      <button type="button" class="patient-item ${p.id === uiState.selectedPatientId ? "is-selected" : ""}" data-patient-id="${escapeHtml(p.id)}">
        <strong>${escapeHtml(p.name)}</strong>
        <span>${escapeHtml(p.phone)}${p.cpf ? ` · CPF ${escapeHtml(p.cpf)}` : ""}</span>
      </button>
    `
    )
    .join("");
}

function renderPatientDetail() {
  const detailEl = document.getElementById("patient-record-detail");
  const patient = getPatientById(uiState.selectedPatientId);

  if (!patient) {
    detailEl.innerHTML = renderEmptyState("Selecione um paciente ao lado para visualizar o prontuário.");
    return;
  }

  const records = store.state.records
    .filter((r) => r.patientId === patient.id)
    .sort((a, b) => `${b.date} ${b.createdAt || ""}`.localeCompare(`${a.date} ${a.createdAt || ""}`));

  const timelineHtml =
    records.length === 0
      ? renderEmptyState("Nenhuma evolução clínica registrada ainda para este paciente.")
      : `<div class="timeline">
          ${records
            .map(
              (rec) => `
              <article class="timeline-entry">
                <div class="timeline-meta">
                  <span>${escapeHtml(formatDateBR(rec.date))}</span>
                  <span>${escapeHtml(rec.professional)}</span>
                </div>
                <h4>Queixa: ${escapeHtml(rec.complaint)}</h4>
                <p><strong>Conduta:</strong> ${escapeHtml(rec.assessment)}${
                  rec.prescription ? `\n<strong>Orientações / Prescrição:</strong> ${escapeHtml(rec.prescription)}` : ""
                }</p>
              </article>
            `
            )
            .join("")}
        </div>`;

  detailEl.innerHTML = `
    <div class="patient-header">
      <div>
        <h2>${escapeHtml(patient.name)}</h2>
        <p class="patient-submeta">
          Tel: ${escapeHtml(patient.phone)}
          ${patient.cpf ? ` · CPF: ${escapeHtml(patient.cpf)}` : ""}
          ${patient.birthDate ? ` · Nasc.: ${escapeHtml(formatDateBR(patient.birthDate))}` : ""}
        </p>
        ${patient.notes ? `<p class="item-meta">Observações: ${escapeHtml(patient.notes)}</p>` : ""}
      </div>
      <div class="item-actions">
        <button type="button" class="btn btn-secondary btn-sm js-edit-patient" data-id="${escapeHtml(patient.id)}">Editar cadastro</button>
        <button type="button" class="btn btn-primary btn-sm js-new-record" data-patient-id="${escapeHtml(patient.id)}">+ Nova evolução</button>
      </div>
    </div>
    ${timelineHtml}
  `;
}

function renderFollowups() {
  const container = document.getElementById("followups-list");
  const today = getTodayISO();

  const items = store.state.followups
    .map((fup) => ({ fup, urgency: getFollowupUrgency(fup, today) }))
    .filter(({ fup, urgency }) => {
      if (uiState.followupFilter === "pendentes") return fup.status === "pendente";
      if (uiState.followupFilter === "atrasados") return urgency.key === "atrasados";
      if (uiState.followupFilter === "semana") {
        return fup.status === "pendente" && (urgency.key === "semana" || urgency.key === "atrasados");
      }
      if (uiState.followupFilter === "concluidos") return urgency.key === "concluidos";
      return true;
    })
    .sort((a, b) => a.fup.returnDate.localeCompare(b.fup.returnDate));

  if (items.length === 0) {
    container.innerHTML = renderEmptyState("Nenhum retorno nesta categoria.", "+ Programar retorno", "btn-empty-new-followup");
    const emptyBtn = document.getElementById("btn-empty-new-followup");
    if (emptyBtn) {
      emptyBtn.addEventListener("click", () => openFollowupModal());
    }
    return;
  }

  container.innerHTML = items
    .map(({ fup, urgency }) => {
      const patient = getPatientById(fup.patientId);
      const isPending = fup.status === "pendente";
      return `
        <article class="item-card">
          <div class="item-main">
            <div class="time-chip">
              <strong>${escapeHtml(formatDateBR(fup.returnDate))}</strong>
              <small>Retorno</small>
            </div>
            <div class="item-info">
              <div class="item-title-row">
                <h3 class="item-title">${escapeHtml(patient ? patient.name : "Paciente removido")}</h3>
                <span class="badge ${urgency.badgeClass}">${escapeHtml(urgency.label)}</span>
              </div>
              <p class="item-meta">
                ${escapeHtml(fup.reason)} · Prof.: ${escapeHtml(fup.professional)}
                ${patient?.phone ? ` · Tel: ${escapeHtml(patient.phone)}` : ""}
              </p>
            </div>
          </div>
          <div class="item-actions">
            ${
              isPending
                ? `<button type="button" class="btn btn-primary btn-sm js-schedule-followup" data-id="${escapeHtml(fup.id)}">Agendar consulta</button>
                   <button type="button" class="btn btn-secondary btn-sm js-complete-followup" data-id="${escapeHtml(fup.id)}">Concluir</button>`
                : `<button type="button" class="btn btn-ghost btn-sm js-reopen-followup" data-id="${escapeHtml(fup.id)}">Reabrir</button>`
            }
          </div>
        </article>
      `;
    })
    .join("");
}

function renderActiveView() {
  if (uiState.activeView === "agenda") renderAgenda();
  if (uiState.activeView === "prontuarios") {
    renderPatientsSidebar();
    renderPatientDetail();
  }
  if (uiState.activeView === "retornos") renderFollowups();
}

function renderAll() {
  renderKpis();
  renderActiveView();
}

/* ---------------- MODAIS DE CADASTRO E EDIÇÃO ---------------- */

function openPatientModal(existingId = null) {
  const existing = existingId ? getPatientById(existingId) : null;
  openModal(
    existing ? "Editar Paciente" : "Novo Paciente",
    `
    <form id="form-patient" class="form-stack" novalidate>
      <div class="form-group">
        <label for="pat-name">Nome completo *</label>
        <input id="pat-name" type="text" required value="${escapeHtml(existing?.name || "")}" placeholder="Ex.: Ana Paula Ferreira" />
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="pat-phone">Telefone / WhatsApp *</label>
          <input id="pat-phone" type="tel" required value="${escapeHtml(existing?.phone || "")}" placeholder="(11) 99999-0000" />
        </div>
        <div class="form-group">
          <label for="pat-cpf">CPF (evita duplicidade)</label>
          <input id="pat-cpf" type="text" value="${escapeHtml(existing?.cpf || "")}" placeholder="000.000.000-00" />
        </div>
      </div>
      <div class="form-group">
        <label for="pat-birth">Data de nascimento</label>
        <input id="pat-birth" type="date" value="${escapeHtml(existing?.birthDate || "")}" />
      </div>
      <div class="form-group">
        <label for="pat-notes">Alergias / Observações gerais</label>
        <textarea id="pat-notes" placeholder="Ex.: Alergia a penicilina">${escapeHtml(existing?.notes || "")}</textarea>
      </div>
      <p id="modal-error" class="form-error" role="alert" hidden></p>
      <div class="item-actions" style="justify-content:flex-end;">
        <button type="button" class="btn btn-ghost js-modal-cancel">Cancelar</button>
        <button type="submit" class="btn btn-primary">${existing ? "Salvar alterações" : "Cadastrar paciente"}</button>
      </div>
    </form>
    `
  );

  document.getElementById("form-patient").addEventListener("submit", async (e) => {
    e.preventDefault();
    const result = validatePatient(
      {
        name: document.getElementById("pat-name").value,
        phone: document.getElementById("pat-phone").value,
        cpf: document.getElementById("pat-cpf").value,
        birthDate: document.getElementById("pat-birth").value,
        notes: document.getElementById("pat-notes").value
      },
      store.state.patients,
      existing?.id || null
    );

    if (!result.ok) {
      setModalError(result.error);
      return;
    }

    try {
      const saved = await store.saveEntity("patients", result.data, existing?.id || null);
      uiState.selectedPatientId = saved.id;
      closeModal();
      renderAll();
      showToast(existing ? "Paciente atualizado." : "Paciente cadastrado com sucesso.");
    } catch (err) {
      setModalError(err.message || "Não foi possível salvar o paciente.");
    }
  });
}

function openAppointmentModal(prefill = {}) {
  const existing = prefill.id
    ? store.state.appointments.find((a) => a.id === prefill.id)
    : null;
  const source = existing || prefill;

  openModal(
    existing ? "Editar Agendamento" : "Agendar Consulta",
    `
    <form id="form-appointment" class="form-stack" novalidate>
      <div class="form-group">
        <label for="apt-patient">Paciente *</label>
        <select id="apt-patient" required>${buildPatientOptionsHtml(source.patientId || "")}</select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="apt-prof">Profissional *</label>
          <input id="apt-prof" type="text" required value="${escapeHtml(source.professional || "Dra. Helena Souza")}" placeholder="Nome do profissional" />
        </div>
        <div class="form-group">
          <label for="apt-type">Tipo de atendimento</label>
          <select id="apt-type">
            ${APPOINTMENT_TYPES.map(
              (t) => `<option value="${escapeHtml(t)}" ${(source.type || "Primeira consulta") === t ? "selected" : ""}>${escapeHtml(t)}</option>`
            ).join("")}
          </select>
        </div>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="apt-date">Data *</label>
          <input id="apt-date" type="date" required value="${escapeHtml(source.date || getTodayISO())}" />
        </div>
        <div class="form-group">
          <label for="apt-time">Horário *</label>
          <input id="apt-time" type="time" required value="${escapeHtml(source.time || "09:00")}" />
        </div>
      </div>
      <div class="form-group">
        <label for="apt-notes">Observações da recepção</label>
        <textarea id="apt-notes" placeholder="Ex.: Trazer exames recentes">${escapeHtml(source.notes || "")}</textarea>
      </div>
      <p id="modal-error" class="form-error" role="alert" hidden></p>
      <div class="item-actions" style="justify-content:space-between;">
        ${
          existing
            ? `<button type="button" id="btn-delete-apt" class="btn btn-danger-ghost btn-sm">Excluir</button>`
            : `<span></span>`
        }
        <div class="item-actions">
          <button type="button" class="btn btn-ghost js-modal-cancel">Cancelar</button>
          <button type="submit" class="btn btn-primary">${existing ? "Salvar" : "Confirmar agendamento"}</button>
        </div>
      </div>
    </form>
    `
  );

  if (existing) {
    document.getElementById("btn-delete-apt").addEventListener("click", async () => {
      await runSafeAction(async () => {
        await store.deleteEntity("appointments", existing.id);
        closeModal();
      }, "Agendamento removido.");
    });
  }

  document.getElementById("form-appointment").addEventListener("submit", async (e) => {
    e.preventDefault();
    const result = validateAppointment(
      {
        patientId: document.getElementById("apt-patient").value,
        professional: document.getElementById("apt-prof").value,
        date: document.getElementById("apt-date").value,
        time: document.getElementById("apt-time").value,
        type: document.getElementById("apt-type").value,
        status: existing?.status || "Agendada",
        notes: document.getElementById("apt-notes").value
      },
      store.state.appointments,
      existing?.id || null
    );

    if (!result.ok) {
      setModalError(result.error);
      return;
    }

    try {
      await store.saveEntity("appointments", result.data, existing?.id || null);
      if (prefill.followupId) {
        const fup = store.state.followups.find((f) => f.id === prefill.followupId);
        if (fup) {
          await store.saveEntity("followups", { ...fup, status: "agendado" }, fup.id);
        }
      }
      closeModal();
      renderAll();
      showToast(existing ? "Agendamento atualizado." : "Consulta agendada.");
    } catch (err) {
      setModalError(err.message || "Erro ao salvar agendamento.");
    }
  });
}

function openRecordModal(patientId) {
  const patient = getPatientById(patientId);
  if (!patient) return;

  openModal(
    `Nova Evolução — ${patient.name}`,
    `
    <form id="form-record" class="form-stack" novalidate>
      <div class="form-row">
        <div class="form-group">
          <label for="rec-prof">Profissional *</label>
          <input id="rec-prof" type="text" required value="Dra. Helena Souza" />
        </div>
        <div class="form-group">
          <label for="rec-date">Data do atendimento</label>
          <input id="rec-date" type="date" value="${escapeHtml(getTodayISO())}" />
        </div>
      </div>
      <div class="form-group">
        <label for="rec-complaint">Queixa principal *</label>
        <textarea id="rec-complaint" required placeholder="Descreva os sintomas ou motivo da consulta"></textarea>
      </div>
      <div class="form-group">
        <label for="rec-assessment">Avaliação / Conduta clínica *</label>
        <textarea id="rec-assessment" required placeholder="Exame físico, diagnóstico provável e conduta"></textarea>
      </div>
      <div class="form-group">
        <label for="rec-prescription">Prescrição / Orientações</label>
        <textarea id="rec-prescription" placeholder="Medicações, exames solicitados ou recomendações"></textarea>
      </div>
      <label class="form-checkbox">
        <input id="rec-schedule-followup" type="checkbox" />
        Programar retorno automático ao finalizar evolução
      </label>
      <div id="rec-followup-fields" class="form-row" hidden>
        <div class="form-group">
          <label for="rec-return-date">Data do retorno</label>
          <input id="rec-return-date" type="date" value="${escapeHtml(addDaysISO(getTodayISO(), 15))}" />
        </div>
        <div class="form-group">
          <label for="rec-return-reason">Motivo do retorno</label>
          <input id="rec-return-reason" type="text" value="Reavaliação clínica" />
        </div>
      </div>
      <p id="modal-error" class="form-error" role="alert" hidden></p>
      <div class="item-actions" style="justify-content:flex-end;">
        <button type="button" class="btn btn-ghost js-modal-cancel">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar no prontuário</button>
      </div>
    </form>
    `
  );

  const chk = document.getElementById("rec-schedule-followup");
  const extraFields = document.getElementById("rec-followup-fields");
  chk.addEventListener("change", () => {
    extraFields.hidden = !chk.checked;
  });

  document.getElementById("form-record").addEventListener("submit", async (e) => {
    e.preventDefault();
    const professional = document.getElementById("rec-prof").value;
    const recResult = validateRecord({
      patientId,
      professional,
      date: document.getElementById("rec-date").value,
      complaint: document.getElementById("rec-complaint").value,
      assessment: document.getElementById("rec-assessment").value,
      prescription: document.getElementById("rec-prescription").value
    });

    if (!recResult.ok) {
      setModalError(recResult.error);
      return;
    }

    let fupResult = null;
    if (chk.checked) {
      fupResult = validateFollowup({
        patientId,
        professional,
        returnDate: document.getElementById("rec-return-date").value,
        reason: document.getElementById("rec-return-reason").value
      });
      if (!fupResult.ok) {
        setModalError(fupResult.error);
        return;
      }
    }

    try {
      await store.saveEntity("records", recResult.data);
      if (fupResult) {
        await store.saveEntity("followups", fupResult.data);
      }
      closeModal();
      renderAll();
      showToast(fupResult ? "Evolução e retorno salvos." : "Evolução registrada no prontuário.");
    } catch (err) {
      setModalError(err.message || "Erro ao registrar evolução.");
    }
  });
}

function openFollowupModal() {
  openModal(
    "Programar Retorno",
    `
    <form id="form-followup" class="form-stack" novalidate>
      <div class="form-group">
        <label for="fup-patient">Paciente *</label>
        <select id="fup-patient" required>${buildPatientOptionsHtml()}</select>
      </div>
      <div class="form-row">
        <div class="form-group">
          <label for="fup-date">Data prevista *</label>
          <input id="fup-date" type="date" required value="${escapeHtml(addDaysISO(getTodayISO(), 15))}" />
        </div>
        <div class="form-group">
          <label for="fup-prof">Profissional</label>
          <input id="fup-prof" type="text" value="Dra. Helena Souza" />
        </div>
      </div>
      <div class="form-group">
        <label for="fup-reason">Motivo do retorno *</label>
        <input id="fup-reason" type="text" required placeholder="Ex.: Leitura de exames laboratoriais" />
      </div>
      <p id="modal-error" class="form-error" role="alert" hidden></p>
      <div class="item-actions" style="justify-content:flex-end;">
        <button type="button" class="btn btn-ghost js-modal-cancel">Cancelar</button>
        <button type="submit" class="btn btn-primary">Salvar retorno</button>
      </div>
    </form>
    `
  );

  document.getElementById("form-followup").addEventListener("submit", async (e) => {
    e.preventDefault();
    const result = validateFollowup({
      patientId: document.getElementById("fup-patient").value,
      returnDate: document.getElementById("fup-date").value,
      professional: document.getElementById("fup-prof").value,
      reason: document.getElementById("fup-reason").value
    });

    if (!result.ok) {
      setModalError(result.error);
      return;
    }

    try {
      await store.saveEntity("followups", result.data);
      closeModal();
      renderAll();
      showToast("Retorno programado.");
    } catch (err) {
      setModalError(err.message || "Erro ao salvar retorno.");
    }
  });
}

async function runSafeAction(actionFn, successMessage = "") {
  try {
    await actionFn();
    renderAll();
    if (successMessage) {
      showToast(successMessage);
    }
  } catch (err) {
    showToast(err?.message || "Erro ao processar a operação.", true);
  }
}

/* ---------------- EVENTOS E INICIALIZAÇÃO ---------------- */

function bindEvents() {
  // Navegação principal
  document.querySelectorAll(".nav-item").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.dataset.view));
  });

  // Botões de topo
  document.getElementById("btn-new-patient-top").addEventListener("click", () => openPatientModal());
  document.getElementById("btn-new-patient-side").addEventListener("click", () => openPatientModal());
  document.getElementById("btn-new-appointment-top").addEventListener("click", () => openAppointmentModal());
  document.getElementById("btn-new-followup").addEventListener("click", () => openFollowupModal());

  // Filtros da Agenda
  document.getElementById("agenda-search").addEventListener("input", (e) => {
    uiState.agendaSearch = e.target.value;
    renderAgenda();
  });

  document.getElementById("agenda-date-filter").addEventListener("change", (e) => {
    uiState.agendaDate = e.target.value;
    renderAgenda();
  });

  document.getElementById("btn-agenda-clear-date").addEventListener("click", () => {
    uiState.agendaDate = "";
    document.getElementById("agenda-date-filter").value = "";
    renderAgenda();
  });

  document.getElementById("agenda-status-pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    uiState.agendaStatus = pill.dataset.status;
    document.querySelectorAll("#agenda-status-pills .pill").forEach((p) => {
      p.classList.toggle("is-active", p === pill);
    });
    renderAgenda();
  });

  // Delegação da lista de agendamentos
  document.getElementById("agenda-list").addEventListener("change", async (e) => {
    const select = e.target.closest(".js-apt-status");
    if (!select) return;
    const apt = store.state.appointments.find((a) => a.id === select.dataset.id);
    if (!apt) return;
    await runSafeAction(
      () => store.saveEntity("appointments", { ...apt, status: select.value }, apt.id),
      `Status alterado para ${select.value}.`
    );
  });

  document.getElementById("agenda-list").addEventListener("click", (e) => {
    const editBtn = e.target.closest(".js-edit-apt");
    if (editBtn) {
      openAppointmentModal({ id: editBtn.dataset.id });
      return;
    }
    const recBtn = e.target.closest(".js-open-patient-record");
    if (recBtn) {
      uiState.selectedPatientId = recBtn.dataset.patientId;
      switchView("prontuarios");
    }
  });

  // Busca e seleção de pacientes (Prontuários)
  document.getElementById("patient-search").addEventListener("input", (e) => {
    uiState.patientSearch = e.target.value;
    renderPatientsSidebar();
  });

  document.getElementById("patients-list").addEventListener("click", (e) => {
    const item = e.target.closest(".patient-item");
    if (!item) return;
    uiState.selectedPatientId = item.dataset.patientId;
    renderPatientsSidebar();
    renderPatientDetail();
  });

  document.getElementById("patient-record-detail").addEventListener("click", (e) => {
    const editBtn = e.target.closest(".js-edit-patient");
    if (editBtn) {
      openPatientModal(editBtn.dataset.id);
      return;
    }
    const newRecBtn = e.target.closest(".js-new-record");
    if (newRecBtn) {
      openRecordModal(newRecBtn.dataset.patientId);
    }
  });

  // Retornos
  document.getElementById("followup-filter-pills").addEventListener("click", (e) => {
    const pill = e.target.closest(".pill");
    if (!pill) return;
    uiState.followupFilter = pill.dataset.filter;
    document.querySelectorAll("#followup-filter-pills .pill").forEach((p) => {
      p.classList.toggle("is-active", p === pill);
    });
    renderFollowups();
  });

  document.getElementById("followups-list").addEventListener("click", async (e) => {
    const scheduleBtn = e.target.closest(".js-schedule-followup");
    if (scheduleBtn) {
      const fup = store.state.followups.find((f) => f.id === scheduleBtn.dataset.id);
      if (fup) {
        openAppointmentModal({
          patientId: fup.patientId,
          professional: fup.professional,
          date: fup.returnDate >= getTodayISO() ? fup.returnDate : getTodayISO(),
          type: "Retorno",
          notes: fup.reason,
          followupId: fup.id
        });
      }
      return;
    }

    const completeBtn = e.target.closest(".js-complete-followup");
    if (completeBtn) {
      const fup = store.state.followups.find((f) => f.id === completeBtn.dataset.id);
      if (fup) {
        await runSafeAction(
          () => store.saveEntity("followups", { ...fup, status: "concluido" }, fup.id),
          "Retorno marcado como concluído."
        );
      }
      return;
    }

    const reopenBtn = e.target.closest(".js-reopen-followup");
    if (reopenBtn) {
      const fup = store.state.followups.find((f) => f.id === reopenBtn.dataset.id);
      if (fup) {
        await runSafeAction(
          () => store.saveEntity("followups", { ...fup, status: "pendente" }, fup.id),
          "Retorno reaberto."
        );
      }
    }
  });

  // Modal close
  document.getElementById("modal-close").addEventListener("click", closeModal);
  document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop" || e.target.closest(".js-modal-cancel")) {
      closeModal();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !document.getElementById("modal-backdrop").hidden) {
      closeModal();
    }
  });

  // Logout
  document.getElementById("btn-logout").addEventListener("click", async () => {
    await store.signOut();
    showAuthScreen();
  });
}

async function initAuthAndApp() {
  const banner = document.getElementById("firebase-status-banner");
  const authForm = document.getElementById("auth-form");
  const authErr = document.getElementById("auth-error");
  const configured = isFirebaseConfigured();

  if (configured) {
    banner.textContent = "Firebase conectado. Faça login ou crie a conta da clínica para sincronizar na nuvem.";
    try {
      await store.initFirebaseIfConfigured();
      store.subscribeAuth((user) => {
        if (user) showAppShell(user);
      });
    } catch (err) {
      banner.textContent = `Falha ao carregar Firebase: ${err.message}. Use o Modo Local abaixo.`;
    }
  } else {
    banner.textContent = "Firebase ainda não configurado em public/js/firebase-config.js. Você já pode testar todas as funções no Modo Local.";
  }

  function showAuthError(msg) {
    authErr.hidden = !msg;
    authErr.textContent = msg || "";
  }

  async function submitFirebaseAuth(actionFn, toastMsg = "") {
    showAuthError("");
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;

    if (!email || password.length < 6) {
      showAuthError("Informe um e-mail válido e senha com pelo menos 6 caracteres.");
      return;
    }

    try {
      const user = await actionFn(email, password);
      showAppShell(user);
      if (toastMsg) showToast(toastMsg);
    } catch (err) {
      showAuthError(err.message);
    }
  }

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    await submitFirebaseAuth((email, password) => store.signInFirebase(email, password));
  });

  document.getElementById("btn-auth-register").addEventListener("click", async () => {
    await submitFirebaseAuth(
      (email, password) => store.registerFirebase(email, password),
      "Conta criada no Firebase com sucesso."
    );
  });

  document.getElementById("btn-demo-mode").addEventListener("click", async () => {
    const user = await store.enterDemoMode();
    showAppShell(user);
  });
}

bindEvents();
initAuthAndApp();
