import {
  GetSecretValueCommand,
  SecretsManagerClient,
} from "@aws-sdk/client-secrets-manager";

type GoogleApiKeyType = "routes" | "places";

const client = new SecretsManagerClient({
  region: process.env.AWS_REGION ?? "ap-south-1",
});

const secretCache = new Map<string, Promise<string>>();

const secretConfig: Record<
  GoogleApiKeyType,
  { envName: string; valueKey: string }
> = {
  routes: {
    envName: "GOOGLE_ROUTES_SECRET_NAME",
    valueKey: "GOOGLE_ROUTES_API_KEY",
  },
  places: {
    envName: "GOOGLE_PLACES_SECRET_NAME",
    valueKey: "GOOGLE_MAPS_API_KEY",
  },
};

async function fetchSecret(
  secretName: string,
  valueKey: string,
): Promise<string> {
  const response = await client.send(
    new GetSecretValueCommand({
      SecretId: secretName,
    }),
  );

  if (!response.SecretString) {
    throw new Error(`Secret ${secretName} has no SecretString`);
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(response.SecretString);
  } catch {
    throw new Error(`Secret ${secretName} is not valid JSON`);
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !(valueKey in parsed) ||
    typeof (parsed as Record<string, unknown>)[valueKey] !== "string" ||
    !(parsed as Record<string, string>)[valueKey].trim()
  ) {
    throw new Error(`Secret ${secretName} is missing ${valueKey}`);
  }

  return (parsed as Record<string, string>)[valueKey];
}

export async function getGoogleApiKey(
  type: GoogleApiKeyType,
): Promise<string> {
  const config = secretConfig[type];
  const secretName = process.env[config.envName];

  if (!secretName) {
    throw new Error(`${config.envName} environment variable is missing`);
  }

  const cached = secretCache.get(secretName);
  if (cached) {
    return cached;
  }

  const pending = fetchSecret(secretName, config.valueKey);
  secretCache.set(secretName, pending);

  try {
    return await pending;
  } catch (error) {
    // Allow a later invocation to retry if Secrets Manager was unavailable.
    secretCache.delete(secretName);
    throw error;
  }
}
