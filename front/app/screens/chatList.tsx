import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import {
    SettingsIcon,
    ProfileIcon,
    HeartIcon,
    ChatIcon,
} from "../components/chatListIcons";
import styles from "../styles/chatListStyles";
import { useWebSocket } from "../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUser } from "../context/UserContext";

// Define the shape of each user/chat item
interface ChatItem {
    id: number;
    name: string;
    last_message?: string;
    unread_count?: number;
    last_message_sender?: string;  // Add field for sender's name
}

export default function ChatListScreen() {
    const router = useRouter();
    const [users, setUsers] = useState<ChatItem[]>([]);
    const { userId, token } = useUser();
    const [loading, setLoading] = useState(true);
    const { socket, sendJson } = useWebSocket();

    useEffect(() => {
        // If no WebSocket connection, do nothing
        if (!socket) return;

        // Request user list if the socket is already open
        if (socket.readyState === WebSocket.OPEN) {
            sendJson({ command: "user_list_db", token: token });
        } else {
            // If not open yet, wait for connection before sending
            socket.onopen = () => {
                console.log("WebSocket connected (ChatListScreen)");
                sendJson({ command: "user_list_db", token: token });
            };
        }

        // Handle incoming WebSocket messages
        const handleMessage = (event: MessageEvent) => {
            const raw = event.data?.trim();
            console.log("WebSocket received:", raw);

            const looksLikeJson = raw.startsWith("{") || raw.startsWith("[");
            if (!looksLikeJson) {
                console.warn("Skipped non-JSON message:", raw);
                return;
            }

            try {
                const data = JSON.parse(raw);

                // Handle initial user list
                if (data.command === "user_list") {
                    setUsers(data.users);
                    setLoading(false);

                    // Request last message and unread count for each user
                    data.users.forEach((user: ChatItem) => {
                        sendJson({ command: "get_last_message", user_id: user.id, token: token });
                        sendJson({ command: "get_unread_messages_count", user_id: user.id, token: token });
                    });
                }

                // Handle incoming private message
                if (data.command === "private_msg") {
                    sendJson({
                        command: "save_read_private_msg",
                        user_to: data.user_to,
                        user_from: data.user_from,
                        message: data.message,
                        hasBeenRead: 0,
                        token: token
                    });
                    sendJson({ command: "get_last_message", user_id: data.user_from, token: token });
                    sendJson({ command: "get_unread_messages_count", user_id: data.user_from, token: token });
                }

                // Update last message preview
                if (data.command === "last_message") {
                    setUsers((prevUsers) =>
                        prevUsers.map((user) =>
                            user.id === data.user_to || user.id === data.user_from
                                ? { ...user, last_message: data.message, last_message_sender: data.user_from }
                                : user
                        )
                    );
                }

                // Update unread message count
                if (data.command === "unreadMessagesCount") {
                    setUsers((prevUsers) =>
                        prevUsers.map((user) =>
                            user.id === data.user_id
                                ? { ...user, unread_count: data.messagesCount }
                                : user
                        )
                    );
                }

            } catch (err) {
                console.error("JSON parse error:", err);
                console.log("Problematic message:", raw);
            }
        };

        // Register and cleanup WebSocket message handler
        socket.addEventListener("message", handleMessage);
        return () => {
            socket.removeEventListener("message", handleMessage);
        };
    }, [socket]);

    // Render each chat item in the list
    const renderItem = ({ item }: { item: ChatItem }) => {
        const lastMessageText =
            item.last_message && item.last_message_sender
                ? `${item.last_message_sender === userId ? "You" : item.name}: ${item.last_message}`
                : "No messages";

        return (
            <TouchableOpacity
                style={styles.chatItem}
                onPress={() =>
                    router.replace(
                        `./chat/${item.id}?name=${encodeURIComponent(item.name)}&unread_count=${item.unread_count || 0}`
                    )
                }
            >
                <View style={styles.placeholderAvatar}>
                    <Text style={styles.avatarInitial}>
                        {item.name.charAt(0).toUpperCase()}
                    </Text>
                </View>

                <View style={styles.chatTextContainer}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text
                        style={styles.message}
                        numberOfLines={1}
                        ellipsizeMode="tail"
                    >
                        {lastMessageText}
                    </Text>
                </View>

                {/* Unread message badge */}
                {item.unread_count && item.unread_count > 0 ? (
                    <View
                        style={{
                            backgroundColor: "#6C63FF",
                            borderRadius: 12,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            marginLeft: "auto",
                            alignSelf: "center",
                            minWidth: 24,
                            alignItems: "center",
                        }}
                    >
                        <Text style={{ color: "white", fontWeight: "bold", fontSize: 12 }}>
                            {item.unread_count}
                        </Text>
                    </View>
                ) : null}
            </TouchableOpacity>
        );
    };

    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: "#121212" }}>
                <View style={styles.container}>

                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.header_container}>
                            <Text style={styles.headerText}>Chat List</Text>
                            <Text style={styles.settingsIcon}>
                                <SettingsIcon size={30} color="#B3B3B3" />
                            </Text>
                        </View>
                    </View>

                    {/* Chat list or loading spinner */}
                    {loading ? (
                        <ActivityIndicator size="large" color="#F77F00" />
                    ) : (
                        <FlatList
                            data={users}
                            keyExtractor={(item) => item.id.toString()}
                            renderItem={renderItem}
                            contentContainerStyle={styles.list}
                        />
                    )}

                    {/* Footer navigation */}
                    <View style={styles.footer}>
                        <TouchableOpacity>
                            <Text style={styles.footerIcon}>
                                <ChatIcon size={40} color="#F77F00" />
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity>
                            <Text style={styles.footerIcon}>
                                <HeartIcon size={40} color="#B3B3B3" />
                            </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() =>
                            router.replace(`./profile/${userId}`)}>
                            <Text style={styles.footerIcon}>
                                <ProfileIcon size={40} color="#B3B3B3" />
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </SafeAreaView>
        </>
    );
}
