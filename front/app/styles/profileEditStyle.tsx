import { StyleSheet } from "react-native";


const styles = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: '#1a1a1a',
    },
    scroll: {
        alignItems: 'center',
        padding: 24,
    },
    headerText: {
        color: "#fff",
        fontSize: 22,
        fontWeight: "bold",
    },
    editInput: {
        width: "90%",
        paddingVertical: 12,
        paddingHorizontal: 16,
        backgroundColor: "#2a2a2a",
        color: "#fff",
        borderRadius: 10,
        marginBottom: 16,
        fontSize: 16,
    },
    photoEdit: {
        width: 120,
        height: 120,
        display: 'flex',
        borderRadius: 120,
        backgroundColor: "#444",
    },
    photoImage: {
        width: '100%',
        height: '100%',
        borderRadius: 50,
    },
    avatarInitialEdit: {
        color: "#ccc",
        fontSize: 50,
        lineHeight: 120,
        fontWeight: "bold",
        marginLeft: 'auto',
        marginRight: 'auto',
    },
    changePhotoLink: {
        paddingVertical: 10,
    },
    changePhotoText: {
        color: "#586994",
        fontSize: 20,
        marginBottom: 10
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
    dateInput: {
        width: "100%",
        borderWidth: 1,
        borderColor: "#444",
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 18,
        marginBottom: 16,
        backgroundColor: "#111",
      },
      
  });
  

  export default styles;