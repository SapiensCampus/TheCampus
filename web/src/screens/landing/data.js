// Content for the landing page and /activities.
// Everything here is real unless marked TODO. TODO entries render as clearly marked
// placeholders; replace them with real content when the team sends it.

import january from '../../assets/landing/meetups/january-meetup.webp'
import february from '../../assets/landing/meetups/february-meetup.webp'
import march from '../../assets/landing/meetups/march-meetup.webp'
import april from '../../assets/landing/meetups/april-meetup.webp'
import may from '../../assets/landing/meetups/may-meetup.webp'
import june from '../../assets/landing/meetups/june-meetup.webp'
import justin from '../../assets/landing/alumni/justin.webp'
import keerthana from '../../assets/landing/alumni/keerthana.webp'
import mahaveer from '../../assets/landing/alumni/mahaveer.webp'
import koushik from '../../assets/landing/alumni/koushik.webp'
import athi from '../../assets/landing/alumni/athi.webp'
import tazim from '../../assets/landing/team/tazim.webp'
import harsha from '../../assets/landing/team/harsha.webp'
import mukeshwar from '../../assets/landing/team/mukeshwar.webp'
import giriprasad from '../../assets/landing/team/giriprasad.webp'
import jayasri from '../../assets/landing/team/jayasri.webp'
import prince from '../../assets/landing/team/prince.webp'
import priyanga from '../../assets/landing/team/priyanga.webp'
import priya from '../../assets/landing/team/priya.webp'
import ash from '../../assets/landing/team/ash.webp'
import shebuilds from '../../assets/landing/partners/shebuilds.webp'
import dreamers from '../../assets/landing/partners/digital-dreamers-den.webp'
import jvm from '../../assets/landing/partners/code-on-jvm.webp'
import dakh from '../../assets/landing/partners/dakh-trimmed.webp'
import deck from '../../../Explore/assets/Sapiens-Campus-Sponsorship-Deck-2026.pdf?url'
import october2 from '../../assets/landing/meetups/hacktoberfest-meetup.webp'
import august from '../../assets/landing/meetups/august-meetup.webp'
import september from '../../assets/landing/meetups/september-meetup.webp'
import october from '../../assets/landing/meetups/october-meetup.webp'
import november from '../../assets/landing/meetups/november-meetup.webp'
import empowered from '../../assets/landing/partners/empowered-careers.webp'
import pickyourtrail from '../../assets/landing/partners/pickyourtrail.webp'
import notion from '../../assets/landing/partners/notion.webp'
import workday from '../../assets/landing/partners/workday.webp'
import weshine from '../../assets/landing/partners/we-shine-academy.webp'
import onem2p from '../../assets/landing/partners/one-m2p.webp'
import technovanam from '../../assets/landing/partners/technovanam.webp'
import actionpackd from '../../assets/landing/partners/actionpackd.webp'
import yuniq from '../../assets/landing/partners/yuniq.webp'
import nammaflutter from '../../assets/landing/partners/nammaflutter.webp'
import tamilpreneur from '../../assets/landing/partners/tamilpreneur.webp'
import caratlane from '../../assets/landing/partners/caratlane.webp'

export { deck }

// Figures: followers from the community team; events and colleges as shown on codesapiens.in.
export const STATS = [
  ['3500+', 'followers'],
  ['50+', 'colleges'],
  ['20+', 'events'],
]

export const SOCIALS = {
  instagram: 'https://www.instagram.com/sapiens_campus/',
  linkedin: 'https://www.linkedin.com/company/sapiens-campus',
  // TODO: community chat link (WhatsApp or Discord) for the footer "Join the chat" button.
  chat: null,
  email: 'mailto:sapienscampus@gmail.com',
}

// Hero photo strip, left to right.
export const HERO_PHOTOS = [
  { src: february, alt: 'February 2026 meetup at YUNIQ' },
  { src: june, alt: 'Students and alumni at the June 2026 Alumni Meetup' },
  { src: april, alt: 'TamilPreneur collab at ONE M2P, April 2026' },
]

// Newest first. Source: codesapiens.in/events.html
export const MEETUPS = [
  { img: november, when: 'Nov 2026', name: 'Class 102: The Unwritten Manual', where: 'At EmpowerED Careers, Guindy',
    desc: 'A half-day session on the college lessons no syllabus covers: talks with seniors, team games, and the launch of our mentorship programme.' },
  { img: october, when: 'Oct 2026', name: 'Class 101: Out of Syllabus', where: 'With Notion, at Pickyourtrail',
    desc: 'A first-year experience to meet people, find communities and try college life beyond the classroom, with games, industry talks and mentoring.' },
  { img: october2, when: 'Oct 2026', name: 'Hacktoberfest 2026', where: 'With OSDev at Workday Chennai' },
  { img: september, when: 'Sep 2026', name: 'TossConf 2K26', where: "St. Joseph's College of Engineering, OMR",
    desc: 'We ran a stall at TossConf 2K26 and met students and the open source community.' },
  { img: august, when: 'Aug 2026', name: 'Freedom Call', where: 'We Shine Academy, Anna Nagar' },
  { img: june, when: 'Jun 2026', name: 'Alumni Meetup', where: 'ONE M2P' },
  { img: may, when: 'May 2026', name: 'Summer Fest 2026', where: 'With Namma Flutter, Nexora and Google Student Ambassadors' },
  { img: april, when: 'Apr 2026', name: 'TamilPreneur collab', where: 'ONE M2P' },
  { img: march, when: 'Mar 2026', name: 'March Meetup', where: 'A SheBuilds collab at Mako IT Labs' },
  { img: february, when: 'Feb 2026', name: 'February Meetup', where: 'Free and open source, at YUNIQ' },
  { img: january, when: 'Jan 2026', name: 'January Meetup', where: 'First of the year, at YUNIQ' },
]

