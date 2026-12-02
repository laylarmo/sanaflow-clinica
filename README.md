# SanaFlow — Sistema de Gestão Clínica

Sistema web construído para o trabalho **Projeto Web com Vibe Coding**, com foco em **Gestão Clínica** (agendamentos, prontuários eletrônicos e retornos) utilizando **Firebase** (Authentication, Cloud Firestore e Hosting) e **GitHub**.

## Estrutura do Projeto

- `public/` — Aplicação web responsiva (HTML5, CSS3 e JavaScript ES Modules):
  - `public/index.html` — Estrutura das telas de login, agenda, prontuários e retornos
  - `public/css/styles.css` — Identidade visual *Calm Clinical Workspace* e responsividade mobile
  - `public/js/firebase-config.js` — Configuração do projeto Firebase
  - `public/js/store.js` — Camada de dados (Firebase Auth + Firestore com fallback automático para Modo Local) e regras de validação
  - `public/js/ui.js` — Helpers seguros de interface, modais e toasts
  - `public/js/app.js` — Controlador principal da aplicação
- `docs/FICHA_DO_PROJETO.md` — **Etapa 1** completa para apresentação ao professor
- `docs/DOCUMENTACAO_PROMPTS.md` — **Documentação** com prompt inicial e prompts de correção
- `docs/GUIA_GITHUB_FIREBASE.md` — Passo a passo para conectar GitHub + Firebase e publicar online
- `firebase.json` e `firestore.rules` — Configuração de hospedagem e segurança do banco

## Como testar localmente agora

Como o projeto usa ES Modules (`type="module"`), sirva a pasta `public/` por um servidor local (por exemplo, Live Server do VS Code/Antigravity, `npx serve public` ou `python -m http.server 5500 -d public`) e clique em **Entrar no Modo Local (Demonstração rápida)** para testar imediatamente, ou configure suas chaves em `public/js/firebase-config.js` para usar o Firebase.
