import React, { useState, useEffect } from "react";
import {
    Keyboard,
    TouchableWithoutFeedback,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
    StyleSheet,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GoogleIcon } from "../components/loginIcon";
import { Stack, useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useWebSocket } from "../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { SERVER_IP } from "../config";
import { CustomAlertWithOneButton } from "../components/customAlert";
import {themes} from "../components/colors";
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import AsyncStorage from "@react-native-async-storage/async-storage";


/**
 * LoginScreen component
 * 
 * This component handles user login with email and password,
 * including push notification token registration and navigation
 * based on user role and verification status.
 * 
 * Features:
 * - Controlled inputs for email and password.
 * - Async login request to backend.
 * - Handling HTTP statuses:
 *     - 401 Unauthorized: shows an alert for wrong credentials.
 *     - 403 Forbidden: handles unverified users by storing info and routing to verification screen.
 *     - Other errors: shows a generic error alert.
 * - Stores authentication data and preferences in AsyncStorage.
 * - Registers push notification tokens using Expo Notifications API.
 * - Routes user to different screens based on role ("waiter" or others).
 * - Uses context hooks for user and WebSocket state management.
 * - Theming support for dark/light mode.
 * 
 * @returns {JSX.Element} React component representing the login screen.
 */

export default function LoginScreen() {
    const router = useRouter();
    const { setUserId, setToken, setTheme, setVerified, theme, registration } = useUser();
    const { sendJson } = useWebSocket();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertButtonText, setAlertButtonText] = useState("");

    const currentTheme = themes[theme];

    const showAlert = (title: string, message: string, buttonText: string) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertButtonText(buttonText);
        setAlertVisible(true);
    };

    const registerPushToken = async (token: string, userId: number) => {
        try {
            console.log("[registerPushToken] Start");
    
            const { status: existingStatus } = await Notifications.getPermissionsAsync();
            console.log("Existing permission:", existingStatus);
    
            let finalStatus = existingStatus;
            if (existingStatus !== 'granted') {
                const { status } = await Notifications.requestPermissionsAsync();
                finalStatus = status;
            }
    
            if (finalStatus !== 'granted') {
                console.log("Permission not granted");
                return;
            }
    
            const tokenData = await Notifications.getExpoPushTokenAsync({
                projectId: '5aba8bc5-63ce-4f1c-930d-47e73f9bf21e'
            });
            const expoPushToken = tokenData.data;
            console.log("Expo token:", expoPushToken);
    
            if (!expoPushToken || expoPushToken.length < 10) {
                console.warn("Invalid push token:", expoPushToken);
                return;
            }
    
            const res = await fetch(`${SERVER_IP}/save_push_token`, {
                method: "POST",
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    user_id: userId,
                    push_token: expoPushToken
                })
            });
    
            console.log("Server response:", res.status);
            if (!res.ok) {
                const text = await res.text();
                console.error("Failed to save push token:", text);
                return;
            }
    
            if (Platform.OS === "android") {
                await Notifications.setNotificationChannelAsync("default", {
                    name: "default",
                    importance: Notifications.AndroidImportance.HIGH,
                    sound: "default",
                });
                console.log("Android channel created");
            }
    
            console.log("Push token saved successfully");
        } catch (e) {
            console.error("registerPushToken error:", e);
        }
    };
    
    const checkPhoto = async (uid: number, token: string): Promise<boolean> => {
        try {
            const res = await fetch(`${SERVER_IP}/get_photo?id=${uid}`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });
            
            if (!res.ok) {
                console.log("No photo found");
                return false;
            }
            
            const blob = await res.blob();
            if (blob.size === 0) {
                console.log("Empty photo response");
                return false;
            }
            
            return true;
        } catch (e: any) {
            console.log("Login error while checking photo:", e.message);
            return false;
        }
    }

    const sendLogin = async () => {
        try {

            const response = await fetch(SERVER_IP + "/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email, password }),
            });

            const status = response.status;
            const text = await response.text();
            
            if (status === 401) {
                console.warn("Login failed. Status:", status, "| Message:", text);
                showAlert("Login could not be done", "Wrong email or password", "OK");
                return;
            }
    
            if (status === 403) {
                console.warn("Login rejected. Not verified. Message:", text);
                try {
                    const json = JSON.parse(text);
                    setUserId(json.user_id);
                    setTheme(json.theme);
                    setToken(json.token);
                    await AsyncStorage.setItem("token", json.token);
                    await AsyncStorage.setItem("user_id", json.user_id.toString());
                    await AsyncStorage.setItem("theme", json.theme);
                    await AsyncStorage.setItem("role", json.role);
                    await registerPushToken(json.token, json.user_id);
                    sendJson({
                        command: "login",
                        token: json.token,
                    });
                } catch (e) {
                    console.warn("403 response body is not valid JSON", e);
                }
                router.replace("./screens/notVerifiedScreen");
                return;
            }
    
            if (!response.ok) {
                console.warn("Unexpected login error. Status:", status, "| Message:", text);
                showAlert("Login could not be done", "Something went wrong", "OK");
                return;
            }
    
            const json = JSON.parse(text);
            console.log("Logged in, user ID:", json.user_id);
    
            setUserId(json.user_id);
            setToken(json.token);
            setTheme(json.theme);
            setVerified(true);
    
            await AsyncStorage.setItem("token", json.token);
            await AsyncStorage.setItem("user_id", json.user_id.toString());
            await AsyncStorage.setItem("theme", json.theme);
            await AsyncStorage.setItem("role", json.role);
            await AsyncStorage.setItem("verified", "true");
    
            await registerPushToken(json.token, json.user_id);
    
            sendJson({
                command: "login",
                token: json.token,
            });
    
            if (json.role === "waiter") {
                router.replace("./screens/waiterScreen");
            } else {
                router.replace("./screens/qrCodeScanner");
            }
        } catch (error: any) {
            showAlert("Connection lost 😔", "Please check your internet connection and try again.", "Refresh");
        }
    };

    const handleLogin = () => {
        if (!email || !password) {
            showAlert("Login could not be done", "Please enter both email and password.", "OK");
            return;
        }
        sendLogin();
    };

    const handleGoogleSignIn = () => {
        console.log("Google sign-in pressed");
    };

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
            justifyContent: "center",
            alignItems: "center",
        },
        title: {
            fontSize: 40,
            fontWeight: "bold",
            color: currentTheme.titleColor,
            marginBottom: 40,
        },
        input: {
            backgroundColor: currentTheme.inputColor,
            color: currentTheme.textColor,
            width: "80%",
            fontSize: 18,
            padding: 20,
            borderRadius: 20,
            marginBottom: 15,
        },
        googleButton: {
            flexDirection: "row",
            backgroundColor: currentTheme.googleColor,
            borderRadius: 15,
            width: "80%",
            paddingVertical: 15,
            justifyContent: "center",
            alignItems: "center",
            marginBottom: 20,
        },
        googleText: {
            marginLeft: 10,
            color: "#000",
            fontSize: 16,
        },
        gradient: {
            borderRadius: 12,
        },
        loginButton: {
            width: 130,
            height: 60,
            borderRadius: 12,
            alignItems: "center",
        },
        loginText: {
            lineHeight: 60,
            color: "#fff",
            fontSize: 16,
        },
        createAccountLink: {
            paddingVertical: 10,
        },
        createAccountText: {
            color: currentTheme.textLinkColor,
            fontSize: 20,
            marginTop: 20,
        },
    });

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
                    <View style={styles.container}>
                        <Text style={styles.title}>Login</Text>

                        <TextInput
                            value={email}
                            onChangeText={setEmail}
                            placeholder="Email"
                            placeholderTextColor={currentTheme.inputLableColor}
                            style={styles.input}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />

                        <TextInput
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Password"
                            placeholderTextColor={currentTheme.inputLableColor}
                            secureTextEntry
                            style={styles.input}
                        />


                        <LinearGradient
                            colors={["#F77F00", "#FF4081"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.gradient}
                        >
                            <TouchableOpacity style={styles.loginButton} onPress={handleLogin}>
                                <Text style={styles.loginText}>Login</Text>
                            </TouchableOpacity>
                        </LinearGradient>

                        <TouchableOpacity
                            onPress={() => router.replace("./screens/Registration")}
                            style={styles.createAccountLink}
                        >
                            <Text style={styles.createAccountText}>Create new account</Text>
                        </TouchableOpacity>
                    </View>
                </SafeAreaView>
            </TouchableWithoutFeedback>
            <CustomAlertWithOneButton
                visible={alertVisible}
                onClose={() => setAlertVisible(false)}
                onConfirm={() => setAlertVisible(false)}
                title={alertTitle}
                message={alertMessage}
                confirmText={alertButtonText}
            />
        </>
    );
}
