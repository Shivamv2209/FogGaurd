export type Language = "en" | "hi";

export interface DriverProfile {
  name: string;
  language: Language;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  createdAt: string;
}
