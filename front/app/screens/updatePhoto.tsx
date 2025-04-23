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

export default function UpdatePhoto() {
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('back')
  const [photoUri, setPhotoUri] = useState<string|null>(null)
  const [uploading, setUploading] = useState(false)
  const cameraRef = useRef<any>(null)
  const router = useRouter()
  const { userId, token } = useUser()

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
      router.back()
  
    } catch (err: any) {
      Alert.alert('Upload error', err.message) // TODO too much of this shit appears on display
    }
  }

  return (
    <View style={styles.container}>
      {photoUri ? (
        <>
          <Text style={styles.confirmTitle}>
            Is this okay for you?
        </Text>
          <Image source={{ uri: photoUri }} style={styles.preview} />
        <View style={styles.buttons}>   <GradientButton
            title="Upload"
            onPress={uploadPicture}
            style={styles.buttonWrapper}
          />
        </View>
          <Button title="Retake" onPress={() => setPhotoUri(null)} />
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
              style={styles.rectButton}
              onPress={() => router.replace("./chatList")}
            >
              <Text style={styles.rectButtonText}>Without photo</Text>
            </TouchableOpacity>
            <View style={styles.buttons}>   <GradientButton
            title="Without photo"
            onPress={uploadPicture}
            style={{width: 150, height: 50}}
          />
          </View>
        
        </>
      )}
  
      {uploading && <ActivityIndicator style={{ marginTop: 16 }} />}
    </View>
  )
  
}

const WIDTH = 350
const HEIGHT = 500

const styles = StyleSheet.create({
  flipContainer: {
    position: 'absolute',
    bottom: 33,
    right: 70,      
    zIndex: 10,     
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
    position: 'relative',
  },
  buttons: {
    width: "80%",
    flexDirection: "row",
    justifyContent: "space-between",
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
  camera: { flex: 1 },
  topButtons: {
    position: 'absolute',
    top: 16,
    right: 16,
  },
  flipBtn: {
    padding: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 4,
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
  flipText: {
    color: '#fff',
    fontSize: 14,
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
    color: '#fff',
    fontSize: 40,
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
