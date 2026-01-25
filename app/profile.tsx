import { FontAwesome5 } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { updatePassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, updateDoc } from 'firebase/firestore';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { auth, firestore } from '../firebaseConfig';
import { uploadAvatarToCloudinary } from '../utils/cloudinary';

export default function ProfileScreen() {
    const [loading, setLoading] = useState(false);
    const [uploading, setUploading] = useState(false);
    
    // Form State
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [avatarUri, setAvatarUri] = useState<string | null>(null);
    
    // Health Data State
    const [dateOfBirth, setDateOfBirth] = useState<Date>(new Date());
    const [showPicker, setShowPicker] = useState(false);
    const [gender, setGender] = useState('');
    const [bloodGroup, setBloodGroup] = useState('');
    const [allergies, setAllergies] = useState('');
    const [medicalHistory, setMedicalHistory] = useState('');

    // Password Change State
    const [showPasswordSection, setShowPasswordSection] = useState(false);
    const [newPassword, setNewPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');

    // Toggle State for Health Data
    const [showHealthData, setShowHealthData] = useState(false);

    useEffect(() => {
        loadUserProfile();
    }, []);

    const loadUserProfile = async () => {
        const user = auth.currentUser;
        if (!user) {
            router.replace('./login');
            return;
        }

        setLoading(true);
        try {
            setEmail(user.email || '');
            
            const userDoc = await getDoc(doc(firestore, 'users', user.uid));
            if (userDoc.exists()) {
                const data = userDoc.data();
                setFullName(data.fullName || user.displayName || '');
                setAvatarUri(data.imageURL || user.photoURL || null);
                
                // Load Health Data
                setGender(data.gender || '');
                setBloodGroup(data.bloodGroup || '');
                setAllergies(data.allergies || '');
                setMedicalHistory(data.medicalHistory || 'None');
                
                // Parse DOB
                if (data.dateOfBirth) {
                    // Try parsing the date string. 
                    // Note: In onboarding we save it as locale string. 
                    // Best effort parsing:
                    const parts = data.dateOfBirth.split('/');
                    if (parts.length === 3) {
                         // Asuming DD/MM/YYYY or MM/DD/YYYY depending on locale, 
                         // but typically onboarding uses locale. 
                         // Let's rely on Date.parse or manual construction if specific format known.
                         // For now, let's keep it simple or default to now if fail.
                         // If it's a standard string try new Date()
                         const d = new Date(data.dateOfBirth);
                         if (!isNaN(d.getTime())) {
                             setDateOfBirth(d);
                         }
                    } else {
                        const d = new Date(data.dateOfBirth);
                         if (!isNaN(d.getTime())) {
                             setDateOfBirth(d);
                         }
                    }
                }
            } else {
                setFullName(user.displayName || '');
                setAvatarUri(user.photoURL || null);
            }
        } catch (error) {
            console.error("Error loading profile:", error);
            Alert.alert("Error", "Failed to load profile data");
        } finally {
            setLoading(false);
        }
    };

    const pickAvatar = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('Permission required', 'Please allow access to the media library.');
            return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.8,
        });

        if (!result.canceled && result.assets?.[0]?.uri) {
            setAvatarUri(result.assets[0].uri);
        }
    };

    const handleDateConfirm = (event: any, selectedDate?: Date) => {
        if (selectedDate) {
            if (Platform.OS === 'android') setShowPicker(false);
            setDateOfBirth(selectedDate);
        } else {
             if (Platform.OS === 'android') setShowPicker(false);
        }
    };

    const handleSaveChanges = async () => {
        const user = auth.currentUser;
        if (!user) return;

        if (!fullName.trim()) {
            Alert.alert('Validation Error', 'Name cannot be empty');
            return;
        }

        // Validate Password if section is open
        if (showPasswordSection) {
            if (!newPassword) {
                Alert.alert('Validation Error', 'Please enter a new password');
                return;
            }
            if (newPassword.length < 6) {
                Alert.alert('Validation Error', 'Password must be at least 6 characters');
                return;
            }
            if (newPassword !== confirmPassword) {
                Alert.alert('Validation Error', 'Passwords do not match');
                return;
            }
        }

        setLoading(true);
        try {
            let photoURL = avatarUri;

            // Upload new image if it's a local file
            if (avatarUri && !avatarUri.startsWith('http')) {
                setUploading(true);
                photoURL = await uploadAvatarToCloudinary(avatarUri);
                setUploading(false);
            }

            // 1. Update Firestore
            await updateDoc(doc(firestore, 'users', user.uid), {
                fullName,
                imageURL: photoURL,
                gender,
                bloodGroup,
                allergies,
                medicalHistory,
                dateOfBirth: dateOfBirth.toLocaleDateString(),
            });

            // 2. Update Firebase Auth Profile
            await updateProfile(user, {
                displayName: fullName,
                photoURL: photoURL,
            });

            // 3. Update Password if requested
            if (showPasswordSection && newPassword) {
                await updatePassword(user, newPassword);
                Alert.alert(
                    'Success', 
                    'Profile and password updated! You may need to login again.',
                    [{ text: 'OK', onPress: () => router.back() }]
                );
            } else {
                Alert.alert(
                    'Success', 
                    'Profile updated successfully!',
                    [{ text: 'OK', onPress: () => router.back() }]
                );
            }

            // Cleanup
            setNewPassword('');
            setConfirmPassword('');
            setShowPasswordSection(false);
            
            // Refresh local state/image
            setAvatarUri(photoURL);

        } catch (error: any) {
            console.error('Update error:', error);
            if (error.code === 'auth/requires-recent-login') {
                Alert.alert('Security Alert', 'To change your password, please logout and login again, then try updating your password.');
            } else {
                Alert.alert('Error', error.message || 'Failed to update profile');
            }
        } finally {
            setLoading(false);
            setUploading(false);
        }
    };

    return (
        <LinearGradient colors={['#F0F6FF', '#E0F2FE']} style={styles.container}>
            <StatusBar barStyle="dark-content" />
            
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                    <FontAwesome5 name="arrow-left" size={20} color="#1E3A8A" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Edit Profile</Text>
                <View style={{ width: 40 }} /> 
            </View>

            <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                {/* Avatar */}
                <View style={styles.avatarSection}>
                    <TouchableOpacity onPress={pickAvatar} style={styles.avatarContainer}>
                        {uploading ? (
                            <ActivityIndicator size="large" color="#2563EB" />
                        ) : avatarUri ? (
                            <Image source={{ uri: avatarUri }} style={styles.avatar} />
                        ) : (
                            <View style={[styles.avatar, styles.avatarPlaceholder]}>
                                <FontAwesome5 name="user" size={40} color="#fff" />
                            </View>
                        )}
                        <View style={styles.editIconBadge}>
                            <FontAwesome5 name="camera" size={14} color="#fff" />
                        </View>
                    </TouchableOpacity>
                    <Text style={styles.changePhotoText}>Tap to change photo</Text>
                </View>

                {/* Form Fields */}
                <View style={styles.form}>
                    <Text style={styles.sectionHeader}>Personal Info</Text>
                    
                    <Text style={styles.label}>Full Name</Text>
                    <TextInput
                        style={styles.input}
                        value={fullName}
                        onChangeText={setFullName}
                        placeholder="Enter your full name"
                    />

                    <Text style={styles.label}>Email Address</Text>
                    <TextInput
                        style={[styles.input, styles.disabledInput]}
                        value={email}
                        editable={false}
                    />

                    <View style={styles.divider} />
                    
                    <View style={styles.sectionHeaderRow}>
                        <Text style={styles.sectionHeader}>Health Data</Text>
                        <TouchableOpacity onPress={() => setShowHealthData(!showHealthData)}>
                            <Text style={styles.editDetailsLink}>
                                {showHealthData ? 'Hide Details' : 'Edit Details'}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    {showHealthData && (
                        <View>
                            <Text style={styles.label}>Date of Birth</Text>
                            <View style={styles.datePickerContainer}>
                                {Platform.OS === 'android' ? (
                                    <>
                                        <TouchableOpacity 
                                            style={styles.dateButton} 
                                            onPress={() => setShowPicker(true)}
                                        >
                                            <Text style={styles.dateButtonText}>{dateOfBirth.toLocaleDateString()}</Text>
                                            <FontAwesome5 name="calendar-alt" size={16} color="#6B7280" />
                                        </TouchableOpacity>
                                        {showPicker && (
                                            <DateTimePicker
                                                value={dateOfBirth}
                                                mode="date"
                                                display="default"
                                                onChange={handleDateConfirm}
                                                maximumDate={new Date()}
                                            />
                                        )}
                                    </>
                                ) : (
                                     <View style={{ alignItems: 'flex-start' }}>
                                        <DateTimePicker
                                            value={dateOfBirth}
                                            mode="date"
                                            display="default"
                                            onChange={handleDateConfirm}
                                            maximumDate={new Date()}
                                        />
                                     </View>
                                )}
                            </View>

                            <Text style={styles.label}>Gender</Text>
                            <View style={styles.genderContainer}>
                                {['Male', 'Female', 'Other'].map((option) => (
                                    <TouchableOpacity
                                        key={option}
                                        style={[
                                            styles.genderOption,
                                            gender === option && styles.genderOptionSelected
                                        ]}
                                        onPress={() => setGender(option)}
                                    >
                                        <Text style={[
                                            styles.genderText,
                                            gender === option && styles.genderTextSelected
                                        ]}>{option}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>

                            <Text style={styles.label}>Blood Group</Text>
                            <View style={styles.genderContainer}>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                    {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((option) => (
                                        <TouchableOpacity
                                            key={option}
                                            style={[
                                                styles.genderOption,
                                                { width: 60, marginRight: 8 },
                                                bloodGroup === option && styles.genderOptionSelected
                                            ]}
                                            onPress={() => setBloodGroup(option)}
                                        >
                                            <Text style={[
                                                styles.genderText,
                                                bloodGroup === option && styles.genderTextSelected
                                            ]}>{option}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>

                            <Text style={styles.label}>Allergies</Text>
                            <TextInput
                                style={styles.input}
                                value={allergies}
                                onChangeText={setAllergies}
                                placeholder="e.g. Peanuts, Penicillin (or 'None')"
                            />

                            <Text style={styles.label}>Medical History</Text>
                            <TextInput
                                style={[styles.input, { height: 80, textAlignVertical: 'top' }]}
                                value={medicalHistory}
                                onChangeText={setMedicalHistory}
                                placeholder="e.g. Diabetes, Asthma (or 'None')"
                                multiline
                            />
                        </View>
                    )}

                    <View style={styles.divider} />

                    {/* Change Password Toggle */}
                    <TouchableOpacity 
                        style={styles.passwordToggle}
                        onPress={() => setShowPasswordSection(!showPasswordSection)}
                    >
                        <Text style={styles.passwordToggleText}>
                            {showPasswordSection ? 'Cancel Password Change' : 'Change Password'}
                        </Text>
                        <FontAwesome5 
                            name={showPasswordSection ? "chevron-up" : "chevron-down"} 
                            size={14} 
                            color="#2563EB" 
                        />
                    </TouchableOpacity>

                    {showPasswordSection && (
                        <View style={styles.passwordSection}>
                            <Text style={styles.label}>New Password</Text>
                            <TextInput
                                style={styles.input}
                                value={newPassword}
                                onChangeText={setNewPassword}
                                placeholder="Enter new password"
                                secureTextEntry
                            />

                            <Text style={styles.label}>Confirm New Password</Text>
                            <TextInput
                                style={styles.input}
                                value={confirmPassword}
                                onChangeText={setConfirmPassword}
                                placeholder="Confirm new password"
                                secureTextEntry
                            />
                        </View>
                    )}

                    <TouchableOpacity 
                        style={styles.saveButton}
                        onPress={handleSaveChanges}
                        disabled={loading || uploading}
                    >
                        {loading ? (
                            <ActivityIndicator color="#fff" />
                        ) : (
                            <Text style={styles.saveButtonText}>Save Changes</Text>
                        )}
                    </TouchableOpacity>
                </View>
                <View style={{ height: 40 }} />
            </ScrollView>
        </LinearGradient>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'android' ? 50 : 60,
        paddingBottom: 20,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#E5E7EB',
    },
    backButton: {
        width: 40,
        height: 40,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 20,
        backgroundColor: '#F3F4F6',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1E3A8A',
    },
    content: {
        padding: 24,
    },
    avatarSection: {
        alignItems: 'center',
        marginBottom: 32,
    },
    avatarContainer: {
        position: 'relative',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 10,
        elevation: 5,
    },
    avatar: {
        width: 120,
        height: 120,
        borderRadius: 60,
        borderWidth: 4,
        borderColor: '#fff',
    },
    avatarPlaceholder: {
        backgroundColor: '#CBD5E1',
        justifyContent: 'center',
        alignItems: 'center',
    },
    editIconBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 36,
        height: 36,
        borderRadius: 18,
        backgroundColor: '#2563EB',
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 3,
        borderColor: '#fff',
    },
    changePhotoText: {
        marginTop: 12,
        color: '#2563EB',
        fontWeight: '600',
        fontSize: 14,
    },
    form: {
        gap: 16,
    },
    sectionHeader: {
        fontSize: 18,
        fontWeight: '700',
        color: '#1E3A8A',
    },
    sectionHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 8,
        marginBottom: 16,
    },
    editDetailsLink: {
        color: '#2563EB',
        fontWeight: '600',
        fontSize: 14,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        color: '#4B5563',
        marginBottom: 4,
    },
    input: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        padding: 14,
        fontSize: 16,
        color: '#1E293B',
    },
    disabledInput: {
        backgroundColor: '#F1F5F9',
        color: '#94A3B8',
    },
    datePickerContainer: {
        marginBottom: 8,
    },
    dateButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#E2E8F0',
        borderRadius: 12,
        padding: 14,
    },
    dateButtonText: {
        fontSize: 16,
        color: '#1E293B',
    },
    genderContainer: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 8,
    },
    genderOption: {
        flex: 1,
        paddingVertical: 12,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
        backgroundColor: '#fff',
        alignItems: 'center',
    },
    genderOptionSelected: {
        backgroundColor: '#EFF6FF',
        borderColor: '#2563EB',
    },
    genderText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#64748B',
    },
    genderTextSelected: {
        color: '#2563EB',
    },
    divider: {
        height: 1,
        backgroundColor: '#E2E8F0',
        marginVertical: 16,
    },
    passwordToggle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: 12,
        marginTop: 8,
    },
    passwordToggleText: {
        color: '#2563EB',
        fontWeight: '600',
        fontSize: 16,
    },
    passwordSection: {
        gap: 16,
        backgroundColor: '#fff',
        padding: 16,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: '#E2E8F0',
    },
    saveButton: {
        backgroundColor: '#2563EB',
        paddingVertical: 16,
        borderRadius: 12,
        alignItems: 'center',
        marginTop: 24,
        shadowColor: '#2563EB',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 4,
    },
    saveButtonText: {
        color: '#fff',
        fontWeight: '700',
        fontSize: 16,
    },
});
