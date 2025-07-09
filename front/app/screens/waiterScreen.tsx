import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    LayoutAnimation,
    Platform,
    UIManager,
} from "react-native";
import { useWebSocket } from "../context/WebSocketContext";
import { Stack, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { CustomAlert } from "../components/customAlert";
import { themes } from "../components/colors";
import { useUser } from "../context/UserContext";
import { SERVER_IP } from "../config";
import { SunIcon, MoonIcon } from "../components/waiterIcons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LogoutIcon } from "../components/logoutIcon";

if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}


/**
 * WaiterScreen component.
 * 
 * This screen is intended for waiters who are responsible for moderating new user registrations.
 * It provides functionality to:
 * - View a list of users awaiting approval
 * - Approve or reject users based on their gender
 * - Handle real-time updates via WebSocket
 * - Toggle between light and dark themes
 * - Logout securely and reset user context
 * 
 * Behavior:
 * - On mount, it fetches pending users from the backend using a WebSocket command
 * - Listens to WebSocket messages to update the user list in real time
 * - Allows toggling user detail view (accordion-like expansion)
 * 
 * Accessible only to authenticated users with the "waiter" role.
 *
 * @returns {JSX.Element} A React Native component displaying moderation controls for user approval.
 */

export default function WaiterScreen() {
    const router = useRouter();
    const { socket, sendJson, addMessageListener, removeMessageListener, disconnect, isSocketOpen } = useWebSocket();

    const [pendingUsers, setPendingUsers] = useState<any[]>([]);
    const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);
    const [dropdownVisible, setDropdownVisible] = useState(false);

    const { userId, token, theme, setTheme, setToken, setUserId, resetUserContext } = useUser();
    const [settings, setSettings] = useState<any>({});

    const handleLogout = async () => {
        disconnect();
        await AsyncStorage.clear();
        try {
            await resetUserContext();
            router.replace("/");
        } catch (error) {
            console.error("Logout failed:", error);
        }
        setTheme("dark");
        router.replace("/");
    };

    const currentTheme = themes[theme];

    const styles = StyleSheet.create({
        container: {
            width: "100%",
            height: "100%",
            backgroundColor: currentTheme.containerColor,
        },
        headerContainer: {
            width: "100%",
            justifyContent: "center",
            alignItems: "center",
            backgroundColor: currentTheme.headerFooterColor,
            borderBottomWidth: 1,
            borderBottomColor: "#333",
        },
        headerInner: {
            width: "90%",
            flexDirection: "row",
            justifyContent: "space-between",
        },
        headerText: {
            color: "#fff",
            fontSize: 27,
            fontWeight: "bold",
        },
        card: {
            backgroundColor: currentTheme.settingSectionColor,
            borderRadius: 20,
            padding: 16,
            marginBottom: 12,
            width: "80%",
            marginTop: 20,
            alignSelf: "center",
        },
        info: {
            padding: 10,
        },
        name: {
            fontSize: 25,
            color: currentTheme.textColor,
        },
        divider: {
            height: 2,
            backgroundColor: "#444",
            marginTop: 8,
            marginBottom: 15,
        },
        que: {
            justifyContent: "center",
            marginBottom: 20,
        },
        sex: {
            fontSize: 22,
            textAlign: "center",
            color: currentTheme.textColor,
        },
        buttons: {
            width: "70%",
            flexDirection: "row",
            justifyContent: "space-between",
            alignSelf: "center",
        },
        yes: {
            width: 75,
            height: 40,
            backgroundColor: "#4CAF50",
            borderRadius: 10,
            alignItems: "center",
        },
        no: {
            width: 75,
            height: 40,
            backgroundColor: "#FF5252",
            borderRadius: 10,
            alignItems: "center",
        },
        buttonText: {
            lineHeight: 40,
            color: "#fff",
            fontSize: 14,
            fontWeight: "bold",
        },
        empty: {
            color: "#999",
            textAlign: "center",
            marginTop: 40,
            fontSize: 16,
        },
        themeToggle: {
            alignSelf: "center",
            marginBottom: 16,
        },
        dropdown: {
            position: "absolute",
            top: 60,
            right: 10,
            backgroundColor: currentTheme.settingSectionColor,
            borderRadius: 10,
            paddingVertical: 8,
            paddingHorizontal: 12,
            shadowColor: "#000",
            shadowOpacity: 0.2,
            shadowRadius: 4,
            elevation: 5,
            zIndex: 999,
            width: 60,
            justifyContent: "center",
            alignItems: "center",
        },
        dropdownItem: {
            marginVertical: 5,
        },
    });

    const fetchPendingUsers = async () => {
        if (!token) return;
        try {
            const response = await fetch(`${SERVER_IP}/get_pending_users`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (!response.ok) throw new Error("Failed to fetch pending users");
            const data = await response.json();
            console.log("Pending users:", data.users);
            setPendingUsers(data.users);
        } catch (err) {
            console.error("Error fetching pending users:", err);
        }
    };
    
    useEffect(() => {
        fetchPendingUsers();
    }, [token]);
    
    useEffect(() => {
        if (!token || !userId) return;

        const listener = (raw: any) => {
            let msg;
            try {
                msg = typeof raw === "string" ? JSON.parse(raw) : raw;
            } catch (e) {
                console.warn("Invalid JSON from WebSocket:", raw);
                return;
            }
            
            if (msg.command === "new_user_to_verify") {
                console.log("New user appeared, re-fetching pending users...");
                fetchPendingUsers();
            }
        };

        addMessageListener(listener);

        return () => {
            removeMessageListener(listener);
        };
    }, [token, userId, isSocketOpen]);
    

    useEffect(() => {
        const loadSettings = async () => {
            try {
                const response = await fetch(`${SERVER_IP}/get_settings?id=${userId}`, {
                    headers: { Authorization: `Bearer ${token}` },
                });
                if (!response.ok) throw new Error("Failed to load settings");
                const data = await response.json();
                setSettings(data);
            } catch (err) {
                console.error("Failed to load theme settings", err);
            }
        };
        loadSettings();
    }, []);

    const handleVerify = (id: number) => {
        sendJson({ command: "verify_user", user_id: id, token});
        setPendingUsers((prev) => prev.filter((user) => user.id !== id));
    };

    const handleReject = (id: number) => {
        setSelectedUserId(id);
        setShowModal(true);
        setPendingUsers((prev) => prev.filter((user) => user.id !== id));
    };

    const handleExpandToggle = (id: number) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedUserId((prev) => (prev === id ? null : id));
    };

    const handleThemeChange = async () => {
        const newTheme = theme === "dark" ? "light" : "dark";
        setTheme(newTheme);
        try {
            const updated = { ...settings, theme: newTheme };
            setSettings(updated);

            const response = await fetch(`${SERVER_IP}/update_settings`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`,
                },
                body: JSON.stringify({ id: userId, ...updated }),
            });

            if (!response.ok) console.warn("Failed to sync theme with server");
        } catch (err) {
            console.error("Theme update failed", err);
        }
    };

    const renderUser = ({ item }: { item: any }) => {
        const isExpanded = item.id === expandedUserId;

        return (
            <TouchableOpacity onPress={() => handleExpandToggle(item.id)} activeOpacity={1}>
                <View style={styles.card}>
                    <View style={styles.info}>
                        <Text style={styles.name}>{item.name}</Text>
                    </View>

                    {isExpanded && (
                        <View>
                            <View style={styles.divider} />
                            <View style={styles.que}>
                                <Text style={styles.sex}>
                                    {item.sex === "male"
                                        ? "Is man?"
                                        : item.sex === "female"
                                        ? "Is woman?"
                                        : "Other"}
                                </Text>
                            </View>

                            <View style={styles.buttons}>
                                <TouchableOpacity style={styles.yes} onPress={() => handleVerify(item.id)}>
                                    <Text style={styles.buttonText}>YES</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={styles.no} onPress={() => handleReject(item.id)}>
                                    <Text style={styles.buttonText}>NO</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <>
            <Stack.Screen options={{ title: "Requests for consideration" }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
                <View style={styles.headerContainer}>
                    <View style={styles.headerInner}>
                        <Text style={styles.headerText}>Choose</Text>
                        <TouchableOpacity onPress={() => setDropdownVisible(!dropdownVisible)} style={styles.themeToggle}>
                            <Text style={{ fontSize: 40, color: "#fff" }}>☰</Text>
                        </TouchableOpacity>
                    </View>
                    {dropdownVisible && (
                        <View style={styles.dropdown}>
                            <TouchableOpacity style={styles.dropdownItem} onPress={handleThemeChange}>
                                {theme === "dark" ? <SunIcon size={35} color="#fff" /> : <MoonIcon size={35} color="#fff" />}
                            </TouchableOpacity>
                            <View style={{ height: 1, width: "100%", backgroundColor: "#666", marginVertical: 5 }} />
                            <TouchableOpacity style={styles.dropdownItem} onPress={handleLogout}>
                                <LogoutIcon size={30} color="#FF3B30" />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
                <View style={styles.container}>
                    <FlatList
                        data={pendingUsers}
                        keyExtractor={(item, index) => (item.id ? item.id.toString() : index.toString())}
                        renderItem={renderUser}
                        contentContainerStyle={{ paddingBottom: 30 }}
                        ListEmptyComponent={<Text style={styles.empty}>No pending users</Text>}
                    />
                    {showModal && selectedUserId !== null && (
                        <CustomAlert
                            visible={showModal}
                            onClose={() => setShowModal(false)}
                            onConfirm={() => {
                                sendJson({ command: "reject_user", user_id: selectedUserId, token });
                                setShowModal(false);
                            }}
                            title="Confirm rejection"
                            message="Do you really want to reject this person?"
                            cancelText="Cancel"
                            confirmText="Reject"
                        />
                    )}
                </View>
            </SafeAreaView>
        </>
    );
}
