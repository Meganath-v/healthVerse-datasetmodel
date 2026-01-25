export const CLOUDINARY_UPLOAD_PRESET = 'profile_avatar';
export const CLOUDINARY_CLOUD_NAME = 'dow95fpbj';
export const CLOUDINARY_API_URL = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export const uploadAvatarToCloudinary = async (uri: string): Promise<string> => {
    const formData = new FormData();
    formData.append('file', {
        uri: uri,
        type: 'image/jpeg',
        name: `avatar_${Date.now()}.jpg`,
    } as any);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'profile_avatars');

    const response = await fetch(CLOUDINARY_API_URL, {
        method: 'POST',
        body: formData,
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error('Avatar upload failed: ' + errorText);
    }

    const data = await response.json();
    return data.secure_url;
};
