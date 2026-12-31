import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import {
  streamText,
  generateText,
  UIMessage,
  convertToModelMessages,
  tool,
} from "ai";
import { z } from "zod";
import { createResource } from "@/lib/actions/resources";
import { findRelevantContent } from "@/lib/ai/embedding";
import { MedicationService, ScheduleService } from "@/lib/services";
import type {
  CreateMedicationInput,
  CreateScheduleInput,
} from "@/lib/types/database.types";

const provider = createOpenAICompatible({
  name: "huawei-modelarts",
  apiKey: process.env.MODELARTS_API_TOKEN,
  baseURL: "https://api-ap-southeast-1.modelarts-maas.com/v1",
  includeUsage: true, // Include usage information in streaming responses
});

export async function POST(req: Request) {
  const { messages }: { messages: any[] } = await req.json();

  const lastMessage = messages[messages.length - 1];
  const userMessage =
    typeof lastMessage.content === "string"
      ? lastMessage.content
      : lastMessage.parts?.map((p: any) => p.text).join(" ") ||
        JSON.stringify(lastMessage);

  // Step 1: Analyze user intent
  const { text: intentText } = await generateText({
    model: provider("deepseek-v3.1"),
    prompt: `Analyze if this is a medication reminder request: "${userMessage}"
    
    Return ONLY a JSON object with this exact structure (no markdown, no explanation):
    {
      "isMedicationReminder": boolean,
      "medicationName": string or null,
      "dosage": string or null,
      "frequencyType": "daily" or "weekly" or "interval" or "as_needed" or null,
      "times": array of time strings in 24hr format like ["08:00"] or null,
      "stockQuantity": number or null,
      "needsMoreInfo": boolean
    }
    
    Example: {"isMedicationReminder":true,"medicationName":"Paracetamol","dosage":"500mg","frequencyType":"daily","times":["08:00","14:00","20:00"],"stockQuantity":30,"needsMoreInfo":false}`,
  });

  // Parse the JSON response
  let intent;
  try {
    intent = JSON.parse(intentText);
  } catch (e) {
    // If parsing fails, treat as not a medication reminder
    intent = { isMedicationReminder: false, needsMoreInfo: true };
  }

  // Step 2: If it's a medication reminder request with complete info, execute workflow
  if (
    intent.isMedicationReminder &&
    !intent.needsMoreInfo &&
    intent.medicationName
  ) {
    try {
      // Sequential Step 1: Create medication
      const medication = await MedicationService.createMedication({
        name: intent.medicationName,
        dosage: intent.dosage,
        dosage_unit: "tablet",
        stock_quantity: intent.stockQuantity || 0,
      } as CreateMedicationInput);

      // Sequential Step 2: Create schedule with medication_id
      const schedule = await ScheduleService.createSchedule({
        medication_id: medication.id,
        frequency_type: intent.frequencyType || "daily",
        specific_times: intent.times,
        times_per_day: intent.times?.length,
        start_date: new Date().toISOString().split("T")[0],
      } as CreateScheduleInput);

      // Step 3: Return streaming response with confirmation
      const confirmationPrompt = `Generate a friendly confirmation message that:
- Medication "${medication.name}" (${
        intent.dosage || "no dosage specified"
      }) has been successfully added
- Stock quantity: ${intent.stockQuantity || "not specified"}
- Reminders are set for ${intent.frequencyType} at ${intent.times?.join(", ")}
- Everything is ready to go

Keep it conversational and reassuring. Be specific about what was set up.`;

      const result = streamText({
        model: provider("deepseek-v3.1"),
        system: `You are Medibot, a medical assistant confirming a successful medication setup.`,
        messages: [
          ...convertToModelMessages(messages),
          {
            role: "user",
            content: confirmationPrompt,
          },
        ],
      });

      return result.toUIMessageStreamResponse();
    } catch (error: any) {
      // Return error as streaming response for UI compatibility
      const result = streamText({
        model: provider("deepseek-v3.1"),
        system: `You are Medibot, a medical assistant reporting an error.`,
        messages: [
          ...convertToModelMessages(messages),
          {
            role: "user",
            content: `There was an error setting up the medication: ${error.message}. Please apologize and ask the user to try again.`,
          },
        ],
      });
      return result.toUIMessageStreamResponse();
    }
  }

  // Step 3: Otherwise, use regular streaming with tools
  const result = streamText({
    model: provider("deepseek-v3.1"),
    system: `You are Medibot, a medical assistant. Help users set up medication reminders by asking for:
- Medication name
- Dosage (e.g., 500mg)  
- How often (daily, weekly, interval, as needed)
- What times (use 24hr format like 08:00, 14:00, 20:00)

Be conversational and gather all info before confirming.`,
    messages: convertToModelMessages(messages),
    tools: {
      addResource: tool({
        description: "Add resource to knowledge base",
        inputSchema: z.object({ content: z.string() }),
        execute: async ({ content }) => createResource({ content }),
      }),
      getInformation: tool({
        description: "Search knowledge base",
        inputSchema: z.object({ question: z.string() }),
        execute: async ({ question }) => findRelevantContent(question),
      }),
    },
  });

  return result.toUIMessageStreamResponse();
}
