/* eslint-disable react/prop-types */
import React, { useContext } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { AuthContext } from './AuthProvider'
import Theme from './theme'
import { StyleSheet, View, ActivityIndicator } from 'react-native'
import { StatusBar } from 'expo-status-bar'
import AdminHome from '../../screens/AdminHome'
import AuthStack from './AuthStack'
import Home from '../../screens/Home'
import GlobalStyles from '../../GlobalStyles'

export const Routes = ({ passedDate }) => {
  const { session } = useContext(AuthContext)

  return (
    <NavigationContainer theme={Theme}>
      {session === undefined
        ? <View style={[styles.safearea, { backgroundColor: '#ecf0f1' }]}>
            <View style={{ alignItems: 'center', top: '50%', justifyContent: 'center', zIndex: 999 }}>
              <ActivityIndicator size={'large'} animating={true} color={GlobalStyles.colorSet.primary1} style={{ zIndex: 999, left: '1%' }}/>
            </View>
          </View>
        : session
          ? <View style={[styles.safearea, { backgroundColor: '#ecf0f1' }]}>
              {session.isAdmin
                ? <AdminHome />
                : <Home passedDate={passedDate} />
              }
            </View>
          : <AuthStack />
      }
      <StatusBar style='light' />
    </NavigationContainer>
  )
}

const styles = StyleSheet.create({
  safearea: {
    width: '100%',
    height: '100%'
  }
})
