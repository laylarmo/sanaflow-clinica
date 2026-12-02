/**
 * Configuração do Firebase (Firebase Console -> Configurações do Projeto -> Seus apps -> Web).
 * Substitua os valores abaixo pelos do seu projeto Firebase para ativar login e banco online.
 * Enquanto mantiver os valores de exemplo, o sistema permite testar normalmente no Modo Local.
 */
export const firebaseConfig = {
  apiKey: "COLE_SUA_API_KEY_AQUI",
  authDomain: "SEU-PROJETO.firebaseapp.com",
  projectId: "SEU-PROJETO",
  storageBucket: "SEU-PROJETO.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:000000000000"
};

export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.startsWith("COLE_") &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.startsWith("SEU-")
  );
}
