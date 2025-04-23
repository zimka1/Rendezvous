import { StyleSheet } from "react-native";


const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    header: {
        width: "100%",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        padding: 16,
        backgroundColor: "#111",
        borderBottomWidth: 1,
        borderBottomColor: "#333",
    },
    header_container: {
        width: "90%",
        display: "flex",
        flexDirection: "row",
        justifyContent: "space-between",
    },
    settingsIcon: {

    },
    headerText: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "bold",
    },
    scroll: {
      alignItems: 'center',
      padding: 24,
    },
    profileSection: {
      alignItems: 'center',
      width: '100%',
    },
    mainInfo: {
        display:'flex',
        width: '80%',
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    avatar: {
      width: 150,
      height: 150,
      borderRadius: 60,
      marginBottom: 16,
    },
    photo: {
        display: 'flex',
        width: 150,
        height: 150,
        borderRadius: 120,
        backgroundColor: "#444",
    },  
    avatarInitial: {
        color: "#ccc",
        fontSize: 50,
        lineHeight: 150,
        fontWeight: "bold",
        marginLeft: 'auto',
        marginRight: 'auto',
    },
    infoBlock: {
    },
    label: {
      color: '#aaa',
      fontSize: 20,
    },
    value: {
      color: '#fff',
      fontSize: 24,
      fontWeight: 'bold',
      marginBottom: 8,
    },
    card: {
      width: '90%',
      borderColor: '#586994',
      borderWidth: 1,
      borderRadius: 16,
      padding: 16,
      marginTop: 40,
      marginBottom: 24,
    },
    cardLabel: {
      color: '#aaa',
      fontSize: 20,
    },
    cardValue: {
      color: '#586994',
      fontSize: 24,
      fontWeight: 'bold',
      marginBottom: 0,
    },
    cardBio: {
      color: '#586994',
      fontSize: 14,
      lineHeight: 18,
    },
    divider: {
      height: 1,
      backgroundColor: '#586994',
      marginVertical: 8,
    },
    buttonWrapper: {
        width: 130,
        height: 60,
        marginLeft: 'auto',
        marginRight: 'auto',
        borderRadius: 10,
    },
    button: {
        borderRadius: 12,
        alignItems: "center",
    },
    buttonText: {
        lineHeight: 60,
        color: "white",
        fontSize: 16,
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
  

  export default styles;