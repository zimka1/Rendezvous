import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    Image,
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
import { SERVER_IP } from "../config";

// Interface defining the structure of a chat item
interface ChatItem {
    id: number;          // User ID
    name: string;        // User name
    last_message?: string;       // Last message in chat (optional)
    unread_count?: number;       // Count of unread messages (optional)
    last_message_sender?: string; // Sender of last message (optional)
    photoBase64?: string;        // Base64 encoded user photo (optional)
}

export default function ChatListScreen() {
    const router = useRouter();
    const [users, setUsers] = useState<ChatItem[]>([]); // State for storing chat users
    const { userId, token } = useUser(); // Get current user info from context
    const [loading, setLoading] = useState(true); // Loading state
    const { socket, sendJson } = useWebSocket(); // WebSocket connection utilities

    // Fetches user photo from server
    const fetchUserPhoto = async (userId: number): Promise<string | null> => {
        try {
            const response = await fetch(`${SERVER_IP}/get_photo?id=${userId}`, {
                headers: {
                    'Authorization': `Bearer ${token}` // Send auth token
                }
            });
            
            if (!response.ok) {
                throw new Error('Failed to fetch photo');
            }
            
            // Convert response to blob then to base64
            const blob = await response.blob();
            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => {
                    const base64data = reader.result as string;
                    resolve(base64data);
                };
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            console.error('Error fetching photo:', error);
            return null;
        }
    };

    // Main effect for WebSocket communication
    useEffect(() => {
        if (!socket) return;

        // Function to load initial data
        const loadInitialData = async () => {
            if (socket.readyState === WebSocket.OPEN) {
                // Request user list if socket is already open
                sendJson({ command: "user_list_db", token: token });
            } else {
                // Set up open handler if socket isn't ready
                socket.onopen = () => {
                    console.log("WebSocket connected (ChatListScreen)");
                    sendJson({ command: "user_list_db", token: token });
                };
            }
        };

        // Handler for incoming WebSocket messages
        const handleMessage = async (event: MessageEvent) => {
            const raw = event.data?.trim();
            console.log("WebSocket received:", raw);

            // Skip non-JSON messages
            const looksLikeJson = raw.startsWith("{") || raw.startsWith("[");
            if (!looksLikeJson) {
                console.warn("Skipped non-JSON message:", raw);
                return;
            }

            try {
                const data = JSON.parse(raw);

                // Handle user list response
                if (data.command === "user_list") {
                    // Fetch photos for all users
                    const usersWithPhotos = await Promise.all(data.users.map(async (user: ChatItem) => {
                        const photoBase64 = await fetchUserPhoto(user.id);
                        return {
                            ...user,
                            photoBase64: photoBase64 || undefined
                        };
                    }));
                    
                    setUsers(usersWithPhotos);
                    setLoading(false);

                    // Request last message and unread count for each user
                    data.users.forEach((user: ChatItem) => {
                        sendJson({ command: "get_last_message", user_id: user.id, token: token });
                        sendJson({ command: "get_unread_messages_count", user_id: user.id, token: token });
                    });
                }

                // Handle incoming private message
                if (data.command === "private_msg") {
                    // Mark message as read and update UI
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

                // Update last message display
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

        // Initialize and set up listeners
        loadInitialData();
        socket.addEventListener("message", handleMessage);
        return () => {
            // Clean up listener
            socket.removeEventListener("message", handleMessage);
        };
    }, [socket]);

    // Renders individual chat item
    const renderItem = ({ item }: { item: ChatItem }) => {
        // Format last message text
        const lastMessageText =
            item.last_message && item.last_message_sender
                ? `${item.last_message_sender === userId ? "You" : item.name}: ${item.last_message}`
                : "No messages";
    
        // Check if valid photo exists
        const hasPhoto = item.photoBase64 && 
                        item.photoBase64.startsWith('data:image') && 
                        item.photoBase64.length > 100;
    
        // Get first letter of name for placeholder
        const firstLetter = item.name?.charAt(0)?.toUpperCase() || '?';
    
        return (
            <TouchableOpacity
                style={styles.chatItem}
                onPress={() =>
                    router.replace(
                        `./chat/${item.id}?name=${encodeURIComponent(item.name)}&unread_count=${item.unread_count || 0}`
                    )
                }
            >
                {/* Show photo if available, otherwise show initial */}
                {hasPhoto ? (
                    <Image 
                        source={{ uri: item.photoBase64 }}
                        style={styles.userPhoto}
                        onError={() => console.log(`Failed to load image for user ${item.id}`)}
                    />
                ) : (
                    <View style={styles.placeholderAvatar}>
                        <Text style={styles.avatarInitial}>
                            {firstLetter}
                        </Text>
                    </View>
                )}
    
                {/* Chat text content */}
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

    // Main component render
    return (
        <>
            <Stack.Screen options={{ headerShown: false }} />
            <SafeAreaView style={{ flex: 1, backgroundColor: "#121212" }}>
                <View style={styles.container}>
                    {/* Header section */}
                    <View style={styles.header}>
                        <View style={styles.header_container}>
                            <Text style={styles.headerText}>Chat List</Text>
                            <Text style={styles.settingsIcon}>
                                <SettingsIcon size={30} color="#B3B3B3" />
                            </Text>
                        </View>
                    </View>

                    {/* Loading indicator or chat list */}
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