import * as Location from 'expo-location'
import Globals from './GlobalValues'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { getDoc, doc, collection, query, where, documentId, onSnapshot } from 'firebase/firestore'
import { firestore } from '../firebase'
import { Alert, Platform } from 'react-native'

export const _getLocationAsync = async () => {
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
  const { status } = await Location.requestForegroundPermissionsAsync()
  const currentlocation = await Location.getCurrentPositionAsync({})
  if (currentlocation) {
    Globals.location = currentlocation
  } else {
    if (status !== 'granted') {
      return false
    }
  }
  return true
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

export default { _getLocationAsync, getObject, storeObject, storeString, getString, removeItemValue, isApprovedWorker, isAdminUser, dateKey, subscribeWeekOfHours }
