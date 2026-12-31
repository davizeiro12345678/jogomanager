import { featureMessages, type FeatureMessages } from "./feature-messages";
import type { Lang } from "./locale-catalog";

const pt = {
  title_in: "Entrar na sua conta",
  title_up: "Criar sua conta",
  title_reset: "Recuperar sua senha",
  title_update: "Definir nova senha",
  title_magic: "Entrar sem senha",
  hint_in: "Continue sua carreira de onde parou.",
  hint_up: "Guarde sua carreira na conta e continue em outro aparelho.",
  hint_reset: "Enviaremos um link para o e-mail da sua conta.",
  hint_update: "Escolha uma senha com pelo menos 8 caracteres.",
  hint_magic: "Receba um link ou código no e-mail da sua conta.",
  submit_in: "Entrar com e-mail",
  submit_up: "Criar conta com e-mail",
  submit_reset: "Enviar link de recuperação",
  submit_update: "Salvar nova senha",
  submit_magic: "Enviar link de acesso",
  submit_code: "Confirmar código e entrar",

  name: "Nome do treinador",
  email: "E-mail",
  code: "Código recebido por e-mail",
  codeAgain: "Pedir outro link ou código",
  password: "Senha",
  newPassword: "Nova senha",
  passwordHint: "Use pelo menos 8 caracteres e evite senhas usadas em outros sites.",
  confirmPassword: "Confirmar senha",
  showPassword: "Mostrar senha",
  forgot: "Esqueci minha senha",

  loading: "Carregando formas de entrar",
  err_methods:
    "Não foi possível carregar as formas de entrar. Confira sua conexão e tente novamente.",
  otherWays: "Outras formas de entrar",
  withProvider: "Continuar com {provider}",
  passkey: "Entrar com chave de acesso",
  passkeyHint:
    "Use uma chave já cadastrada. Para cadastrar a primeira, entre na conta e abra seu perfil.",
  passkeyUnsupported:
    "Para usar uma chave, abra o endereço oficial do jogo em um navegador com suporte a chaves de acesso.",
  magicLink: "Entrar por link ou código de e-mail",
  noAccount: "Não tem conta? Cadastre-se",
  backToSignIn: "Voltar para entrar",
  signupOff: "O cadastro está indisponível no momento. Se você já tem conta, volte para entrar.",
  legal: "Ao criar uma conta, você aceita os termos de uso e a política de privacidade.",
  terms: "Termos de uso",
  privacy: "Política de privacidade",

  linkSent:
    "Confira seu e-mail e abra o link de acesso. Se a mensagem trouxer um código, você também pode digitá-lo abaixo.",
  resetSent:
    "Se houver uma conta com esse e-mail, você receberá as instruções de recuperação. Confira também o spam.",
  ok_password: "Senha atualizada. Você já pode continuar sua carreira.",
  confirmSent:
    "Confira sua caixa de entrada para concluir o cadastro. Se já tiver uma conta, entre ou recupere sua senha.",
  resend: "Reenviar confirmação",
  resent: "Se o cadastro estiver pendente, um novo link será enviado. Confira também o spam.",
  continueCareer: "Continuar minha carreira",

  checking: "Abrindo a verificação de segurança",
  signedIn: "Você já está conectado",
  continueGame: "Continuar para o jogo",
  switchAccount: "Sair e entrar com outra conta",

  asideTitle: "Sua carreira em qualquer aparelho",
  asideSave: "Salve a carreira na sua conta quando estiver conectado.",
  asideStore: "Encontre as compras ligadas à sua conta.",
  asideDevice: "Continue com a mesma conta em outro aparelho.",
  asideGuest: "Também dá para jogar sem conta. Nesse caso, guarde uma cópia da carreira.",
  community: "Conhecer a comunidade",

  err_mismatch: "As senhas precisam ser iguais.",
  err_link: "O link não pôde ser validado. Tente entrar novamente ou peça outro e-mail.",
  err_recovery: "Abra o link de recuperação recebido por e-mail para definir uma nova senha.",
  err_session: "Não foi possível verificar sua conta. Confira sua conexão e tente novamente.",
  err_continue: "Não foi possível continuar. Confira sua conexão e tente novamente.",
  err_signOut: "Não foi possível sair agora. Confira sua conexão e tente novamente.",
  err_callbackEmail:
    "O link ou código de e-mail expirou ou não pôde ser validado. Solicite outro e-mail de acesso.",
  err_callbackProvider:
    "Não foi possível concluir a entrada por esse serviço. Tente outra forma ou entre com e-mail.",
  err_invalid_credentials: "E-mail ou senha incorretos. Confira os dados ou recupere sua senha.",
  err_email_not_confirmed:
    "Confirme seu e-mail antes de entrar. Confira a caixa de entrada e o spam.",
  err_user_already_exists:
    "Não foi possível concluir o cadastro. Tente entrar ou recuperar sua senha.",
  err_weak_password: "Escolha uma senha mais forte, com pelo menos 8 caracteres.",
  err_same_password: "Escolha uma senha diferente da anterior.",
  err_signup_disabled: "O cadastro está indisponível no momento. Tente novamente mais tarde.",
  err_over_email_send_rate_limit: "Aguarde alguns minutos antes de pedir outro e-mail.",
  err_over_request_rate_limit: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
  err_provider_disabled: "Esta forma de entrar está indisponível. Escolha outra.",
  // The provider gives one answer to a wrong code and to an old one.
  err_otp_expired: "O código está errado ou expirou. Confira os números ou peça um novo e-mail.",
  // It is also the answer for an address without an account: no account is made here.
  err_otp_disabled:
    "Não foi possível enviar o link para este e-mail. Confira o endereço ou crie uma conta.",
  err_captcha_failed:
    "A verificação de segurança não foi aceita. Tente novamente ou entre com uma conta vinculada, como a do Google.",
  err_signIn: "Não foi possível entrar agora. Confira sua conexão e tente novamente.",
  err_request: "Não foi possível concluir o pedido. Confira sua conexão e tente novamente.",
} satisfies Record<string, string>;

