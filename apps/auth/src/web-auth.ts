import {
  createUserWithEmailAndPassword, GoogleAuthProvider, OAuthProvider, signInAnonymously,
  signInWithEmailAndPassword, signInWithPopup, type Auth,
} from 'firebase/auth'

export type SignInMethod = 'google' | 'apple' | 'email' | 'register' | 'anonymous'
export type Method = SignInMethod | 'reset'

export function authenticate(auth: Auth, method: SignInMethod, email = '', password = '') {
  switch (method) {
    case 'register': return createUserWithEmailAndPassword(auth, email, password)
    case 'email': return signInWithEmailAndPassword(auth, email, password)
    case 'google': return signInWithPopup(auth, new GoogleAuthProvider())
    case 'apple': return signInWithPopup(auth, new OAuthProvider('apple.com'))
    case 'anonymous': return signInAnonymously(auth)
  }
}

export function authError(reason: unknown) {
  const code = reason && typeof reason === 'object' && 'code' in reason ? reason.code : ''
  switch (code) {
    case 'auth/requires-recent-login': return 'Entre novamente e repita a operação. Se a exclusão já começou, confirme-a novamente em Meu perfil.'
    case 'permission-denied': return 'O Firestore recusou esta operação. Confira a confirmação do e-mail e as regras do projeto.'
    case 'unavailable': return 'O serviço está indisponível. Confira a conexão e tente novamente.'
    case 'auth/internal-error': return 'O provedor de login não respondeu. Confira se o navegador permite a janela de entrada ou use e-mail e senha.'
    case 'auth/popup-closed-by-user': return 'A janela de entrada foi fechada. Tente novamente.'
    case 'auth/popup-blocked': return 'Permita a abertura da janela de entrada no navegador.'
    case 'auth/operation-not-allowed': return 'Este método de entrada ainda precisa ser habilitado no Firebase.'
    case 'auth/unauthorized-domain': return 'Este endereço ainda precisa ser autorizado no Firebase.'
    case 'auth/weak-password': return 'Escolha uma senha que atenda à política do Firebase.'
    case 'auth/email-already-in-use': return 'Já existe uma conta para esse e-mail. Entre ou redefina a senha.'
    case 'auth/account-exists-with-different-credential': return 'Use o método que você já cadastrou para este e-mail.'
    case 'auth/network-request-failed': return 'A conexão com o Firebase falhou. Verifique a internet e tente novamente.'
    case 'auth/too-many-requests': return 'Muitas tentativas. Aguarde um pouco e tente novamente.'
    default: return 'A operação não foi concluída. Confira os dados e tente novamente.'
  }
}
