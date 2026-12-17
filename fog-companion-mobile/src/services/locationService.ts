import * as Location from "expo-location";

export async function requestLocationPermission(): Promise<boolean> {
  const { status } = await Location.requestForegroundPermissionsAsync();

  return status === "granted";
}

export async function getCurrentLocation(): Promise<Location.LocationObject> {
  const permission = await Location.getForegroundPermissionsAsync();

  if (permission.status !== "granted") {
    throw new Error("LOCATION_PERMISSION_NOT_GRANTED");
  }

  return Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  });
}

export async function watchLocation(
  onLocationUpdate: (location: Location.LocationObject) => void
): Promise<Location.LocationSubscription> {
  const permission = await Location.getForegroundPermissionsAsync();

  if (permission.status !== "granted") {
    throw new Error("LOCATION_PERMISSION_NOT_GRANTED");
  }

  return Location.watchPositionAsync(
    {
      accuracy: Location.Accuracy.High,
      timeInterval: 3000,
      distanceInterval: 5,
    },
    onLocationUpdate
  );
}
