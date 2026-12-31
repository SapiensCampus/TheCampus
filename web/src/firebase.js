import { initializeApp } from 'firebase/app'
import {
  getAuth,
  connectAuthEmulator,
  GoogleAuthProvider,
  OAuthProvider,
  linkWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth'

const firebaseConfig = {
  apiKey: 'AIzaSyCjS0Kk5ve0DeI3ijc-O59-jIUqo0hGiqQ',
  authDomain: 'sapienscampus-97b6a.firebaseapp.com',
  projectId: 'sapienscampus-97b6a',
  storageBucket: 'sapienscampus-97b6a.firebasestorage.app',
  messagingSenderId: '103400459966',
  appId: '1:103400459966:web:5532cb4192eab9c7c618ef',
  measurementId: 'G-W6RB06V7GZ',
}

// Local mode runs as its own named app, so its sign-in is stored apart from the
// live one: a live session left in the browser never reaches the emulator.
export const app = initializeApp(firebaseConfig, import.meta.env.VITE_EMULATORS ? 'local' : undefined)
export const auth = getAuth(app)

// `npm run dev:local`: sign-in goes to the Auth emulator on this machine, so test
// accounts never reach the live project.
if (import.meta.env.VITE_EMULATORS) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
}

export const googleProvider = new GoogleAuthProvider()
googleProvider.setCustomParameters({ prompt: 'select_account' })

// Needs the `oidc.linkedin` provider set up under Authentication in the Firebase console.
export const linkedinProvider = new OAuthProvider('oidc.linkedin')
linkedinProvider.addScope('profile')
linkedinProvider.addScope('email')

export {
  linkWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
}
