import {
  DynamoDBClient,
} from "@aws-sdk/client-dynamodb";

import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
  UpdateCommand,
} from "@aws-sdk/lib-dynamodb";

import type { Journey } from "../types/journey";

const client = new DynamoDBClient({});

const db = DynamoDBDocumentClient.from(client, {
  marshallOptions: {
    removeUndefinedValues: true,
  },
});

const TABLE_NAME = process.env.JOURNEYS_TABLE;

const getTableName = (): string => {
  if (!TABLE_NAME) {
    throw new Error("JOURNEYS_TABLE environment variable is not configured.");
  }

  return TABLE_NAME;
};

export const saveJourney = async (journey: Journey): Promise<void> => {
  await db.send(
    new PutCommand({
      TableName: getTableName(),
      Item: journey,
      ConditionExpression: "attribute_not_exists(journeyId)",
    })
  );
};

export const findJourneyById = async (
  journeyId: string
): Promise<Journey | null> => {
  const result = await db.send(
    new GetCommand({
      TableName: getTableName(),
      Key: { journeyId },
    })
  );

  return (result.Item as Journey | undefined) ?? null;
};

type JourneyUpdates = {
  destination?: Journey["destination"];
  status?: "completed" | "cancelled";
  updatedAt: string;
};

export const updateJourneyRecord = async (
  journeyId: string,
  updates: JourneyUpdates
): Promise<Journey | null> => {
  const expressionNames: Record<string, string> = {};
  const expressionValues: Record<string, unknown> = {
    ":updatedAt": updates.updatedAt,
  };

  const updateExpressions = ["updatedAt = :updatedAt"];

  if (updates.destination) {
    expressionNames["#destination"] = "destination";
    expressionValues[":destination"] = updates.destination;
    updateExpressions.push("#destination = :destination");
  }

  if (updates.status) {
    expressionNames["#status"] = "status";
    expressionValues[":status"] = updates.status;
    updateExpressions.push("#status = :status");
  }

  try {
    const result = await db.send(
      new UpdateCommand({
        TableName: getTableName(),
        Key: { journeyId },
        UpdateExpression: `SET ${updateExpressions.join(", ")}`,
        ConditionExpression:
          "attribute_exists(journeyId) AND #status = :active",
        ExpressionAttributeNames: {
          ...expressionNames,
          "#status": "status",
        },
        ExpressionAttributeValues: {
          ...expressionValues,
          ":active": "active",
        },
        ReturnValues: "ALL_NEW",
      })
    );

    return result.Attributes as Journey;
  } catch (error) {
    if (
      error instanceof Error &&
      error.name === "ConditionalCheckFailedException"
    ) {
      return null;
    }

    throw error;
  }
};
