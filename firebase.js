import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'
import Constants from 'expo-constants'

const firebaseConfig = {
  apiKey: 'AIzaSyArCt642jPRQzz8dI4CC0d2ONRUBh77TRs',
  authDomain: 'triplea-63044.firebaseapp.com',
  projectId: 'triplea-63044',
  storageBucket: 'triplea-63044.appspot.com',
  messagingSenderId: '558152443944',
  appId: '1:558152443944:web:afc575324e9e75e0de6d1d',
  measurementId: 'G-MQ8MNRQ13S'
}

export const Firebase = initializeApp(firebaseConfig)
export const auth = getAuth(Firebase)
export const firestore = getFirestore(Firebase)

// Dev only: USE_FIREBASE_EMULATORS=1 points the app at the local emulators (ports in firebase.json)
const extra = (Constants.expoConfig || Constants.manifest)?.extra
if (__DEV__ && extra?.useFirebaseEmulators) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9199')
  connectFirestoreEmulator(firestore, '127.0.0.1', 8181)
}
