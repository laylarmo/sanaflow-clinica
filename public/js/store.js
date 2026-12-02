import { firebaseConfig, isFirebaseConfigured } from "./firebase-config.js";

const LOCAL_STORAGE_KEY = "sanaflow_clinical_data_v1";
const FIREBASE_SDK_BASE = "https://www.gstatic.com/firebasejs/10.14.0";

export const APPOINTMENT_STATUSES = [
  "Agendada",
  "Em atendimento",
  "Concluída",
  "Cancelada"
];

export const APPOINTMENT_TYPES = [
  "Primeira consulta",
  "Retorno",
  "Procedimento"
];

/**
 * Retorna a data local atual no formato YYYY-MM-DD (evita deslocamento de fuso UTC).
 */
export function getTodayISO() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO, days) {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function normalizeDigits(value) {
  return String(value || "").replace(/\D/g, "");
}

export function normalizeText(value) {
  return String(value || "").trim().toLowerCase();
}

function generateId(prefix) {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Valida paciente e impede duplicidade por CPF ou telefone normalizado.
 */
export function validatePatient(input, existingPatients, editingId = null) {
  const name = String(input.name || "").trim();
  const phone = String(input.phone || "").trim();
  const cpf = String(input.cpf || "").trim();
  const birthDate = String(input.birthDate || "").trim();
  const notes = String(input.notes || "").trim();

  if (name.length < 3) {
    return { ok: false, error: "Informe o nome completo do paciente (mínimo 3 caracteres)." };
  }

  const phoneDigits = normalizeDigits(phone);
  if (phoneDigits.length < 10 || phoneDigits.length > 11) {
    return { ok: false, error: "Informe um telefone válido com DDD (10 ou 11 dígitos)." };
  }

  const cpfDigits = normalizeDigits(cpf);
  if (cpfDigits && (cpfDigits.length !== 11 || /^(\d)\1{10}$/.test(cpfDigits))) {
    return { ok: false, error: "Informe um CPF válido (11 dígitos) ou deixe em branco." };
  }

  const duplicate = existingPatients.find((p) => {
    if (editingId && p.id === editingId) return false;
    if (cpfDigits && normalizeDigits(p.cpf) === cpfDigits) return true;
    return normalizeDigits(p.phone) === phoneDigits;
  });

  if (duplicate) {
    return {
      ok: false,
      error: `Já existe um paciente cadastrado com este CPF ou telefone (${duplicate.name}).`
    };
  }

  return {
    ok: true,
    data: { name, phone, cpf, birthDate, notes }
  };
}

/**
 * Valida agendamento e impede conflito de horário para o mesmo profissional na mesma data.
 */
export function validateAppointment(input, existingAppointments, editingId = null) {
  const patientId = String(input.patientId || "").trim();
  const professional = String(input.professional || "").trim();
  const date = String(input.date || "").trim();
  const time = String(input.time || "").trim();
  const type = APPOINTMENT_TYPES.includes(input.type) ? input.type : "Primeira consulta";
  const status = APPOINTMENT_STATUSES.includes(input.status) ? input.status : "Agendada";
  const notes = String(input.notes || "").trim();

  if (!patientId) {
    return { ok: false, error: "Selecione um paciente para o agendamento." };
  }
  if (professional.length < 3) {
    return { ok: false, error: "Informe o nome do profissional responsável." };
  }
  if (!date || !time) {
    return { ok: false, error: "Data e horário são obrigatórios." };
  }

  if (status !== "Cancelada") {
    const conflict = existingAppointments.find((apt) => {
      if (editingId && apt.id === editingId) return false;
      if (apt.status === "Cancelada") return false;
      return (
        apt.date === date &&
        apt.time === time &&
        normalizeText(apt.professional) === normalizeText(professional)
      );
    });

    if (conflict) {
      return {
        ok: false,
        error: `Conflito de horário: ${professional} já possui consulta às ${time} em ${date}.`
      };
    }
  }

  return {
    ok: true,
    data: { patientId, professional, date, time, type, status, notes }
  };
}

export function validateRecord(input) {
  const patientId = String(input.patientId || "").trim();
  const professional = String(input.professional || "").trim();
  const complaint = String(input.complaint || "").trim();
  const assessment = String(input.assessment || "").trim();
  const prescription = String(input.prescription || "").trim();

  if (!patientId) {
    return { ok: false, error: "Paciente não identificado no prontuário." };
  }
  if (professional.length < 3) {
    return { ok: false, error: "Informe o profissional que realizou o atendimento." };
  }
  if (complaint.length < 3 || assessment.length < 3) {
    return { ok: false, error: "Preencha a queixa principal e a evolução/conduta clínica." };
  }

  return {
    ok: true,
    data: {
      patientId,
      professional,
      complaint,
      assessment,
      prescription,
      date: input.date || getTodayISO(),
      createdAt: new Date().toISOString()
    }
  };
}

export function validateFollowup(input) {
  const patientId = String(input.patientId || "").trim();
  const professional = String(input.professional || "").trim();
  const returnDate = String(input.returnDate || "").trim();
  const reason = String(input.reason || "").trim();
  const status = input.status || "pendente";

  if (!patientId) {
    return { ok: false, error: "Selecione o paciente para programar o retorno." };
  }
  if (!returnDate) {
    return { ok: false, error: "Informe a data prevista para o retorno." };
  }
  if (reason.length < 3) {
    return { ok: false, error: "Descreva o motivo do retorno (ex.: Reavaliação de exames)." };
  }

  return {
    ok: true,
    data: {
      patientId,
      professional: professional || "Equipe Clínica",
      returnDate,
      reason,
      status
    }
  };
}

export function getFollowupUrgency(followup, todayISO = getTodayISO()) {
  if (followup.status === "concluido" || followup.status === "agendado") {
    return {
      key: "concluidos",
      label: followup.status === "agendado" ? "Retorno agendado" : "Concluído",
      badgeClass: "badge-green"
    };
  }

  if (followup.returnDate < todayISO) {
    return { key: "atrasados", label: "Atrasado", badgeClass: "badge-red" };
  }
  if (followup.returnDate === todayISO) {
    return { key: "semana", label: "Para hoje", badgeClass: "badge-amber" };
  }

  const limit7Days = addDaysISO(todayISO, 7);
  if (followup.returnDate <= limit7Days) {
    return { key: "semana", label: "Próximos 7 dias", badgeClass: "badge-amber" };
  }

  return { key: "futuro", label: "No prazo", badgeClass: "badge-teal" };
}

function buildSeedData() {
  const today = getTodayISO();
  const yesterday = addDaysISO(today, -2);
  const inThreeDays = addDaysISO(today, 3);
  const inFifteenDays = addDaysISO(today, 15);

  return {
    patients: [
      {
        id: "pat_1",
        name: "Mariana Oliveira Costa",
        phone: "(11) 98421-3309",
        cpf: "384.219.440-12",
        birthDate: "1991-05-14",
        notes: "Alergia a dipirona."
      },
      {
        id: "pat_2",
        name: "Carlos Eduardo Mendes",
        phone: "(11) 97102-8841",
        cpf: "219.883.104-55",
        birthDate: "1983-11-02",
        notes: "Acompanhamento de hipertensão."
      },
      {
        id: "pat_3",
        name: "Beatriz Nogueira Lima",
        phone: "(11) 99315-7720",
        cpf: "451.092.638-90",
        birthDate: "1998-08-23",
        notes: ""
      }
    ],
    appointments: [
      {
        id: "apt_1",
        patientId: "pat_1",
        professional: "Dra. Helena Souza",
        date: today,
        time: "09:00",
        type: "Retorno",
        status: "Em atendimento",
        notes: "Trazer hemograma completo."
      },
      {
        id: "apt_2",
        patientId: "pat_2",
        professional: "Dr. Rafael Martins",
        date: today,
        time: "10:30",
        type: "Primeira consulta",
        status: "Agendada",
        notes: "Aferir PA na triagem."
      },
      {
        id: "apt_3",
        patientId: "pat_3",
        professional: "Dra. Helena Souza",
        date: addDaysISO(today, 1),
        time: "14:00",
        type: "Procedimento",
        status: "Agendada",
        notes: ""
      }
    ],
    records: [
      {
        id: "rec_1",
        patientId: "pat_1",
        professional: "Dra. Helena Souza",
        date: addDaysISO(today, -15),
        complaint: "Fadiga persistente e tontura leve ao levantar.",
        assessment: "Solicitado hemograma completo, ferritina e vitamina B12. Orientada hidratação.",
        prescription: "Retorno em 15 dias com resultados laboratoriais.",
        createdAt: new Date().toISOString()
      },
      {
        id: "rec_2",
        patientId: "pat_2",
        professional: "Dr. Rafael Martins",
        date: addDaysISO(today, -30),
        complaint: "Controle pressórico de rotina.",
        assessment: "PA 135/85 mmHg. Mantida conduta atual e diário pressórico.",
        prescription: "Losartana 50mg 1x ao dia pela manhã.",
        createdAt: new Date().toISOString()
      }
    ],
    followups: [
      {
        id: "fup_1",
        patientId: "pat_2",
        professional: "Dr. Rafael Martins",
        returnDate: yesterday,
        reason: "Reavaliação do controle pressórico (30 dias)",
        status: "pendente"
      },
      {
        id: "fup_2",
        patientId: "pat_3",
        professional: "Dra. Helena Souza",
        returnDate: inThreeDays,
        reason: "Revisão pós-procedimento",
        status: "pendente"
      },
      {
        id: "fup_3",
        patientId: "pat_1",
        professional: "Dra. Helena Souza",
        returnDate: inFifteenDays,
        reason: "Acompanhamento de suplementação",
        status: "pendente"
      }
    ]
  };
}

/**
 * Camada unificada de dados: usa Firebase Auth + Firestore quando configurado,
 * ou LocalStorage em Modo Demonstração.
 */
class ClinicalStore {
  constructor() {
    this.mode = "local";
    this.user = null;
    this.firebase = null;
    this.state = {
      patients: [],
      appointments: [],
      records: [],
      followups: []
    };
  }

  async initFirebaseIfConfigured() {
    if (!isFirebaseConfigured()) {
      return { configured: false };
    }

    const [{ initializeApp }, authMod, fsMod] = await Promise.all([
      import(`${FIREBASE_SDK_BASE}/firebase-app.js`),
      import(`${FIREBASE_SDK_BASE}/firebase-auth.js`),
      import(`${FIREBASE_SDK_BASE}/firebase-firestore.js`)
    ]);

    const app = initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);

    this.firebase = { auth, db, authMod, fsMod };
    return { configured: true };
  }

  subscribeAuth(callback) {
    if (!this.firebase) return () => {};
    const { auth, authMod } = this.firebase;
    return authMod.onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        this.mode = "firebase";
        this.user = { uid: fbUser.uid, email: fbUser.email || "Usuário Firebase" };
        await this.loadAll();
      } else if (this.mode === "firebase") {
        this.user = null;
      }
      callback(this.user);
    });
  }

  async signInFirebase(email, password) {
    if (!this.firebase) {
      throw new Error("Configure suas chaves em public/js/firebase-config.js para usar o Firebase.");
    }
    const { auth, authMod } = this.firebase;
    const cred = await authMod.signInWithEmailAndPassword(auth, email, password);
    this.mode = "firebase";
    this.user = { uid: cred.user.uid, email: cred.user.email };
    await this.loadAll();
    return this.user;
  }

  async registerFirebase(email, password) {
    if (!this.firebase) {
      throw new Error("Configure suas chaves em public/js/firebase-config.js para criar conta no Firebase.");
    }
    const { auth, authMod } = this.firebase;
    const cred = await authMod.createUserWithEmailAndPassword(auth, email, password);
    this.mode = "firebase";
    this.user = { uid: cred.user.uid, email: cred.user.email };
    await this.loadAll();
    return this.user;
  }

  async enterDemoMode() {
    this.mode = "local";
    this.user = { uid: "local-demo", email: "Recepção / Clínica (Local)" };
    await this.loadAll();
    return this.user;
  }

  async signOut() {
    if (this.mode === "firebase" && this.firebase) {
      await this.firebase.authMod.signOut(this.firebase.auth);
    }
    this.user = null;
    this.state = { patients: [], appointments: [], records: [], followups: [] };
  }

  async loadAll() {
    if (this.mode === "firebase" && this.firebase && this.user) {
      const collections = ["patients", "appointments", "records", "followups"];
      const loaded = {};
      await Promise.all(
        collections.map(async (colName) => {
          const ref = this.firebase.fsMod.collection(
            this.firebase.db,
            "clinics",
            this.user.uid,
            colName
          );
          const snap = await this.firebase.fsMod.getDocs(ref);
          loaded[colName] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        })
      );
      this.state = loaded;
      return;
    }

    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) {
      this.state = buildSeedData();
      this.persistLocal();
    } else {
      try {
        const parsed = JSON.parse(raw);
        this.state = {
          patients: Array.isArray(parsed.patients) ? parsed.patients : [],
          appointments: Array.isArray(parsed.appointments) ? parsed.appointments : [],
          records: Array.isArray(parsed.records) ? parsed.records : [],
          followups: Array.isArray(parsed.followups) ? parsed.followups : []
        };
      } catch {
        this.state = buildSeedData();
        this.persistLocal();
      }
    }
  }

  persistLocal() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(this.state));
  }

  async saveEntity(collectionName, payload, existingId = null) {
    const id = existingId || generateId(collectionName.slice(0, 3));
    const record = { id, ...payload };

    if (this.mode === "firebase" && this.firebase && this.user) {
      const { db, fsMod } = this.firebase;
      const docRef = fsMod.doc(db, "clinics", this.user.uid, collectionName, id);
      const { id: _ignored, ...firestoreData } = record;
      await fsMod.setDoc(docRef, firestoreData, { merge: true });
    }

    const list = this.state[collectionName];
    const index = list.findIndex((item) => item.id === id);
    if (index >= 0) {
      list[index] = record;
    } else {
      list.unshift(record);
    }

    if (this.mode === "local") {
      this.persistLocal();
    }
    return record;
  }

  async deleteEntity(collectionName, id) {
    if (this.mode === "firebase" && this.firebase && this.user) {
      const { db, fsMod } = this.firebase;
      const docRef = fsMod.doc(db, "clinics", this.user.uid, collectionName, id);
      await fsMod.deleteDoc(docRef);
    }

    this.state[collectionName] = this.state[collectionName].filter((item) => item.id !== id);
    if (this.mode === "local") {
      this.persistLocal();
    }
  }
}

export const store = new ClinicalStore();
