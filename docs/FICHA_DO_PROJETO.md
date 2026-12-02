# Etapa 1 — Ficha do Projeto

> **Status:** Pronta para apresentação e aprovação do professor antes da entrega final.

## 1. Identificação do Projeto
- **Nome do Sistema:** **SanaFlow** — Gestão Clínica Simplificada
- **Tema Escolhido:** Gestão clínica (agendamentos, prontuários e retornos)
- **Stack Definida:** HTML5, CSS3, JavaScript (ES Modules), **Firebase Authentication**, **Cloud Firestore** e **Firebase Hosting** + versionamento no **GitHub**.

---

## 2. A Dor (Qual problema o sistema resolve?)
Pequenas clínicas e consultórios multidisciplinares ainda dependem de planilhas soltas, agendas em papel ou mensagens perdidas no WhatsApp para marcar consultas, registrar evoluções de pacientes e lembrar de retornos. Isso gera **conflitos de horário (dois pacientes no mesmo horário)**, **perda de histórico clínico entre atendimentos** e **esquecimento de retornos importantes**, prejudicando o acompanhamento do paciente e a receita da clínica.

## 3. O Usuário Final (Quem vai operar o sistema no dia a dia?)
1. **Recepcionista / Secretária da Clínica:** cadastra agendamentos, verifica disponibilidade de horários, confirma presenças e acompanha a lista de retornos pendentes para contato.
2. **Profissional de Saúde (Médico, Psicólogo, Fisioterapeuta, Dentista, Nutricionista):** consulta a agenda do dia, registra a evolução clínica (prontuário) de cada atendimento e define a data prevista de retorno ao final da consulta.

## 4. O MVP (Exatamente 3 funcionalidades essenciais)
1. **Agenda Inteligente de Consultas:** cadastro, edição, filtro por data/status e mudança rápida de status (`Agendada`, `Em atendimento`, `Concluída`, `Cancelada`), com **validação automática contra conflito de horários e campos obrigatórios**.
2. **Prontuário Eletrônico do Paciente:** histórico cronológico por paciente com registro de atendimento estruturado (queixa principal, avaliação/conduta e observações), busca rápida e **prevenção de cadastro duplicado de paciente (CPF/telefone)**.
3. **Controle de Retornos e Acompanhamento:** painel dedicado aos retornos programados com cálculo automático de prioridade (`Atrasado`, `Para hoje`, `Próximos 7 dias`, `Concluído`) e ação rápida para reagendar em um clique.

## 5. A Identidade Visual e Referências
- **Nome:** SanaFlow
- **Proposta Estética:** Minimalismo clínico acolhedor ("Calm Clinical Workspace"), fugindo do visual genérico roxo/azul escuro padrão de IAs. Fundo claro quente (`#F7F8F6`), cartões limpos com bordas sutis (`#E3E8E5`), destaque verde-esmeralda terapêutico (`#0F766E`) e acento âmbar apenas para alertas de retorno (`#D97706`).
- **Paleta de Cores:**
  - Primária (Ação / Marca): `#0F766E` (Teal Clínico) e `#115E59` (Hover)
  - Superfície / Fundo: `#F7F8F6` (Off-white mineral) e `#FFFFFF` (Cards)
  - Texto Principal / Secundário: `#142220` e `#526360`
  - Bordas: `#DCE3E0`
  - Semânticas: Sucesso `#15803D`, Alerta/Retorno `#D97706`, Erro/Cancelado `#B91C1C`
- **Tipografia:**
  - Títulos: `Instrument Serif` ou `Plus Jakarta Sans` (peso 700, tracking fechado)
  - Interface e textos: `Plus Jakarta Sans` (legibilidade em formulários e prontuários)
  - Códigos, horários e datas: `JetBrains Mono` (alinhamento tabular em horários de agenda)
- **Sistemas de Referência:**
  - **Jane App** (clareza na agenda clínica e prontuário limpo)
  - **Linear** (atalhos rápidos, filtros de status em pílula e hierarquia tipográfica)
  - **Doctoralia Pro** (fluxo objetivo de marcação e retorno do paciente)
  - **Componentes inspirados em 21st.dev:** Barra lateral compacta responsiva, cards de métrica com borda fina, timeline vertical de prontuário e gaveta lateral (*drawer*) para visualização rápida sem perder a página atual.
