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
import { useRouter } from 'expo-router'
import { SERVER_IP } from '../config'
import { useUser } from '../context/UserContext'
import { Header, Footer } from '../components/menu'
import { AppIcon } from '../components/chatListIcons'

export default function UpdatePhoto() {
  const [scanning, setScanning] = useState(true)
  const cameraRef = useRef<any>(null)
  const router = useRouter()
  const { userId, token } = useUser()
  const processingRef = useRef(false) 
  const [scannerEnabled, setScannerEnabled] = useState(false) 
  // ask for permission on mount

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: '#121212' }]}>
      <Header LeftIcon={AppIcon} />
      <Footer />
    </SafeAreaView>
  )
}


const WIDTH = 300
const HEIGHT = 350

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#121212',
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
  container: {
    flex: 1,
    backgroundColor: '#111',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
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
    backgroundColor: '#404040',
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