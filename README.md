# TODO
## Front:
- [ ] WARN routes at the start (Assigned to Zimnitski)
- [x] Working in offline mode, probably queue for all calls of APIs (Assigned to Kuzin) (2 hours)
- [x] Internet Disconnection UAT 8 (Assigned to Kuzin) (1 hour)
- [x] Change color of default usercard
- [x] Change themes on main display
- [x] Table show on the userCard
- [ ] UpdatePhoto  WARN  The <CameraView> component does not support children. This may lead to inconsistent behaviour or crashes. If you want to render content on top of the Camera, consider using absolute positioning.
- [ ] Replace does not work as return
## Server side:
- [x] Create database for bars (Assigned to Kuzin)
- [x] Create logic and APIs for bar (Assigned to Kuzin)
- [x] Chats from the match table (Assigned to Zimnitski)
- [x] Not null check for connectedUsers

- [x] Swipe and like mechanism via web socket notifications (Assigned to Kuzin) (10 mins)
- [x] Check by preference on the main display (Assigned to Kuzin) (10 mins)
- [ ] Check try-catches and create more safe architecture of the server
 
- [ ] Simulate error (Assigned to Kuzin) 
```
Error executing query: 
libc++abi: terminating due to uncaught exception of type std::invalid_argument: stoi: no conversion
[1]    47763 abort      ./mtaa
```


# Bonus
- [x] Create SQL&python script with test bars and accounts (Assigned to Both)
- [ ] Make API test for get_unmatched_user_info (Assigned to Zimnitski)













- [ ] Logout after bar matches, still could see other people that were already seen (Assigned to Kuzin) or fix DB sql on the server
