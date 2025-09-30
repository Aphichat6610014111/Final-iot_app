import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

export default function SupportScreen({ navigation }) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={styles.title}>Support</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.content}>
        <Text style={styles.subtitle}>How can we help you?</Text>
        
        <TouchableOpacity style={styles.supportCard}>
          <MaterialIcons name="chat" size={24} color="#007AFF" />
          <View style={styles.supportInfo}>
            <Text style={styles.supportTitle}>Live Chat</Text>
            <Text style={styles.supportDescription}>Chat with our support team</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.supportCard}>
          <MaterialIcons name="email" size={24} color="#007AFF" />
          <View style={styles.supportInfo}>
            <Text style={styles.supportTitle}>Email Support</Text>
            <Text style={styles.supportDescription}>Send us an email</Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity style={styles.supportCard}>
          <MaterialIcons name="phone" size={24} color="#007AFF" />
          <View style={styles.supportInfo}>
            <Text style={styles.supportTitle}>Phone Support</Text>
            <Text style={styles.supportDescription}>Call us directly</Text>
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#fff',
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  content: {
    padding: 16,
  },
  subtitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 20,
  },
  supportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  supportInfo: {
    marginLeft: 16,
    flex: 1,
  },
  supportTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  supportDescription: {
    fontSize: 14,
    color: '#666',
  },
});