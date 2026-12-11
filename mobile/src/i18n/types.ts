import type { tr } from "./tr";

export type Lang = "tr" | "en";

/** Sayıya göre değişen metin: count 1 ise `one`, değilse `other` kullanılır. */
export interface Plural {
  one: string;
  other: string;
}

export type Message = string | Plural;

type Widen<T> = T extends string | Plural ? Message : { [K in keyof T]: Widen<T[K]> };

/** Her dil sözlüğünün sağlaması gereken yapı: Türkçe sözlükle aynı anahtarlar. */
export type Messages = Widen<typeof tr>;

type Leaves<T, P extends string = ""> = {
  [K in keyof T & string]: T[K] extends string | Plural ? `${P}${K}` : Leaves<T[K], `${P}${K}.`>;
}[keyof T & string];

/** "auth.signIn" gibi geçerli çeviri anahtarları. */
export type TKey = Leaves<typeof tr>;

export type TParams = Record<string, string | number>;