const messages: FeatureMessages<keyof typeof pt> = {
  pt,
  en: {
    title_in: "Sign in to your account",
    title_up: "Create your account",
    title_reset: "Recover your password",
    title_update: "Set a new password",
    title_magic: "Sign in without a password",
    hint_in: "Pick up your career where you left off.",
    hint_up: "Keep your career in the account and continue on another device.",
    hint_reset: "We will send a link to your account's email.",
    hint_update: "Choose a password with at least 8 characters.",
    hint_magic: "Get a link or code at your account's email.",
    submit_in: "Sign in with email",
    submit_up: "Create account with email",
    submit_reset: "Send recovery link",
    submit_update: "Save new password",
    submit_magic: "Send sign-in link",
    submit_code: "Confirm code and sign in",

    name: "Manager name",
    email: "Email",
    code: "Code received by email",
    codeAgain: "Ask for another link or code",
    password: "Password",
    newPassword: "New password",
    passwordHint: "Use at least 8 characters and avoid passwords from other sites.",
    confirmPassword: "Confirm password",
    showPassword: "Show password",
    forgot: "I forgot my password",

    loading: "Loading the ways to sign in",
    err_methods: "The ways to sign in could not be loaded. Check your connection and try again.",
    otherWays: "Other ways to sign in",
    withProvider: "Continue with {provider}",
    passkey: "Sign in with a passkey",
    passkeyHint:
      "Use a passkey you already registered. To register the first one, sign in and open your profile.",
    passkeyUnsupported:
      "To use a passkey, open the official game address in a browser that supports passkeys.",
    magicLink: "Sign in with an email link or code",
    noAccount: "No account yet? Sign up",
    backToSignIn: "Back to sign in",
    signupOff: "Sign-up is unavailable at the moment. If you have an account, go back to sign in.",
    legal: "By creating an account, you accept the terms of use and the privacy policy.",
    terms: "Terms of use",
    privacy: "Privacy policy",

    linkSent:
      "Check your email and open the sign-in link. If the message has a code, you can also type it below.",
    resetSent:
      "If there is an account with this email, you will receive recovery instructions. Check spam too.",
    ok_password: "Password updated. You can now continue your career.",
    confirmSent:
      "Check your inbox to finish signing up. If you already have an account, sign in or recover your password.",
    resend: "Resend confirmation",
    resent: "If the sign-up is pending, a new link will be sent. Check spam too.",
    continueCareer: "Continue my career",

    checking: "Opening the security check",
    signedIn: "You are already signed in",
    continueGame: "Continue to the game",
    switchAccount: "Sign out and use another account",

    asideTitle: "Your career on any device",
    asideSave: "Save the career to your account while you are signed in.",
    asideStore: "Find the purchases linked to your account.",
    asideDevice: "Continue with the same account on another device.",
    asideGuest: "You can also play without an account. In that case, keep a copy of your career.",
    community: "Meet the community",

    err_mismatch: "The passwords must match.",
    err_link: "The link could not be validated. Try signing in again or ask for another email.",
    err_recovery: "Open the recovery link you received by email to set a new password.",
    err_session: "Your account could not be checked. Check your connection and try again.",
    err_continue: "Could not continue. Check your connection and try again.",
    err_signOut: "Could not sign out right now. Check your connection and try again.",
    err_callbackEmail:
      "The email link or code expired or could not be validated. Ask for another sign-in email.",
    err_callbackProvider:
      "Signing in with that service could not be completed. Try another way or use email.",
    err_invalid_credentials:
      "Wrong email or password. Check what you typed or recover your password.",
    err_email_not_confirmed:
      "Confirm your email before signing in. Check your inbox and the spam folder.",
    err_user_already_exists:
      "The sign-up could not be completed. Try signing in or recovering your password.",
    err_weak_password: "Choose a stronger password, with at least 8 characters.",
    err_same_password: "Choose a password different from the previous one.",
    err_signup_disabled: "Sign-up is unavailable at the moment. Try again later.",
    err_over_email_send_rate_limit: "Wait a few minutes before asking for another email.",
    err_over_request_rate_limit: "Too many attempts. Wait a few minutes and try again.",
    err_provider_disabled: "This way to sign in is unavailable. Choose another.",
    err_otp_expired: "The code is wrong or has expired. Check the digits or ask for a new email.",
    err_otp_disabled:
      "We could not send a link to this email. Check the address or create an account.",
    err_captcha_failed:
      "The security check was not accepted. Try again or sign in with a linked account, such as Google.",
    err_signIn: "Could not sign in right now. Check your connection and try again.",
    err_request: "The request could not be completed. Check your connection and try again.",
  },
  es: {
    title_in: "Entrar en tu cuenta",
    title_up: "Crear tu cuenta",
    title_reset: "Recuperar tu contraseña",
    title_update: "Definir una contraseña nueva",
    title_magic: "Entrar sin contraseña",
    hint_in: "Sigue tu carrera donde la dejaste.",
    hint_up: "Guarda tu carrera en la cuenta y continúa en otro dispositivo.",
    hint_reset: "Enviaremos un enlace al correo de tu cuenta.",
    hint_update: "Elige una contraseña de al menos 8 caracteres.",
    hint_magic: "Recibe un enlace o código en el correo de tu cuenta.",
    submit_in: "Entrar con correo",
    submit_up: "Crear cuenta con correo",
    submit_reset: "Enviar enlace de recuperación",
    submit_update: "Guardar la contraseña nueva",
    submit_magic: "Enviar enlace de acceso",
    submit_code: "Confirmar código y entrar",

    name: "Nombre del entrenador",
    email: "Correo electrónico",
    code: "Código recibido por correo",
    codeAgain: "Pedir otro enlace o código",
    password: "Contraseña",
    newPassword: "Contraseña nueva",
    passwordHint: "Usa al menos 8 caracteres y evita contraseñas de otros sitios.",
    confirmPassword: "Confirmar contraseña",
    showPassword: "Mostrar contraseña",
    forgot: "Olvidé mi contraseña",

    loading: "Cargando las formas de entrar",
    err_methods:
      "No se pudieron cargar las formas de entrar. Revisa tu conexión e inténtalo de nuevo.",
    otherWays: "Otras formas de entrar",
    withProvider: "Continuar con {provider}",
    passkey: "Entrar con clave de acceso",
    passkeyHint:
      "Usa una clave ya registrada. Para registrar la primera, entra en la cuenta y abre tu perfil.",
    passkeyUnsupported:
      "Para usar una clave, abre la dirección oficial del juego en un navegador compatible con claves de acceso.",
    magicLink: "Entrar con enlace o código por correo",
    noAccount: "¿No tienes cuenta? Regístrate",
    backToSignIn: "Volver a entrar",
    signupOff:
      "El registro no está disponible en este momento. Si ya tienes cuenta, vuelve a entrar.",
    legal: "Al crear una cuenta, aceptas los términos de uso y la política de privacidad.",
    terms: "Términos de uso",
    privacy: "Política de privacidad",

    linkSent:
      "Revisa tu correo y abre el enlace de acceso. Si el mensaje trae un código, también puedes escribirlo abajo.",
    resetSent:
      "Si hay una cuenta con ese correo, recibirás las instrucciones de recuperación. Revisa también el spam.",
    ok_password: "Contraseña actualizada. Ya puedes continuar tu carrera.",
    confirmSent:
      "Revisa tu bandeja de entrada para terminar el registro. Si ya tienes una cuenta, entra o recupera tu contraseña.",
    resend: "Reenviar confirmación",
    resent: "Si el registro está pendiente, se enviará un enlace nuevo. Revisa también el spam.",
    continueCareer: "Continuar mi carrera",

    checking: "Abriendo la verificación de seguridad",
    signedIn: "Ya has iniciado sesión",
    continueGame: "Continuar al juego",
    switchAccount: "Salir y entrar con otra cuenta",

    asideTitle: "Tu carrera en cualquier dispositivo",
    asideSave: "Guarda la carrera en tu cuenta cuando hayas entrado.",
    asideStore: "Encuentra las compras vinculadas a tu cuenta.",
    asideDevice: "Continúa con la misma cuenta en otro dispositivo.",
    asideGuest: "También puedes jugar sin cuenta. En ese caso, guarda una copia de la carrera.",
    community: "Conocer la comunidad",

    err_mismatch: "Las contraseñas deben ser iguales.",
    err_link: "No se pudo validar el enlace. Intenta entrar de nuevo o pide otro correo.",
    err_recovery:
      "Abre el enlace de recuperación que recibiste por correo para definir una contraseña nueva.",
    err_session: "No se pudo verificar tu cuenta. Revisa tu conexión e inténtalo de nuevo.",
    err_continue: "No se pudo continuar. Revisa tu conexión e inténtalo de nuevo.",
    err_signOut: "No se pudo salir ahora. Revisa tu conexión e inténtalo de nuevo.",
    err_callbackEmail:
      "El enlace o código del correo caducó o no se pudo validar. Pide otro correo de acceso.",
    err_callbackProvider:
      "No se pudo completar la entrada con ese servicio. Prueba otra forma o entra con correo.",
    err_invalid_credentials:
      "Correo o contraseña incorrectos. Revisa los datos o recupera tu contraseña.",
    err_email_not_confirmed:
      "Confirma tu correo antes de entrar. Revisa la bandeja de entrada y el spam.",
    err_user_already_exists:
      "No se pudo completar el registro. Intenta entrar o recuperar tu contraseña.",
    err_weak_password: "Elige una contraseña más segura, de al menos 8 caracteres.",
    err_same_password: "Elige una contraseña distinta de la anterior.",
    err_signup_disabled:
      "El registro no está disponible en este momento. Inténtalo de nuevo más tarde.",
    err_over_email_send_rate_limit: "Espera unos minutos antes de pedir otro correo.",
    err_over_request_rate_limit: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
    err_provider_disabled: "Esta forma de entrar no está disponible. Elige otra.",
    err_otp_expired: "El código es incorrecto o caducó. Revisa los números o pide un nuevo correo.",
    err_otp_disabled:
      "No se pudo enviar el enlace a este correo. Revisa la dirección o crea una cuenta.",
    err_captcha_failed:
      "La verificación de seguridad no se aceptó. Inténtalo de nuevo o entra con una cuenta vinculada, como la de Google.",
    err_signIn: "No se pudo entrar ahora. Revisa tu conexión e inténtalo de nuevo.",
    err_request: "No se pudo completar la solicitud. Revisa tu conexión e inténtalo de nuevo.",
  },
};

export type AuthText = Readonly<Record<keyof typeof pt, string>>;
export const authMessages = (lang: Lang): AuthText => featureMessages(lang, messages);
