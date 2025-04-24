import React, { useState } from 'react';
import {
    Keyboard,
    TouchableWithoutFeedback,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
} from "react-native";
import { Stack, useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import styles from "../styles/bioInputStyle";
import { SERVER_IP } from "../config";
import { useWebSocket } from "../context/WebSocketContext";
import { useUser } from "../context/UserContext";


export default function BioScreen() {
    const [bio, setBio] = useState('');
    const router = useRouter();
    const params = useLocalSearchParams();

    const { setUserId, setToken } = useUser();
    const { sendJson } = useWebSocket();

    const handleRegister = async () => {
        const userData = {
            ...params,
            bio,
        };
    
        try {
            const response = await fetch(SERVER_IP + "/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify(userData),
            });
    
            if (!response.ok) {
                const errText = await response.text();
                console.error("Registration failed:", errText);
                Alert.alert("Registration Error", errText);
                return;
            }
    
            const json = await response.json();
            console.log("Registration success:", json);
    
            setUserId(json.user_id);
            setToken(json.token);
    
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
                            <TouchableOpacity style={styles.button} onPress={handleRegister}>
                                <Text style={styles.buttonText}>Register</Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </View>
                </SafeAreaView>
            </TouchableWithoutFeedback>
        </>
    );
}
