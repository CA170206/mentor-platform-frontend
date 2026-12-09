"use client";

import { useState } from "react";
import { CalendarClock, Clock, Save } from "lucide-react";
import { DashboardLayout } from "../../../src/components/layout/DashboardLayout";
import { useAuth } from "../../../src/components/providers/AuthContext";
import { useToast } from "../../../src/components/providers/ToastContext";
import { Button } from "../../../src/components/ui/Button";
import { FormSelect } from "../../../src/components/ui/FormInput";
import { profileApi } from "../../../src/lib/api";
import type { AvailabilitySlot, User } from "../../../src/lib/types";

const INITIAL_DAYS: AvailabilitySlot[] = [
  { id: "slot-mon", day: "Monday", startTime: "18:00", endTime: "21:00", enabled: true },
  { id: "slot-tue", day: "Tuesday", startTime: "18:00", endTime: "21:00", enabled: true },
  { id: "slot-wed", day: "Wednesday", startTime: "18:00", endTime: "21:00", enabled: false },
  { id: "slot-thu", day: "Thursday", startTime: "18:00", endTime: "21:00", enabled: true },
  { id: "slot-fri", day: "Friday", startTime: "17:30", endTime: "20:00", enabled: true },
  { id: "slot-sat", day: "Saturday", startTime: "10:00", endTime: "14:00", enabled: false },
  { id: "slot-sun", day: "Sunday", startTime: "10:00", endTime: "13:00", enabled: false },
];

function AvailabilityForm({
  user,
  onUserUpdated,
}: {
  user: User;
  onUserUpdated: (u: User) => void;
}) {
  const { showToast } = useToast();
  const savedSchedule = user.profile?.availabilitySchedule;

  const [slots, setSlots] = useState<AvailabilitySlot[]>(
    savedSchedule?.slots?.length ? savedSchedule.slots : INITIAL_DAYS
  );
  const [timezone, setTimezone] = useState(
    savedSchedule?.timezone || "Asia/Kolkata (UTC+05:30)"
  );
  const [bufferMinutes, setBufferMinutes] = useState(
    String(savedSchedule?.bufferMinutes ?? 15)
  );
  const [acceptingRequests, setAcceptingRequests] = useState(
    savedSchedule?.acceptingRequests ?? true
  );
  const [availabilityStatus, setAvailabilityStatus] = useState(
    user.profile?.availabilityStatus || "Available"
  );
  const [saving, setSaving] = useState(false);

  const updateSlot = (id: string, patch: Partial<AvailabilitySlot>) => {
    setSlots((prev) =>
      prev.map((slot) => (slot.id === id ? { ...slot, ...patch } : slot))
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await profileApi.updateMe({
        availabilityStatus,
        availabilitySchedule: {
          timezone,
          bufferMinutes: Number(bufferMinutes),
          acceptingRequests,
          slots,
        },
      });
      onUserUpdated(res.user);
      showToast({
        title: "Availability saved",
        description: "Your schedule was persisted to PostgreSQL.",
        variant: "success",
      });
    } catch (err) {
      showToast({
        title: "Save failed",
        description:
          err instanceof Error ? err.message : "Could not save schedule.",
        variant: "error",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="saas-panel min-w-0 space-y-4 p-6 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <CalendarClock size={18} className="text-primary" />
              Weekly Mentorship Windows
            </h2>
            <span className="text-xs text-muted-foreground">
              {slots.filter((s) => s.enabled).length} active days
            </span>
          </div>

          <div className="space-y-3">
            {slots.map((slot) => (
              <div
                key={slot.id}
                className="saas-panel-subtle flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) =>
                      updateSlot(slot.id, { enabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span className="w-24 text-sm font-semibold">{slot.day}</span>
                </label>

                <div className="flex items-center gap-2.5">
                  <input
                    type="time"
                    value={slot.startTime}
                    disabled={!slot.enabled}
                    onChange={(e) =>
                      updateSlot(slot.id, { startTime: e.target.value })
                    }
                    className="input-field !w-32 !py-1.5 text-xs disabled:opacity-50"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <input
                    type="time"
                    value={slot.endTime}
                    disabled={!slot.enabled}
                    onChange={(e) =>
                      updateSlot(slot.id, { endTime: e.target.value })
                    }
                    className="input-field !w-32 !py-1.5 text-xs disabled:opacity-50"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="min-w-0 space-y-6">
          <div className="saas-panel space-y-4 p-6">
            <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
              <Clock size={18} className="text-primary" />
              Scheduling Rules
            </h2>

            <FormSelect
              id="avail-status"
              label="Current availability status"
              value={availabilityStatus}
              onChange={(e) => setAvailabilityStatus(e.target.value)}
              options={[
                { label: "Available", value: "Available" },
                { label: "Limited", value: "Limited" },
                { label: "Busy", value: "Busy" },
              ]}
            />

            <FormSelect
              id="avail-tz"
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              options={[
                { label: "Asia/Kolkata (UTC+05:30)", value: "Asia/Kolkata (UTC+05:30)" },
                { label: "UTC (UTC+00:00)", value: "UTC (UTC+00:00)" },
                { label: "America/New_York (UTC-05:00)", value: "America/New_York (UTC-05:00)" },
                { label: "America/Los_Angeles (UTC-08:00)", value: "America/Los_Angeles (UTC-08:00)" },
              ]}
            />

            <FormSelect
              id="avail-buffer"
              label="Buffer between sessions"
              value={bufferMinutes}
              onChange={(e) => setBufferMinutes(e.target.value)}
              options={[
                { label: "No buffer", value: "0" },
                { label: "10 minutes", value: "10" },
                { label: "15 minutes", value: "15" },
                { label: "30 minutes", value: "30" },
              ]}
            />

            <label className="saas-panel-subtle flex cursor-pointer items-center justify-between p-3.5">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Accept new sessions
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Show availability to your students
                </p>
              </div>
              <input
                type="checkbox"
                checked={acceptingRequests}
                onChange={(e) => setAcceptingRequests(e.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
            </label>

            <Button
              type="submit"
              loading={saving}
              fullWidth
              leftIcon={<Save size={15} />}
            >
              Save schedule
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

export default function MentorAvailabilityPage() {
  const { user, setUser } = useAuth();

  return (
    <DashboardLayout
      title="Availability"
      subtitle="Manage your real weekly mentorship schedule in PostgreSQL."
      allowedRoles={["MENTOR"]}
      redirectUnauthenticatedTo="/mentor-login"
    >
      {user && (
        <AvailabilityForm key={user.id} user={user} onUserUpdated={setUser} />
      )}
    </DashboardLayout>
  );
}
