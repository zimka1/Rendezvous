import React, { useState, useEffect } from 'react'
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
} from 'react-native'
import { useRouter } from 'expo-router'
import { SERVER_IP } from '../config'
import { useUser } from '../context/UserContext'
import { Header, Footer } from '../components/menu'
import { AppIcon } from '../components/chatListIcons'
import { useWebSocket} from '../context/WebSocketContext'
import GradientButton from '../components/gradientButton'
import { themes } from "../components/colors";
import UserCard from '../components/userCard'

export default function UpdatePhoto() {
  const { userId, token } = useUser()
  const [userInfo, setUserInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { socket, sendJson } = useWebSocket();
  useEffect(() => {
    async function fetchUnmatchedUser() {
      try {
        const response = await fetch(`${SERVER_IP}/get_unmatched_user_info`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`,
          },
          body: JSON.stringify({ uid: userId, uids_seen: [] }),
        })
        if (!response.ok) {
          throw new Error(`Server error: ${response.status}`)
        }
        const json = await response.json()
        setUserInfo(json)
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }
    fetchUnmatchedUser()
  }, [userId, token])

  const handleMatch = () => {
    if (userInfo) {
      sendJson({
        command: 'match',
        uid1: userId.toString(),
        uid2: userInfo.id.toString(),
        token,
      })
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator />
      </SafeAreaView>
    )
  }
  if (error) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>Error: {error}</Text>
      </SafeAreaView>
    )
  }
  if (!userInfo) {
    return (
      <SafeAreaView style={styles.container}>
        <Text>No user found</Text>
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <Header LeftIcon={AppIcon} />
      <View style={styles.content}>
      <UserCard
        name="Hannah"
        age={23}
        bio="Lorem ipsum dolor sit amet..."
        onSwipeLeft={() => console.log('Disliked')}
        backgroundColor="#e3f2fd" // Custom background color
      />
      </View>
       <Footer />
    </SafeAreaView>
  )
}

//const { theme } = useUser()
//const currentTheme = themes[theme];

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
    justifyContent: "space-between",
    alignItems: "center"
  },  
  content: {
    flex: 1,
    width: '100%',
    justifyContent: 'center',
    alignItems: "center",
    paddingBottom: '20%'
  },
  value: {
    color: '#fff',
    fontSize: 16,
  },
})
