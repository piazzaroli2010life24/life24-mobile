/**
 * Paleta oficial do LIFE24h no app (tema escuro).
 *
 * Uma única fonte de verdade para as cores do app, para que todas as abas
 * tenham a mesma cara: fundo quase preto, cartões escuros e violeta como
 * cor de destaque. As telas que já usavam esses valores continuam iguais;
 * as telas claras (Feed e Postar) passam a usar esta paleta.
 */

export const Life24Colors = {
  /** Fundo principal das telas. */
  background: "#09090f",
  /** Fundo dos cartões e das caixas. */
  surface: "#11111a",
  /** Fundo de imagens e avatares sem foto. */
  surfaceElevated: "#1F1F28",
  /** Borda fina dos cartões e das caixas. */
  border: "rgba(255, 255, 255, 0.1)",
  /** Borda um pouco mais forte (botões secundários, chips). */
  borderStrong: "rgba(255, 255, 255, 0.2)",
  /** Violeta principal dos botões. */
  violet: "#7C3AED",
  /** Violeta claro (destaques, ícones, bolinha de não lido). */
  violetBright: "#8B5CF6",
  /** Violeta suave (textos pequenos, indicador de carregamento). */
  violetSoft: "#A78BFA",
  /** Texto violeta claro sobre fundo escuro. */
  violetText: "#DDD6FE",
  /** Texto violeta para rótulos pequenos em maiúsculas. */
  violetKicker: "#C4B5FD",
  /** Fundo violeta escuro dos cartões de destaque. */
  violetHero: "#241348",
  /** Borda dos cartões de destaque. */
  violetHeroBorder: "rgba(196, 181, 253, 0.2)",
  /** Texto principal (títulos). */
  text: "#FFFFFF",
  /** Texto comum (parágrafos). */
  textBody: "#E4E4E7",
  /** Texto secundário (legendas, descrições). */
  textSecondary: "#A1A1AA",
  /** Texto apagado (datas, notas, rodapés). */
  textDim: "#71717A",
  /** Fundo dos campos de texto. */
  inputBackground: "rgba(255, 255, 255, 0.04)",
  /** Vermelho dos avisos de erro e do botão ao vivo. */
  danger: "#EF4444",
  /** Fundo das caixas de erro. */
  dangerBackground: "#450A0A",
  /** Texto das caixas de erro. */
  dangerText: "#FECACA",
  /** Texto de erro suave. */
  dangerSoft: "#FCA5A5",
  /** Verde de sucesso. */
  success: "#86EFAC",
  /** Amarelo de aviso. */
  warning: "#FCD34D",
} as const;

/** Cantos arredondados usados em todo o app. */
export const Life24Radii = {
  sm: 10,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;
