# Guia Passo a Passo — GitHub e Firebase (Etapa 2)

Este guia cobre tudo o que depende das suas contas externas (**GitHub** e **Firebase**) para colocar o **SanaFlow** no ar e completar a entrega.

---

## Parte 1 — Configurar o Firebase (Banco, Login e Hospedagem)

1. Acesse o [Firebase Console](https://console.firebase.google.com/) (conta Google +18) e clique em **Adicionar projeto** (ex.: `sanaflow-clinica`).
2. **Ativar Login (Authentication):**
   - No menu lateral, clique em **Build > Authentication > Vamos começar**.
   - Em **Provedores de login**, ative **E-mail/senha** e salve.
3. **Ativar Banco de Dados (Cloud Firestore):**
   - No menu lateral, clique em **Build > Firestore Database > Criar banco de dados**.
   - Escolha a região mais próxima (ex.: `southamerica-east1` - São Paulo) e inicie em **Modo de produção**.
   - Na aba **Regras**, cole o conteúdo do arquivo [`firestore.rules`](../firestore.rules) deste projeto e publique.
4. **Conectar o App Web ao Código:**
   - Em **Configurações do Projeto** (engrenagem) > **Seus apps**, clique no ícone Web (`</>`).
   - Registre o app (ex.: `sanaflow-web`) e copie o objeto `firebaseConfig`.
   - Abra [`public/js/firebase-config.js`](../public/js/firebase-config.js) e substitua os valores de exemplo pelos do seu projeto.

---

## Parte 2 — Criar Repositório no GitHub e Fazer Commits Frequentes

No terminal, dentro da pasta `sanaflow-clinica`:

```powershell
git init
git add .
git commit -m "feat: estrutura inicial, ficha do projeto e MVP SanaFlow"
```

Crie um repositório no [GitHub](https://github.com/new) (ex.: `sanaflow-clinica`) e conecte:

```powershell
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/sanaflow-clinica.git
git push -u origin main
```

---

## Parte 3 — Publicar no Firebase Hosting (e Deploy Automático com GitHub)

1. Instale o Firebase CLI (caso ainda não tenha) e faça login:
   ```powershell
   npm install -g firebase-tools
   firebase login
   ```
2. Copie `.firebaserc.example` para `.firebaserc` e coloque o ID real do seu projeto Firebase.
3. Para publicar manualmente agora:
   ```powershell
   firebase deploy
   ```
4. *(Opcional recomendado no documento)* Para configurar **deploy automático a cada commit no GitHub**:
   ```powershell
   firebase init hosting:github
   ```
   Siga o assistente para autorizar o GitHub e gerar o workflow do GitHub Actions na branch `main`.

---

## Parte 4 — Teste Final (Antes da Apresentação)

1. Abra o link público gerado pelo Firebase (`https://SEU-PROJETO.web.app`).
2. Crie uma conta na tela inicial de login e teste os **3 fluxos do MVP**:
   - Cadastrar paciente (e testar tentativa de duplicar CPF/telefone).
   - Agendar consulta (e testar tentativa de conflito no mesmo horário/profissional).
   - Registrar evolução no prontuário marcando retorno automático e conferir na aba **Retornos**.
3. **Teste em outro dispositivo (celular):** abra o mesmo link no celular, faça login com a mesma conta e confirme que os dados sincronizaram e que a barra inferior mobile funciona bem.
4. Tire os **prints antes e depois** e anexe em [`docs/DOCUMENTACAO_PROMPTS.md`](./DOCUMENTACAO_PROMPTS.md).
