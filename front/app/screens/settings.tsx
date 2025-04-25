import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    Switch,
    TouchableOpacity,
    StyleSheet,
    Alert
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUser } from "../context/UserContext";
import { SERVER_IP } from "../config";
import Slider from '@react-native-community/slider';

export default function SettingsScreen() {
    const router = useRouter();
    const { userId, token } = useUser();
    const [settings, setSettings] = useState({
        show_only_after_match: false,
        show_age: false,
        show_table_num: false,
        online: false,
        min_age: 18,
        max_age: 30,
    });

    const updateSettings = async (newSettings: Partial<typeof settings>) => {
        const updated = { ...settings, ...newSettings };
        setSettings(updated);
        try {
            const response = await fetch(`${SERVER_IP}/update_user`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({ id: userId, ...updated }),
            });
            if (!response.ok) {
                const msg = await response.text();
                Alert.alert("Update failed", msg);
            }
        } catch (error) {
            console.error("Update error:", error);
        }
    };

    const handleSliderChange = (key: "min_age" | "max_age", value: number) => {
        updateSettings({ [key]: value });
    };

    const handleToggle = (key: keyof typeof settings) => {
        updateSettings({ [key]: !settings[key] });
    };

    const handleDeleteAccount = () => {
        Alert.alert("Delete Account", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            { text: "Delete", style: "destructive", onPress: () => console.log("Delete account") },
        ]);
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={styles.container}>
                <Text style={styles.header}>Settings</Text>
                <View style={styles.section}>
                    <Text style={styles.label}>Show my profile only after I like this person</Text>
                    <Switch
                        value={settings.show_only_after_match}
                        onValueChange={() => handleToggle("show_only_after_match")}
                    />
                </View>
                <View style={styles.section}>
                    <Text style={styles.label}>Show age</Text>
                    <Switch
                        value={settings.show_age}
                        onValueChange={() => handleToggle("show_age")}
                    />
                </View>
                <View style={styles.section}>
                    <Text style={styles.label}>Show my table number</Text>
                    <Switch
                        value={settings.show_table_num}
                        onValueChange={() => handleToggle("show_table_num")}
                    />
                </View>
                <View style={styles.section}>
                    <Text style={styles.label}>Stop sharing my profile</Text>
                    <Switch
                        value={!settings.online}
                        onValueChange={() => handleToggle("online")}
                    />
                </View>
                <View style={styles.section}>
                    <Text style={styles.label}>Age range: {settings.min_age} - {settings.max_age}</Text>
                    <Text style={styles.sliderLabel}>Min Age</Text>
                    <Slider
                        minimumValue={18}
                        maximumValue={settings.max_age}
                        step={1}
                        value={settings.min_age}
                        onSlidingComplete={(value) => handleSliderChange("min_age", value)}
                    />
                    <Text style={styles.sliderLabel}>Max Age</Text>
                    <Slider
                        minimumValue={settings.min_age}
                        maximumValue={99}
                        step={1}
                        value={settings.max_age}
                        onSlidingComplete={(value) => handleSliderChange("max_age", value)}
                    />
                </View>
                <Text style={styles.dangerText}>Danger zone ⚠️</Text>
                <TouchableOpacity style={styles.deleteButton} onPress={handleDeleteAccount}>
                    <Text style={styles.deleteText}>Delete my account</Text>
                </TouchableOpacity>
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#1a1a1a",
        padding: 20,
    },
    header: {
        fontSize: 28,
        fontWeight: "bold",
        color: "#fff",
        marginBottom: 20,
    },
    section: {
        marginBottom: 20,
        backgroundColor: "#2a2a2a",
        borderRadius: 10,
        padding: 15,
        flexDirection: "column",
    },
    label: {
        color: "#fff",
        fontSize: 16,
        marginBottom: 10,
    },
    sliderLabel: {
        color: "#ccc",
        fontSize: 14,
        marginTop: 10,
    },
    dangerText: {
        textAlign: "center",
        color: "#ffcc00",
        fontSize: 16,
        marginVertical: 20,
    },
    deleteButton: {
        backgroundColor: "#ff3333",
        padding: 15,
        borderRadius: 10,
        alignItems: "center",
    },
    deleteText: {
        color: "#fff",
        fontWeight: "bold",
        fontSize: 16,
    },
});
