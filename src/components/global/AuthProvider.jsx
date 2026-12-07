/* eslint-disable react/prop-types */
import React, { createContext, useEffect, useState } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile } from 'firebase/auth'
import { Alert } from 'react-native'
import { auth } from '../../../firebase'
import GlobalFunctions from '../../GlobalFunctions'

export const AuthContext = createContext()

export const AuthProvider = ({ children }) => {
  // undefined until Firebase restores any saved session, null when no approved
  // user is signed in, else { user, isAdmin }. Set in one call once both checks
  // finish, so a screen never renders for a user who isn't approved yet or with
  // the admin flag still unknown.
  const [session, setSession] = useState(undefined)

  useEffect(() => onAuthStateChanged(auth, async (user) => {
    if (!user) {
      setSession(null)
      return
    }
    const [approved, isAdmin] = await Promise.all([
      GlobalFunctions.isApprovedWorker(user),
      GlobalFunctions.isAdminUser(user)
    ])
    // Signed out or switched accounts while the checks ran
    if (auth.currentUser?.uid !== user.uid) return
    // Unapproved users are signed out by keepIfApproved, not here: register
    // still needs them signed in to set their name.
    setSession(approved ? { user, isAdmin } : null)
  }), [])

  // Signs out anyone whose email isn't on the approved workers list
  const keepIfApproved = async () => {
    if (await GlobalFunctions.isApprovedWorker(auth.currentUser)) return true
    await signOut(auth).catch(error => console.error(error))
    GlobalFunctions.removeItemValue('name')
    Alert.alert("Your account hasn't been approved yet.", 'Ask your manager to add your email to the approved workers list, then sign in again.', [
      { text: 'OK' }
    ])
    return false
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        login: async (email, password) => {
          await signInWithEmailAndPassword(auth, email, password)
            .then(async () => {
              if (!(await keepIfApproved())) return
              Alert.alert('Signed in!', '', [
                { text: 'OK' }
              ])
              GlobalFunctions.storeString('name', auth.currentUser.displayName)
            })
            .catch(error => {
              if (error.code === 'auth/invalid-email') {
                Alert.alert('That email address is invalid!', '', [
                  { text: 'OK' }
                ])
              }
              if (error.code === 'auth/user-not-found') {
                Alert.alert('There is no user account linked to this email!', '', [
                  { text: 'OK' }
                ])
              }
              if (error.code === 'auth/wrong-password') {
                Alert.alert('Incorrect password! Please try again.', '', [
                  { text: 'OK' }
                ])
              }
              if (error.code === 'auth/user-disabled') {
                Alert.alert('This user is currently disabled.', '', [
                  { text: 'OK' }
                ])
              }
              console.error(error)
            })
        },
        register: async (name, email, password) => {
          try {
            await createUserWithEmailAndPassword(auth, email, password)
          } catch (error) {
            if (error.code === 'auth/email-already-in-use') {
              Alert.alert('That email address is already in use!', '', [
                { text: 'OK' }
              ])
            }
            return
          }
          // Set the name before any sign-out, since shifts are saved under it
          await updateProfile(auth.currentUser, { displayName: name })
          if (!(await keepIfApproved())) return
          Alert.alert('Signed in!', '', [
            { text: 'OK' }
          ])
        },
        logout: async () => {
          await signOut(auth)
            .then(() => {
              GlobalFunctions.removeItemValue('name')
            })
            .catch(error => {
              console.error(error)
            })
        }
      }}>
      {children}
    </AuthContext.Provider>
  )
}
