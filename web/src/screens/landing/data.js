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
import dakh from '../../../Explore/assets/partners/dakh.png'
import deck from '../../../Explore/assets/Sapiens-Campus-Sponsorship-Deck-2026.pdf?url'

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
  // TODO: public contact email.
  email: null,
}

// Hero photo strip, left to right.
export const HERO_PHOTOS = [
  { src: february, alt: 'February 2026 meetup at YUNIQ' },
  { src: june, alt: 'Students and alumni at the June 2026 Alumni Meetup' },
  { src: april, alt: 'TamilPreneur collab at ONE M2P, April 2026' },
]

// Newest first. Source: codesapiens.in/events.html
export const MEETUPS = [
  { img: june, when: 'Jun 2026', name: 'Alumni Meetup', where: 'ONE M2P' },
  { img: may, when: 'May 2026', name: 'Summer Fest 2026', where: 'With Namma Flutter, Nexora and Google Student Ambassadors' },
  { img: april, when: 'Apr 2026', name: 'TamilPreneur collab', where: 'ONE M2P' },
  { img: march, when: 'Mar 2026', name: 'March Meetup', where: 'A SheBuilds collab at Mako IT Labs' },
  { img: february, when: 'Feb 2026', name: 'February Meetup', where: 'Free and open source, at YUNIQ' },
  { img: january, when: 'Jan 2026', name: 'January Meetup', where: 'First of the year, at YUNIQ' },
]

// TODO: dates, places and outcomes for each job fair or hiring drive.
export const JOB_FAIRS = [
  { name: 'PYT', note: null },
  { name: 'CaratLane', note: null },
  { name: 'ActionPackd', note: null },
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
    { name: 'ActionPackd' },
    { name: 'technovanam' },
    { name: 'Dakh Edu Solutions', logo: dakh, url: 'https://dakhedusolutions.in' },
  ],
  'Community partners': [
    { name: 'SheBuilds Chennai', logo: shebuilds, url: 'https://shebuilds-chennai.tech' },
    { name: 'Digital Dreamers Den', logo: dreamers, url: 'https://digitaldreamersden.in' },
    { name: 'Code on JVM', logo: jvm, url: 'https://code-on-jvm.vercel.app' },
  ],
  'Hosts and collabs': [
    { name: 'ONE M2P' },
    { name: 'YUNIQ' },
    { name: 'Mako IT Labs' },
    { name: 'Namma Flutter' },
    { name: 'Nexora' },
    { name: 'TamilPreneur' },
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