// TODO: dates, places and outcomes for each job fair or hiring drive.
export const JOB_FAIRS = [
  { name: 'CaratLane', logo: caratlane, note: null },
  { name: 'ActionPackd', logo: actionpackd, note: null },
]

// Photo, college and current work from each LinkedIn profile, November 2026.
// TODO: a one-line story from each person about what the community gave them.
export const STORIES = [
  { name: 'Justin Benito', photo: justin, from: 'SSN College of Engineering', now: 'Builds design-first products at Lime Green Studios', url: 'https://www.linkedin.com/in/justinbenito/', tone: 'y' },
  { name: 'Keerthana M G', photo: keerthana, from: 'Rajalakshmi Engineering College', now: 'Backend Engineer at HappyFox', url: 'https://www.linkedin.com/in/keerthana-m-g-12ba59256/', tone: 'mint' },
  { name: 'Mahaveer A', photo: mahaveer, from: 'Panimalar Engineering College', now: 'Software Engineer at CaratLane', url: 'https://www.linkedin.com/in/mahaveer1013/', tone: 'sky' },
  { name: 'Koushik Ram', photo: koushik, from: 'Panimalar Engineering College', now: 'Product security at Logitech', url: 'https://www.linkedin.com/in/koushik-ram-118495239/', tone: 'peach' },
  { name: 'Athi Ram R S', photo: athi, from: 'R.M.K Engineering College', now: 'Project Associate at IIT Madras', url: 'https://www.linkedin.com/in/athi-ram-rs/', tone: 'y' },
]

export const PRODUCTS = [
  {
    id: 'eventsapiens',
    name: 'EventSapiens',
    text: 'Hackathons, workshops, tech fests and college symposiums across Tamil Nadu, in one calendar.',
    url: 'https://eventsapiens.tech',
    tags: ['Hackathons', 'Workshops', 'Tech fests', 'Symposiums'],
  },
  {
    id: 'collegesapien',
    name: 'CollegeSapien',
    // TODO: one-line description and link for CollegeSapien.
    text: null,
    url: null,
    tags: [],
  },
]

export const BRANDS = {
  Sponsors: [
    { name: 'ActionPackd', logo: actionpackd, url: 'https://actionpackd.com' },
    { name: 'technovanam', logo: technovanam, url: 'https://technovanam.in' },
    { name: 'Dakh Edu Solutions', logo: dakh, url: 'https://dakhedusolutions.in' },
  ],
  'Community partners': [
    { name: 'SheBuilds Chennai', logo: shebuilds, url: 'https://shebuilds-chennai.tech' },
    { name: 'Digital Dreamers Den', logo: dreamers, url: 'https://digitaldreamersden.in' },
    { name: 'Code on JVM', logo: jvm, url: 'https://code-on-jvm.vercel.app' },
  ],
  'Hosts and collabs': [
    { name: 'EmpowerED Careers', logo: empowered },
    { name: 'Pickyourtrail', logo: pickyourtrail },
    { name: 'Notion', logo: notion },
    { name: 'Workday', logo: workday },
    { name: 'We Shine Academy', logo: weshine },
    { name: 'ONE M2P', logo: onem2p },
    { name: 'YUNIQ', logo: yuniq },
    { name: 'Namma Flutter', logo: nammaflutter },
    { name: 'TamilPreneur', logo: tamilpreneur },
    { name: 'Mako IT Labs' },
  ],
}

// Source: Explore/team.html
export const TEAM = [
  { name: 'R Tazim Sheriff', role: 'Community Lead', photo: tazim, tone: 'y' },
  { name: 'Harsha Vardhini R', role: 'Community Lead', photo: harsha, tone: 'mint' },
  { name: 'J. Mukeshwar Raudra', role: 'Co-Lead', photo: mukeshwar, tone: 'sky' },
  { name: 'Giriprasad K', role: 'Co-Lead', photo: giriprasad, tone: 'peach' },
  { name: 'Ash', role: 'Lead Designer', photo: ash, tone: 'y' },
  { name: 'Jayasri S', role: 'Documentation Lead', photo: jayasri, tone: 'mint', pos: 'center 32%' },
  { name: 'Prince Kevin Karthik I', role: 'Event Management', photo: prince, tone: 'sky' },
  { name: 'Priyanga Radhakrishnan', role: 'Design Team', photo: priyanga, tone: 'peach' },
  { name: 'Priya Darshni S', role: 'Event Management', photo: priya, tone: 'y' },
]
