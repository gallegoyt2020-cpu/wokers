**
 * Cloudflare Worker — Reenvío de formulario a Telegram
 *
 * Variables de entorno a configurar en el dashboard de Cloudflare
 * (Workers > tu-worker > Settings > Variables and Secrets):
 *
 *   TELEGRAM_BOT_TOKEN  →  El token que te dio @BotFather, ej: 123456:ABCdef...
 *   TELEGRAM_CHAT_ID    →  Tu chat ID de Telegram, ej: -100123456789
 *                          (para obtenerlo: envía un mensaje a tu bot y visita
 *                           https://api.telegram.org/bot<TOKEN>/getUpdates)
 */

export default {
  async fetch(request, env) {
    // Solo aceptar POST
    if (request.method !== "POST") {
      return new Response("Método no permitido", { status: 405 });
    }

    // Cabecera CORS para que Hostinger pueda llamar al worker
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    let nombre, telefono, email, motivo;

    // Leer el cuerpo como JSON o como form-urlencoded
    const contentType = request.headers.get("content-type") || "";

    if (contentType.includes("application/json")) {
      const body = await request.json();
      ({ nombre, telefono, email, motivo } = body);
    } else {
      const formData = await request.formData();
      nombre   = formData.get("nombre");
      telefono = formData.get("telefono");
      email    = formData.get("email");
      motivo   = formData.get("motivo");
    }

    // Validación básica en el worker
    if (!nombre || !telefono || !email || !motivo) {
      return new Response(
        JSON.stringify({ ok: false, error: "Faltan campos obligatorios" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Construir el mensaje para Telegram
    const mensaje =
      `🔔 *Nuevo contacto*\n\n` +
      `👤 *Nombre:* ${escapeMarkdown(nombre)}\n` +
      `📱 *Teléfono:* ${escapeMarkdown(telefono)}\n` +
      `📧 *Email:* ${escapeMarkdown(email)}\n` +
      `💬 *Motivo:* ${escapeMarkdown(motivo)}`;

    // Enviar a Telegram
    const telegramUrl = `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`;

    const telegramRes = await fetch(telegramUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: env.TELEGRAM_CHAT_ID,
        text: mensaje,
        parse_mode: "Markdown",
      }),
    });

    if (!telegramRes.ok) {
      const err = await telegramRes.text();
      return new Response(
        JSON.stringify({ ok: false, error: "Error al enviar a Telegram", detalle: err }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ ok: true, mensaje: "Mensaje enviado correctamente" }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  },
};

// Escapa caracteres especiales de Markdown para Telegram
function escapeMarkdown(text) {
  return String(text).replace(/[_*[\]()~`>#+\-=|{}.!]/g, "\\$&");
}

/**
 * ─────────────────────────────────────────────
 * INSTRUCCIONES DE DESPLIEGUE EN CLOUDFLARE
 * ─────────────────────────────────────────────
 *
 * 1. Ve a https://dash.cloudflare.com → Workers & Pages → Create
 * 2. Crea un nuevo Worker (nombre sugerido: "formulario-contacto")
 * 3. Pega el contenido de este archivo en el editor y haz clic en "Deploy"
 * 4. Ve a Settings → Variables and Secrets y agrega:
 *      - TELEGRAM_BOT_TOKEN  (tipo: Secret)
 *      - TELEGRAM_CHAT_ID    (tipo: Secret)
 * 5. Copia la URL del worker (ej: https://formulario-contacto.TU-USUARIO.workers.dev)
 *    y pégala en index.php donde dice WORKER_URL
 */
