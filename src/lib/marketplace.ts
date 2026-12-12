/**
 * Marketplace LIFE24h — tipos, constantes e helpers compartilhados.
 *
 * Espelha a especificação compartilhada web + mobile (SCHEMA.md):
 * categorias, condições, taxas (Pix 5%, cartão 9%) e formato de moeda
 * são idênticos nos dois apps. Não alterar sem mudar a especificação.
 */

export type ListingStatus = "ativo" | "pausado" | "vendido";

export type Listing = {
  id: string;
  seller_id: string | null;
  seller_name: string;
  title: string;
  description: string;
  price_cents: number;
  category: string;
  condition: string;
  city: string;
  state: string;
  image_urls: string[];
  status: ListingStatus;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
};

export type PaymentMethod = "pix" | "cartao";

export type Order = {
  id: string;
  listing_id: string | null;
  listing_title: string;
  buyer_id: string;
  seller_id: string | null;
  amount_cents: number;
  shipping_cents: number;
  platform_fee_cents: number;
  seller_amount_cents: number;
  fee_percent: number;
  payment_method: PaymentMethod;
  status: string;
  is_test: boolean;
  payment_provider: string | null;
  payment_reference: string | null;
  shipping_label_url: string | null;
  tracking_code: string | null;
  created_at: string;
  updated_at: string;
};

export const CATEGORIAS = [
  "Eletrônicos",
  "Moda",
  "Casa e móveis",
  "Esporte e lazer",
  "Beleza",
  "Brinquedos",
  "Agro e indústria",
  "Outros",
] as const;

export const CONDICOES = [
  "Novo",
  "Usado — ótimo estado",
  "Usado — bom estado",
  "Usado",
] as const;

/** Taxa da plataforma sobre o preço do produto, por forma de pagamento. */
export const TAXAS: Record<PaymentMethod, number> = {
  pix: 5,
  cartao: 9,
};

export const ROTULO_PAGAMENTO: Record<PaymentMethod, string> = {
  pix: "Pix",
  cartao: "Cartão",
};

export const ROTULO_STATUS: Record<ListingStatus, string> = {
  ativo: "Ativo",
  pausado: "Pausado",
  vendido: "Vendido",
};

const formatadorBRL = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** Formata centavos como moeda pt-BR. Ex.: 24990 → "R$ 249,90". */
export function formatarBRL(cents: number): string {
  return formatadorBRL.format(cents / 100);
}

/**
 * Converte preço digitado (pt-BR) para centavos.
 * Aceita "249,90", "249.90", "1.299,90" e "250".
 * Se tiver vírgula, o ponto é separador de milhar.
 * Retorna null quando o texto não é um preço válido (> 0).
 */
export function parsePrecoParaCents(texto: string): number | null {
  const limpo = texto.trim().replace(/^R\$\s*/i, "").replace(/\s+/g, "");
  if (!limpo) return null;

  let normalizado: string;
  if (limpo.includes(",")) {
    normalizado = limpo.replace(/\./g, "").replace(",", ".");
  } else {
    normalizado = limpo;
  }

  if (!/^\d+(\.\d{1,2})?$/.test(normalizado)) return null;

  const valor = Number(normalizado);
  if (!Number.isFinite(valor) || valor <= 0) return null;

  return Math.round(valor * 100);
}

export type Divisao = {
  feePercent: number;
  feeCents: number;
  sellerCents: number;
};

/** Divisão do valor: taxa da plataforma e quanto o vendedor recebe. */
export function calcularDivisao(
  priceCents: number,
  metodo: PaymentMethod,
): Divisao {
  const feePercent = TAXAS[metodo];
  const feeCents = Math.round((priceCents * feePercent) / 100);
  return { feePercent, feeCents, sellerCents: priceCents - feeCents };
}

/**
 * Link da live web com o produto fixado ("Vender ao vivo").
 * Sem EXPO_PUBLIC_LIFE24_WEB_URL configurada, devolve só o caminho.
 */
export function linkLiveDoProduto(listingId: string): {
  url: string;
  configurado: boolean;
} {
  const base = (process.env.EXPO_PUBLIC_LIFE24_WEB_URL ?? "")
    .trim()
    .replace(/\/+$/, "");
  const caminho = `/life24h?produto=${listingId}`;
  return base
    ? { url: `${base}${caminho}`, configurado: true }
    : { url: caminho, configurado: false };
}

/** "Cidade, UF" — ou só a cidade, ou texto vazio se não houver cidade. */
export function localDoAnuncio(listing: Pick<Listing, "city" | "state">): string {
  const cidade = listing.city.trim();
  const uf = listing.state.trim();
  if (cidade && uf) return `${cidade}, ${uf}`;
  return cidade || uf;
}

/**
 * Mensagem amigável para quando a query do marketplace falha
 * (ex.: SQL ainda não rodado no Supabase). Nunca quebrar a tela.
 */
export const MENSAGEM_TABELAS_AUSENTES =
  "O marketplace ainda não foi ativado no banco de dados. " +
  "Rode o arquivo supabase/marketplace.sql (que fica no repositório web) " +
  "no SQL Editor do Supabase e puxe para atualizar.";
