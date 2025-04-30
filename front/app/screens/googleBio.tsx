import React, { useState } from 'react';
import {
    Keyboard,
    TouchableWithoutFeedback,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
    StyleSheet
} from "react-native";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from "../config";
import { useUser } from "../context/UserContext";
import { themes } from "../components/colors";


export default function BioScreen() {
    const [bio, setBio] = useState('');
    const router = useRouter();
    const params = useLocalSearchParams();

    const { userId, token, theme } = useUser();

    const currentTheme = themes["light"];


    const styles = StyleSheet.create({
        withoutPhotoLink: {
          paddingVertical: 10,
        },
        retakeWrapper: {
          position: 'absolute',
          bottom: 45,     // 30px from the bottom of the screen
          alignSelf: 'center',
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
          padding: 55,
          paddingTop: 30,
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

    const handleUpdate = async () => {
        const userData = {
            id: userId,
            name: params.name,
            nickname: params.nickname,
            birthday: params.birthday,
            bio: bio,
        };

        try {
            const response = await fetch(SERVER_IP + "/update_user", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify(userData),
            });

            if (!response.ok) {
                const errText = await response.text();
                console.error("Update failed:", errText);
                Alert.alert("Update Error", errText);
                return;
            }

            router.replace({
                pathname: "./updatePhoto",
                params: { from: "bio" }
            });

        } catch (error: any) {
            console.error("Network error:", error);
            Alert.alert("Network Error", error.message);
        }
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />

            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <SafeAreaView style={{ flex: 1, backgroundColor: "#1a1a1a" }}>
                    <View style={styles.container}>
                        <Text style={styles.title}>Tell us{"\n"}about you</Text>

                        <View style={styles.textAreaContainer}>
                            <TextInput
                                value={bio}
                                onChangeText={setBio}
                                placeholder="Enter info here..."
                                placeholderTextColor="#999"
                                multiline
                                maxLength={500}
                                style={styles.textArea}
                            />
                            <Text style={styles.counter}>{bio.length}/500</Text>
                        </View>

                        <LinearGradient
                            colors={["#F77F00", "#FF4081"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.buttonWrapper}
                        >
                            <TouchableOpacity style={styles.button} onPress={handleUpdate}>
                                <Text style={styles.buttonText}>Continue</Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </View>
                </SafeAreaView>
            </TouchableWithoutFeedback>
        </>
    );
}
