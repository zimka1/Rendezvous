import React, { useState } from 'react';
import {
    Alert,
    Keyboard,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from "../config";
import { useUser } from "../context/UserContext";
import { themes } from "../components/colors";

/**
 * BioScreen component is used as the bio input screen after user registration.
 * It allows users to enter a short biography about themselves, validates input length,
 * and sets all the user information on the server before navigating to the next screen.
 * 
 * @returns {JSX.Element} A React component for entering and updating the user's bio.
 */

// Bio input screen after registration
export default function BioScreen() {
    const [bio, setBio] = useState('');
    const [loading, setLoading] = useState(false);
    const router = useRouter();
    const { userId, token, theme } = useUser();

    const currentTheme = themes[theme];

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
            padding: 24,
        },
        title: {
            color: currentTheme.textColor,
            fontSize: 50,
            fontWeight: 'bold',
            textAlign: 'center',
            marginBottom: 40,
        },
        textAreaContainer: {
            width: '100%',
        },
        textArea: {
            backgroundColor: currentTheme.inputColor,
            color: currentTheme.textColor,
            padding: 16,
            borderRadius: 24,
            height: 400,
            textAlignVertical: 'top',
            fontSize: 16,
        },
        counter: {
            color: currentTheme.inputLableColor,
            textAlign: 'left',
            fontSize: 14,
            marginTop: 5,
            marginBottom: 32,
            marginLeft: 4,
        },
        buttonWrapper: {
            width: 130,
            height: 60,
            alignSelf: 'center',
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
    });

    const handleUpdateBio = async () => {
        if (loading) return;

        setLoading(true);
        try {
            const response = await fetch(SERVER_IP + "/update_user", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({
                    id: userId,
                    bio: bio.trim(),
                }),
            });

            if (!response.ok) {
                const errText = await response.text();
                console.error("Updating bio failed:", errText);
                Alert.alert("Update Error", errText);
                return;
            }

            console.log("Bio updated successfully");
            router.replace({
                pathname: "./updatePhoto",
                params: { from: "bio" },
            });

        } catch (error: any) {
            console.error("Network error:", error);
            Alert.alert("Network Error", error.message);
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />

            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
                    <KeyboardAvoidingView
                        style={styles.container}
                        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    >
                        <View>
                            <Text style={styles.title}>Tell us{"\n"}about you</Text>

                            <View style={styles.textAreaContainer}>
                                <TextInput
                                    value={bio}
                                    onChangeText={setBio}
                                    placeholder="Enter info here..."
                                    placeholderTextColor={currentTheme.inputLableColor}
                                    multiline
                                    maxLength={100}
                                    style={styles.textArea}
                                />
                                <Text style={styles.counter}>{bio.length}/100</Text>
                            </View>
                        </View>

                        <LinearGradient
                            colors={["#F77F00", "#FF4081"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.buttonWrapper}
                        >
                            <TouchableOpacity style={styles.button} onPress={handleUpdateBio}>
                                <Text style={styles.buttonText}>
                                    {loading ? "..." : "Next"}
                                </Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </KeyboardAvoidingView>
                </SafeAreaView>
            </TouchableWithoutFeedback>
        </>
    );
}
