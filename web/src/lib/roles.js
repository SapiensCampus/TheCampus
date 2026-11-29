// RIASEC order. The letters match the quiz's role mapping.
export const ROLES = [
  {
    id: 'builders',
    name: 'Builders',
    type: 'Realistic',
    text: 'Make things that work: apps, products and devices.',
    jobs: ['AI engineer', 'Forward deployed engineer (FDE)', 'Full-stack developer', 'Embedded / robotics engineer'],
  },
  {
    id: 'hackers',
    name: 'Hackers',
    type: 'Investigative',
    text: 'Investigate, test and break things to make them stronger.',
    jobs: ['Security / SOC analyst', 'AI red teamer', 'Data scientist', 'AI evaluation engineer'],
  },
  {
    id: 'creators',
    name: 'Creators',
    type: 'Artistic',
    text: 'Turn ideas into designs, stories and content.',
    jobs: ['Product (UI/UX) designer', 'Design engineer', 'Content creator', 'Motion / video designer'],
  },
  {
    id: 'connectors',
    name: 'Connectors',
    type: 'Social',
    text: 'Bring people together and help them grow.',
    jobs: ['Developer advocate (DevRel)', 'Community manager', 'Customer success manager', 'Public Speaker'],
  },
  {
    id: 'leaders',
    name: 'Leaders',
    type: 'Enterprising',
    text: 'Spot real problems and rally people to solve them.',
    jobs: ['Startup founder', 'Founder’s office', 'AI product manager', 'GTM (go-to-market) engineer'],
  },
  {
    id: 'planners',
    name: 'Planners',
    type: 'Conventional',
    text: 'Bring order and clarity so work gets done.',
    jobs: ['DevOps / platform engineer', 'AI automation specialist', 'Business analyst', 'AI governance analyst'],
  },
]
