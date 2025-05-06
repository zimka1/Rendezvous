// app/updatePhoto.tsx
import React, { useState, useEffect, useRef } from 'react'
import {
  View,
  Image,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Button,
} from 'react-native'
import {
  CameraView,
  useCameraPermissions,
  PermissionStatus,
  CameraType,
} from 'expo-camera'
import { useRouter } from 'expo-router'
import { SERVER_IP } from '../config'
import { useUser } from '../context/UserContext'
import GradientButton from '../components/gradientButton'
import { MaterialIcons } from '@expo/vector-icons'
import { useLocalSearchParams } from 'expo-router'
import { themes } from "../components/colors";
import { SafeAreaView } from "react-native-safe-area-context";



export default function UpdatePhoto() {
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('back')
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const cameraRef = useRef<any>(null)
  const router = useRouter()
  const { userId, token, theme } = useUser()
  const { from } = useLocalSearchParams<{ from?: string }>();
  const { setUserId, setToken } = useUser();

  const currentTheme = themes[theme];

  const WIDTH = 350
  const HEIGHT = 500

  const styles = StyleSheet.create({
    withoutPhotoLink: {
    },
    retakeWrapper: {

    },
    withoutPhotoText: {
      color: currentTheme.textLinkColor,
      fontSize: 22,
      marginTop: 20,
    },
    flipContainer: {
      position: 'absolute',
      bottom: 33,
      right: 77,
      zIndex: 10,
    },
    container: {
      flex: 1,
      backgroundColor: currentTheme.containerColor,
      justifyContent: 'center',
      alignItems: 'center',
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
      position: 'relative',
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
    bottomButtons: {
      position: 'absolute',
      bottom: 24,
      width: '100%',
      alignItems: 'center',
    },
    snapBtn: {
      width: 60,
      height: 60,
      borderRadius: 30,
      borderWidth: 4,
      borderColor: '#fff',
      justifyContent: 'center',
      alignItems: 'center',
    },
    innerCircle: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: '#fff',
    },
    preview: {
      width: WIDTH,
      height: HEIGHT,
      borderRadius: 20,
      marginBottom: 16,
    },
    confirmTitle: {
      color: currentTheme.textColor,
      fontSize: 38,
      fontWeight: '600',
      marginBottom: 12,
      textAlign: 'center',
    },
    actionRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      width: WIDTH,
      marginTop: 16,
    },
  })


  // ask for permission on mount
  useEffect(() => {
    if (!permission) return
    if (permission.status !== PermissionStatus.GRANTED) {
      requestPermission()
    }
  }, [permission])

  if (!permission) {
    // still loading
    return <ActivityIndicator style={styles.loader} size="large" />
  }
  if (permission.status !== PermissionStatus.GRANTED) {
    // not granted yet
    return (
      <View style={styles.centered}>
        <Text style={styles.message}>Camera permission is required.</Text>
        <Button title="Grant Permission" onPress={requestPermission} />
      </View>
    )
  }

  const toggleFacing = () => {
    setFacing((f) => (f === 'back' ? 'front' : 'back'))
  }

  const snapPicture = async () => {
    if (!cameraRef.current) {
      return Alert.alert('Camera not ready')
    }
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 })
      setPhotoUri(photo.uri)
    } catch (err: any) {
      Alert.alert('Snap error', err.message)
    }
  }

  const uploadPicture = async () => {
    if (uploading) return
    if (!photoUri) {
      return Alert.alert('No photo to upload')
    }
    try {
      setUploading(true)

      // ensure we have a file:// URI
      const uri = photoUri.startsWith('file://') ? photoUri : 'file://' + photoUri

      // build form
      const form = new FormData()
      form.append('uid', String(userId))
      form.append('photo', {
        uri,
        name: 'profile.jpg',
        type: 'image/jpeg',
      } as any)

      // post
      const res = await fetch(`${SERVER_IP}/post_photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || 'Upload failed')

      Alert.alert('Success', 'Your photo has been uploaded.')
      setUploading(false)
      if (from === 'bio') {
        setUserId(null);
        setToken(null);
        router.replace('/')
      } else {
        router.replace(`./editProfile/${userId}`)
      }

    } catch (err: any) {
      Alert.alert('Upload error', err.message) // TODO too much of this shit appears on display
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
    <View style={styles.container}>
      {from !== 'bio' && (
        <TouchableOpacity
          onPress={() => router.replace(`./editProfile/${userId}`)}
          style={{
            position: 'absolute',
            top: 10,
            left: 20,
            zIndex: 10,
          }}
        >
          <MaterialIcons name="arrow-back" size={32} color={currentTheme.textColor} />
        </TouchableOpacity>
      )}

      {photoUri ? (
        <>
          <Text style={styles.confirmTitle}> Looking great! </Text>
          <Image
            source={{ uri: photoUri }}
            style={[
              styles.preview,
              facing === 'front' && { transform: [{ scaleX: -1 }] },
            ]}
          />
          <GradientButton
            title="Upload"
            onPress={uploadPicture}
            width={190}
            height={60}

          />
          <View style={styles.retakeWrapper}>
            <Button title="Retake" onPress={() => setPhotoUri(null)} />
          </View>
        </>
      ) : (
        <>
          <View style={styles.cameraWrapper}>
            <CameraView
              ref={cameraRef}
              style={styles.camera}
              facing={facing}
            >
              <TouchableOpacity onPress={toggleFacing} style={styles.flipContainer}>
                <MaterialIcons name="flip-camera-ios" size={45} color="#fff" />
              </TouchableOpacity>
              <View style={styles.bottomButtons}>
                <TouchableOpacity onPress={snapPicture} style={styles.snapBtn}>
                  <View style={styles.innerCircle} />
                </TouchableOpacity>
              </View>
            </CameraView>
          </View>
          <TouchableOpacity
            onPress={() => router.replace("/")} // TODO replace other screen
            style={styles.withoutPhotoLink}
          >
            <Text style={styles.withoutPhotoText}>Without Photo</Text>
          </TouchableOpacity>

        </>
      )}

      {uploading && <ActivityIndicator style={{ marginTop: 16 }} />}
    </View>
    </SafeAreaView>
  )

}

