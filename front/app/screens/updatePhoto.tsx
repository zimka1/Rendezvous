// app/updatePhoto.tsx
import React, { useState, useEffect, useRef } from 'react'
import * as Linking from 'expo-linking';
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
import { CustomAlertWithOneButton } from "../components/customAlert";

/**
 * UpdatePhoto screen.
 *
 * This screen allows the user to capture or update their profile photo using the device's camera.
 * It is shown during user registration or when the user explicitly chooses to change their photo in profile settings.
 * 
 * Features:
 * - Requests and handles camera permissions
 * - Allows switching between front and back cameras
 * - Captures a photo and displays a preview
 * - Uploads the photo to the backend server
 * - Provides graceful fallback messaging and UI alerts in case of permission denial or camera errors
 * 
 * This screen enhances the onboarding process by allowing users to personalize their account with a photo.
 *
 * @returns {JSX.Element} A React component representing the photo update workflow.
 */
export default function UpdatePhoto() {
  const [permission, requestPermission] = useCameraPermissions()
  const [facing, setFacing] = useState<CameraType>('back')
  const [photoUri, setPhotoUri] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const cameraRef = useRef<any>(null)
  const router = useRouter()
  const { userId, token, theme, setRegistration } = useUser()
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [alertTitle, setAlertTitle] = useState("");
  const [alertMessage, setAlertMessage] = useState("");
  const [alertButtonText, setAlertButtonText] = useState("");
  const [alertVisible, setAlertVisible] = useState(false);  
  const currentTheme = themes[theme];
  const permissionChecked = useRef(false);
  const showAlertUpload = useRef(false)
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
    container: {
      flex: 1,
      backgroundColor: currentTheme.containerColor,
      justifyContent: 'center',
      alignItems: 'center',
    },
    loader: { flex: 1, justifyContent: 'center' },
    centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
    message: { color: '#fff', marginBottom: 12, textAlign: 'center' },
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
    cameraWrapperIdle: {
      width: WIDTH,
      height: HEIGHT,
      borderRadius: 30,
      overflow: 'hidden',
      backgroundColor: '#000',
      position: 'relative',
      justifyContent: 'center',
    },
    cameraWrapper: {
      width: WIDTH,
      height: HEIGHT,
      borderRadius: 30,
      overflow: 'hidden',
      backgroundColor: '#000',
      position: 'relative',
    },
    flipContainer: {
      position: 'absolute',
      bottom: 33,
      right: 77,
      zIndex: 10,
    },
    bottomButtons: {
      position: 'absolute',
      bottom: 24,
      width: '100%',
      alignItems: 'center',
    },
  })
  useEffect(() => {
    return () => {
      if (cameraRef.current) {
        cameraRef.current?.pausePreview().catch(console.warn);
        cameraRef.current = null; 
      }
    };
  }, []);

  useEffect(() => {
    return () => {
      if (cameraRef.current && photoUri !== null) {
        cameraRef.current?.pausePreview().catch(console.warn);
      }
    };
  }, [photoUri]);

  const checkCameraPermission = async () => {
    if (!permissionChecked.current) {
      permissionChecked.current = true;
      
      if (permission?.status !== PermissionStatus.GRANTED) {
        const { status } = await requestPermission();
        if (status !== 'granted') {
          setAlertTitle("Camera permission disabled");
          setAlertMessage("Please enable camera permission for this app in settings.");
          setAlertButtonText("Ok");
          setAlertVisible(true);
          return false;
        }
      }
    }
    return true;
  };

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

  const goToSettings = () => {
    Linking.openSettings().catch(() => {
      Alert.alert("Please open setting manually and enable permission for Camera");
    }); 
    return;  
  }

  const openCamera = async () => {
    const camState = await checkCameraPermission()
    if(camState){
      setAlertVisible(false)
    }
    else{
      setAlertVisible(true)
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
        router.replace('./qrCodeScanner')
      } else {
        router.replace(`./editProfile/${userId}`)
      }

    } catch (err: any) {
      Alert.alert('Upload error', err.message) 
    }
  }

  const withoutPhotoHandle = async () => {
    if(from !== 'bio'){
      const form = new FormData()
      form.append('photo', {
        name: 'profile.jpg',
        type: 'image/jpeg',
      } as any)
      const res = await fetch(`${SERVER_IP}/post_photo`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      })
      router.replace(`./editProfile/${userId}`)
      Alert.alert("Photo succesfully deleted")
      return
    }
    router.replace("/")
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

        {!alertVisible && (
          <>
            {photoUri ? (
              // Preview mode (остаётся без изменений)
              <>
                <Text style={styles.confirmTitle}>Looking great!</Text>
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
            ) : permission?.status === PermissionStatus.GRANTED ? (
              // Camera mode (когда разрешение есть)
              <>
                <View style={styles.cameraWrapper}>
                <CameraView
                  ref={cameraRef}
                  style={[styles.camera, StyleSheet.absoluteFillObject]}
                  facing={facing}
                />
                
                {/* Кнопка переворота камеры */}
                <TouchableOpacity 
                  onPress={toggleFacing} 
                  style={styles.flipContainer}
                >
                  <MaterialIcons name="flip-camera-ios" size={45} color="#fff" />
                </TouchableOpacity>
                
                {/* Кнопка съемки */}
                <View style={styles.bottomButtons}>
                  <TouchableOpacity onPress={snapPicture} style={styles.snapBtn}>
                    <View style={styles.innerCircle} />
                  </TouchableOpacity>
                </View>
              </View>
                <TouchableOpacity
                  onPress={() => withoutPhotoHandle()}
                  style={styles.withoutPhotoLink}
                >
                  <Text style={styles.withoutPhotoText}>Without Photo</Text>
                </TouchableOpacity>
              </>
            ) : (
              // Initial screen (когда разрешения ещё нет)
              <>
                <View style={styles.cameraWrapperIdle}>
                  <MaterialIcons 
                    name="photo-camera" 
                    size={100} 
                    color={currentTheme.textColor} 
                    style={{ alignSelf: 'center' }}
                  />
                  <Text style={{ 
                    color: currentTheme.textColor, 
                    textAlign: 'center', 
                    marginTop: 20,
                    fontSize: 18
                  }}>Open camera </Text>
                  <View style={styles.bottomButtons}>
                  <TouchableOpacity onPress={() => openCamera()} style={styles.snapBtn}>
                        <View style={styles.innerCircle} />
                      </TouchableOpacity>
                </View>
                </View>
                
                <TouchableOpacity
                  onPress={() => withoutPhotoHandle()}
                  style={styles.withoutPhotoLink}
                >
                  <Text style={styles.withoutPhotoText}>Without Photo</Text>
                </TouchableOpacity>
              </>
            )}
          </>
        )}

        <CustomAlertWithOneButton
          visible={alertVisible}
          onClose={() => {}}
          onConfirm={() => goToSettings()}
          title={alertTitle}
          message={alertMessage}
          confirmText={alertButtonText}
        />
      </View>
    </SafeAreaView>
  );
}

