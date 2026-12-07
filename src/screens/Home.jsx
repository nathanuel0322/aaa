/* eslint-disable space-infix-ops */
/* eslint-disable react/prop-types */
import React, { useEffect, useRef, useState } from 'react'
import { StyleSheet, View, Text, TouchableOpacity, Alert } from 'react-native'
import { doc, setDoc } from 'firebase/firestore'
import BottomSheet from '@gorhom/bottom-sheet'
import { Feather } from '@expo/vector-icons'
import { auth, firestore } from '../../firebase'
import GlobalStyles from '../GlobalStyles'
import { StatusBar } from 'expo-status-bar'
import SettingsBottomSheet from '../components/global/settingsbottomsheet'
import { reverseGeocodeAsync } from 'expo-location'
import Stopwatch from '../components/home/stopwatch'
import GlobalFunctions from '../GlobalFunctions'

export default function Home ({ passedDate }) {
  const [settingscounter, setSettingsCounter] = useState(0)
  const [currentTime, setCurrentTime] = useState('')
  const [isClockedIn, setIsClockedIn] = useState(false)
  const [clockoutTime, setClockoutTime] = useState('')
  const [counter, setCounter] = useState(0)
  const [starttextampm, setStartTextAmpm] = useState('')
  const [finishtextampm, setFinishTextAmpm] = useState('')
  const bottomSheetRef = useRef(BottomSheet)
  const [fileholder, setFileHolder] = useState()
  const [name, setName] = useState('name here')
  const [locating, setLocating] = useState(false)
  const locatingRef = useRef(false)

  useEffect(() => {
    GlobalFunctions.getString('name').then((gottenname) => {
      if (gottenname) {
        setName(gottenname)
      } else {
        setName(auth.currentUser.displayName)
      }
    })
    const unsubscribe = GlobalFunctions.subscribeWeekOfHours(new Date(), setFileHolder)
    GlobalFunctions.getObject('isClockedin').then(async (clockedin) => {
      if (clockedin) {
        setIsClockedIn(clockedin)
      }
      await GlobalFunctions.getObject('counter').then((gottencounter) => {
        if (gottencounter) {
          console.log('found counter: ' + gottencounter)
          setCounter(gottencounter)
        }
      })
      await GlobalFunctions.getString('currentTime').then(async (storedcurrenttime) => {
        setCurrentTime(storedcurrenttime)
      })
      await GlobalFunctions.getString('startTextAmpm').then((getresult) => {
        setStartTextAmpm(getresult)
      })
      await GlobalFunctions.getString('clockouttime').then((gottenclockouttime) => {
        setClockoutTime(gottenclockouttime)
      })
      await GlobalFunctions.getString('finishTextAmpm').then((getfinishtext) => {
        setFinishTextAmpm(getfinishtext)
      })
    })
    return () => unsubscribe()
  }, [])

  // The street address for coords, or the coordinates themselves when there's no
  // address (offline, no match, or no geocoder on web), so the shift is still saved.
  async function geocodelocation (coords) {
    try {
      const [place] = await reverseGeocodeAsync({ latitude: coords.latitude, longitude: coords.longitude })
      if (place) return place.name + ', ' + place.city + ', ' + place.region + ' ' + place.postalCode
    } catch (e) {
      console.log('geocode error: ' + (e?.message || e))
    }
    return coords.latitude.toFixed(5) + ', ' + coords.longitude.toFixed(5)
  }

  return (
    <View style={homestyles.container}>
      <TouchableOpacity style={{ right: '8%', alignSelf: 'flex-end', position: 'absolute', top: '8%' }}
        onPress={() => { if (settingscounter % 2 === 0) { bottomSheetRef.current.expand() } else { bottomSheetRef.current.close() }; setSettingsCounter(settingscounter + 1) }}
      >
        <Feather name="settings" size={40} color="black" />
      </TouchableOpacity>
      <Text style={{ textAlign: 'center', fontSize: 23, fontFamily: GlobalStyles.fontSet.fontsemibold }}>
        {isClockedIn
          ? `You're now on the clock, ${name.split(' ')[0]}!`
          : `Hello ${name.split(' ')[0]}! Are you ready to clock in?`
        }
      </Text>
      <TouchableOpacity style={{
        marginTop: 50,
        borderRadius: 25,
        marginVertical: 50,
        display: 'flex',
        elevation: 24,
        shadowOffset: { width: 0, height: 12 },
        backgroundColor: GlobalStyles.colorSet.primary1,
        shadowOpacity: 0.65,
        shadowRadius: 16.0
      }}
        disabled={locating}
        onPress={async () => {
          // Ignore taps while a location is pending: each would toggle the shift again
          if (locatingRef.current) return
          const currentDate = new Date()
          locatingRef.current = true
          setLocating(true)
          let location = null
          try {
            location = await GlobalFunctions.getLocationNow()
          } catch (e) {
            console.log('location error: ' + (e?.message || e))
          } finally {
            locatingRef.current = false
            setLocating(false)
          }
          const action = isClockedIn ? 'clock out' : 'clock in'
          if (location === 'denied') {
            Alert.alert('Location is off', `Turn on location access for this app to ${action}. Your location is saved with each shift.`)
            return
          }
          if (!location) {
            Alert.alert("Can't find your location", `Make sure Location Services are on, then try to ${action} again.`)
            return
          }
          setIsClockedIn(!isClockedIn)
          GlobalFunctions.storeObject('isClockedin', !isClockedIn)
          GlobalFunctions.getObject('dateonpress').then((gottendateonpress) => {
            const dateformholder = new Date(gottendateonpress)
            if (dateformholder.getDay() < currentDate.getDay()) {
              if (counter % 2 !== 0) {
                setCounter(1)
              } else {
                setCounter(0)
              }
            }
          })
          GlobalFunctions.storeObject('dateonpress', currentDate)
          const ampm = currentDate.getHours() >= 12 ? 'PM' : 'AM'
          const time = (currentDate.getHours() % 12 || 12) + ':' + String(currentDate.getMinutes()).padStart(2, '0')

          if (!isClockedIn) { setCurrentTime(time); GlobalFunctions.storeString('currentTime', time); setStartTextAmpm(ampm); GlobalFunctions.storeString('startTextAmpm', ampm) } else { setClockoutTime(time); GlobalFunctions.storeString('clockouttime', time); setFinishTextAmpm(ampm); GlobalFunctions.storeString('finishTextAmpm', ampm) }
          if (counter % 2 != 0) {
            geocodelocation(location.coords)
              .then(result => {
                console.log('shift ended')
                setDoc(doc(firestore, 'HoursWorked', GlobalFunctions.dateKey(currentDate)), {
                  [name]: {
                    [(counter-1)]: {
                      finishtime: time,
                      finishlocation: result,
                      finishampm: ampm
                    }
                  }
                }, { merge: true })
              });
          }
          else {
            geocodelocation(location.coords)
              .then(result => {
                console.log('shift started')
                setDoc(doc(firestore, 'HoursWorked', GlobalFunctions.dateKey(currentDate)), {
                  [name]: {
                    [(counter)]: {
                      starttime: time,
                      startlocation: result,
                      startampm: ampm
                    }
                  }
                }, { merge: true })
              });
          }
          const newcounter = counter + 1
          setCounter((prevcount) => {return prevcount+1})
          GlobalFunctions.storeObject('counter', newcounter)
        }}
      >
        {locating
          ? <Text style={{ color: 'white', paddingHorizontal: 100, paddingVertical: 20, fontWeight: 'bold' }}>
            Getting location…
          </Text>
          : isClockedIn
          ? <Text style={{ color: 'white', paddingHorizontal: 100, paddingVertical: 20, fontWeight: 'bold' }}>
            Clock Out
          </Text>
          : <Text style={{ color: 'white', paddingHorizontal: 100, paddingVertical: 20, fontWeight: 'bold' }}>
            Clock In
          </Text>
        }
      </TouchableOpacity>
      <View style={{ display: 'flex', marginTop: '-5%' }}>
        <Text style={homestyles.clocktext}>Clocked in at {currentTime} {starttextampm}</Text>
      </View>
      <View style={{ display: (!isClockedIn && (clockoutTime !== '')) ? 'flex' : 'none', marginTop: 25 }}>
        <Text style={homestyles.clocktext}>Clocked out at {clockoutTime} {finishtextampm}</Text>
      </View>
      {isClockedIn &&
        <View style={{ position: 'absolute', justifyContent: 'center', alignItems: 'center', top: '65%', marginTop: 50 }}>
          <Stopwatch isClockedIn={isClockedIn} passedDate={passedDate} />
        </View>
      }
      {fileholder &&
        (function () {
          let workerhours = 0
          for (let i = new Date().getDay(); i > 0; i--) {
            const p = new Date()
            p.setDate(p.getDate() - i)
            // Loop through different shifts on given day
            const padmonth = String(p.getMonth() + 1).padStart(2, '0')
            const paddate = String(p.getDate() + 1).padStart(2, '0')
            const dayholder = fileholder[p.getFullYear()+'-'+padmonth+'-'+paddate]
            if (dayholder) {
              if (dayholder[name]) {
                for (let n = parseInt(Object.entries(dayholder[name])[0][0]); n < (parseInt(Object.entries(dayholder[name])[0][0]) + (Object.keys(dayholder[name]).length * 2) - 1); n += 2) {
                  function tomilliseconds (hrs, min, ampm) {
                    if (dayholder[name][n][ampm] === 'PM') {
                      if (hrs === 12) {
                        return (hrs * 60 * 60 + min * 60) * 1000
                      }
                      return ((hrs + 12) * 60 * 60 + min * 60) * 1000
                    } else {
                      if (hrs === 12) {
                        return (min * 60) * 1000
                      }
                      return (hrs * 60 * 60 + min * 60) * 1000
                    }
                  }
                  let startmillisecondholder
                  if (dayholder[name][n].starttime) {
                    startmillisecondholder = tomilliseconds(parseInt(dayholder[name][n].starttime.split(':')[0]), parseInt(dayholder[name][n].starttime.split(':')[1]),
                      'startampm')
                  } else {
                    startmillisecondholder = 0
                  }
                  let endmillisecondholder
                  if (dayholder[name][n].finishtime) {
                    endmillisecondholder = tomilliseconds(parseInt(dayholder[name][n].finishtime.split(':')[0]), parseInt(dayholder[name][n].finishtime.split(':')[1]),
                      'finishampm')
                  } else {
                    endmillisecondholder = startmillisecondholder
                  }
                  const millisub = Math.abs(endmillisecondholder - startmillisecondholder)
                  workerhours += (millisub / 60000)
                }
              }
            }
          }
          return (
            <View style={{
              borderRadius: 25,
              marginTop: 60,
              display: 'flex',
              elevation: 24,
              shadowOffset: { width: 0, height: 12 },
              backgroundColor: GlobalStyles.colorSet.primary1,
              shadowOpacity: 0.65,
              shadowRadius: 16.0
            }}
            >
              <Text style={{
                textAlign: 'center',
                fontSize: 18,
                color: 'white',
                fontFamily: GlobalStyles.fontSet.font,
                paddingHorizontal: 20,
                paddingVertical: 10,
                textDecorationLine: 'underline'
              }}>
                Total Work Time for the Week
              </Text>
              <Text style={{
                textAlign: 'center',
                fontSize: 20,
                color: 'white',
                fontFamily: GlobalStyles.fontSet.font,
                paddingHorizontal: 20,
                paddingVertical: 10
              }}>
                {Math.floor(workerhours / 60)} hours and {workerhours % 60} minutes
              </Text>
            </View>
          )
        }())
      }
      <SettingsBottomSheet bottomSheetRef={bottomSheetRef}/>
      <StatusBar style='dark' />
    </View>
  )
}

const homestyles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    backgroundColor: '#ecf0f1',
    padding: 8,
    alignItems: 'center'
  },

  header: {
    width: '100%',
    height: 50,
    flexDirection: 'row',
    top: 50,
    position: 'absolute'
  },

  bottomsheetpressables: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingVertical: 21,
    width: '100%'
  },

  bottomsheetpressablestext: {
    color: 'white',
    fontSize: 20,
    marginLeft: 13,
    fontWeight: 'bold'
  },

  clocktext: {
    fontFamily: GlobalStyles.fontSet.font,
    fontSize: 25
  }
})
