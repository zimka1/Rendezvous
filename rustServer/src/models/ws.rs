use once_cell::sync::Lazy;
use std::collections::HashMap;

#[derive(Debug, Clone, Copy)]
pub enum Command {
    PrivateMsg,
    Login,
    Logout,
    SaveReadPrivateMsg,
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
        ("save_read_private_msg", SaveReadPrivateMsg),
        ("verify_user", VerifyUser),
        ("reject_user", RejectUser),
        ("match", Match),
        ("check_verification", CheckVerification),
    ])
});


