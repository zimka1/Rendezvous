import React, { useState } from "react";
import styles from "../styles/loginStyles";
import {
    Keyboard,
    TouchableWithoutFeedback,
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Alert,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { GoogleIcon } from "../components/loginIcon";
import { Stack, useRouter } from "expo-router";
import { useUser } from "../context/UserContext";
import { useWebSocket } from "../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { SERVER_IP } from "../config";
import { CustomAlertWithOneButton } from "../components/customAlert";


export default function LoginScreen() {
    const router = useRouter();
    const { setUserId, setToken } = useUser();
    const { sendJson } = useWebSocket();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [alertVisible, setAlertVisible] = useState(false);
    const [alertTitle, setAlertTitle] = useState("");
    const [alertMessage, setAlertMessage] = useState("");
    const [alertButtonText, setAlertButtonText] = useState("");

    const showAlert = (title: string, message: string, buttonText: string) => {
        setAlertTitle(title);
        setAlertMessage(message);
        setAlertButtonText(buttonText)
        setAlertVisible(true);
    };


    const sendLogin = async () => {
        try {
            const response = await fetch(SERVER_IP + "/login", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ email, password }),
            });

            if (!response.ok) {
                const errorText = await response.text();
                showAlert("Login Failed", errorText, "OK");
                return;
            }

            const json = await response.json();
            console.log("Logged in, user ID:", json.user_id);

            // Save credentials
            setUserId(json.user_id);
            setToken(json.token);

            console.log("Token:", json.token);
            console.log("Role:", json.role);

            // Send login command to WebSocket
            sendJson({
                command: "login",
                user_id: json.user_id,
                token: json.token,
            });

            // Navigate based on role
            if (json.role === "waiter") {
                router.replace("./screens/waiterScreen");
            } else {
                router.replace("./screens/qrCodeScanner");
            }
        } catch (error: any) {
            showAlert("Connection lost 😔", "Please check your internet connection and try again. If the issue persists, make sure your device is within a stable signal range.", "Refresh");
        }
    };

    const handleLogin = () => {
        if (!email || !password) {
            showAlert("Missing Fields", "Please enter both email and password.", "OK");
            return;
        }
        sendLogin();
    };


    const handleGoogleSignIn = () => {
        console.log("Google sign-in pressed");
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <SafeAreaView style={{ flex: 1, backgroundColor: "#1a1a1a" }}>
                    <View style={styles.container}>
                        <Text style={styles.title}>Login</Text>

                        <TextInput
                            value={email}
                            onChangeText={setEmail}
                            placeholder="Email"
                            placeholderTextColor="#999"
                            style={styles.input}
                            keyboardType="email-address"
                            autoCapitalize="none"
                        />

                        <TextInput
                            value={password}
                            onChangeText={setPassword}
                            placeholder="Password"
                            placeholderTextColor="#999"
                            secureTextEntry
                            style={styles.input}
                        />

                        <TouchableOpacity style={styles.googleButton} onPress={handleGoogleSignIn}>
                            <GoogleIcon size={20} />
                            <Text style={styles.googleText}>Sign in with Google</Text>
                        </TouchableOpacity>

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
