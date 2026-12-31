import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Header, Footer } from '../components/Chrome'

const UPDATED = '31 December 2026'
const CONTACT = 'sapienscampus@gmail.com'

const PRIVACY = [
  ['What we collect', [
    'Account: your name and email, from Google sign-in or the sign-up form.',
    'LinkedIn, if you connect it: the name, email and photo on that account.',
    'Profile: display name, college, department, passout year, mobile number and the invite code you used.',
    'Activity: quiz answers and scores, your role, award votes, program applications, the links and files you submit, and certificates.',
    'If you finish a program: the name for your certificate and the delivery address for your goodies.',
    'Waitlist: your email, and any quiz answers you send with it.',
    'Usage: pages, actions and load times, through Google Analytics for Firebase and Firebase Performance, linked to your account ID once you sign in.',
    'Your browser’s local storage keeps your progress on your device.',
  ]],
  ['How we use it', [
    'To run your account, match you to roles and programs, count votes, review your work, issue certificates, send goodies and contact you about the community.',
    'We do not sell your data.',
  ]],
  ['Who can see it', [
    'SapiensCampus volunteers who run the site, and the mentors assigned to you in a program.',
    'Votes are stored with your name, email and college, so the organisers can see them.',
    'Anyone with a certificate’s link can check that certificate.',
    'Google (Firebase) stores and processes the data for us.',
  ]],
  ['Your choices', [
    `Email ${CONTACT} to see, correct or delete your data. We keep it while your account is active or until you ask us to delete it.`,
  ]],
]

const TERMS = [
  ['Using SapiensCampus', [
    'SapiensCampus is a student-run, non-profit community. These terms apply when you use this website.',
    'Give accurate details, use one account per person, and keep your login to yourself.',
  ]],
  ['Conduct', [
    'Be respectful. Do not harass others, game votes or invites, submit work that is not yours, or try to break or misuse the site.',
    'We may suspend or remove accounts that do.',
  ]],
  ['Your submissions', [
    'You keep ownership of what you submit. You let us store it and show it to the people who review it.',
  ]],
  ['Programs, awards and certificates', [
    'Places, dates, results, certificates and goodies are decided by the organisers and may change. Certificates from misconduct can be withdrawn.',
  ]],
  ['No guarantees', [
    'The site is provided as it is. We do not promise jobs, placements or uninterrupted service, and to the extent the law allows we are not liable for losses from using it.',
    'Links to other sites are covered by their own terms.',
  ]],
  ['Changes and law', [
    'We may update these terms. Continuing to use the site means you accept the update. Indian law applies.',
    `Questions: ${CONTACT}.`,
  ]],
]

function Legal({ title, sections }) {
  useEffect(() => { window.scrollTo(0, 0) }, [title])
  return (
    <>
      <Header />
      <main className="legal">
        <h1>{title}</h1>
        <p className="muted">Last updated {UPDATED}</p>
        {sections.map(([heading, lines]) => (
          <section key={heading}>
            <h2>{heading}</h2>
            <ul>
              {lines.map((line) => <li key={line}>{line}</li>)}
            </ul>
          </section>
        ))}
        <p>
          <Link to="/privacy">Privacy Policy</Link> · <Link to="/terms">Terms and Conditions</Link>
        </p>
      </main>
      <Footer />
    </>
  )
}

export const Privacy = () => <Legal title="Privacy Policy" sections={PRIVACY} />
export const Terms = () => <Legal title="Terms and Conditions" sections={TERMS} />
