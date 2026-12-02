# Documentação de Desenvolvimento — SanaFlow

> **Nota para a equipe:** Este documento segue exatamente a estrutura exigida na seção **Documentação** do PDF da disciplina. Substitua os marcadores `[Inserir print ...]` pelas capturas de tela reais tiradas no navegador durante os testes da equipe.

---

## 1. Prompt Inicial Completo

```text
Crie o sistema web SanaFlow para gestão clínica simplificada (agendamentos, prontuários eletrônicos e controle de retornos), resolvendo o problema de conflitos de horário, perda de histórico clínico e esquecimento de retornos em consultórios pequenos.

Usuários finais:
1. Recepcionista (agenda consultas, cadastra pacientes, acompanha retornos pendentes).
2. Profissional de saúde (registra evoluções no prontuário e programa retornos).

MVP com exatamente 3 funcionalidades essenciais:
1. Agenda Inteligente de Consultas: criar/editar agendamentos, filtrar por data/status/busca, alterar status (Agendada, Em atendimento, Concluída, Cancelada) e impedir conflito de horário para o mesmo profissional.
2. Prontuário Eletrônico: cadastro de pacientes sem duplicidade de CPF/telefone, busca rápida e linha do tempo de evoluções clínicas (queixa principal, avaliação/conduta e orientações).
3. Controle de Retornos: painel de retornos com classificação automática (Atrasado, Para hoje, Próximos 7 dias, No prazo, Concluído) e botão de reagendamento em 1 clique.

Identidade visual e referências (evitar visual genérico):
- Paleta: fundo mineral claro (#F7F8F6), cards brancos (#FFFFFF), bordas sutis (#DCE3E0), primária verde-teal clínica (#0F766E), acento âmbar para retornos (#D97706).
- Tipografia: Instrument Serif (títulos), Plus Jakarta Sans (interface), JetBrains Mono (horários, datas e documentos).
- Referências visuais: Jane App, Linear e Doctoralia Pro, com componentes inspirados em 21st.dev (cards KPI com borda fina, timeline clínica e barra lateral responsiva).

Stack técnica:
- HTML5, CSS3 responsivo (desktop e celular) e JavaScript ES Modules.
- Integração com Firebase Authentication, Cloud Firestore e Firebase Hosting, com fallback automático para Modo Local (LocalStorage) antes da inserção das chaves do Firebase.
```

---

## 2. Registro de Auditoria e 5 Prompts de Correção

### Correção 1 — Validação de CPF com dígitos repetidos e tamanho do telefone
- **O que precisava de ajuste:** A validação inicial aceitava CPFs inválidos com 11 dígitos repetidos (ex.: `111.111.111-11`) e não limitava telefones com mais de 11 dígitos.
- **Como a equipe percebeu:** Auditoria das regras de validação de cadastro de pacientes em `public/js/store.js` testando entradas limítrofes.
- **Prompt usado para ajustar:**
  > "Revise a função `validatePatient` em `public/js/store.js` para aceitar apenas telefones com 10 ou 11 dígitos (com DDD) e rejeitar CPFs formados por todos os dígitos iguais (ex.: 00000000000 ou 11111111111), mantendo a mensagem de erro clara para o usuário."
- **Prints:**
  - Antes: `[Inserir print do formulário aceitando CPF repetido ou telefone acima de 11 dígitos]`
  - Depois: `[Inserir print da mensagem de validação exibida no modal de paciente]`

---

### Correção 2 — Tratamento unificado de erros nas operações assíncronas (Firestore)
- **O que precisava de ajuste:** A exclusão de agendamento, a troca rápida de status na lista da agenda e os botões de concluir/reabrir retorno chamavam `store.saveEntity` / `store.deleteEntity` sem `try/catch`, o que poderia falhar silenciosamente em caso de queda de rede ou permissão no Firestore.
- **Como a equipe percebeu:** Revisão de código nos manipuladores de eventos de `public/js/app.js`.
- **Prompt usado para ajustar:**
  > "Extraia um helper `runSafeAction` em `public/js/app.js` para envolver exclusões, trocas de status de agendamento e atualizações de retorno com `try/catch`, atualizando a interface e exibindo um toast de erro visível caso o Firestore falhe."
- **Prints:**
  - Antes: `[Inserir print da tela ou console antes da correção]`
  - Depois: `[Inserir print do feedback via toast após a operação]`

---

### Correção 3 — Eliminação de código duplicado na autenticação Firebase
- **O que precisava de ajuste:** Os fluxos de login (`submit`) e criação de conta (`btn-auth-register`) repetiam a mesma validação de e-mail/senha, leitura de inputs e tratamento de erro.
- **Como a equipe percebeu:** Auditoria de otimização e código sem repetições (Etapa 2, item 4).
- **Prompt usado para ajustar:**
  > "Refatore a autenticação Firebase em `public/js/app.js` criando uma única função `submitFirebaseAuth` reutilizada tanto para login quanto para cadastro de nova conta."
- **Prints:**
  - Antes: `[Inserir print da tela de login antes do ajuste]`
  - Depois: `[Inserir print da tela de login validando e-mail/senha corretamente]`

---

### Correção 4 — Ajuste do badge de retornos pendentes na navegação mobile
- **O que precisava de ajuste:** Em telas menores que `760px`, quando a barra lateral vira barra inferior com ícones empilhados acima do texto, o badge numérico de retornos pendentes competia por espaço horizontal dentro do botão.
- **Como a equipe percebeu:** Inspeção da responsividade CSS em `@media (max-width: 760px)` em `public/css/styles.css`.
- **Prompt usado para ajustar:**
  > "Ajuste `.nav-item` e `.nav-badge` no media query mobile (`max-width: 760px`) em `public/css/styles.css` para posicionar o contador de retornos no canto superior direito do ícone sem quebrar o alinhamento da barra inferior."
- **Prints:**
  - Antes: `[Inserir print em largura 375px antes do ajuste]`
  - Depois: `[Inserir print em largura 375px com o badge alinhado sobre o ícone]`

---

### Correção 5 — Bloqueio de conflito de horário na agenda e retorno de data local
- **O que precisava de ajuste:** Garantir que agendamentos no mesmo dia, horário e profissional (exceto consultas já `Cancelada`s) sejam bloqueados na criação e edição, e que a data "hoje" use o fuso horário local do navegador (`getTodayISO`) em vez de `toISOString()` UTC (que muda o dia após as 21h no Brasil).
- **Como a equipe percebeu:** Verificação de lógica de datas no fuso `-03:00` e regras de negócio da clínica.
- **Prompt usado para ajustar:**
  > "Garanta que `getTodayISO` calcule a data local sem deslocamento UTC e que `validateAppointment` bloqueie conflitos de horário no mesmo profissional, data e hora, ignorando apenas consultas com status Cancelada ou o próprio item em edição."
- **Prints:**
  - Antes: `[Inserir print tentando marcar dois pacientes no mesmo horário]`
  - Depois: `[Inserir print exibindo o alerta de conflito de horário no modal]`
