// app/updatePhoto.tsx
import React, { useState, useEffect, useRef } from 'react'
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Button,
  SafeAreaView,
} from 'react-native'
import {
  CameraView,
  useCameraPermissions,
  PermissionStatus,
  CameraType,
  BarcodeScanningResult,
} from 'expo-camera'
import * as Location from 'expo-location'
import { useRouter } from 'expo-router'
import { SERVER_IP } from '../config'
import { useUser } from '../context/UserContext'
import GradientButton from '../components/gradientButton'
import { MaterialIcons } from '@expo/vector-icons'
import { Header, Footer } from '../components/menu'
import { AppIcon } from '../components/chatListIcons'
import { themes } from "../components/colors";
import { CustomAlertWithOneButton } from "../components/customAlert";

export default function UpdatePhoto() {
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('back')
  const [scanning, setScanning] = useState(true)
  const cameraRef = useRef<any>(null)
  const router = useRouter()
  const { userId, token, theme, verified, setUidsSeen, setBarId, setTableNum, setBarLat, setBarLong, setInBar } = useUser()
  const processingRef = useRef(false)
  const [scannerEnabled, setScannerEnabled] = useState(false) 
  const alertShownRef = useRef(false)
  // Custom alert
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertButtonText, setAlertButtonText] = useState("");
  const [alertVisible, setAlertVisible] = useState(false);  
  const currentTheme = themes[theme];
  const lastScanTime = useRef(0);

  const WIDTH = 300
  const HEIGHT = 350

  const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: currentTheme.containerColor,

    },
    scannerConteiner: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center"
    },
    buttons: {
      width: "80%",
      flexDirection: "row",
      justifyContent: "center",
      marginTop: 30,
      marginLeft: "auto",
      marginRight: "auto",
    },
    buttonWrapper: {
      width: 130,
      height: 60,
      marginLeft: 'auto',
      marginRight: 'auto',
      borderRadius: 10,
    },
    button: {
      borderRadius: 12,
      alignItems: "center",
    },
    buttonText: {
      lineHeight: 60,
      color: "white",
      fontSize: 16,
    },
    loader: { flex: 1, justifyContent: 'center' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    message: { color: '#fff', marginBottom: 12, textAlign: 'center' },
    cameraWrapper: {
      width: WIDTH,
      height: HEIGHT,
      borderRadius: 30,
      overflow: 'hidden',
      backgroundColor: '#000',
    },
    cameraWrapperIdle: {
      width: WIDTH,
      height: HEIGHT,
      borderRadius: 30,
      overflow: 'hidden',
      backgroundColor: currentTheme.inputColor,
    },
    camera: { flex: 1 },
    topButtons: {
      position: 'absolute',
      top: 16,
      right: 16,
    },
    rectButton: {
      marginTop: 16,
      paddingVertical: 18,
      paddingHorizontal: 30,
      backgroundColor: '#404040',
      borderRadius: 4,
    },
    rectButtonText: {
      color: '#fff',
      fontSize: 16,
      textAlign: 'center',
    },
    scanOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      justifyContent: 'center',
      alignItems: 'center',
    },
    scanFrame: {
      width: 250,
      height: 250,
      borderWidth: 2,
      borderColor: 'rgba(255, 255, 255, 0.7)',
      borderRadius: 10,
      backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    scanText: {
      color: '#fff',
      marginTop: 20,
      fontSize: 16,
      textAlign: 'center',
      backgroundColor: 'rgba(0,0,0,0.5)',
      padding: 8,
      borderRadius: 4,
    },
  })

  useEffect(() => {
    if (!permission) return
    if (permission.status !== PermissionStatus.GRANTED) {
      requestPermission()
    }
  }, [permission])
  const showAlert = (title: string, message: string, buttonText: string) => {
    setAlertTitle(title);
    setAlertMessage(message);
    setAlertButtonText(buttonText);
    setAlertVisible(true);
  };

  const checkLocation = async (res: Response) => {
    const barData = await res.json()
    console.log(barData)
    const { latitude: barLatitude, longitude: barLongitude } = barData;
    const { bar_id: barId, table_num: tableNum } = barData
    //console.log("Bar id", barId)
    await setBarId(Number(barId))
    await setTableNum(Number(tableNum))
    // Calculate distance between user and bar (Haversine formula)
    let userLocation = await Location.getCurrentPositionAsync({})
    const distance = getDistance(
      userLocation.coords.latitude, userLocation.coords.longitude,
      barLatitude, barLongitude
    )
    console.log(distance)
    if (distance <= 500) {
      // User is within 100 meters of the bar, navigate to the next screen
      if (cameraRef.current) {
        cameraRef.current.pausePreview();
        cameraRef.current = null; 
      }
      await setBarLat(barLatitude)
      await setBarLong(barLongitude)
      await setInBar(true)
      router.replace('./splashScreen') // replace with the actual next screen route
      return;
    } 
    else {
      console.log("Distance is much more")
      const delRes = fetch(`${SERVER_IP}/delete_user_from_bar`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uid: userId }),
      });
      console.log("alertShownRef.current before:", alertShownRef.current)
      alertShownRef.current = true
      showAlert("You are too far from the bar", "Please move closer", 'Ok');
      setUidsSeen([]);
      resetScanner();
    }
  }

  // Function that calucaltes user distance from the bar
  const getDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    console.log(lat1, lon1, lat2, lon2)
    const dx = lat2 - lat1;
    const dy = lon2 - lon1;
    return Math.sqrt(dx * dx + dy * dy) * 111320; 
  };

  useEffect(() => {
    const getUserLocation = async () => {
      let { status } = await Location.requestForegroundPermissionsAsync()
      if (status !== 'granted') {
        Alert.alert('Permission Denied', 'We need location permission to proceed')
        return
      }
      
      try {
        const res = await fetch(`${SERVER_IP}/check_user_bars`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ uid: userId }),
        })
        console.log(res)
        if (!res.ok) {
          console.log("RES:", res)
          return;
        }
        await checkLocation(res);
      } catch (e: any) {
        Alert.alert('Error', 'Sorry, but this bar is no more connected to our app')
      }
    }
    getUserLocation()
  }, [])

  if (!permission) {
    return <ActivityIndicator style={styles.loader} size="large" />
    // TODO probably here have to create a new alert
  }
  if (permission.status !== PermissionStatus.GRANTED) {
    // Ask for Permission to use camera for app
    return (
      <View style={styles.centered}>
        <Text style={styles.message}>Camera permission is required.</Text>
        <Button title="Grant Permission" onPress={requestPermission} />
      </View>
    )
  }

  const toggleCamera = () => {
    if (cameraRef.current) {
      cameraRef.current.pausePreview(); // Pause the camera
      cameraRef.current = null; // Ensure the reference is cleared
    } else {
      cameraRef.current = true; // Start the camera
      // You can call camera start methods here if necessary
    }
  }

  const uploadBarInfo = async (barId: number, tableId: number) => {
    console.log(barId, userId, tableId)
    setBarId(Number(barId));
    setTableNum(Number(tableId))
    console.log(verified);
    if (!verified) {
      router.replace('./notVerifiedScreen')
      return;
    }
    try {
      const res = await fetch(`${SERVER_IP}/add_user_to_bar`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ uid: userId, bar_id: barId, table_num: tableNum }),
      })
      if (!res.ok) throw new Error(await res.text())
      const data = await res.json()
      try {
        const res = await fetch(`${SERVER_IP}/check_user_bars`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ uid: userId }),
        })
        if (!res.ok) Alert.alert('Please restart app', `QR code not fine or mayber server`);
        
        // Calculate distance between user and bar (Haversine formula)
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') throw new Error('Need location permission');

        await checkLocation(res);

      } catch (e) {
        Alert.alert('Error', 'This bar is not in our database ☹️')
      }

      
    } catch (e: any) {
      Alert.alert('Error', 'Failed to join bar')
    }
  }

  const handleBarcodeScanned = ({ data }: BarcodeScanningResult) => {
    if(alertShownRef.current) return
    if (processingRef.current) return
    const now = Date.now();
    if (now - lastScanTime.current < 1500) return; // 1,5 second between each scan
    lastScanTime.current = now;
    processingRef.current = true
    setScanning(false)
    try{
      // Parser for the QR code
      const parts = data.split(';')
      const obj: Record<string, number> = {}

      for (let part of parts) {
        const [key, val] = part.split('=')
        if ((!key || !val) && !alertShownRef.current) {
          processingRef.current = false
          alertShownRef.current = true
          showAlert("This QR code is probably not ours 😞" , "Please find our QR code on table, there will be a title Rendezvous", "Scan again")
          return;
        }
        obj[key.trim()] = parseInt(val, 10)
      }

      const bar_id = obj['bar_id']
      const table_num = obj['table_num']

      if (typeof bar_id !== 'number' || typeof table_num !== 'number') {
        processingRef.current = false
        alertShownRef.current = true
        showAlert("Invalid QR" , "", "Scan new")
        return;
      }

      Alert.alert(
        'Join Bar?',
        `Bar #${bar_id}, table #${table_num}`,
        [
          {
            text: 'Cancel', style: 'cancel', onPress: () => {
              setTimeout(() => setScanning(true), 1000);
            }
          },
          {
            text: 'Join', onPress: async () => {
              await uploadBarInfo(bar_id, table_num)
            }
          }
        ],
        { cancelable: false }
    
      )
    }
    catch(error){
      console.error('Scan error:', error);
      processingRef.current = false;
      setScanning(true);
    }

  }

  const resetScanner = () => {
    setAlertVisible(false)
    setScannerEnabled(false)
    processingRef.current = false
    alertShownRef.current = false
    if (cameraRef.current) {
      cameraRef.current.pausePreview();
      cameraRef.current = null; 
    }
    setScanning(true);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }} >
      <View style={[styles.container, { backgroundColor: currentTheme.containerColor }]}>
        {verified && 
                <Header LeftIcon={AppIcon} />
        }
        <View style={styles.scannerConteiner}>
          {scannerEnabled ? (
            // ── THE REAL SCANNER UI ────────────────────────────────────────────
            <View style={styles.cameraWrapper}>
              <View style={styles.container}>
                <CameraView
                  ref={cameraRef}
                  style={styles.camera}
                  facing={facing}
                  barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={scanning ? handleBarcodeScanned : undefined}
                />
                <View style={styles.scanOverlay}>
                  <View style={styles.scanFrame} />
                  <Text style={styles.scanText}>Align QR code within the frame</Text>
                </View>
              </View>
            </View>
          ) : (
            // ── PLACEHOLDER SCREEN ────────────────────────────────────────────
            <>
              <View style={styles.cameraWrapperIdle}>
                <MaterialIcons name="qr-code" marginTop={75} marginLeft={50} size={200} color="#000" />
              </View>
              <GradientButton
                title="Scan QR"
                onPress={() => {
                  setScannerEnabled(true)   // flip to real scanner
                  setScanning(true)         // make sure scanning is un-paused
                }}
                width={200}
                height={60}
                containerStyle={{
                  marginTop: 25,
                }}
              />
            </>
          )}

          {scannerEnabled && (
            <GradientButton
              title="Cancel"
              onPress={resetScanner}
              width={200}
              height={60}
              containerStyle={{
                marginTop: 40,         
              }}
            />
          )}
        </View>
        {verified && 
          <Footer active={"match"} enableMainDisplay={false} />
        }
      </View>
      <CustomAlertWithOneButton
                      visible={alertVisible}
                      onClose={() => setAlertVisible(false)}
                      onConfirm={resetScanner}
                      title={alertTitle}
                      message={alertMessage}
                      confirmText={alertButtonText}
                  />
    </SafeAreaView>
  )
}


