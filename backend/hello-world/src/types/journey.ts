export type Location = {
  latitude: number;
  longitude: number;
  name: string;
};

export type JourneyStatus = "active" | "completed" | "cancelled";

export type Journey = {
  journeyId: string;
  deviceId: string;
  origin: Location;
  destination: Location;
  status: JourneyStatus;
  startedAt: string;
  updatedAt?: string;
};

export type CreateJourneyInput = {
  deviceId: string;
  origin: Location;
  destination: Location;
};

export type UpdateJourneyInput = {
  destination?: Location;
  status?: "completed" | "cancelled";
};
