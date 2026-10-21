import {
  startLearningSession,
  advanceFromContext,
  submitRecognition,
  submitRecall,
  retryCurrentCard,
} from "../src/domain/learning.ts";
import { calculateSrsReview, calculateRetentionEstimate } from "../src/domain/scheduler.ts";
import { SAMPLE_CARDS, assert } from "./helpers.ts";

console.log("Testing learning domain state machine...");

// Test 1: Start learning session with limit
const session3 = startLearningSession({
  deckId: "test-deck",
  language: "en",
  cards: SAMPLE_CARDS,
  limit: 3,
});

assert(session3.cardLimit === 3, "cardLimit should be 3");
assert(session3.cardIds.length === 3, "session should freeze exactly 3 cards");
assert(session3.currentStep === "context", "initial step must be context");
assert(session3.currentIndex === 0, "initial index must be 0");

// Test 2: Advance from context to recognition
const sessionStep2 = advanceFromContext(session3);
assert(sessionStep2.currentStep === "recognition", "step should advance to recognition");

// Test 3: Correct recognition advances to recall
const card1 = SAMPLE_CARDS[0]!;
const recResult = submitRecognition(sessionStep2, card1, card1.meaning);
assert(recResult.isCorrect === true, "recognition should be correct");
assert(recResult.nextState.currentStep === "recall", "step should advance to recall");
assert(recResult.nextState.consecutiveErrors === 0, "errors count should be 0");

// Test 4: Wrong recall increments errors and goes to retry
const recallWrong1 = submitRecall(recResult.nextState, card1, "wrong_word");
assert(recallWrong1.isCorrect === false, "wrong recall should fail");
assert(recallWrong1.nextState.currentStep === "retry", "failed recall step should be retry");
assert(recallWrong1.nextState.consecutiveErrors === 1, "consecutiveErrors should be 1");

// Test 5: 3 consecutive errors fallback to context step
let state = retryCurrentCard(recallWrong1.nextState);
const recallWrong2 = submitRecall(state, card1, "still_wrong");
assert(recallWrong2.nextState.consecutiveErrors === 2, "consecutiveErrors should be 2");

state = retryCurrentCard(recallWrong2.nextState);
const recallWrong3 = submitRecall(state, card1, "wrong_again");
assert(recallWrong3.nextState.currentStep === "context", "3 consecutive errors must fallback to context step");
assert(recallWrong3.nextState.consecutiveErrors === 0, "consecutiveErrors reset to 0 after fallback");

// Test 6: Correct recall advances to next card
state = advanceFromContext(recallWrong3.nextState);
const recPass = submitRecognition(state, card1, card1.meaning);
const recallPass = submitRecall(recPass.nextState, card1, card1.term);
assert(recallPass.isCorrect === true, "exact recall should pass");
assert(recallPass.nextState.currentIndex === 1, "currentIndex should advance to 1");
assert(recallPass.nextState.completedCardIds.includes(card1.id), "card1 should be in completedCardIds");

// Test 7: Scheduler calculation
const srsCalc = calculateSrsReview({
  item: {
    cardId: card1.id,
    repetitions: 0,
    intervalDays: 0,
    easeFactor: 2.5,
    nextReviewDate: "2026-10-19",
    lastReviewedAt: null,
    lapseCount: 0,
  },
  outcome: "correct",
  sessionId: session3.id,
});
assert(srsCalc.updatedItem.repetitions === 1, "repetitions should increment to 1");
assert(srsCalc.updatedItem.intervalDays === 1, "first interval should be 1 day");
assert(srsCalc.receipt.cardId === card1.id, "receipt should belong to card1");

// Test 8: Retention estimate with no reviews returns null
const nullEstimate = calculateRetentionEstimate([], []);
assert(nullEstimate === null, "retention estimate without reviews must return null");

console.log("All learning domain tests passed!");
