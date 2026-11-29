"use strict";

/** Used until the quiz settings in `quizMeta/config` provide their own. */
const DEFAULT_ROLE_MAP = {
  R: {
    id: "builders",
    name: "Builders",
    color: "mint",
    icon: "hammer",
    blurb: "You like making things real — shipping, prototyping, solving with your hands and head.",
    careers: [
      { title: "AI engineer" },
      { title: "Forward deployed engineer (FDE)" },
      { title: "Full-stack developer" },
      { title: "Embedded / robotics engineer" },
    ],
    skills: ["Coding", "Prototyping", "Product thinking", "Problem-solving"],
  },
  I: {
    id: "hackers",
    name: "Hackers",
    color: "sky",
    icon: "search",
    blurb: "You dig into puzzles — why things break, how systems work, what the data is saying.",
    careers: [
      { title: "Security / SOC analyst" },
      { title: "AI red teamer" },
      { title: "Data scientist" },
      { title: "AI evaluation engineer" },
    ],
    skills: ["Security fundamentals", "Testing & debugging", "Research", "Analytical thinking"],
  },
  A: {
    id: "creators",
    name: "Creators",
    color: "lilac",
    icon: "brush",
    blurb: "You shape how things look and feel — stories, interfaces, and experiences people remember.",
    careers: [
      { title: "Product (UI/UX) designer" },
      { title: "Design engineer" },
      { title: "Content creator" },
      { title: "Motion / video designer" },
    ],
    skills: ["User research", "Wireframing", "Design philosophies", "Prototyping"],
  },
  S: {
    id: "connectors",
    name: "Connectors",
    color: "yellove",
    icon: "people",
    blurb: "You bring people together — listening, storytelling, and making rooms feel alive.",
    careers: [
      { title: "Developer advocate (DevRel)" },
      { title: "Community manager" },
      { title: "Customer success manager" },
      { title: "Public Speaker" },
    ],
    skills: ["Communication", "Storytelling", "Facilitation", "Community building"],
  },
  E: {
    id: "leaders",
    name: "Leaders",
    color: "peach",
    icon: "flag",
    blurb: "You spot openings and move people toward them — pitching, deciding, starting.",
    careers: [
      { title: "Startup founder" },
      { title: "Founder’s office" },
      { title: "AI product manager" },
      { title: "GTM (go-to-market) engineer" },
    ],
    skills: ["Opportunity spotting", "Pitching", "Decision-making", "Negotiation"],
  },
  C: {
    id: "planners",
    name: "Planners",
    color: "mint",
    icon: "checklist",
    blurb: "You turn chaos into clarity — plans, processes, budgets, and guardrails that let teams move.",
    careers: [
      { title: "DevOps / platform engineer" },
      { title: "AI automation specialist" },
      { title: "Business analyst" },
      { title: "AI governance analyst" },
    ],
    skills: ["Planning & organization", "Budgeting", "Process design", "Risk assessment", "AI guardrails"],
  },
};

const DEFAULT_BOOSTS = [
  {
    id: "welcome",
    title: "You’re in.",
    body: "Discovery here is inspired by Ikigai — the sweet spot where what you love, what you’re good at, what the world needs, and what can pay you start to overlap. Today we start with what pulls you.",
  },
  {
    id: "ikigai-intro",
    title: "How this works",
    body: "Ikigai means ‘reason for being.’ Give honest gut reactions and we’ll turn them into roles you can grow into.",
  },
  {
    id: "mid-1",
    title: "Nice pace.",
    body: "Trying a few things is how you find out what you like. That is all this quiz asks.",
  },
  {
    id: "mid-2",
    title: "Keep mapping",
    body: "You’re mapping curiosity, not talent. Ikigai grows when you try tiny experiments — the quiz is your first map.",
  },
  {
    id: "mid-3",
    title: "Keep going",
    body: "A ‘maybe’ still tells us something. Keep answering honestly.",
  },
  {
    id: "mid-4",
    title: "Almost there",
    body: "Your mix will become Builders, Hackers, Creators, Connectors, Leaders, or Planners — campus roles, not alphabet soup.",
  },
  {
    id: "mid-5",
    title: "Last stretch",
    body: "One more round. Then roles, careers that pay, interesting paths, and a peer group waiting on WhatsApp.",
  },
];

module.exports = { DEFAULT_ROLE_MAP, DEFAULT_BOOSTS };
