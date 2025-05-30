import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    FlatList,
    TouchableOpacity,
    ActivityIndicator,
    Image,
    StyleSheet
} from "react-native";
import { Stack, useRouter } from "expo-router";
import {
    SettingsIcon,
    ProfileIcon,
    HeartIcon,
    ChatIcon,
} from "../components/chatListIcons";
import { useWebSocket } from "../context/WebSocketContext";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUser } from "../context/UserContext";
import { SERVER_IP } from "../config";
import { Header, Footer } from '../components/menu'
import { themes } from "../components/colors";
import * as Notifications from "expo-notifications";



// Interface defining the structure of a chat item
interface ChatItem {
    id: number;          // User ID
    name: string;        // User name
    last_message?: string;       // Last message in chat (optional)
    unread_count?: number;       // Count of unread messages (optional)
    last_message_sender?: string; // Sender of last message (optional)
    photoBase64?: string;        // Base64 encoded user photo (optional)
}

/**
 * ChatListScreen displays a list of users the current user has had match with,
 * supports live updates via WebSocket, and fetches user photos, unread message counts,
 * and the last message from the server.
 *
 * Features:
 * - Loads list of users the current user has chatted with
 * - Fetches user profile photos
 * - Listens to WebSocket for new messages, unread count, and updates
 * - Navigates to individual chats when tapped
 * - Uses context for user info, theme, and WebSocket
 *
 * @returns {JSX.Element} React component JSX for displaying chat user list
 */

export default function ChatListScreen() {
    const router = useRouter();
    const [users, setUsers] = useState<ChatItem[]>([]); // State for storing chat users
    const { userId, token, theme, inBar } = useUser(); // Get current user info from context
    const [loading, setLoading] = useState(true); // Loading state
    const { socket, sendJson } = useWebSocket(); // WebSocket connection utilities
    const { setInChat, setOutOfChat } = useWebSocket();

    const currentTheme = themes[theme];
    
    useEffect(() => {
        // Проверяем, что функции существуют
        if (setInChat && setOutOfChat) {
            setInChat();
            return () => {
                setOutOfChat();
            };
        } else {
            console.warn("setInChat or setOutOfChat is not defined in WebSocketContext");
        }
    }, [setInChat, setOutOfChat]);
      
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
            }
        };

        // Handler for incoming WebSocket messages
        const handleMessage = async (event: MessageEvent) => {
            const raw = event.data?.trim();
            // console.log("WebSocket received:", raw);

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
                        timestamp: data.timestamp || new Date().toISOString(),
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
                ? `${Number(item.last_message_sender) === userId ? "You" : item.name}: ${item.last_message}`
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

    const styles = StyleSheet.create({
        container: {
            flex: 1,
            backgroundColor: currentTheme.containerColor,
        },
        
        list: {
            paddingBottom: 80,
        },
        chatItem: {
            flexDirection: "row",
            alignItems: "center",
            padding: 14,
            borderBottomWidth: 3,
            borderBottomColor: currentTheme.chatItemBorderColor,
        },
        userPhoto: {
            width: 50,
            height: 50,
            borderRadius: 25,
            marginRight: 15,
        },
        avatar: {
            width: 48,
            height: 48,
            borderRadius: 24,
            marginRight: 12,
        },
        placeholderAvatar: {
            width: 48,
            height: 48,
            borderRadius: 24,
            backgroundColor: currentTheme.placeholderAvatarColor,
            justifyContent: "center",
            alignItems: "center",
            marginRight: 12,
        },
        avatarInitial: {
            color: currentTheme.textColor,
            fontSize: 18,
            fontWeight: "bold",
        },
        chatTextContainer: {
            flex: 1,
        },
        name: {
            color: currentTheme.textColor,
            fontSize: 16,
            fontWeight: "600",
        },
        message: {
            color: "#999",
            fontSize: 14,
            marginTop: 2,
        },
        unreadBadge: {
            backgroundColor: "#8f84ff",
            borderRadius: 12,
            minWidth: 24,
            paddingHorizontal: 6,
            paddingVertical: 2,
            alignItems: "center",
            justifyContent: "center",
        },
        unreadText: {
            color: "#fff",
            fontSize: 13,
            fontWeight: "600",
        },
        footer: {
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 70,
            flexDirection: "row",
            backgroundColor: "#111",
            justifyContent: "space-around",
            alignItems: "center",
            borderTopColor: "#222",
            borderTopWidth: 1,
        },
        footerIcon: {
            fontSize: 22,
            color: "#fff",
        },
    });    

    // Main component render
    return (
        <>
            <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
                <View style={styles.container}>
                    <Header title="Chat List" />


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

                    <Footer active="chat" enableMainDisplay={inBar}/>
                </View>
            </SafeAreaView>
        </>
    );
}