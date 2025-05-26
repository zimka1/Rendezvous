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
import { TableIcon } from '../components/chatListIcons'
import { useWebSocket} from '../context/WebSocketContext'
import { useRouter } from 'expo-router'
import { themes } from "../components/colors";
import UserCard from '../components/userCard'
import { CustomAlertWithOneButton } from "../components/customAlert";
import * as Location from 'expo-location'

/**
 * Main screen component that displays user profiles in the bar(Basically an engine of the app, main events take place here). 
 * It uses a uidsSeen array that is stored in the userContext.
 * Fetches unmatched user from the server by preferences that are setted on the settings screen.
 * On this display there is also a component userCard that user could swipe to the left (dislike) or right(like).
 *
 * Features:
 * - Fetches unmatched user info and photos from server
 * - Displays a user card with swipe left/right actions
 * - Checks user proximity to bar and alerts if too far
 * - Uses WebSocket to send match events
 * - Shows loading and empty states
 *
 * @returns {JSX.Element} React component JSX
 */

export default function MainDisplay() {
  const { userId, uids_seen, token, barId, addUidSeen, barLat, barLong, tableNum, setInBar} = useUser()
  const [userInfo, setUserInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [showUser, setshowUser] = useState(true)
  const [error, setError] = useState('')
  const { socket, sendJson } = useWebSocket();
  const router = useRouter();
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const userInfoRef = useRef(userInfo);
  const alertShownRef = useRef(false)
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertButtonText, setAlertButtonText] = useState("");
  const [alertVisible, setAlertVisible] = useState(false);  

  const { theme } = useUser()
  const currentTheme = themes[theme];
  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: currentTheme.headerFooterColor,
    },
    mainContainer: {
      flex: 1,
      justifyContent: 'space-between',
    },
    contentContainer: {
      flex: 1,
      justifyContent: 'center',
      paddingBottom: 60, 
      alignItems: 'center',
      backgroundColor: currentTheme.containerColor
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
      color: currentTheme.textColor,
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


  useEffect(() => {
    userInfoRef.current = userInfo; 
  }, [userInfo]);

  useEffect(() => {
    fetchUnmatchedUser(uids_seen)
  }, [userId, token])

  useEffect(() => {
    if (alertShownRef.current) return;
    const intervalId = setInterval(() => {
      checkLocation();
    }, 5000); // 5000 ms = 5 seconds
    return () => clearInterval(intervalId);
  }, []); 

  const showAlert = (title: string, message: string, buttonText: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertButtonText(buttonText);
    setAlertVisible(true);
  };

  async function fetchUnmatchedUser(customUidsSeen : number[]) {
    try {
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
        await setUserInfo(json)
        fetchUserPhoto(json.id)
      }
      if (response.status === 404) {
        setshowUser(false)
        setUserInfo(null)
      }
      
    } catch (e: any) {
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

  const checkLocation = async () => {
    try {
    
      let userLocation = await Location.getCurrentPositionAsync({});
      
      const distance = getDistance(
        userLocation.coords.latitude, 
        userLocation.coords.longitude,
        barLat, 
        barLong
      );
      
      console.log("Current distance:", distance);
  
      if (distance > 500 && !alertShownRef.current) {
        await setInBar(false)
        console.log("User is too far from the bar");
        await fetch(`${SERVER_IP}/delete_user_from_bar`, {
          method: 'DELETE',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ uid: userId }),
        });
        alertShownRef.current = true;
        showAlert(
          "You are too far from the bar😞", 
          "You will be redirected to scan QR code again", 
          'Ok'
        );
      }
    } catch (error) {
      console.error("Location check error:", error);
    }
  };
  
  // Function that calucaltes user distance from the bar
  const getDistance = (lat1: number, lon1: number, lat2: number | null, lon2: number | null) => {
    console.log(lat1, lon1, lat2, lon2)
    if(!lat2 || !lon2){
      return Infinity;
    }
    const dx = lat2 - lat1;
    const dy = lon2 - lon1;
    return Math.sqrt(dx * dx + dy * dy) * 111320; 
  };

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
      <SafeAreaView style={styles.mainContainer}> 
        <ActivityIndicator size="large" color="#F77F00" />
      </SafeAreaView>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea }  >
      <View style={styles.mainContainer}>
      <Header title={tableNum !== null ? tableNum.toString() : "N/A"} LeftIcon={TableIcon} />
        <View style={styles.contentContainer}>
          {userInfo && showUser ? (
            <UserCard 
              name={userInfo?.name || 'No name'}
              age={userInfo?.age || 0}
              bio={userInfo?.bio || 'No bio'}
              photoBase64={userPhoto}
              tableNumber={userInfo?.table_num ? userInfo.table_num : undefined}
              onSwipeLeft={() => handleDecline()}
              onSwipeRight={() => handleMatch()}
              backgroundColor="#ffffff"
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
        
        <Footer active="match" enableMainDisplay={true}/>
      </View>
      <CustomAlertWithOneButton
                            visible={alertVisible}
                            onClose={() => setAlertVisible(false)}
                            onConfirm={() => router.replace("./qrCodeScanner")}
                            title={alertTitle}
                            message={alertMessage}
                            confirmText={alertButtonText}
                        />
    </SafeAreaView>
  )
}



