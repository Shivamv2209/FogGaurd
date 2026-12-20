import type { APIGatewayProxyEvent, APIGatewayProxyResult } from "aws-lambda";

import { PollyClient, SynthesizeSpeechCommand } from "@aws-sdk/client-polly";

const polly = new PollyClient({
  region: process.env.AWS_REGION,
});

const headers = {
  "Content-Type": "application/json",
};

export const handler = async (
  event: APIGatewayProxyEvent,
): Promise<APIGatewayProxyResult> => {
  try {
    if (!event.body) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ message: "Request body is required." }),
      };
    }

    const body = JSON.parse(event.body);
    const { text, language } = body;

    if (
      typeof text !== "string" ||
      !text.trim() ||
      text.length > 600 ||
      !["en", "hi"].includes(language)
    ) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({
          message: "Provide valid text and language (en or hi).",
        }),
      };
    }

    const result = await polly.send(
      new SynthesizeSpeechCommand({
        Text: text,
        TextType: "text",
        OutputFormat: "mp3",
        VoiceId: "Aditi",
        LanguageCode: language === "hi" ? "hi-IN" : "en-IN",
        Engine: "standard",
      }),
    );

    if (!result.AudioStream) {
      throw new Error("Polly returned no audio.");
    }

    const audioBytes = await result.AudioStream.transformToByteArray();
    const audioBase64 = Buffer.from(audioBytes).toString("base64");

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        message: "Speech generated successfully.",
        language,
        contentType: "audio/mpeg",
        audioBase64,
      }),
    };
  } catch (error) {
    console.error("Speech generation error:", error);

    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        message: "Unable to generate speech.",
      }),
    };
  }
};
