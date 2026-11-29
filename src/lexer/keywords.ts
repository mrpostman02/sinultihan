import { TokenType } from "./TokenType.js";

// full-word, case-sensitive lookup only
export const KEYWORDS: ReadonlyMap<string, TokenType> = new Map([
  ["sugod", TokenType.SUGOD],
  ["buhat", TokenType.BUHAT],
  ["kanunay", TokenType.KANUNAY],
  ["matang", TokenType.MATANG],
  ["talaan", TokenType.TALAAN],
  ["tudlo", TokenType.TUDLO],
  ["walay", TokenType.WALAY],
  ["kundili", TokenType.KUNDILI],
  ["apan", TokenType.APAN],
  ["kung", TokenType.KUNG],
  ["samtang", TokenType.SAMTANG],
  ["alang", TokenType.ALANG],
  ["gikan", TokenType.GIKAN],
  ["balik", TokenType.BALIK],
  ["hangtod", TokenType.HANGTOD],
  ["dawat", TokenType.DAWAT],
  ["ipakita", TokenType.IPAKITA],
  ["ibalik", TokenType.IBALIK],
  ["tibuok", TokenType.TIBUOK],
  ["tipik", TokenType.TIPIK],
  ["teksto", TokenType.TEKSTO],
  ["letra", TokenType.LETRA],
  ["buleyano", TokenType.BULEYANO],
  ["tinuod", TokenType.TINUOD],
  ["bakak", TokenType.BAKAK],

  // word operators
  ["ug", TokenType.AND],
  ["o", TokenType.OR],
  ["dili", TokenType.NOT],
]);

// Look up a keyword by its exact spelling.
export function lookupKeyword(lexeme: string): TokenType | undefined {
  return KEYWORDS.get(lexeme);
}
