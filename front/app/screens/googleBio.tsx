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
import { useUser } from "../context/UserContext";


export default function BioScreen() {
    const [bio, setBio] = useState('');
    const router = useRouter();
    const params = useLocalSearchParams();

    const { userId, token } = useUser();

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
