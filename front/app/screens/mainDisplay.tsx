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
      <View style={styles.infoContainer}>
        <Text style={styles.label}>ID: <Text style={styles.value}>{userInfo.id}</Text></Text>
        <Text style={styles.label}>Name: <Text style={styles.value}>{userInfo.name}</Text></Text>
        <Text style={styles.label}>Nickname: <Text style={styles.value}>{userInfo.nickname}</Text></Text>
        <Text style={styles.label}>Sex: <Text style={styles.value}>{userInfo.sex}</Text></Text>
        <Text style={styles.label}>Birthday: <Text style={styles.value}>{userInfo.birthday}</Text></Text>
      </View>
      <GradientButton
                  title="Scan QR"
                  onPress={() => {
                    handleMatch()
                  }}
                  width={200}
                  height={60}
                  containerStyle={{
                    marginTop: 25,
                  }}
                />
      <Footer />

    </SafeAreaView>
  )
}



const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#111',
    justifyContent: 'space-between',   // ← push first child to top, last to bottom
    alignItems: 'center',              // ← center them horizontally
    padding: 16,
  },  
  infoContainer: {
    width: '80%',
    padding: 16,
    backgroundColor: '#222',
    borderRadius: 8,
    marginVertical: 16,
  },
  label: {
    color: '#888',
    fontSize: 14,
    marginBottom: 4,
  },
  value: {
    color: '#fff',
    fontSize: 16,
  },
})
