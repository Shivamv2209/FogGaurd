const API_BASE_URL =
  "https://hf1svwh70d.execute-api.ap-south-1.amazonaws.com/Prod";

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface RoutePlanRequest {
  origin: Coordinates;
  destination: Coordinates;
  departureTime: string;
}

export async function planRoute(
  request: RoutePlanRequest
) {
  const response = await fetch(`${API_BASE_URL}/routes/plan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request),
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.message || `Route planning failed (${response.status})`
    );
  }

  return data;
}
