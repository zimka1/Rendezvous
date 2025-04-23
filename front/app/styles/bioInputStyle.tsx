import { StyleSheet } from "react-native";

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1a1a1a',
        padding: 24,
        width: '100%'
    },
    title: {
        color: '#fff',
        fontSize: 50,
        fontWeight: 'bold',
        textAlign: 'center',
        marginBottom: 40,
    },
    textAreaContainer: {
      width: '95%',  
      marginLeft: 'auto',
      marginRight: 'auto',
    },
    textArea: {
        backgroundColor: '#2a2a2a',
        color: '#fff',
        width: '100%',
        padding: 16,
        borderRadius: 24,
        height: 400,
        textAlignVertical: 'top',
        fontSize: 16,
    },
    counter: {
        color: '#999',
        textAlign: 'left',
        marginLeft:20,
        fontSize: 14,
        marginTop: 5,
        marginBottom: 32,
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
});


export default styles;