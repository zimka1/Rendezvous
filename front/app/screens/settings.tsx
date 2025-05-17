import React, { useEffect, useState, useRef } from "react";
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
import { useWebSocket } from "../context/WebSocketContext";
import { SERVER_IP } from "../config";
import MultiSlider from '@ptomasroos/react-native-multi-slider';
import { Header, Footer } from '../components/menu';
import { CustomAlert, CustomAlertWithOneButton } from "../components/customAlert";
import { themes } from "../components/colors";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaleIcon, FemaleIcon } from "../components/ReloadIcon";

/**
 * SettingsScreen component
 *
 * This screen allows users to manage their personal preferences and account options.
 * It includes features such as:
 * - Viewing and adjusting age range preferences via a slider
 * - Toggling visibility options (e.g., whether to show age, table number)
 * - Choosing display theme (light/dark)
 * - Selecting preferred match gender (men, women, all)
 * - Logging out
 * - Deleting the user account
 *
 * It loads current user settings from the backend on mount and supports offline queuing
 * of updates and deletion requests if the user is offline.
 *
 * The screen also updates the global app state regarding the user's presence on the settings screen
 * to suppress connection-related alerts when offline.
 *
 * @returns {JSX.Element} A React component that renders the settings UI
 */

export default function SettingsScreen() {
    const router = useRouter();
    const { userId, token, theme, setTheme, setToken, setUserId, resetUserContext, inBar, isOnline, setIsOnSettingsScreen, addToQueue } = useUser();
    const { disconnect } = useWebSocket();

    /**
     * Current settings state, fetched from the server or modified locally before sync.
     * 
     */
    const [settings, setSettings] = useState({
        show_only_after_match: false,
        show_age: false,
        show_table_num: false,
        min_age: 18,
        max_age: 30,
        theme: "dark",
        preference: "all"
    });

    /**
     * Preference of the user to see matches by gender.
     * Can be "men", "women", or "all".
     * 
     */
    const [preference, setPreference] = useState<"men" | "women" | "all">("all");

    /**
     * Temporary age range to be shown on the slider before saving to the backend.
     * 
     */
    const [tempAgeRange, setTempAgeRange] = useState<[number, number]>([18, 30]);

    /**
     * Width of the slider for proper rendering.
     * 
     */
    const [sliderWidth, setSliderWidth] = useState(0);

    /**
     * Whether the modal confirmation window is shown.
     * 
     */
    const [showModal, setShowModal] = useState(false);

    /**
     * Alert configuration state.
     * 
     */
    const [alert, setAlert] = useState({
        visible: false,
        title: "",
        message: "",
        buttonText: "OK"
    });

    /**
     * Ref to track if we are on the settings screen to avoid showing global disconnection alert if the server disconnected.
     * This display can work without connection. It will add API request to the queue and send it when the connection will be established.
     * 
     */
    const isOnSettingsScreenRef = useRef(isOnline);
    useEffect(() => {
        setIsOnSettingsScreen(true);
        console.log("Setted setting screen from update settings")
        return () => {
            setIsOnSettingsScreen(false);
        };
    }, []);

    useEffect(() => {
        isOnSettingsScreenRef.current = isOnline;
    }, [isOnline]);

    const currentTheme = themes[theme];

    /**
     * Handles logout:
     * - Disconnects WebSocket
     * - Clears AsyncStorage
     * - Resets user context
     * - Navigates to login screen
     * 
     */
    const handleLogout = async () => {
        disconnect();
        await AsyncStorage.clear();
        try {
            await resetUserContext();
            router.replace("/");
        } catch (error) {
            console.log("Logout failed:", error);
        }
        setTheme("dark");
        router.replace("/");
    };

    /**
     * Handles account deletion request.
     * Shows an alert on success or failure. Queues the request if offline.
     * 
     */
    const handleDeleteAccount = async () => {
        try {
            const timeoutPromise = new Promise<never>((_, reject) => 
                setTimeout(() => reject(new Error("Request timeout")), 3000));

            const fetchPromise: Promise<Response> = fetch(`${SERVER_IP}/unregister`, {
                method: "DELETE",
                headers: {
                    Authorization: `Bearer ${token}`,
                },
            });

            const response = await Promise.race<Response | never>([fetchPromise, timeoutPromise]);
    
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
                message: "Your account has been deleted.",
                buttonText: "OK"
            });
    
            await resetUserContext();
            setTheme("dark");
        } catch (error) {            
            addToQueue({
                url: '/unregister',
                method: 'DELETE',
                data: { }
            });
            if(!isOnline){
                setAlert({
                    visible: true,
                    title: "No connection",
                    message: "There is no connection between device and server, but ur account will be deleted when connection will be succesful",
                    buttonText: "OK"
                });
                return;
            }
            console.log("Account deletion failed", error);
            setAlert({
                visible: true,
                title: "Error",
                message: "Failed to delete account.",
                buttonText: "OK"
            });
        }
    };
    
    /**
     * Loads the settings from the server and updates the UI state accordingly.
     * 
     */
    useEffect(() => {
        const loadSettings = async () => {
            try {
                const timeoutPromise = new Promise<never>((_, reject) => 
                    setTimeout(() => reject(new Error("Request timeout")), 3000));

                const fetchPromise: Promise<Response> = fetch(`${SERVER_IP}/get_settings`, {
                    headers: { 'Authorization': `Bearer ${token}` },
                });
                const response = await Promise.race<Response | never>([fetchPromise, timeoutPromise]);
                if (!response.ok) throw new Error("Failed to load settings");
                const data = await response.json();
                setSettings(data);
                setTempAgeRange([data.min_age, data.max_age]);
                if (data.theme === "dark" || data.theme === "light") setTheme(data.theme);
                console.log(data.preference);
                setPreference(data.preference);
            } catch (error) {
                console.log("Load settings error:", error);
                if(!isOnline){
                    setAlert({
                        visible: true,
                        title: "No connection",
                        message: "There is no connection between device and server, but the data will be uploaded when connection will be succesful",
                        buttonText: "OK"
                    });
                    return;
                }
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

    /**
     * Updates the user settings both locally and remotely.
     * @param newSettings - Partial settings object containing only the updated fields
     * 
     */
    const updateSettings = async (newSettings: Partial<typeof settings>) => {
        const updated = { ...settings, ...newSettings };
        setSettings(updated);
        try {
            const timeoutPromise = new Promise<never>((_, reject) => 
                setTimeout(() => reject(new Error("Request timeout")), 3000));

            const fetchPromise: Promise<Response> = fetch(`${SERVER_IP}/update_settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`,
                },
                body: JSON.stringify({ id: userId, ...updated }),
            });
            const response = await Promise.race<Response | never>([fetchPromise, timeoutPromise]);
            if (!response.ok) {
                const msg = await response.text();
                setAlert({ visible: true, title: "Update failed", message: msg, buttonText: "OK" });
            }
        } catch (error: any) {
            console.log("Update error:", error.message);
            addToQueue({
                url: '/update_settings',
                method: 'PUT',
                data: { id: userId, ...updated }
            });
            if(!isOnline){
                setAlert({
                    visible: true,
                    title: "No connection",
                    message: "There is no connection between device and server, but the data will be uploaded when connection will be succesful",
                    buttonText: "OK"
                });
                return;
            }
            
            setAlert({ visible: true, title: "Error", message: "Failed to update settings.", buttonText: "OK" });
        }
    };
    /** 
     * Function for updating new value in settings
     * 
     */
    const handleToggle = (key: keyof typeof settings) => {
        updateSettings({ [key]: !settings[key] });
    };

    const onLayoutSlider = (e: LayoutChangeEvent) => {
        const fullWidth = e.nativeEvent.layout.width;
        setSliderWidth(fullWidth * 0.8);
    };

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
        },
        scroll: {
            alignItems: 'center',
            padding: 24,
        },
        section: {
            width: "100%",
            marginBottom: 20,
            backgroundColor: currentTheme.settingSectionColor,
            borderRadius: 20,
            padding: 25,
            justifyContent: "center",
            alignItems: "center",
        },
        sectionContainer: {
            width: "90%",
            flexDirection: "row",
            alignItems: "center",
        },
        section_with_slider: {
            width: "100%",
            marginBottom: 20,
            backgroundColor: currentTheme.settingSectionColor,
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
            width: "85%",
            flexDirection: "row",
            justifyContent: "space-between",
        },
        sliderLabel: {
            color: currentTheme.textColor,
            fontSize: 16,
        },
        preferenceLabel: {
            color: currentTheme.textColor,
            fontSize: 16,
            width: "55%"
        },
        label: {
            color: currentTheme.textColor,
            fontSize: 16,
            width: "80%"
        },
        sliderValue: {
            color: "#7C7C7C",
            fontSize: 16,
        },
        row: {
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
        },
        toggle_male: {
            backgroundColor: currentTheme.inputColor,
            borderTopLeftRadius: 20,
            borderBottomLeftRadius: 20,
            padding: 10,
            width: 45,
            zIndex: 2,
        },
        toggle_all: {
            backgroundColor: currentTheme.inputColor,
            width: 40,
            height: 40,
            borderLeftWidth: 1,
            borderRightWidth: 1,
            borderColor: "black",
            zIndex: 2,
        },
        toggle_female: {
            backgroundColor: currentTheme.inputColor,
            borderTopRightRadius: 20,
            borderBottomRightRadius: 20,
            padding: 10,
            width: 45,
            zIndex: 2,
        },
        selected_male: {
            backgroundColor: "#00C5F1",
        },
        selected_all: {
            backgroundColor: "#63C7B2",
        },
        selected_female: {
            backgroundColor: "#FF4081",
        },
        dangerText: {
            textAlign: "center",
            color: currentTheme.dangerZoneColor,
            fontSize: 16,
            marginVertical: 20,
        },
        deleteButton: {
            backgroundColor: "#ff3333",
            padding: 15,
            borderRadius: 10,
            alignItems: "center",
            marginBottom: 20,
        },
        deleteText: {
            color: "#fff",
            fontWeight: "bold",
            fontSize: 16,
        },
    });

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
                <View style={styles.container}>
                    <Header title="Settings" />

                    <ScrollView contentContainerStyle={[styles.scroll, { paddingBottom: 120 }]}>

                        <View style={styles.section}>
                            <View style={styles.sectionContainer}>

                                <Text style={styles.label}>Dark mode</Text><Switch value={theme === "dark"} onValueChange={(isDark) => {
                                    const newTheme = isDark ? "dark" : "light";
                                    updateSettings({ theme: newTheme });
                                    setTheme(newTheme);
                                }} />
                            </View>
                        </View>

                        <View style={styles.section}>
                            <View style={styles.sectionContainer}>
                                <Text style={styles.preferenceLabel}>Preferences</Text>
                                <View style={styles.row}>
                                    <TouchableOpacity
                                        style={[styles.toggle_male, preference === "men" && styles.selected_male]}
                                        onPress={() => {
                                            setPreference("men");
                                            updateSettings({ preference: "men" });
                                        }}
                                    >
                                        <MaleIcon size={20} color="#000000" />
                                    </TouchableOpacity>

                                    <TouchableOpacity
                                        style={[styles.toggle_all, preference === "all" && styles.selected_all]}
                                        onPress={() => {
                                            setPreference("all");
                                            updateSettings({ preference: "all" });
                                        }}
                                    />

                                    <TouchableOpacity
                                        style={[styles.toggle_female, preference === "women" && styles.selected_female]}
                                        onPress={() => {
                                            setPreference("women");
                                            updateSettings({ preference: "women" });
                                        }}
                                    >
                                        <FemaleIcon size={20} color="#000000" />
                                    </TouchableOpacity>

                                </View>
                            </View>
                        </View>
                        <View style={styles.section}>
                            <View style={styles.sectionContainer}>

                                <Text style={styles.label}>Show age</Text>
                                <Switch
                                    value={settings.show_age}
                                    onValueChange={() => handleToggle("show_age")}
                                />
                            </View>
                        </View>
                        <View style={styles.section}>
                            <View style={styles.sectionContainer}>

                                <Text style={styles.label}>Show my table number</Text>
                                <Switch
                                    value={settings.show_table_num}
                                    onValueChange={() => handleToggle("show_table_num")}
                                />
                            </View>

                        </View>

                        <View style={styles.section_with_slider} onLayout={onLayoutSlider}>
                            <View style={styles.sliderTextContainer}>
                                <Text style={styles.sliderLabel}>Age range:</Text>
                                <Text style={styles.sliderValue}>{tempAgeRange[0]} - {tempAgeRange[1]}</Text>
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
                            <View style={{ flex: 1, height: 1, backgroundColor: currentTheme.dangerZoneColor }} />
                            <View style={{ paddingHorizontal: 12, paddingVertical: 2, borderRadius: 6, marginHorizontal: 8 }}>
                                <Text style={{ color: currentTheme.dangerZoneColor, fontSize: 16, fontFamily: "monospace", letterSpacing: 0.5 }}>
                                    Danger zone ⚠️
                                </Text>
                            </View>
                            <View style={{ flex: 1, height: 1, backgroundColor: currentTheme.dangerZoneColor }} />
                        </View>

                        <TouchableOpacity style={[styles.deleteButton]} onPress={handleLogout}>
                            <Text style={styles.deleteText}>Logout</Text>
                        </TouchableOpacity>

                        <TouchableOpacity style={styles.deleteButton} onPress={() => setShowModal(true)}>
                            <Text style={styles.deleteText}>Delete my account</Text>
                        </TouchableOpacity>
                    </ScrollView>
                    <Footer enableMainDisplay={inBar}/>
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
