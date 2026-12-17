import AsyncStorage from "@react-native-async-storage/async-storage";
import { DriverProfile } from "../types/driver";

const PROFILE_KEY = "@fogguard/driver_profile";

export const profileService = {
  async getProfile(): Promise<DriverProfile | null> {
    try {
      const savedProfile = await AsyncStorage.getItem(PROFILE_KEY);

      if (!savedProfile) {
        return null;
      }

      return JSON.parse(savedProfile) as DriverProfile;
    } catch (error) {
      console.error("Failed to load driver profile:", error);
      throw new Error("PROFILE_LOAD_FAILED");
    }
  },

  async saveProfile(profile: DriverProfile): Promise<void> {
    try {
      await AsyncStorage.setItem(
        PROFILE_KEY,
        JSON.stringify(profile)
      );
    } catch (error) {
      console.error("Failed to save driver profile:", error);
      throw new Error("PROFILE_SAVE_FAILED");
    }
  },

  async deleteProfile(): Promise<void> {
    try {
      await AsyncStorage.removeItem(PROFILE_KEY);
    } catch (error) {
      console.error("Failed to delete driver profile:", error);
      throw new Error("PROFILE_DELETE_FAILED");
    }
  },
};
