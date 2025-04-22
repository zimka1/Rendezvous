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
import { useWebSocket } from "./context/WebSocketContext";
import { Stack } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import CustomAlert from "./customAlert";

// Enable animation on Android
if (Platform.OS === "android" && UIManager.setLayoutAnimationEnabledExperimental) {
    UIManager.setLayoutAnimationEnabledExperimental(true);
}

export default function WaiterScreen() {
    const { sendJson, addMessageListener, removeMessageListener } = useWebSocket();
    const [pendingUsers, setPendingUsers] = useState<any[]>([]);
    const [expandedUserId, setExpandedUserId] = useState<number | null>(null);
    const [showModal, setShowModal] = useState(false);
    const [selectedUserId, setSelectedUserId] = useState<number | null>(null);

    useEffect(() => {
        sendJson({ command: "get_pending_users" });

        const listener = (msg: any) => {
            if (msg.command === "pending_users") {
                setPendingUsers([...msg.users]);
            } else if (msg.command === "user_verified" || msg.command === "user_rejected") {
                sendJson({ command: "get_pending_users" });
            }
        };

        addMessageListener(listener);
        return () => removeMessageListener(listener);
    }, []);

    const handleVerify = (id: number) => {
        sendJson({ command: "verify_user", user_id: id });
        setPendingUsers((prev) => prev.filter((user) => user.id !== id));
    };

    const handleReject = (id: number) => {
        setSelectedUserId(id);
        setShowModal(true);
    };

    const handleExpandToggle = (id: number) => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpandedUserId((prev) => (prev === id ? null : id));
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
            <SafeAreaView style={{ flex: 1, backgroundColor: "#1a1a1a" }}>
                <FlatList
                    data={pendingUsers}
                    keyExtractor={(item, index) => (item.id ? item.id.toString() : index.toString())}
                    renderItem={renderUser}
                    contentContainerStyle={styles.container}
                    ListEmptyComponent={<Text style={styles.empty}>No pending users</Text>}
                />
                {showModal && selectedUserId !== null && (
                    <CustomAlert
                        visible={showModal}
                        onClose={() => {
                            setShowModal(false);
                            setSelectedUserId(null);
                        }}
                        onConfirm={() => {
                            sendJson({ command: "reject_user", user_id: selectedUserId });
                            setPendingUsers((prev) => prev.filter((user) => user.id !== selectedUserId));
                            setShowModal(false);
                            setSelectedUserId(null);
                        }}
                    />
                )}
            </SafeAreaView>
        </>
    );
}

const styles = StyleSheet.create({
    container: {
        padding: 16,
        width: "100%",
    },
    card: {
        backgroundColor: "#2a2a2a",
        borderRadius: 20,
        padding: 16,
        marginBottom: 12,
        width: "95%",
        marginLeft: "auto",
        marginRight: "auto"
    },
    info: {
        padding: 10,
    },
    name: {
        fontSize: 25,
        color: "#fff",
    },
    divider: {
        height: 2,
        backgroundColor: "#444",
        marginVertical: 8,
    },
    que: {
        width: "100%",
        display: "flex",
        justifyContent: "center",
        marginBottom: 10,
    },
    sex: {
        fontSize: 20,
        textAlign: "center",
        color: "#fff",
    },
    buttons: {
        width: "70%",
        flexDirection: "row",
        justifyContent: "space-between",
        marginLeft: "auto",
        marginRight: "auto",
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
});