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
    valueKey: "GOOGLE_PLACES_API_KEY",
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

  const secretString = response.SecretString?.trim();

  if (!secretString) {
    throw new Error(`Secret ${secretName} has no SecretString`);
  }

  let secretValue: string;

  try {
    const parsed: unknown = JSON.parse(secretString);

    if (typeof parsed === "string") {
      secretValue = parsed;
    } else if (
      typeof parsed === "object" &&
      parsed !== null &&
      valueKey in parsed &&
      typeof (parsed as Record<string, unknown>)[valueKey] === "string"
    ) {
      secretValue = (
        parsed as Record<string, string>
      )[valueKey];
    } else {
      throw new Error(`Secret ${secretName} is missing ${valueKey}`);
    }
  } catch (error) {
    if (error instanceof SyntaxError) {
      // Plain-text secret, such as a Google API key.
      secretValue = secretString;
    } else {
      throw error;
    }
  }

  if (!secretValue.trim()) {
    throw new Error(`Secret ${secretName} is empty`);
  }

  return secretValue.trim();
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
