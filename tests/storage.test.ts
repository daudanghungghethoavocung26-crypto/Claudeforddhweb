import { repository } from "../src/storage/repository.ts";
import { exportBackup, validateAndRestore, computeSha256 } from "../src/storage/backup.ts";
import { buildImportPlan, parseContentText } from "../src/content/importer.ts";
import { sampleCsv } from "../src/content/templates.ts";
import { assert } from "./helpers.ts";

console.log("Testing storage repository and backup integrity...");

await repository.init();

// Test 1: Seed data loaded
const decks = await repository.getDecks();
const cards = await repository.getCards();
assert(decks.length >= 5, "should have at least 5 decks");
assert(cards.length === 30, "should have exactly 30 vocabulary cards");

// Test 2: Atomic commit of review receipt, SRS and session
const card = cards[0]!;
const receipt = {
  id: "test-receipt-1",
  cardId: card.id,
  sessionId: "test-sess",
  timestamp: new Date().toISOString(),
  outcome: "correct" as const,
  intervalDays: 1,
  repetitions: 1,
  easeFactor: 2.6,
  nextReviewDate: "2026-10-20",
};

const srsItem = {
  cardId: card.id,
  repetitions: 1,
  intervalDays: 1,
  easeFactor: 2.6,
  nextReviewDate: "2026-10-20",
  lastReviewedAt: new Date().toISOString(),
  lapseCount: 0,
};

const session = {
  id: "test-sess",
  deckId: card.deckId,
  language: card.language,
  cardLimit: 6 as const,
  cardIds: [card.id],
  currentIndex: 1,
  currentStep: "context" as const,
  consecutiveErrors: 0,
  completedCardIds: [card.id],
  receipts: [receipt],
  isComplete: true,
  startedAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const firstCommit = await repository.commitCardReview(receipt, srsItem, session);
assert(firstCommit === true, "first commit of a receipt must be applied");

// Bấm trùng / hai tab: biên nhận cùng mã không được ghi lần hai và không ghi đè lịch ôn.
const secondCommit = await repository.commitCardReview(receipt, { ...srsItem, repetitions: 99 }, session);
assert(secondCommit === false, "duplicate receipt must be reported as already committed");
const srsAfterDuplicate = (await repository.getSrsItems()).find((s) => s.cardId === card.id);
assert(srsAfterDuplicate?.repetitions === 1, "duplicate commit must not overwrite the SRS item");
assert(
  (await repository.getReceipts()).filter((r) => r.id === "test-receipt-1").length === 1,
  "exactly one receipt per session/card"
);

const storedReceipts = await repository.getReceipts();
assert(storedReceipts.some((r) => r.id === "test-receipt-1"), "stored receipt must be present");

// Test 3: Export backup format and SHA-256
const backupJson = await exportBackup(repository);
const parsedEnvelope = JSON.parse(backupJson);
assert(parsedEnvelope.format === "mr-dau-language-backup", "envelope format check");
assert(parsedEnvelope.version === 1, "envelope version check");
assert(typeof parsedEnvelope.sha256 === "string", "envelope must contain sha256");

// Verify sha256 matches payload
const calculatedSha = await computeSha256(JSON.stringify(parsedEnvelope.data));
assert(calculatedSha === parsedEnvelope.sha256, "sha256 must match payload exactly");

// Test 4: Validate and restore succeeds on valid backup
const restoreResult = await validateAndRestore(backupJson, repository);
assert(restoreResult.success === true, "restore must succeed on valid backup");
assert(typeof restoreResult.preRecoveryBackup === "string", "must create pre-recovery snapshot");

// Test 5: Tampered payload fails closed
const tamperedEnvelope = {
  ...parsedEnvelope,
  data: {
    ...parsedEnvelope.data,
    cards: [], // Tampered
  },
};
const tamperedResult = await validateAndRestore(JSON.stringify(tamperedEnvelope), repository);
assert(tamperedResult.success === false, "tampered backup must fail closed");

// Test 6: Backup now carries sessions (README promised it)
const backupWithSessions = JSON.parse(await exportBackup(repository));
assert(
  backupWithSessions.data.sessions.some((s: { id: string }) => s.id === "test-sess"),
  "backup must include learning sessions"
);

// Test 7: Import content pack in one transaction, keeps progress, no duplicates
const cardsBeforeImport = (await repository.getCards()).length;
const importPlan = buildImportPlan(
  parseContentText(sampleCsv()),
  { cards: await repository.getCards(), decks: await repository.getDecks() }
);
const applied = await repository.applyImport(importPlan.decks, importPlan.cards);
assert(applied.addedCards === 20 && applied.updatedCards === 0, "import adds 20 new cards");
assert((await repository.getCards()).length === cardsBeforeImport + 20, "cards stored after import");
const importedIds = new Set(importPlan.cards.map((c) => c.id));
const srsForImported = (await repository.getSrsItems()).filter((s) => importedIds.has(s.cardId));
assert(srsForImported.length === 20, "every imported card gets an SRS item");
assert(srsForImported.every((s) => s.lastReviewedAt === null), "imported cards start unlearned");

// Reviewing an imported card, then re-importing the same file must keep that progress
const target = importPlan.cards[0]!;
const learnedItem = { ...srsForImported.find((s) => s.cardId === target.id)!, repetitions: 2, intervalDays: 3, lastReviewedAt: new Date().toISOString() };
await repository.commitCardReview(
  { ...receipt, id: "receipt-import-test", cardId: target.id },
  learnedItem,
  { ...session, id: "sess-import-test", cardIds: [target.id] }
);
const reapplied = await repository.applyImport(importPlan.decks, importPlan.cards);
assert(reapplied.addedCards === 0 && reapplied.updatedCards === 20, "re-import updates in place, adds nothing");
assert((await repository.getCards()).length === cardsBeforeImport + 20, "no duplicate cards after re-import");
const keptItem = (await repository.getSrsItems()).find((s) => s.cardId === target.id);
assert(keptItem?.repetitions === 2, "re-import keeps existing SRS progress");

// Test 8: Removing an imported deck is scoped to that deck; bundled decks are protected
const importedDeck = importPlan.decks.find((d) => d.id === target.deckId)!;
let blocked = false;
try {
  await repository.removeImportedDeck((await repository.getDecks()).find((d) => d.source === "bundled")!.id);
} catch {
  blocked = true;
}
assert(blocked, "bundled decks cannot be removed");
await repository.removeImportedDeck(importedDeck.id);
const remainingCards = await repository.getCards();
assert(!remainingCards.some((c) => c.deckId === importedDeck.id), "deck cards removed");
assert(remainingCards.length === cardsBeforeImport + 20 - importedDeck.cardCount, "other imported decks untouched");
assert(!(await repository.getReceipts()).some((r) => r.id === "receipt-import-test"), "receipts of removed cards removed");
assert(!(await repository.getSrsItems()).some((s) => s.cardId === target.id), "SRS of removed cards removed");

console.log("All storage and backup tests passed!");
