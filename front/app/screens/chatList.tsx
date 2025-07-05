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
import { useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useUser } from "../context/UserContext";
import { useWebSocket } from "../context/WebSocketContext";
import { SERVER_IP } from "../config";
import { Header, Footer } from '../components/menu';
import { themes } from "../components/colors";

// Chat item structure
interface ChatItem {
    id: number;
    name: string;
    last_message?: {
        id: number;
        from_user_id: number;
        to_user_id: number;
        text: string;
        sent_at: string;
    };
    unread_count?: number;
    photoBase64?: string;
}

export default function ChatListScreen() {
    const router = useRouter();
    const [users, setUsers] = useState<ChatItem[]>([]);
    const { userId, token, theme, inBar } = useUser();
    const [loading, setLoading] = useState(true);
    const { socket } = useWebSocket();
    const currentTheme = themes[theme];

    // Fetch photo
    const fetchUserPhoto = async (userId: number): Promise<string | null> => {
        try {
            const response = await fetch(`${SERVER_IP}/get_photo?id=${userId}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (!response.ok) throw new Error("Failed to fetch photo");

            const blob = await response.blob();
            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result as string);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        } catch (error) {
            console.error(`Error fetching photo for user ${userId}:`, error);
            return null;
        }
    };

    // Update unread count and last message on private_msg
    const updateUnreadAndLastMessage = async (userFromId: number) => {
        try {
            const [unreadRes, lastMsgRes] = await Promise.all([
                fetch(`${SERVER_IP}/get_unread_msg_count?user_id=${userFromId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }),
                fetch(`${SERVER_IP}/get_last_message?user_id=${userFromId}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }),
            ]);

            if (!unreadRes.ok || !lastMsgRes.ok) throw new Error("Failed to fetch unread or last message");

            const unreadData = await unreadRes.json();
            const lastMsgData = await lastMsgRes.json();

            setUsers(prevUsers =>
                prevUsers.map(user =>
                    user.id === userFromId
                        ? {
                            ...user,
                            unread_count: unreadData.messages_count,
                            last_message: lastMsgData.message !== "" ? {
                                id: lastMsgData.id,
                                from_user_id: lastMsgData.user_from,
                                to_user_id: lastMsgData.user_to,
                                text: lastMsgData.message,
                                sent_at: lastMsgData.sent_at,
                            } : user.last_message,
                        }
                        : user
                )
            );
        } catch (error) {
            console.error("Error updating unread count or last message:", error);
        }
    };

    // Initial user list fetch
    useEffect(() => {
        const fetchUserList = async () => {
            try {
                const res = await fetch(`${SERVER_IP}/get_user_chat_list`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (!res.ok) throw new Error("Failed to fetch user chat list");

                const data = await res.json();
                const usersWithPhotos = await Promise.all(data.users.map(async (user: ChatItem) => {
                    const photoBase64 = await fetchUserPhoto(user.id);
                    return { ...user, photoBase64: photoBase64 || undefined };
                }));

                setUsers(usersWithPhotos);
            } catch (error) {
                console.error("Error fetching user list:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchUserList();
    }, []);

    // Listen to private_msg over WebSocket
    useEffect(() => {
        if (!socket) return;

        const handleMessage = (event: MessageEvent) => {
            try {
                const data = JSON.parse(event.data);
                if (data.command === "private_msg") {
                    updateUnreadAndLastMessage(data.user_from);
                }
            } catch (error) {
                console.error("Error parsing WebSocket message:", error);
            }
        };

        socket.addEventListener("message", handleMessage);
        return () => socket.removeEventListener("message", handleMessage);
    }, [socket]);

    const renderItem = ({ item }: { item: ChatItem }) => {
        const lastMessageText = item.last_message
            ? `${item.last_message.from_user_id === userId ? "You" : item.name}: ${item.last_message.text}`
            : "No messages";

        const hasPhoto = item.photoBase64 && item.photoBase64.startsWith('data:image') && item.photoBase64.length > 100;
        const firstLetter = item.name?.charAt(0)?.toUpperCase() || '?';

        return (
            <TouchableOpacity
                style={styles.chatItem}
                onPress={() =>
                    router.replace(`./chat/${item.id}?name=${encodeURIComponent(item.name)}&unread_count=${item.unread_count || 0}`)
                }
            >
                {hasPhoto ? (
                    <Image source={{ uri: item.photoBase64 }} style={styles.userPhoto} />
                ) : (
                    <View style={styles.placeholderAvatar}>
                        <Text style={styles.avatarInitial}>{firstLetter}</Text>
                    </View>
                )}
                <View style={styles.chatTextContainer}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.message} numberOfLines={1}>{lastMessageText}</Text>
                </View>
                {item.unread_count && item.unread_count > 0 && (
                    <View style={styles.unreadBadge}>
                        <Text style={styles.unreadText}>{item.unread_count}</Text>
                    </View>
                )}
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

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: currentTheme.headerFooterColor }}>
            <View style={styles.container}>
                <Header title="Chat List" />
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
                <Footer active="chat" enableMainDisplay={inBar} />
            </View>
        </SafeAreaView>
    );
}
