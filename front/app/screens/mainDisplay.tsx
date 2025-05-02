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

export default function meow() {
  const { userId, token } = useUser()
  const [userInfo, setUserInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const { socket, sendJson } = useWebSocket();
  const [userPhoto, setUserPhoto] = useState<string | null>(null);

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
        if(response.ok){
          const json = await response.json()
          setUserInfo(json)
          fetchUserPhoto(json.id)
        }
        
        
      } catch (e) {
        setError(e.message)
      } finally {
        setLoading(false)
      }
    }

    async function fetchUserPhoto(uid: number) {
      try {
        const res = await fetch(`${SERVER_IP}/get_photo?id=${uid}`, {
          headers: {
            'Authorization': `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error('Failed to fetch photo');
    
        const blob = await res.blob();
        const mime = res.headers.get('Content-Type') || 'image/jpeg';
        const base64data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
    
        setUserPhoto(base64data); 
      } catch (err) {
        console.error('Photo load error:', err);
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

  return (
    <SafeAreaView style={styles.container}>
      <Header LeftIcon={AppIcon} />
      <View style={styles.content}>
      {userInfo ? (
          <UserCard
            name={userInfo?.name || 'No name'}
            age={userInfo?.age || 0}
            bio={userInfo?.bio || 'No bio'}
            photoBase64={userPhoto}
            onSwipeLeft={handleMatch}
            backgroundColor="#e3f2fd"
          />
        ) : (
          <View style={styles.noPeopleContainer}>
            <Text style={styles.noPeopleText}>😕 There are no people in bar.</Text>
            <Text style={styles.noPeopleSubtext}>Check the app later, grab a drink now</Text>
          </View>
        )}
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
  noPeopleContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  noPeopleText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
  },
  noPeopleSubtext: {
    color: '#aaa',
    fontSize: 16,
  },
})
