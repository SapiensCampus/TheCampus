// Fills the local ballot with dummy nominees: ten in each of the six categories, with drawn posters.
// `node scripts/seed-voting.js open` also opens voting now, for 24 hours; `real` puts the real times back.
// Refuses to run against the live database.
if (!process.env.FIRESTORE_EMULATOR_HOST) {
  console.error("FIRESTORE_EMULATOR_HOST is not set: this only runs against the emulator.");
  process.exit(1);
}
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { AWARD_ROLES, AWARD_YEAR } = require("../nominations");

initializeApp({ projectId: "sapienscampus-97b6a" });
const db = getFirestore();

const NAMES = [
  "Aadhira", "Bharath", "Charu", "Dinesh", "Eniya", "Farhan", "Gayathri", "Harish", "Ilakkiya", "Jeeva",
  "Kavin", "Lavanya", "Mithran", "Nila", "Oviya", "Pranav", "Ragavi", "Sanjay", "Tharani", "Uday",
  "Varsha", "Yazhini", "Zoya", "Akilan", "Brinda", "Cheran", "Divya", "Ezhil", "Fathima", "Gokul",
  "Harini", "Inban", "Janani", "Kathir", "Logesh", "Meera", "Naveen", "Pooja", "Rithik", "Swetha",
  "Tamizh", "Uma", "Vetri", "Yuvan", "Anitha", "Bala", "Dharani", "Elango", "Gowri", "Hari",
  "Iniya", "Karthika", "Madhan", "Nandhini", "Parthiban", "Revathi", "Surya", "Thenmozhi", "Vikram", "Yamini",
];
const ABOUT = {
  builders: "Built a bus tracker for campus", hackers: "Found and fixed bugs in student apps", creators: "Designs posters for college fests",
  connectors: "Runs a peer study circle", leaders: "Started a weekend coding club", planners: "Organised a 300-person hackathon",
};
const TONES = {
  builders: ["#ffd23f", "#b8720a"], hackers: ["#8fd3ff", "#1c5f94"], creators: ["#ffa98f", "#a83a1c"],
  connectors: ["#a9ec86", "#2f7a1c"], leaders: ["#ff9fc9", "#a32362"], planners: ["#ffbd66", "#96560a"],
};

function poster(name, roleId, i) {
  const [light, deep] = TONES[roleId];
  const art = [
    `<circle cx="200" cy="200" r="130" fill="${deep}"/>`,
    `<rect x="75" y="75" width="250" height="250" rx="34" fill="${deep}" transform="rotate(${i % 2 ? 8 : -8} 200 200)"/>`,
    `<path d="M200 50 350 325H50z" fill="${deep}" stroke="${deep}" stroke-width="24" stroke-linejoin="round"/>`,
  ][i % 3];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" font-family="system-ui,sans-serif" text-anchor="middle">
<rect width="400" height="500" fill="${light}"/>${art}
<text x="200" y="${i % 3 === 2 ? 285 : 250}" font-size="150" font-weight="800" fill="#fffdf7">${name[0]}</text>
<text x="200" y="415" font-size="44" font-weight="800" fill="#141414">${name}</text>
<text x="200" y="455" font-size="22" font-weight="600" fill="#141414">Dummy nominee</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

(async () => {
  const times = db.collection("quizMeta").doc("voting");
  const batch = db.batch();
  const old = await db.collection("nominees").where("year", "==", AWARD_YEAR).get();
  old.docs.filter((d) => !d.id.startsWith("dummy-")).forEach((d) => batch.update(d.ref, { active: false }));
  AWARD_ROLES.forEach((roleId, r) => {
    for (let i = 0; i < 10; i++) {
      const name = NAMES[r * 10 + i];
      batch.set(db.collection("nominees").doc(`dummy-${roleId}-${i + 1}`), {
        // the LinkedIn home page, so a made-up name never points at a real person
        roleId, name, linkedin: "https://www.linkedin.com/", img: poster(name, roleId, i), about: ABOUT[roleId],
        year: AWARD_YEAR, sortOrder: r * 10 + i, active: true, updatedAt: FieldValue.serverTimestamp(),
      });
    }
  });
  if (process.argv[2] === "open") {
    batch.set(times, { opensAt: new Date().toISOString(), closesAt: new Date(Date.now() + 864e5).toISOString() });
  }
  if (process.argv[2] === "real") batch.delete(times);
  await batch.commit();
  console.log("Seeded: 60 dummy nominees, 10 in each category");
})();
