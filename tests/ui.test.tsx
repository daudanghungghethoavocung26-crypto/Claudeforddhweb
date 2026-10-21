import ReactDOMServer from "react-dom/server";
import { JSDOM } from "jsdom";
import { HomeView } from "../src/app/HomeView.tsx";
import { AppHeader } from "../src/app/AppHeader.tsx";
import { INITIAL_CATALOG } from "../src/data/initial.ts";
import { assert } from "./helpers.ts";

console.log("Testing UI components rendering and accessibility...");

// Test 1: HomeView renders session limits and aria-pressed
const htmlHome = ReactDOMServer.renderToString(
  <HomeView
    decks={INITIAL_CATALOG.decks}
    selectedLanguage="en"
    sessionLimit={6}
    onSessionLimitChange={() => {}}
    activeSession={null}
    onStartSession={() => {}}
    onResumeSession={() => {}}
    srsItems={[]}
  />
);

const domHome = new JSDOM(htmlHome);
const docHome = domHome.window.document;

const pressedButton = docHome.querySelector('button[aria-pressed="true"]');
assert(pressedButton !== null, "Must have an active limit button with aria-pressed='true'");
assert(pressedButton?.textContent?.includes("6 từ") === true, "Active button should be 6 từ");

const unpressedButtons = docHome.querySelectorAll('button[aria-pressed="false"]');
assert(unpressedButtons.length === 2, "There should be two unpressed limit buttons (3 and 10)");

// Test 2: AppHeader renders aria-current='page' on active nav item
const htmlHeader = ReactDOMServer.renderToString(
  <AppHeader
    currentTab="home"
    onTabChange={() => {}}
    selectedLanguage="en"
    onLanguageChange={() => {}}
    isLanguageLocked={false}
    focusMode={false}
  />
);

const domHeader = new JSDOM(htmlHeader);
const docHeader = domHeader.window.document;

const activeTab = docHeader.querySelector('.nav-item[aria-current="page"]');
assert(activeTab !== null, "AppHeader must have an active tab with aria-current='page'");
assert(activeTab?.textContent?.includes("Hôm nay") === true, "Active tab should be 'Hôm nay'");

// Test 3: HomeView renders one clear primary hero button
const heroButton = docHome.querySelector(".hero-btn");
assert(heroButton !== null, "HomeView must render a primary hero action button");
assert(heroButton?.textContent?.includes("Bắt đầu phiên học") === true, "Hero button should start lesson");

console.log("All UI component accessibility tests passed!");
