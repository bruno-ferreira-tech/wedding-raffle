/**
 * Endereço da festa (slug), no mesmo formato que a API grava: sem acento,
 * minúsculo, "&" vira "e" e espaços viram hífen. Serve para a prévia no
 * painel; quem decide o valor final é a API.
 */
export function paraEndereco(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' e ')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}
