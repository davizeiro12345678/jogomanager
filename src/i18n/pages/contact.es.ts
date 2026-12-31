import type { ContactWords } from "./contact";

const es: ContactWords = {
  title: "Contacto y soporte",
  intro:
    "Elige el asunto para llegar antes a quien lo resuelve. El plazo de respuesta depende de la cantidad de solicitudes.",
  updated: "Página actualizada el <time>30 de diciembre de 2026</time>.",
  officialTitle: "Contactos oficiales y comunidad",
  official:
    "Para carrera, compras o privacidad, usa el correo principal. Si no recibes respuesta o quieres hablar de desarrollo, usa el secundario.",
  mainEmail: "Correo principal",
  otherEmail: "Correo secundario",
  discord: "Comunidad en Discord",
  discordText:
    "Para tácticas, dudas generales y sugerencias. Es un espacio público, no un canal para datos de la cuenta. El perfil del creador allí es {user} ({name}) y no sustituye al soporte.",
  discordJoin: "Entrar en el servidor oficial",
  warning:
    "<b>Nunca pedimos la contraseña, un código de verificación ni los datos completos de la tarjeta.</b> Desconfía de cualquier petición de ese tipo en nombre del juego y no envíes esos datos ni comprobantes con información personal.",
  reproduceTitle: "Ayuda a reproducir el problema",
  reproduce: [
    "Indica la página, el dispositivo y el navegador en que ocurrió.",
    "Describe la acción, el resultado esperado y lo que apareció en la pantalla.",
    "Para una carrera, anota club, temporada y jornada; guarda una copia exportada.",
    "Para compras, usa el canal de atención y el número del pedido. No publiques comprobantes con datos personales en el servidor.",
  ],
  channels: [
    {
      title: "Problema con una compra",
      body: "Si pagaste un paquete y no lo recibiste, abre la página de compras y comprueba el estado del pedido. Si sigue pendiente, escribe al correo principal con el número del pedido y la fecha aproximada. No envíes datos de la tarjeta.",
      cta: "Ver mis compras",
    },
    {
      title: "Carrera bloqueada o progreso perdido",
      body: "Antes de cambiar o reemplazar la carrera, no borres los datos del navegador y descarga una copia desde el perfil. Si la carrera no se abre, usa “Descargar mis datos” en la página de privacidad. Después describe club, temporada, jornada, dispositivo y el estado de sincronización que aparece.",
      cta: "Descargar copia en el perfil",
    },
    {
      title: "Denunciar o bloquear en el chat",
      body: "Todos los mensajes tienen la opción de denunciar y de bloquear al autor. Las denuncias llegan directamente a la moderación y se revisan una a una; los bloqueos valen al momento y ocultan a ese entrenador en tu chat.",
      cta: "Ir al chat",
    },
    {
      title: "Privacidad y eliminación de la cuenta",
      body: "Las solicitudes de acceso, corrección, exportación o eliminación de datos deben hacerse desde la cuenta registrada. La política explica qué datos existen y cuánto tiempo se guardan.",
      cta: "Leer la política",
    },
    {
      title: "Sugerir un club, una liga o una corrección de plantilla",
      body: "¿Falta un club de tu ciudad o una plantilla está desactualizada? Tú mismo puedes registrar clubes y jugadores, y las sugerencias entran en la cola de revisión de la base oficial.",
      cta: "Registrar un club o jugador",
    },
  ],
};
export default es;
