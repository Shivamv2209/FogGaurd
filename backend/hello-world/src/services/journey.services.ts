import { randomUUID } from "node:crypto";

import {
  saveJourney,
  findJourneyById,
  updateJourneyRecord,
} from "../repositories/journey.repository";

import type {
  Journey,
  CreateJourneyInput,
  UpdateJourneyInput,
} from "../types/journey";

export class JourneyNotFoundError extends Error {
  constructor() {
    super("Journey not found.");
    this.name = "JourneyNotFoundError";
  }
}

export class JourneyConflictError extends Error {
  constructor(message = "Only active journeys can be updated.") {
    super(message);
    this.name = "JourneyConflictError";
  }
}

// Create a new journey
export const createJourney = async (
  input: CreateJourneyInput
): Promise<Journey> => {
  const journey: Journey = {
    journeyId: randomUUID(),
    deviceId: input.deviceId,
    origin: input.origin,
    destination: input.destination,
    status: "active",
    startedAt: new Date().toISOString(),
  };

  await saveJourney(journey);

  return journey;
};

// Retrieve an existing journey
export const getJourney = async (
  journeyId: string
): Promise<Journey> => {
  const journey = await findJourneyById(journeyId);

  if (!journey) {
    throw new JourneyNotFoundError();
  }

  return journey;
};

// Update an existing journey
export const updateJourney = async (
  journeyId: string,
  input: UpdateJourneyInput
): Promise<Journey> => {
  const existingJourney = await findJourneyById(journeyId);

  if (!existingJourney) {
    throw new JourneyNotFoundError();
  }

  if (existingJourney.status !== "active") {
    throw new JourneyConflictError();
  }

  const updatedJourney = await updateJourneyRecord(journeyId, {
    ...input,
    updatedAt: new Date().toISOString(),
  });

  if (!updatedJourney) {
    // The journey may have changed between our read and update.
    const latestJourney = await findJourneyById(journeyId);

    if (!latestJourney) {
      throw new JourneyNotFoundError();
    }

    throw new JourneyConflictError();
  }

  return updatedJourney;
};
