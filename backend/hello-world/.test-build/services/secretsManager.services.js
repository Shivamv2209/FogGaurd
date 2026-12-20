"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getGoogleApiKey = getGoogleApiKey;
const client_secrets_manager_1 = require("@aws-sdk/client-secrets-manager");
const client = new client_secrets_manager_1.SecretsManagerClient({
    region: process.env.AWS_REGION ?? "ap-south-1",
});
const secretCache = new Map();
const secretConfig = {
    routes: {
        envName: "GOOGLE_ROUTES_SECRET_NAME",
        valueKey: "GOOGLE_ROUTES_API_KEY",
    },
    places: {
        envName: "GOOGLE_PLACES_SECRET_NAME",
        valueKey: "GOOGLE_MAPS_API_KEY",
    },
};
async function fetchSecret(secretName, valueKey) {
    const response = await client.send(new client_secrets_manager_1.GetSecretValueCommand({
        SecretId: secretName,
    }));
    if (!response.SecretString) {
        throw new Error(`Secret ${secretName} has no SecretString`);
    }
    let parsed;
    try {
        parsed = JSON.parse(response.SecretString);
    }
    catch {
        throw new Error(`Secret ${secretName} is not valid JSON`);
    }
    if (typeof parsed !== "object" ||
        parsed === null ||
        !(valueKey in parsed) ||
        typeof parsed[valueKey] !== "string" ||
        !parsed[valueKey].trim()) {
        throw new Error(`Secret ${secretName} is missing ${valueKey}`);
    }
    return parsed[valueKey];
}
async function getGoogleApiKey(type) {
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
    }
    catch (error) {
        // Allow a later invocation to retry if Secrets Manager was unavailable.
        secretCache.delete(secretName);
        throw error;
    }
}
