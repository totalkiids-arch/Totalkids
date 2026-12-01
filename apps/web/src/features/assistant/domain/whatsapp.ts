/** Mensaje con que se abre el chat de WhatsApp. */
export const WHATSAPP_GREETING = "¡Hola! Vengo de la tienda Total Kids y tengo una consulta.";

/**
 * Enlace al chat de WhatsApp (https://wa.me/<número>?text=…). Acepta el número
 * con o sin "+", espacios o guiones; uno chileno de 9 dígitos recibe el 56.
 * null si no es un número válido.
 */
export function whatsappUrl(number: string, text = WHATSAPP_GREETING): string | null {
  let digits = number.replace(/\D/g, "");
  if (digits.length === 9) digits = `56${digits}`;
  if (digits.length < 10 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
