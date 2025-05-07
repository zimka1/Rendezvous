import React, { useState, useEffect, useRef, useCallback } from 'react'
import {
  View,
  Text,
  ActivityIndicator,
  StyleSheet,
  SafeAreaView,
} from 'react-native'
import { SERVER_IP } from '../config'
import { useUser } from '../context/UserContext'
import { Header, Footer } from '../components/menu'
import { AppIcon } from '../components/chatListIcons'
import { useWebSocket} from '../context/WebSocketContext'
import { themes } from "../components/colors";
import UserCard from '../components/userCard'

export default function meow() {
  const { userId, uids_seen, token, barId, addUidSeen } = useUser()
  const [userInfo, setUserInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showUser, setshowUser] = useState(true)
  const [error, setError] = useState('')
  const { socket, sendJson } = useWebSocket();
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const userInfoRef = useRef(userInfo);

  useEffect(() => {
    userInfoRef.current = userInfo; // Обновляем ref при изменении userInfo
  }, [userInfo]);

  useEffect(() => {
    fetchUnmatchedUser(uids_seen)
  }, [userId, token])

  async function fetchUnmatchedUser(customUidsSeen : number[]) {
    try {
      // if (!uids_seen) {
      //   setUidsSeen([])
      // }
      const response = await fetch(`${SERVER_IP}/get_unmatched_user_info`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({ uid: userId, uids_seen: customUidsSeen, bar_id: barId }),
      })
      console.log("Sending request", JSON.stringify({ uid: userId, uids_seen: customUidsSeen, bar_id: barId }))
      console.log('Bar', barId);
      console.log(JSON.stringify({ uid: userId, uids_seen: customUidsSeen }))
      if(response.ok){
        const json = await response.json()
        setUserInfo(json)
        fetchUserPhoto(json.id)
      }
      if (response.status === 404) {
        setshowUser(false)
        setUserInfo(null)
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

  const handleDecline = useCallback(async () => {
    const currentId = userInfoRef.current?.id;
    if (!currentId) return;
    
    console.log("Current ID:", currentId);
    const updated = await addUidSeen(currentId);
    await fetchUnmatchedUser(updated);
  }, [addUidSeen, fetchUnmatchedUser]);
  
  const handleMatch = useCallback(async () => {
    const currentId = userInfoRef.current?.id;
    if (!currentId) return;
    try {
      const updated = await addUidSeen(currentId);
      
      sendJson({
        command: 'match',
        uid1: userId.toString(),
        uid2: currentId.toString(),
        token,
      });
      
      await fetchUnmatchedUser(updated);
    } catch (err) {
      console.error("Match error:", err);
    }
  }, [addUidSeen, fetchUnmatchedUser]);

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
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.mainContainer}>
        <Header LeftIcon={AppIcon} />
        
        <View style={styles.contentContainer}>
          {userInfo && showUser ? (
            <UserCard
              name={userInfo?.name || 'No name'}
              age={userInfo?.age || 0}
              bio={userInfo?.bio || 'No bio'}
              photoBase64={userPhoto}
              onSwipeLeft={() => handleDecline()}
              onSwipeRight={() => handleMatch()}
              backgroundColor="#e3f2fd"
            />
          ) : (
            <View style={styles.noPeopleWrapper}>
              <View style={styles.noPeopleContainer}>
                <Text style={styles.noPeopleText}>😕 There are no people in bar.</Text>
                <Text style={styles.noPeopleSubtext}>Check the app later, grab a drink now</Text>
              </View>
            </View>
          )}
        </View>
        
        <Footer active="match"/>
      </View>
    </SafeAreaView>
  )
}

//const { theme } = useUser()
//const currentTheme = themes[theme];

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#111',
  },
  mainContainer: {
    flex: 1,
    justifyContent: 'space-between',
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingBottom: '20%', //TODO fix somehow
    alignItems: 'center',
  },
  noPeopleWrapper: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noPeopleContainer: {
    alignItems: 'center',
    padding: 20,
  },
  noPeopleText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 10,
    textAlign: 'center',
  },
  noPeopleSubtext: {
    color: '#aaa',
    fontSize: 16,
    textAlign: 'center',
  },
})
