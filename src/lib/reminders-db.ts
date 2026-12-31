// Reminders Database
// This manages medication reminders and schedules

export interface Reminder {
  id: string;
  medicineName: string;
  dosage: string;
  frequency: string; // e.g., "Once daily", "Twice daily", "Three times daily"
  times: string[]; // Array of times, e.g., ["08:00", "20:00"]
  startDate: string; // ISO date string
  endDate?: string; // ISO date string (optional)
  notes?: string;
  daysOfWeek?: number[]; // 0-6, where 0 is Sunday (optional, for specific days)
  withFood?: boolean;
  active: boolean;
}

export interface ReminderLog {
  id: string;
  reminderId: string;
  scheduledDateTime: string; // ISO datetime string
  takenDateTime?: string; // ISO datetime string (when actually taken)
  status: "pending" | "taken" | "skipped" | "missed";
  notes?: string;
}

// Helper function to generate reminder times based on frequency
export function generateDefaultTimes(frequency: string): string[] {
  const freq = frequency.toLowerCase();

  if (freq.includes("once")) {
    return ["09:00"];
  } else if (freq.includes("twice")) {
    return ["09:00", "21:00"];
  } else if (freq.includes("three") || freq.includes("3")) {
    return ["09:00", "15:00", "21:00"];
  } else if (freq.includes("four") || freq.includes("4")) {
    return ["08:00", "12:00", "16:00", "20:00"];
  } else if (freq.includes("every 4 hours")) {
    return ["00:00", "04:00", "08:00", "12:00", "16:00", "20:00"];
  } else if (freq.includes("every 6 hours")) {
    return ["00:00", "06:00", "12:00", "18:00"];
  } else if (freq.includes("every 8 hours")) {
    return ["00:00", "08:00", "16:00"];
  } else if (freq.includes("every 12 hours")) {
    return ["08:00", "20:00"];
  }

  return ["09:00"]; // Default
}

// Generate reminder logs for a date range
export function generateReminderLogs(
  reminder: Reminder,
  startDate: Date,
  endDate: Date
): ReminderLog[] {
  const logs: ReminderLog[] = [];
  const currentDate = new Date(startDate);
  currentDate.setHours(0, 0, 0, 0);

  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  const reminderStart = new Date(reminder.startDate);
  reminderStart.setHours(0, 0, 0, 0);

  const reminderEnd = reminder.endDate ? new Date(reminder.endDate) : null;
  if (reminderEnd) {
    reminderEnd.setHours(23, 59, 59, 999);
  }

  while (currentDate <= end) {
    // Check if current date is within reminder's active period
    if (
      currentDate >= reminderStart &&
      (!reminderEnd || currentDate <= reminderEnd)
    ) {
      // Check if this day of week is included (if specified)
      const dayOfWeek = currentDate.getDay();
      if (!reminder.daysOfWeek || reminder.daysOfWeek.includes(dayOfWeek)) {
        // Create a log for each time
        reminder.times.forEach((time) => {
          const [hours, minutes] = time.split(":").map(Number);
          const scheduledDateTime = new Date(currentDate);
          scheduledDateTime.setHours(hours, minutes, 0, 0);

          logs.push({
            id: `${reminder.id}-${scheduledDateTime.toISOString()}`,
            reminderId: reminder.id,
            scheduledDateTime: scheduledDateTime.toISOString(),
            status: "pending",
          });
        });
      }
    }

    currentDate.setDate(currentDate.getDate() + 1);
  }

  return logs;
}

// Get reminders for a specific date
export function getRemindersForDate(
  reminders: Reminder[],
  date: Date
): Reminder[] {
  const targetDate = new Date(date);
  targetDate.setHours(0, 0, 0, 0);

  return reminders.filter((reminder) => {
    if (!reminder.active) return false;

    const startDate = new Date(reminder.startDate);
    startDate.setHours(0, 0, 0, 0);

    const endDate = reminder.endDate ? new Date(reminder.endDate) : null;
    if (endDate) {
      endDate.setHours(23, 59, 59, 999);
    }

    // Check if date is within range
    if (targetDate < startDate || (endDate && targetDate > endDate)) {
      return false;
    }

    // Check day of week if specified
    if (reminder.daysOfWeek && reminder.daysOfWeek.length > 0) {
      const dayOfWeek = targetDate.getDay();
      return reminder.daysOfWeek.includes(dayOfWeek);
    }

    return true;
  });
}

// Get upcoming reminders (next 24 hours)
export function getUpcomingReminders(
  reminders: Reminder[],
  logs: ReminderLog[]
): { reminder: Reminder; log: ReminderLog }[] {
  const now = new Date();
  const next24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const upcoming: { reminder: Reminder; log: ReminderLog }[] = [];

  logs.forEach((log) => {
    if (log.status === "pending") {
      const scheduledTime = new Date(log.scheduledDateTime);
      if (scheduledTime >= now && scheduledTime <= next24Hours) {
        const reminder = reminders.find((r) => r.id === log.reminderId);
        if (reminder && reminder.active) {
          upcoming.push({ reminder, log });
        }
      }
    }
  });

  // Sort by scheduled time
  upcoming.sort(
    (a, b) =>
      new Date(a.log.scheduledDateTime).getTime() -
      new Date(b.log.scheduledDateTime).getTime()
  );

  return upcoming;
}

// Get adherence statistics
export function getAdherenceStats(logs: ReminderLog[]): {
  total: number;
  taken: number;
  skipped: number;
  missed: number;
  pending: number;
  adherenceRate: number;
} {
  const stats = {
    total: logs.length,
    taken: 0,
    skipped: 0,
    missed: 0,
    pending: 0,
    adherenceRate: 0,
  };

  logs.forEach((log) => {
    switch (log.status) {
      case "taken":
        stats.taken++;
        break;
      case "skipped":
        stats.skipped++;
        break;
      case "missed":
        stats.missed++;
        break;
      case "pending":
        stats.pending++;
        break;
    }
  });

  const completed = stats.taken + stats.skipped + stats.missed;
  if (completed > 0) {
    stats.adherenceRate = (stats.taken / completed) * 100;
  }

  return stats;
}

// Check for missed reminders (update status)
export function updateMissedReminders(logs: ReminderLog[]): ReminderLog[] {
  const now = new Date();

  return logs.map((log) => {
    if (log.status === "pending") {
      const scheduledTime = new Date(log.scheduledDateTime);
      // If more than 2 hours past scheduled time, mark as missed
      const twoHoursLater = new Date(
        scheduledTime.getTime() + 2 * 60 * 60 * 1000
      );
      if (now > twoHoursLater) {
        return { ...log, status: "missed" as const };
      }
    }
    return log;
  });
}
