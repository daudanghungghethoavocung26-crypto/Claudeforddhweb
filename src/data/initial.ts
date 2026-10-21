import catalogJson from "./catalog.json" with { type: "json" };
import type { Card, Deck, SrsItem } from "../domain/model.ts";
import { localDateString } from "../domain/dates.ts";

export interface CatalogData {
  decks: Deck[];
  cards: Card[];
}

export const INITIAL_CATALOG: CatalogData = {
  decks: (catalogJson.decks as Deck[]).map((deck) => ({ ...deck, source: "bundled" as const })),
  cards: (catalogJson.cards as Card[]).map((card) => ({ ...card, source: "bundled" as const })),
};

export function createInitialSrsItem(cardId: string): SrsItem {
  return {
    cardId,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: localDateString(),
    lastReviewedAt: null,
    lapseCount: 0,
  };
}

export function getInitialSrsItems(): SrsItem[] {
  return INITIAL_CATALOG.cards.map((c) => createInitialSrsItem(c.id));
}
