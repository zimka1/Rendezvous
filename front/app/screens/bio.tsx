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
import { Stack, useRouter } from "expo-router";
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SERVER_IP } from "../config";
import { useUser } from "../context/UserContext";
import { themes } from "../components/colors";


// Bio input screen after registration
export default function BioScreen() {
    const [bio, setBio] = useState('');
    const router = useRouter();
    const { userId, token, theme } = useUser();

    const currentTheme = themes["light"];

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
            padding: 24,
            width: '100%'
        },
        title: {
            color: currentTheme.textColor,
            fontSize: 50,
            fontWeight: 'bold',
            textAlign: 'center',
            marginBottom: 40,
        },
        textAreaContainer: {
          width: '95%',  
          marginLeft: 'auto',
          marginRight: 'auto',
        },
        textArea: {
            backgroundColor: currentTheme.inputColor,
            color: currentTheme.textColor,
            width: '100%',
            padding: 16,
            borderRadius: 24,
            height: 400,
            textAlignVertical: 'top',
            fontSize: 16,
        },
        counter: {
            color: currentTheme.inputLableColor,
            textAlign: 'left',
            marginLeft:20,
            fontSize: 14,
            marginTop: 5,
            marginBottom: 32,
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
    });

    const handleUpdateBio = async () => {
        try {
            const response = await fetch(SERVER_IP + "/update_user", {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({
                    id: userId,
                    bio: bio,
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
        }
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />

            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.containerColor }}>
                    <View style={styles.container}>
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

                        <LinearGradient
                            colors={["#F77F00", "#FF4081"]}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 1, y: 1 }}
                            style={styles.buttonWrapper}
                        >
                            <TouchableOpacity style={styles.button} onPress={handleUpdateBio}>
                                <Text style={styles.buttonText}>Next</Text>
                            </TouchableOpacity>
                        </LinearGradient>
                    </View>
                </SafeAreaView>
            </TouchableWithoutFeedback>
        </>
    );
}