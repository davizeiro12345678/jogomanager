import type { PrivacyWords } from "./privacy";

const es: PrivacyWords = {
  title: "Política de privacidad",
  translation:
    "Esta es una traducción para facilitar la lectura. Si hay diferencias entre las dos versiones, vale la versión en portugués.",
  original: "Leer en portugués",
  back: "Volver a la traducción",
  intro:
    "Esta página explica, en un lenguaje sencillo, qué hace Pro Football Manager 3D con tus datos.",
  updated:
    "Actualizada el <time>30 de diciembre de 2026</time>. Los datos completos de la tarjeta los procesa Stripe y JogoManager no los guarda.",
  blocks: [
    {
      title: "Qué guardamos",
      body: "Para jugar no hace falta crear una cuenta: la carrera se guarda en tu propio navegador. Cuando entras con correo o con una cuenta de Google, guardamos la dirección de correo, el identificador de la cuenta, el apodo de entrenador que elijas y los datos de tu carrera (club, plantilla, temporada, logros, monedero y compras). Si permites los datos de rendimiento, guardamos también la fluidez, el navegador, el nivel de la tarjeta gráfica, la calidad gráfica, el tiempo de carga, el código de error y la versión del juego, vinculados a tu cuenta. Si activas las notificaciones, guardamos el identificador del dispositivo que las recibirá.",
    },
    {
      title: "Por qué lo guardamos",
      body: "Los datos existen para tres fines: mantener la carrera guardada y sincronizada entre dispositivos, entregar las compras hechas en la tienda y evitar abusos en el chat. No vendemos datos, no creamos perfiles publicitarios y no mostramos anuncios.",
    },
    {
      title: "Quién los procesa con nosotros",
      body: "La cuenta y la base de datos se alojan en la infraestructura del juego (Supabase). Los pagos los procesa Stripe, que recibe los datos de la tarjeta directamente: nosotros nunca vemos ni guardamos el número de la tarjeta. La narración usa servicios de voz en la nube, que reciben solo el texto narrado, sin datos personales. Si permites las estadísticas de uso, PostHog, Google Analytics y Firebase (Google) reciben qué pantallas y funciones se usan, sin tu nombre ni tu correo. Las notificaciones, cuando están activadas, las entrega Firebase. La verificación contra robots, cuando aparece al iniciar sesión, la hace Cloudflare.",
    },
    {
      title: "Chat y moderación",
      body: "Los mensajes del chat global son visibles para quien ha iniciado sesión y guardan el apodo y la hora de envío. Puedes bloquear a otro entrenador, denunciar un mensaje y borrar tus propios mensajes en cualquier momento. Las denuncias se guardan para analizarlas y para impedir la reincidencia.",
    },
    {
      title: "Solicitudes de soporte",
      body: "Al abrir una solicitud, registramos la categoría, el título, el relato, el número de seguimiento y el identificador de tu cuenta. El correo confirmado y el contenido de la solicitud se envían al servicio de atención configurado por el responsable, con una firma que valida su origen. El número de seguimiento y el estado de la entrega quedan en la base privada para evitar duplicados y permitir nuevos intentos. No incluyas contraseñas, códigos de acceso, documentos ni datos de la tarjeta en el relato. Al eliminar la cuenta también se eliminan las solicitudes guardadas en la base del juego; los mensajes ya enviados debe tratarlos el soporte.",
    },
    {
      title: "Cuentas de menores",
      body: "Las cuentas marcadas como supervisadas tienen el chat libre desactivado hasta que un responsable lo autorice y no recogen más datos personales que los necesarios para guardar la carrera. Nunca pedimos dirección, teléfono ni documentos.",
    },
    {
      title: "Durante cuánto tiempo",
      body: "Los datos de la carrera se guardan mientras exista la cuenta. Los registros de compra se conservan durante el plazo que exige la ley fiscal. Los mensajes del chat se eliminan después de doce meses.",
    },
    {
      title: "Tus derechos",
      body: "Puedes pedir acceso, corrección o eliminación de tus datos, además de la exportación de la carrera. Basta con enviar la solicitud desde la página de contacto, con el mismo correo registrado. Respondemos en un máximo de quince días.",
    },
    {
      title: "Cookies y almacenamiento local",
      body: "Usamos el almacenamiento local del navegador para guardar la carrera, las preferencias visuales, el idioma y la sesión iniciada. Para salir en un dispositivo compartido, usa la opción de cerrar sesión. Solo con tu permiso, los servicios de estadística usan cookies o almacenamiento propios para medir el uso, y puedes desactivarlo en las opciones de esta página. No hay cookies de publicidad ni seguimiento entre sitios.",
    },
  ],
};
export default es;
