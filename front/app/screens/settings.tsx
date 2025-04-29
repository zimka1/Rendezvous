import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    Switch,
    TouchableOpacity,
    StyleSheet,
    ScrollView,
    LayoutChangeEvent
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUser } from "../context/UserContext";
import { SERVER_IP } from "../config";
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import { Header, Footer } from '../components/menu';
import { CustomAlert, CustomAlertWithOneButton } from "../components/customAlert";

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

    const [tempAgeRange, setTempAgeRange] = useState<[number, number]>([18, 30]);
    const [sliderWidth, setSliderWidth] = useState(0);
    const [showModal, setShowModal] = useState(false);
    const [alert, setAlert] = useState({
        visible: false,
        title: "",
        message: "",
        buttonText: "OK"
    });

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const response = await fetch(`${SERVER_IP}/get_settings?id=${userId}`, {
                    headers: { 'Authorization': `Bearer ${token}` },
                });
                if (!response.ok) throw new Error("Failed to load settings");
                const data = await response.json();
                setSettings(data);
                setTempAgeRange([data.min_age, data.max_age]);
            } catch (error) {
                console.error("Load settings error:", error);
                setAlert({
                    visible: true,
                    title: "Error",
                    message: "Could not load settings",
                    buttonText: "OK"
                });
            }
        };

        loadSettings();
    }, []);

    const updateSettings = async (newSettings: Partial<typeof settings>) => {
        const updated = { ...settings, ...newSettings };
        setSettings(updated);
        try {
            const response = await fetch(`${SERVER_IP}/update_settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({ id: userId, ...updated }),
            });
            if (!response.ok) {
                const msg = await response.text();
                setAlert({
                    visible: true,
                    title: "Update failed",
                    message: msg,
                    buttonText: "OK"
                });
            }
        } catch (error) {
            console.error("Update error:", error);
            setAlert({
                visible: true,
                title: "Error",
                message: "Failed to update settings",
                buttonText: "OK"
            });
        }
    };

    const handleToggle = (key: keyof typeof settings) => {
        updateSettings({ [key]: !settings[key] });
    };

    const handleDeleteAccount = async () => {
        try {
            const response = await fetch(`${SERVER_IP}/unregister`, {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({ id: userId })
            });

            if (!response.ok) {
                const msg = await response.text();
                setAlert({
                    visible: true,
                    title: "Delete failed",
                    message: msg,
                    buttonText: "OK"
                });
                return;
            }

            setAlert({
                visible: true,
                title: "Account deleted",
                message: "Your account has been successfully deleted.",
                buttonText: "OK"
            });
        } catch (error) {
            console.error("Delete error:", error);
            setAlert({
                visible: true,
                title: "Delete error",
                message: "Something went wrong while deleting the account.",
                buttonText: "OK"
            });
        }
    };

    const onLayoutSlider = (e: LayoutChangeEvent) => {
        const fullWidth = e.nativeEvent.layout.width;
        setSliderWidth(fullWidth * 0.8);
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1 }}>
                <View style={[styles.container, { backgroundColor: '#1a1a1a' }]}>

                    <Header title="Settings" />

                    <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}>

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

                        <View style={styles.section_with_slider} onLayout={onLayoutSlider}>
                            <View style={styles.sliderTextContainer}>
                            <Text style={styles.label}>
                                Age range:
                            </Text>
                            <Text style={styles.sliderValue}>
                                {tempAgeRange[0]} - {tempAgeRange[1]}
                            </Text>
                            </View>
                            <View style={styles.sliderContainer}>
                            {sliderWidth > 0 && (
                                <View style={{ width: sliderWidth }}>
                                    <MultiSlider
                                        values={tempAgeRange}
                                        min={18}
                                        max={99}
                                        step={1}
                                        sliderLength={sliderWidth}
                                        selectedStyle={{ backgroundColor: '#fff' }}
                                        markerStyle={{ backgroundColor: '#fff' }}
                                        onValuesChange={(values) => setTempAgeRange([values[0], values[1]])}
                                        onValuesChangeFinish={([min, max]) => {
                                            updateSettings({ min_age: min, max_age: max });
                                        }}
                                    />
                                </View>
                            )}
                            </View>
                        </View>

                        <View style={{ flexDirection: "row", alignItems: "center", marginVertical: 16 }}>
                            <View style={{ flex: 1, height: 1, backgroundColor: "#ffcc00" }} />
                            <View
                                style={{
                                    paddingHorizontal: 12,
                                    paddingVertical: 2,
                                    borderRadius: 6,
                                    marginHorizontal: 8,
                                }}
                            >
                                <Text
                                    style={{
                                        color: "#ffcc00",
                                        fontSize: 16,
                                        fontFamily: "monospace",
                                        letterSpacing: 0.5,
                                    }}
                                >
                                    Danger zone ⚠️
                                </Text>
                            </View>
                            <View style={{ flex: 1, height: 1, backgroundColor: "#ffcc00" }} />
                        </View>
                        <TouchableOpacity style={styles.deleteButton} onPress={() => setShowModal(true)}>
                            <Text style={styles.deleteText}>Delete my account</Text>
                        </TouchableOpacity>
                    </ScrollView>
                    <Footer />
                </View>
                {showModal && (
                    <CustomAlert
                        visible={showModal}
                        onClose={() => setShowModal(false)}
                        onConfirm={() => {
                            setShowModal(false);
                            handleDeleteAccount();
                        }}
                        title="Delete Account"
                        message="Are you sure?"
                        cancelText="Cancel"
                        confirmText="Delete"
                    />
                )}
                <CustomAlertWithOneButton
                    visible={alert.visible}
                    onClose={() => setAlert({ ...alert, visible: false })}
                    onConfirm={() => {
                        setAlert({ ...alert, visible: false });
                        if (alert.title === "Account deleted") {
                            router.replace("../index");
                        }
                    }}
                    title={alert.title}
                    message={alert.message}
                    confirmText={alert.buttonText}
                />
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: "#1a1a1a",
    },
    scroll: {
        alignItems: 'center',
        padding: 24,
    },
    section: {
        width: "100%",
        marginBottom: 20,
        backgroundColor: "#2a2a2a",
        borderRadius: 20,
        padding: 25,
        flexDirection: "row",
        alignItems: "center",
    },
    section_with_slider: {
        width: "100%",
        marginBottom: 20,
        backgroundColor: "#2a2a2a",
        borderRadius: 20,
        padding: 25,
        paddingBottom: 10,
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
    },
    sliderContainer: {
        marginTop: 10,
    },
    sliderTextContainer: {
        width: "100%",
        flexDirection: "row",
        justifyContent: "space-between",
    },
    label: {
        color: "#fff",
        fontSize: 16,
        width: "80%"
    },
    sliderValue: {
        color: "#7C7C7C",
        fontSize: 16,
        width: "80%"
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
