use std::collections::HashMap;
use once_cell::sync::Lazy;


#[derive(Debug, Clone, Copy)]
pub enum Command {
    PrivateMsg,
    Login,
    Logout,
    UserListDb,
    GetMessages,
    GetLastMessage,
    SaveReadPrivateMsg,
    GetUnreadMessagesCount,
    GetPendingUsers,
    VerifyUser,
    RejectUser,
    Match,
    CheckVerification,
}

// Static COMMAND_MAP for parsing string -> Command
pub static COMMAND_MAP: Lazy<HashMap<&'static str, Command>> = Lazy::new(|| {
    use Command::*;
    HashMap::from([
        ("private_msg", PrivateMsg),
        ("login", Login),
        ("logout", Logout),
        ("user_list_db", UserListDb),
        ("get_messages", GetMessages),
        ("get_last_message", GetLastMessage),
        ("save_read_private_msg", SaveReadPrivateMsg),
        ("get_unread_messages_count", GetUnreadMessagesCount),
        ("get_pending_users", GetPendingUsers),
        ("verify_user", VerifyUser),
        ("reject_user", RejectUser),
        ("match", Match),
        ("check_verification", CheckVerification),
    ])
});
