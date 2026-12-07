import * as Location from 'expo-location'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getDoc, doc, collection, query, where, documentId, onSnapshot } from 'firebase/firestore'
import { firestore } from '../firebase'
import { Alert, Platform } from 'react-native'

const LOCATION_TIMEOUT_MS = 15000
const LOCATION_RETRY_MS = 5000
const LAST_KNOWN_MAX_AGE_MS = 5 * 60 * 1000
const WEB_PERMISSION_DENIED = 1 // GeolocationPositionError.PERMISSION_DENIED

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// True if the app may use location. Not timed: on native the user may be
// reading the system prompt. On web, expo-location's permission calls are
// themselves position requests with no timeout, so they're skipped there; the
// browser asks on the first position request instead.
const hasLocationPermission = async () => {
  if (Platform.OS === 'web') return true
  const AsyncAlert = async () => new Promise((resolve) => {
    Alert.alert(
      'Location Permissions',
      "We use your location for AAA Administrators to ensure that you're on site when you're on the clock.",
      [
        {
          text: 'Ok',
          onPress: () => {
            resolve('YES')
          }
        }
      ],
      { cancelable: false }
    )
  })
  if (Platform.OS === 'android') {
    await Location.getForegroundPermissionsAsync().then(async (ret) => {
      if (ret.granted !== true) {
        await AsyncAlert()
      }
    })
  }
  return (await Location.requestForegroundPermissionsAsync()).granted
}

// A fresh fix within LOCATION_TIMEOUT_MS, else a position from the last few
// minutes, else null. 'denied' if the browser refuses.
const tryGetLocation = async () => {
  try {
    const fix = await Promise.race([Location.getCurrentPositionAsync({}), wait(LOCATION_TIMEOUT_MS)])
    if (fix) return fix
  } catch (e) {
    if (Platform.OS === 'web' && e?.code === WEB_PERMISSION_DENIED) return 'denied'
    console.log('location error: ' + (e?.message || e))
  }
  return Location.getLastKnownPositionAsync({ maxAge: LAST_KNOWN_MAX_AGE_MS }).catch(() => null)
}

// Resolves true once the device can give a location, false if location
// permission is denied. Gates the app at launch. When no location comes through
// it tells the user once and keeps trying, instead of waiting forever on a
// request that never answers.
export const _getLocationAsync = async () => {
  if (!(await hasLocationPermission())) return false
  for (let attempt = 0; ; attempt++) {
    const location = await tryGetLocation()
    if (location === 'denied') return false
    if (location) return true
    if (attempt === 0) {
      Alert.alert("Can't find your location", 'Make sure Location Services are on. The app will keep trying.')
    }
    await wait(LOCATION_RETRY_MS)
  }
}

// The device location right now, for clocking in or out: a position, 'denied'
// if location permission is off, or null if none came through. Only checks
// permission (never prompts), since the launch check already asked. On web that
// check hangs, so the browser's answer to the request decides instead.
const getLocationNow = async () => {
  if (Platform.OS !== 'web' && !(await Location.getForegroundPermissionsAsync()).granted) return 'denied'
  return tryGetLocation()
}

const getObject = async (itemstring) => {
  const jsonvalue = await AsyncStorage.getItem(itemstring)
  return jsonvalue ? JSON.parse(jsonvalue) : null
}

const storeObject = async (itemstring, object) => {
  try { await AsyncStorage.setItem(itemstring, JSON.stringify(object)) } catch (e) { console.log(e) }
}

const storeString = async (itemstring, string) => {
  try { await AsyncStorage.setItem(itemstring, string) } catch (e) { console.log(e) }
}

const getString = async (itemstring) => {
  try {
    const value = await AsyncStorage.getItem(itemstring)
    return value
  } catch (e) { console.log('get ' + itemstring + ' error: ' + e) }
}

const removeItemValue = async (key) => {
  try {
    await AsyncStorage.removeItem(key)
    return true
  } catch (e) {
    console.log('error in removeitemvalue:', e)
    return false
  }
}

// Only emails with a doc in ApprovedWorkers (added in the Firebase console) can
// read or save hours; the Firestore rules enforce this, this just lets the app say so.
const isApprovedWorker = async (user) => {
  try {
    return (await getDoc(doc(firestore, 'ApprovedWorkers', user.email.toLowerCase()))).exists()
  } catch (e) {
    console.log('approval check error: ' + e)
    return false
  }
}

// Admins are listed by display name in Data/AdminUsers (edited in the Firebase console)
const isAdminUser = async (user) => {
  try {
    const admins = (await getDoc(doc(firestore, 'Data', 'AdminUsers'))).data() || {}
    return Boolean(user.displayName && admins[user.displayName])
  } catch (e) {
    console.log('admin check error: ' + e)
    return false
  }
}

const dateKey = (date) =>
  date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')

// Shifts used to be saved into one Data/HoursWorked doc, which grows until it
// hits Firestore's 1 MB doc limit and every write fails. Each day now has its
// own HoursWorked/{YYYY-MM-DD} doc. The old doc is read once, never written,
// so shifts saved before the switch still show up.
let legacyHours
const getLegacyHours = () => {
  if (!legacyHours) {
    legacyHours = getDoc(doc(firestore, 'Data', 'HoursWorked'))
      .then((snap) => snap.data() || {})
      .catch((e) => { console.log('legacy hours error: ' + e); legacyHours = null; return {} })
  }
  return legacyHours
}

// Calls onChange with { 'YYYY-MM-DD': { name: { shiftIndex: shift } } } for
// endDate and the 6 days before it. Returns the unsubscribe function.
const subscribeWeekOfHours = (endDate, onChange) => {
  const startDate = new Date(endDate)
  startDate.setDate(startDate.getDate() - 6)
  let legacy = {}
  let days = {}
  let active = true
  const emit = () => { if (active) onChange({ ...legacy, ...days }) }
  getLegacyHours().then((data) => { legacy = data; emit() })
  const unsubscribe = onSnapshot(
    query(collection(firestore, 'HoursWorked'),
      where(documentId(), '>=', dateKey(startDate)),
      where(documentId(), '<=', dateKey(endDate))),
    (snap) => {
      days = {}
      snap.forEach((daydoc) => { days[daydoc.id] = daydoc.data() })
      emit()
    },
    (e) => console.log('hours listener error: ' + e)
  )
  return () => { active = false; unsubscribe() }
}

export default { _getLocationAsync, getLocationNow, getObject, storeObject, storeString, getString, removeItemValue, isApprovedWorker, isAdminUser, dateKey, subscribeWeekOfHours }
