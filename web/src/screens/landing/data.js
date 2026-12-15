// Content for the landing page and /activities.
// Everything here is real unless marked TODO. TODO entries render as clearly marked
// placeholders; replace them with real content when the team sends it.

import january from '../../../Explore/assets/meetups/january-meetup.jpg'
import february from '../../../Explore/assets/meetups/february-meetup.jpg'
import march from '../../../Explore/assets/meetups/march-meetup.jpg'
import april from '../../../Explore/assets/meetups/april-meetup.jpg'
import may from '../../../Explore/assets/meetups/may-meetup.jpg'
import june from '../../../Explore/assets/meetups/june-meetup.jpg'
import justin from '../../assets/alumni/justin.jpg'
import keerthana from '../../assets/alumni/keerthana.jpg'
import mahaveer from '../../assets/alumni/mahaveer.jpg'
import koushik from '../../assets/alumni/koushik.jpg'
import athi from '../../assets/alumni/athi.jpg'
import tazim from '../../../Explore/assets/team/tazim.jpg'
import harsha from '../../../Explore/assets/team/harsha.jpg'
import mukeshwar from '../../../Explore/assets/team/mukeshwar.jpg'
import giriprasad from '../../../Explore/assets/team/giriprasad.jpg'
import jayasri from '../../../Explore/assets/team/jayasri.jpg'
import prince from '../../../Explore/assets/team/prince.jpg'
import priyanga from '../../../Explore/assets/team/priyanga.jpg'
import priya from '../../../Explore/assets/team/priya.jpg'
import ash from '../../../Explore/assets/team/ash.jpg'
import shebuilds from '../../../Explore/assets/partners/shebuilds.png'
import dreamers from '../../../Explore/assets/partners/digital-dreamers-den.png'
import jvm from '../../../Explore/assets/partners/code-on-jvm.png'
import dakh from '../../../Explore/assets/partners/dakh-trimmed.png'
import deck from '../../../Explore/assets/Sapiens-Campus-Sponsorship-Deck-2026.pdf?url'
import october2 from '../../../Explore/assets/meetups/hacktoberfest-meetup.jpg'
import august from '../../../Explore/assets/meetups/august-meetup.jpg'
import september from '../../../Explore/assets/meetups/september-meetup.jpg'
import october from '../../../Explore/assets/meetups/october-meetup.jpg'
import november from '../../../Explore/assets/meetups/november-meetup.jpg'
import empowered from '../../../Explore/assets/partners/empowered-careers.jpg'
import pickyourtrail from '../../../Explore/assets/partners/pickyourtrail.png'
import notion from '../../../Explore/assets/partners/notion.png'
import workday from '../../../Explore/assets/partners/workday.png'
import weshine from '../../../Explore/assets/partners/we-shine-academy.png'
import onem2p from '../../../Explore/assets/partners/one-m2p.png'
import technovanam from '../../../Explore/assets/partners/technovanam.png'
import actionpackd from '../../../Explore/assets/partners/actionpackd.png'
import yuniq from '../../../Explore/assets/partners/yuniq.webp'
import nammaflutter from '../../../Explore/assets/partners/nammaflutter.jpg'
import tamilpreneur from '../../../Explore/assets/partners/tamilpreneur.png'
import caratlane from '../../../Explore/assets/partners/caratlane.png'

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
